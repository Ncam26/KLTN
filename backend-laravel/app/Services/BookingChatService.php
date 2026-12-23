<?php

namespace App\Services;

use App\Models\Court;
use Carbon\Carbon;
use Illuminate\Support\Str;

class BookingChatService
{
    public function __construct(
        private readonly CourtAvailabilityService $availability,
        private readonly WeatherRecommendationService $weather,
        private readonly GeminiChatIntentService $interpreter
    ) {}

    public function reply(string $message, array $context = [], array $history = []): array
    {
        $plain = $this->plain($message);
        $context = $this->context($plain, $message, $context);
        $context = $this->removeMissingCourtContext($context);
        $invalidDate = (bool) ($context['_invalid_date'] ?? false);
        unset($context['_invalid_date']);
        $localIntent = $this->localIntent($plain, $message);
        $handledLocally = in_array($localIntent, [
            'greeting',
            'smalltalk',
            'help',
            'payment_help',
            'account_help',
            'booking_help',
            'price_info',
            'court_info',
        ], true);

        if ($invalidDate) {
            return $this->response(
                'Ngày bạn nhập không hợp lệ. Bạn hãy nhập lại, ví dụ “08/09/2026” hoặc “ngày mai”.',
                'invalid_date',
                $context,
                [],
                null,
                'guided',
                [
                    'ai_interpreted' => false,
                    'fallback' => false,
                    'fallback_reason' => null,
                ]
            );
        }

        $aiResult = $handledLocally
            ? ['interpretation' => null, 'fallback_reason' => null]
            : $this->interpreter->interpret($message, $context, $history);
        $interpretation = $aiResult['interpretation'] ?? null;
        $mode = $interpretation ? 'hybrid' : 'guided';
        $meta = [
            'ai_interpreted' => (bool) $interpretation,
            'fallback' => ! $handledLocally && ! $interpretation,
            'fallback_reason' => $aiResult['fallback_reason'] ?? null,
        ];
        $parsed = $context;
        $context = $this->applyInterpretation($context, $interpretation);
        $dateHint = '/\b(thu (hai|ba|tu|nam|sau|bay|[2-7])|chu nhat|ngay (gan nhat|\d+)|tuan sau|mot ngay nua)\b/';
        $previous = collect($history)->where('role', 'user')->pluck('content')->implode(' ');
        if ($parsed['date'] || (! preg_match($dateHint, $plain)
            && ! preg_match('/\bngay (nao )?gan nhat\b/', $this->plain($previous)))) {
            $context['date'] = $parsed['date'];
        }
        $timeError = (new ChatTimeFilter)->apply($message, $parsed, $context);
        $intent = $interpretation['intent'] ?? $localIntent;
        $wantsWeather = ($interpretation['include_weather'] ?? false) ||
            $intent === 'weather' ||
            $this->hasPhrase($plain, 'thoi tiet') ||
            $this->hasPhrase($plain, 'troi mua') ||
            $this->hasPhrase($plain, 'nang nong') ||
            $this->hasUnicodeWord(Str::lower($message), 'mưa') ||
            $this->hasUnicodeWord(Str::lower($message), 'nắng');
        $courtReference = $this->trustedCourtReference(
            $interpretation['court_ref'] ?? null,
            $message,
            $history
        );

        if (($timeError || ! empty($context['start_times'])) && ! $handledLocally) {
            $intent = 'find_slots';
        }
        $information = $this->informationResponse(
            $intent,
            $plain,
            $context,
            $courtReference
        );

        if ($information) {
            return $this->response(
                $information['message'],
                $information['intent'],
                $context,
                [],
                null,
                $mode,
                $meta
            );
        }

        if ($timeError) {
            return $this->response($timeError, 'clarify_time', $context, [], null, $mode, $meta);
        }

        if (! $context['date']) {
            return $this->response(
                'Bạn muốn chơi ngày nào? Bạn có thể nói “hôm nay”, “ngày mai” hoặc nhập ngày như 08/09.',
                'clarify_date',
                $context,
                [],
                null,
                $mode,
                $meta
            );
        }

        $date = Carbon::createFromFormat('Y-m-d', $context['date'])->startOfDay();
        $today = today()->startOfDay();

        if ($date->lt($today) || $date->gt($today->copy()->addDays(30))) {
            return $this->response(
                'Hệ thống nhận đặt sân từ hôm nay đến 30 ngày tới. Bạn chọn một ngày trong khoảng này nhé.',
                'date_out_of_range',
                $context,
                [],
                null,
                $mode,
                $meta
            );
        }

        $context['duration'] = (int) ($context['duration'] ?: 1);

        $query = Court::query()->orderBy('price')->orderBy('code');
        $excludeCourtId = null;
        $wantsCheaper = $this->hasPhrase($plain, 're hon');
        $referenceCourtId = $context['court_id'] ?: $context['last_court_id'];

        if ($wantsCheaper && $referenceCourtId) {
            $referencePrice = Court::query()
                ->whereKey((int) $referenceCourtId)
                ->value('price');

            if ($referencePrice !== null) {
                $query->where('price', '<', (int) $referencePrice);
            }

            $excludeCourtId = (int) $referenceCourtId;
            $context['court_id'] = null;
        }

        if (($interpretation['exclude_current_court'] ?? false) ||
            $this->hasPhrase($plain, 'san khac') ||
            $this->hasPhrase($plain, 'doi san')) {
            $excludeCourtId ??= $context['court_id'] ?: $context['last_court_id'];
            $context['court_id'] = null;
        }

        $courtOptions = Court::query()->get(['id', 'code', 'name']);
        $courtPlain = trim($plain.' '.$this->plain((string) $courtReference));
        $mentionedCourt = $courtOptions->first(function (Court $court) use ($courtPlain): bool {
            $code = $this->plain((string) $court->code);

            return $code !== '' && $this->hasPhrase($courtPlain, $code);
        });

        if (! $mentionedCourt) {
            $nameMatches = $courtOptions->filter(function (Court $court) use ($courtPlain): bool {
                $name = $this->plain((string) $court->name);

                return strlen($name) >= 3 && $this->hasPhrase($courtPlain, $name);
            });

            if ($nameMatches->count() === 1) {
                $mentionedCourt = $nameMatches->first();
            }
        }

        if ($mentionedCourt) {
            $context['court_id'] = $mentionedCourt->id;
        }

        if ($context['court_id']) {
            $query->whereKey((int) $context['court_id']);
        }

        if ($excludeCourtId) {
            $query->where('id', '!=', (int) $excludeCourtId);
        }

        $pricing = app(BookingScheduleService::class);

        $district = $this->district($plain);
        $courts = $query->get()->filter(
            fn (Court $court): bool => $district === null
                || $this->district($this->plain((string) $court->area)) === $district
        );
        $suggestions = [];

        foreach ($courts as $court) {
            foreach ($this->availability->bookableStarts($court, $context['date'], $context['duration']) as $startTime) {
                if (! empty($context['start_times']) && ! in_array($startTime, $context['start_times'], true)) {
                    continue;
                }
                if ($context['earliest_time'] && $startTime < $context['earliest_time']) {
                    continue;
                }

                if (! $this->inPeriod($startTime, $context['period'])) {
                    continue;
                }

                $endTime = Carbon::createFromFormat('H:i', $startTime)
                    ->addHours($context['duration'])
                    ->format('H:i');
                $total = $pricing->calculatePrice($court, $startTime, $endTime, $context['date']);
                if ($context['max_price'] && $total > $context['max_price']) {
                    continue;
                }
                $suggestions[] = [
                    'court_id' => $court->id,
                    'court_name' => $court->name,
                    'court_code' => $court->code,
                    'area' => $court->area,
                    'date' => $context['date'],
                    'duration' => $context['duration'],
                    'start_time' => $startTime,
                    'end_time' => $endTime,
                    'price_per_hour' => (int) round($total / $context['duration']),
                    'total_price' => $total,
                    'reason' => 'Khung giờ đang trống theo lịch sân hiện tại.',
                ];
            }
        }

        $preferCheap = ($interpretation['prefer_cheapest'] ?? false) ||
            $this->hasPhrase($plain, 're') ||
            $this->hasPhrase($plain, 'tiet kiem');
        usort($suggestions, function (array $left, array $right) use ($preferCheap): int {
            if ($preferCheap && $left['total_price'] !== $right['total_price']) {
                return $left['total_price'] <=> $right['total_price'];
            }

            return [$left['start_time'], $left['total_price']]
                <=> [$right['start_time'], $right['total_price']];
        });
        $weather = null;

        if ($wantsWeather && $suggestions !== []) {
            $primaryCourtId = collect($suggestions)
                ->pluck('court_id')
                ->unique()
                ->first(function ($courtId) use ($courts): bool {
                    $court = $courts->firstWhere('id', $courtId);

                    return $court && $court->latitude !== null && $court->longitude !== null;
                }) ?? $suggestions[0]['court_id'];
            $court = $courts->firstWhere('id', $primaryCourtId);
            $courtSuggestions = array_values(array_filter(
                $suggestions,
                fn (array $item): bool => $item['court_id'] === $primaryCourtId
            ));
            $weather = $this->weather->recommend(
                $court,
                $context['date'],
                $context['duration'],
                array_column($courtSuggestions, 'start_time')
            );

            if (($weather['suggestions'] ?? []) !== []) {
                $suggestionByTime = collect($courtSuggestions)->keyBy('start_time');
                $weatherSuggestions = collect($weather['suggestions'])
                    ->map(function (array $forecast) use ($suggestionByTime): ?array {
                        $suggestion = $suggestionByTime->get($forecast['start_time']);

                        if (! $suggestion) {
                            return null;
                        }

                        $suggestion['reason'] = $forecast['risky']
                            ? 'Đây là một trong các giờ ít rủi ro thời tiết hơn đang còn trống.'
                            : 'Giờ trống này có dự báo thời tiết tương đối thuận lợi.';

                        return $suggestion;
                    })
                    ->filter()
                    ->values()
                    ->all();

                if ($weatherSuggestions !== []) {
                    $suggestions = $weatherSuggestions;
                }
            }
        }

        $suggestions = array_slice($suggestions, 0, 3);
        if (isset($suggestions[0])) {
            $context['last_court_id'] = $suggestions[0]['court_id'];
        }

        if ($suggestions === []) {
            $message = $wantsCheaper && $referenceCourtId
                ? 'Mình chưa tìm thấy sân nào rẻ hơn lựa chọn trước mà vẫn đúng các điều kiện hiện tại. Bạn có thể bỏ giới hạn giờ, đổi ngày hoặc nói “không giới hạn giá”.'
                : 'Mình chưa tìm thấy khung giờ phù hợp với yêu cầu này. Bạn có thể đổi buổi chơi, giảm thời lượng, tăng mức giá hoặc nói “tìm sân khác”.';

            return $this->response(
                $message,
                'no_match',
                $context,
                [],
                $weather,
                $mode,
                $meta
            );
        }

        $periodLabel = match ($context['period']) {
            'morning' => 'buổi sáng',
            'afternoon' => 'buổi chiều',
            'evening' => 'buổi tối',
            default => 'trong ngày',
        };

        return $this->response(
            'Mình tìm được '.count($suggestions).' lựa chọn '.$periodLabel.'. Bấm “Chọn lịch” để sang trang đặt sân; hệ thống sẽ kiểm tra giờ trống lại trước khi chọn.',
            'recommendation',
            $context,
            $suggestions,
            $weather,
            $mode,
            $meta
        );
    }

    private function context(string $plain, string $message, array $context): array
    {
        $lowerMessage = Str::lower($message);
        $next = [
            'court_id' => isset($context['court_id']) ? (int) $context['court_id'] : null,
            'last_court_id' => isset($context['last_court_id'])
                ? (int) $context['last_court_id']
                : null,
            'date' => $context['date'] ?? null,
            'duration' => isset($context['duration']) && $context['duration'] !== null
                ? (int) $context['duration']
                : null,
            'period' => $context['period'] ?? 'any',
            'earliest_time' => $context['earliest_time'] ?? null,
            'start_times' => $context['start_times'] ?? [],
            'max_price' => isset($context['max_price']) ? (int) $context['max_price'] : null,
            '_invalid_date' => false,
        ];

        if ($this->hasPhrase($plain, 'tim lai tu dau') ||
            $this->hasPhrase($plain, 'xoa dieu kien') ||
            $this->hasPhrase($plain, 'bo tat ca bo loc')) {
            $next = [
                'court_id' => null,
                'last_court_id' => null,
                'date' => null,
                'duration' => null,
                'period' => 'any',
                'earliest_time' => null,
                'max_price' => null,
                '_invalid_date' => false,
            ];
        }

        if ($this->hasPhrase($plain, 'khong gioi han gia') ||
            $this->hasPhrase($plain, 'bo gioi han gia')) {
            $next['max_price'] = null;
        }

        if ($this->hasPhrase($plain, 'gio nao cung duoc') ||
            $this->hasPhrase($plain, 'bat ky gio nao')) {
            $next['period'] = 'any';
            $next['earliest_time'] = null;
            $next['start_times'] = [];
        }

        if ($this->hasPhrase($plain, 'san nao cung duoc') ||
            $this->hasPhrase($plain, 'bo chon san')) {
            $next['court_id'] = null;
            $next['last_court_id'] = null;
        }

        if ($this->hasPhrase($plain, 'doi ngay') || $this->hasPhrase($plain, 'ngay khac')) {
            $next['date'] = null;
        }

        if (preg_match('/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/', $message, $match)) {
            if (checkdate((int) $match[2], (int) $match[3], (int) $match[1])) {
                $next['date'] = Carbon::create(
                    (int) $match[1],
                    (int) $match[2],
                    (int) $match[3]
                )->format('Y-m-d');
            } else {
                $next['date'] = null;
                $next['_invalid_date'] = true;
            }
        } elseif (preg_match('/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{4}))?\b/', $message, $match)) {
            $year = isset($match[3]) ? (int) $match[3] : (int) now()->format('Y');

            if (checkdate((int) $match[2], (int) $match[1], $year)) {
                $candidate = Carbon::create($year, (int) $match[2], (int) $match[1])->startOfDay();

                if (! isset($match[3]) && $candidate->lt(today())) {
                    $candidate->addYear();
                }

                $next['date'] = $candidate->format('Y-m-d');
            } else {
                $next['date'] = null;
                $next['_invalid_date'] = true;
            }
        } elseif ($this->hasPhrase($plain, 'ngay kia') || $this->hasPhrase($plain, 'ngay mot')) {
            $next['date'] = today()->addDays(2)->format('Y-m-d');
        } elseif ($this->hasPhrase($plain, 'ngay mai') || $this->hasUnicodeWord($lowerMessage, 'mai')) {
            $next['date'] = today()->addDay()->format('Y-m-d');
        } elseif ($this->hasPhrase($plain, 'hom nay') ||
            $this->hasPhrase($plain, 'toi nay') ||
            $this->hasPhrase($plain, 'chieu nay') ||
            $this->hasPhrase($plain, 'sang nay')) {
            $next['date'] = today()->format('Y-m-d');
        } elseif ($this->hasPhrase($plain, 'cuoi tuan')) {
            $currentWeekSaturday = today()
                ->startOfWeek(Carbon::MONDAY)
                ->addDays(5);
            $weekendDate = $this->hasPhrase($plain, 'cuoi tuan sau')
                ? $currentWeekSaturday->addWeek()
                : ($currentWeekSaturday->lt(today()) ? today() : $currentWeekSaturday);
            $next['date'] = $weekendDate->format('Y-m-d');
        } elseif ($weekday = $this->weekdayIn($plain)) {
            $daysUntilWeekday = ($weekday - today()->isoWeekday() + 7) % 7;
            $next['date'] = today()->addDays($daysUntilWeekday)->format('Y-m-d');
        }

        if (preg_match('/\b([1-3])\s*(?:gio|tieng|h)\b/', $plain, $match)) {
            $next['duration'] = (int) $match[1];
        } elseif (preg_match('/\b(mot|hai|ba)\s*(?:gio|tieng)\b/', $plain, $match)) {
            $next['duration'] = match ($match[1]) {
                'hai' => 2,
                'ba' => 3,
                default => 1,
            };
        }

        if (preg_match('/(?:sau|tu)\s+([01]?\d|2[0-3])(?:[:h]([0-5]\d))?\s*(?:h|gio)?(?:\s*(sang|chieu|toi))?\b/', $plain, $match)) {
            $hour = (int) $match[1];
            $dayPart = $match[3] ?? null;

            if (in_array($dayPart, ['chieu', 'toi'], true) && $hour < 12) {
                $hour += 12;
            } elseif ($dayPart === 'sang' && $hour === 12) {
                $hour = 0;
            }

            $next['earliest_time'] = sprintf(
                '%02d:%02d',
                $hour,
                isset($match[2]) ? (int) $match[2] : 0
            );
        }

        if ($this->hasPhrase($plain, 'buoi sang') ||
            $this->hasPhrase($plain, 'sang mai') ||
            $this->hasPhrase($plain, 'sang nay') ||
            preg_match('/^sang(?:\s|$)/', $plain)) {
            $next['period'] = 'morning';
        } elseif ($this->hasPhrase($plain, 'buoi toi') ||
            $this->hasPhrase($plain, 'toi nay') ||
            $this->hasPhrase($plain, 'toi mai') ||
            $this->hasPhrase($plain, 'chieu toi') ||
            (($next['earliest_time'] ?? '00:00') >= '17:00' &&
                ($this->hasPhrase($plain, 'chieu') || $this->hasPhrase($plain, 'toi')))) {
            $next['period'] = 'evening';
        } elseif ($this->hasPhrase($plain, 'buoi chieu') || $this->hasPhrase($plain, 'chieu')) {
            $next['period'] = 'afternoon';
        } elseif ($this->hasPhrase($plain, 'sau gio lam') || $this->hasPhrase($plain, 'tan ca')) {
            $next['period'] = 'evening';
            $next['earliest_time'] ??= '17:00';
        }

        if (preg_match('/(?:duoi|toi da|khong qua)\s*([0-9][0-9\.,]*)\s*(k|nghin|000)?/', $plain, $match)) {
            $amount = (int) preg_replace('/[^0-9]/', '', $match[1]);
            $usesThousands = in_array($match[2] ?? '', ['k', 'nghin'], true) || $amount < 1000;
            $amount = $usesThousands ? $amount * 1000 : $amount;
            $next['max_price'] = max(1000, min(10000000, $amount));
        }

        return $next;
    }

    private function district(string $plain): ?string
    {
        if (preg_match('/\b(?:quan|q)\.?\s*0?([1-9]|1[0-2])\b/', $plain, $match)) {
            return 'quan '.$match[1];
        }

        $names = [
            'go vap', 'binh thanh', 'phu nhuan', 'tan binh', 'tan phu',
            'binh tan', 'thu duc', 'binh chanh', 'hoc mon', 'cu chi',
            'nha be', 'can gio',
        ];

        foreach ($names as $name) {
            if ($this->hasPhrase($plain, $name)) {
                return $name;
            }
        }

        return null;
    }

    private function applyInterpretation(array $context, ?array $interpretation): array
    {
        if (! $interpretation) {
            return $context;
        }

        foreach (['date', 'duration', 'period', 'earliest_time', 'max_price'] as $key) {
            if (($interpretation[$key] ?? null) !== null) {
                $context[$key] = $interpretation[$key];
            }
        }

        return $context;
    }

    private function localIntent(string $plain, string $message): ?string
    {
        $hasBookingSignal = $this->hasBookingSignal($plain, $message);

        if (! $hasBookingSignal &&
            ($this->hasPhrase($plain, 'cam on') ||
                $this->hasPhrase($plain, 'thank you') ||
                $this->hasPhrase($plain, 'tam biet') ||
                preg_match('/^(ok|oke|okay)(?:\s|$)/', $plain))) {
            return 'smalltalk';
        }

        if (! $hasBookingSignal &&
            preg_match('/^(xin chao|chao|hello|hi|alo)(?:\s|$)/', $plain)) {
            return 'greeting';
        }

        if (! $hasBookingSignal &&
            ($this->hasPhrase($plain, 'ban lam duoc gi') ||
                $this->hasPhrase($plain, 'tro giup') ||
                $this->hasPhrase($plain, 'huong dan chatbot'))) {
            return 'help';
        }

        if ($this->hasPhrase($plain, 'thanh toan') ||
            $this->hasPhrase($plain, 'chuyen khoan') ||
            $this->hasPhrase($plain, 'vietqr') ||
            $this->hasPhrase($plain, 'ma qr')) {
            return 'payment_help';
        }

        if ($this->hasPhrase($plain, 'dang nhap') ||
            $this->hasPhrase($plain, 'dang ky') ||
            $this->hasPhrase($plain, 'quen mat khau') ||
            $this->hasPhrase($plain, 'ma otp') ||
            $this->hasPhrase($plain, 'tai khoan') ||
            $this->hasPhrase($plain, 'email')) {
            return 'account_help';
        }

        if ($this->hasPhrase($plain, 'cach dat san') ||
            $this->hasPhrase($plain, 'dat san nhu the nao') ||
            $this->hasPhrase($plain, 'lam sao dat san') ||
            $this->hasPhrase($plain, 'dat san o dau') ||
            $this->hasPhrase($plain, 'xem lich cua toi') ||
            $this->hasPhrase($plain, 'huy lich')) {
            return 'booking_help';
        }

        if ($this->hasPhrase($plain, 'gia san') ||
            $this->hasPhrase($plain, 'bang gia') ||
            $this->hasPhrase($plain, 'bao nhieu tien') ||
            $this->hasPhrase($plain, 'san nao re') ||
            $this->hasPhrase($plain, 're nhat') ||
            $this->hasPhrase($plain, 'gia mem')) {
            if (! $hasBookingSignal) {
                return 'price_info';
            }
        }

        if ($this->hasPhrase($plain, 'thong tin san') ||
            $this->hasPhrase($plain, 'dia chi san') ||
            $this->hasPhrase($plain, 'tien ich san') ||
            $this->hasPhrase($plain, 'san co gi') ||
            $this->hasPhrase($plain, 'may lanh') ||
            $this->hasPhrase($plain, 'cho de xe') ||
            $this->hasPhrase($plain, 'mo cua may gio')) {
            return 'court_info';
        }

        if ($this->hasPhrase($plain, 'thoi tiet') ||
            $this->hasPhrase($plain, 'troi mua') ||
            $this->hasPhrase($plain, 'nang nong') ||
            $this->hasPhrase($plain, 'du bao') ||
            $this->hasUnicodeWord(Str::lower($message), 'mưa') ||
            $this->hasUnicodeWord(Str::lower($message), 'nắng')) {
            return 'weather';
        }

        if ($hasBookingSignal) {
            return 'find_slots';
        }

        return 'unsupported';
    }

    private function informationResponse(
        ?string $intent,
        string $plain,
        array $context,
        ?string $courtReference
    ): ?array {
        $message = match ($intent) {
            'greeting' => 'Chào bạn! Bạn cứ hỏi tự nhiên nhé. Mình có thể tìm lịch trống, so sánh giá sân, gợi ý giờ theo thời tiết và hướng dẫn đặt hoặc thanh toán.',
            'smalltalk' => 'Không có gì nhé! Khi cần, bạn cứ nói ngày, khoảng giờ hoặc ngân sách theo cách tự nhiên; mình sẽ kiểm tra lịch sân giúp bạn.',
            'help' => 'Bạn có thể nói tự nhiên như “cuối tuần này tôi rảnh sau 6 giờ, tìm sân rẻ chơi 2 tiếng” hoặc hỏi về giá, thời tiết, cách đặt sân và chuyển khoản.',
            'payment_help' => 'Bạn có thể thanh toán tại sân hoặc chọn chuyển khoản ACB bằng mã VietQR. Với chuyển khoản, hệ thống giữ chỗ 15 phút; hãy chuyển đúng số tiền và nội dung, bấm “Tôi đã chuyển khoản”, rồi chờ admin kiểm tra và xác nhận.',
            'booking_help' => 'Bạn chọn sân, ngày, thời lượng và một khung giờ còn trống, sau đó đăng nhập để xác nhận. Lịch chuyển khoản chỉ được xác nhận sau khi admin kiểm tra; bạn theo dõi trạng thái ở “Lịch của tôi”.',
            'account_help' => 'Bạn đăng nhập bằng email đã đăng ký. Nếu quên mật khẩu, chọn “Quên mật khẩu”, nhập đúng Gmail và dùng mã OTP được gửi về hộp thư; nhớ kiểm tra cả Spam nếu chưa thấy.',
            'price_info' => $this->priceMessage($context, $courtReference ?: $plain),
            'court_info' => $this->courtInfoMessage($context, $courtReference, $plain),
            'unsupported' => 'Mình đang hỗ trợ các câu hỏi về sân cầu lông, lịch trống, giá, thời tiết, tài khoản và thanh toán. Bạn thử hỏi mình một nội dung trong các mục đó nhé.',
            default => null,
        };

        if ($message === null) {
            return null;
        }

        return [
            'message' => $message,
            'intent' => $intent,
        ];
    }

    private function priceMessage(array $context, ?string $courtReference): string
    {
        $court = $this->courtForInformation($context, $courtReference);

        if ($court) {
            return sprintf(
                '%s - %s hiện có giá %sđ/giờ. Giá cuối cùng sẽ được tính theo thời lượng bạn chọn.',
                $court->code,
                $court->name,
                number_format((int) $court->price, 0, ',', '.')
            );
        }

        $prices = Court::query()->pluck('price')->map(fn ($price): int => (int) $price);

        if ($prices->isEmpty()) {
            return 'Hiện hệ thống chưa có sân để hiển thị giá.';
        }

        $minimum = number_format($prices->min(), 0, ',', '.');
        $maximum = number_format($prices->max(), 0, ',', '.');

        if ($minimum === $maximum) {
            return "Giá sân hiện tại là {$minimum}đ/giờ. Bạn cho mình ngày và thời lượng để tìm lịch phù hợp nhé.";
        }

        return "Giá sân hiện tại từ {$minimum}đ đến {$maximum}đ/giờ tùy sân. Bạn cho mình ngày và thời lượng để tìm lựa chọn phù hợp nhé.";
    }

    private function courtInfoMessage(
        array $context,
        ?string $courtReference,
        string $plain
    ): string {
        $court = $this->courtForInformation($context, $courtReference ?: $plain);

        if ($court) {
            return sprintf(
                '%s - %s ở %s, mở cửa %s–%s, giá %sđ/giờ và trạng thái hiện tại là %s.',
                $court->code,
                $court->name,
                $court->area,
                substr((string) $court->opening_time, 0, 5),
                substr((string) $court->closing_time, 0, 5),
                number_format((int) $court->price, 0, ',', '.'),
                $court->status
            );
        }

        $courts = Court::query()->orderBy('code')->limit(5)->get(['code', 'name', 'area']);

        if ($courts->isEmpty()) {
            return 'Hiện hệ thống chưa có thông tin sân.';
        }

        $summary = $courts
            ->map(fn (Court $item): string => "{$item->code} - {$item->name} ({$item->area})")
            ->implode('; ');

        return 'Các sân hiện có: '.$summary.'. Bạn nói mã sân nếu muốn xem chi tiết.';
    }

    private function courtForInformation(array $context, ?string $reference): ?Court
    {
        $plain = $this->plain((string) $reference);

        if ($plain !== '') {
            $courts = Court::query()->get();
            $mentioned = $courts->first(function (Court $court) use ($plain): bool {
                $code = $this->plain((string) $court->code);
                $name = $this->plain((string) $court->name);

                return ($code !== '' && $this->hasPhrase($plain, $code)) ||
                    (strlen($name) >= 3 && $this->hasPhrase($plain, $name));
            });

            if ($mentioned) {
                return $mentioned;
            }
        }

        return ($context['court_id'] ?? null)
            ? Court::query()->find((int) $context['court_id'])
            : null;
    }

    private function trustedCourtReference(
        mixed $reference,
        string $message,
        array $history
    ): ?string {
        if (! is_string($reference) || trim($reference) === '') {
            return null;
        }

        $userHistory = collect($history)
            ->filter(fn (array $item): bool => ($item['role'] ?? null) === 'user')
            ->pluck('content')
            ->implode(' ');
        $evidence = $this->plain($message.' '.$userHistory);
        $plainReference = $this->plain($reference);

        return $plainReference !== '' && $this->hasPhrase($evidence, $plainReference)
            ? trim($reference)
            : null;
    }

    private function response(
        string $message,
        string $intent,
        array $context,
        array $suggestions = [],
        ?array $weather = null,
        string $mode = 'guided',
        array $meta = []
    ): array {
        return compact('message', 'intent', 'context', 'suggestions', 'weather') + [
            'mode' => $mode,
            'meta' => $meta,
        ];
    }

    private function inPeriod(string $time, string $period): bool
    {
        $hour = (int) substr($time, 0, 2);

        return match ($period) {
            'morning' => $hour < 12,
            'afternoon' => $hour >= 12 && $hour < 17,
            'evening' => $hour >= 17,
            default => true,
        };
    }

    private function plain(string $value): string
    {
        $plain = preg_replace('/[^a-z0-9\s\/\-.]/', ' ', Str::lower(Str::ascii($value))) ?? '';

        return trim(preg_replace('/\s+/', ' ', $plain) ?? '');
    }

    private function hasPhrase(string $plain, string $phrase): bool
    {
        return preg_match(
            '/(?<![a-z0-9])'.preg_quote($phrase, '/').'(?![a-z0-9])/',
            $plain
        ) === 1;
    }

    private function hasBookingSignal(string $plain, string $message): bool
    {
        if ($this->hasUnicodeWord(Str::lower($message), 'mai')) {
            return true;
        }

        foreach ([
            'tim san',
            'dat san',
            'lich trong',
            'gio trong',
            'con san',
            'goi y',
            'lua chon',
            'choi cau long',
            'danh cau',
            'danh san',
            'muon choi',
            'tinh choi',
            'ranh',
            'tim lai',
            'doi san',
            'san khac',
            're hon',
            'ngay mai',
            'ngay kia',
            'hom nay',
            'toi nay',
            'cuoi tuan',
            'gio nao cung duoc',
            'ngay khac',
            'khong gioi han gia',
            'bo gioi han gia',
            'bat ky gio nao',
            'san nao cung duoc',
            'xoa dieu kien',
            'tim lai tu dau',
        ] as $phrase) {
            if ($this->hasPhrase($plain, $phrase)) {
                return true;
            }
        }

        return preg_match('/\b(?:tim|kiem|goi y)\b.{0,30}\bsan\b/', $plain) === 1 ||
            preg_match('/\b\d{1,2}\s*(?:gio|h|:\d\d)\b/', $message) === 1 ||
            preg_match('/\b(?:thu\s*(?:2|3|4|5|6|7)|chu nhat)\b/', $plain) === 1 ||
            preg_match('/\b[1-3]\s*(?:gio|tieng|h)\b/', $plain) === 1 ||
            preg_match('/\b\d{1,2}[\/\-]\d{1,2}(?:[\/\-]\d{4})?\b/', $plain) === 1;
    }

    private function weekdayIn(string $plain): ?int
    {
        $weekdays = [
            1 => ['thu hai', 'thu 2'],
            2 => ['thu ba', 'thu 3'],
            3 => ['thu tu', 'thu 4'],
            4 => ['thu nam', 'thu 5'],
            5 => ['thu sau', 'thu 6'],
            6 => ['thu bay', 'thu 7'],
            7 => ['chu nhat'],
        ];

        foreach ($weekdays as $weekday => $phrases) {
            foreach ($phrases as $phrase) {
                if ($this->hasPhrase($plain, $phrase)) {
                    return $weekday;
                }
            }
        }

        return null;
    }

    private function hasUnicodeWord(string $value, string $word): bool
    {
        return preg_match(
            '/(?<![\p{L}\p{N}])'.preg_quote($word, '/').'(?![\p{L}\p{N}])/iu',
            $value
        ) === 1;
    }

    private function removeMissingCourtContext(array $context): array
    {
        $ids = collect([
            $context['court_id'] ?? null,
            $context['last_court_id'] ?? null,
        ])->filter()->unique()->values();

        if ($ids->isEmpty()) {
            return $context;
        }

        $existingIds = Court::query()
            ->whereKey($ids->all())
            ->pluck('id')
            ->map(fn ($id): int => (int) $id)
            ->all();

        foreach (['court_id', 'last_court_id'] as $key) {
            if (($context[$key] ?? null) && ! in_array((int) $context[$key], $existingIds, true)) {
                $context[$key] = null;
            }
        }

        return $context;
    }
}
