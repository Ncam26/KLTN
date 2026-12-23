<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\BookingHistory;
use App\Models\Court;
use App\Models\Notification;
use App\Models\Promotion;
use App\Services\BookingBankTransferService;
use App\Services\BookingLifecycleService;
use App\Services\BookingScheduleService;
use App\Services\CourtAvailabilityService;
use App\Services\TransactionalMailService;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\HttpException;

class BookingController extends Controller
{
    public function __construct(
        private readonly BookingLifecycleService $lifecycle,
        private readonly BookingScheduleService $schedule,
        private readonly BookingBankTransferService $bankTransfer,
    ) {}

    public function availableTimes(
        Request $request,
        CourtAvailabilityService $availability
    ) {
        $this->bankTransfer->expireOldBankTransfers();

        $data = $request->validate([
            'court_id' => 'required|exists:courts,id',
            'date' => [
                'required',
                'date',
                'after_or_equal:today',
                'before_or_equal:'.now()->addDays(30)->format('Y-m-d'),
            ],
        ]);
        $court = Court::findOrFail($data['court_id']);

        return response()->json([
            'court_id' => $court->id,
            'date' => $data['date'],
            'opening_time' => substr((string) ($court->opening_time ?: '06:00'), 0, 5),
            'closing_time' => substr((string) ($court->closing_time ?: '22:00'), 0, 5),
            'slots' => collect($availability->slots($court, $data['date']))->map(
                fn ($slot) => $slot + ['price' => $this->schedule->calculatePrice(
                    $court, $slot['start_time'], $slot['end_time'], $data['date']
                )]
            ),
        ]);
    }

    public function store(Request $request)
    {
        $isPreview = $request->routeIs('bookings.preview');
        if (! $isPreview) {
            $this->bankTransfer->expireOldBankTransfers();
        }

        $data = $request->validate([
            'court_id' => 'required|exists:courts,id',
            'booking_date' => [
                'required',
                'date',
                'after_or_equal:today',
                'before_or_equal:'.now()
                    ->addDays(30)
                    ->format('Y-m-d'),
            ],
            'start_time' => 'required|date_format:H:i',
            'end_time' => [
                'required',
                'date_format:H:i',
                'after:start_time',
            ],
            'note' => 'nullable|string|max:255',
            'booking_type' => 'nullable|in:single,monthly',
            'promotion_code' => 'nullable|string|max:40',
            'weekdays' => 'required_if:booking_type,monthly|array|min:1|max:7',
            'weekdays.*' => 'integer|between:0,6|distinct',
            'weekly_slots' => 'prohibited_unless:booking_type,monthly|array|list|min:1|max:7',
            'weekly_slots.*' => 'array:day,start_time,end_time',
            'weekly_slots.*.day' => 'required|integer|between:0,6|distinct',
            'weekly_slots.*.start_time' => 'required|date_format:H:i',
            'weekly_slots.*.end_time' => 'required|date_format:H:i',
            'quoted_total' => 'nullable|integer|min:0',
            'payment_method' => [
                'nullable',
                Rule::in([
                    'pay_at_court',
                    'bank_transfer',
                ]),
            ],
        ]);

        $paymentMethod =
            $data['payment_method'] ??
            'pay_at_court';

        $dates = [$data['booking_date']];
        $weekly = collect($data['weekly_slots'] ?? [])->keyBy('day');
        $seriesId = null;
        if (($data['booking_type'] ?? 'single') === 'monthly') {
            $seriesId = (string) Str::uuid();
            $days = array_map('intval', $data['weekdays']);
            abort_if(
                isset($data['weekly_slots']) && ($weekly->count() !== count($days) || array_diff($days, $weekly->keys()->all())),
                422,
                'Mỗi thứ đã chọn phải có đúng một khung giờ.'
            );
            $dates = [];
            $start = Carbon::parse($data['booking_date'])->startOfDay();
            $end = $start->copy()->addMonthNoOverflow();
            for ($day = $start->copy(); $day->lt($end); $day->addDay()) {
                if (in_array($day->dayOfWeek, $days, true)) {
                    $dates[] = $day->format('Y-m-d');
                }
            }
            abort_if(empty($dates), 422, 'Lịch tháng không có buổi chơi phù hợp.');
        }

        if (
            $paymentMethod === 'bank_transfer' &&
            ! $this->bankTransfer->bankTransferConfigured()
        ) {
            abort(
                503,
                'Chưa cấu hình số tài khoản và tên chủ tài khoản ACB.'
            );
        }

        $booking = DB::transaction(function () use (
            $request,
            $data,
            $paymentMethod,
            $dates,
            $weekly,
            $seriesId,
            $isPreview
        ) {
            $court = Court::where(
                'id',
                $data['court_id']
            )
                ->lockForUpdate()
                ->firstOrFail();

            $created = new Collection;
            foreach ($dates as $date) {
                $slot = $weekly->get(Carbon::parse($date)->dayOfWeek, $data);
                try {
                    $this->schedule->checkCourtAndTime(
                        $court,
                        $date,
                        $slot['start_time'],
                        $slot['end_time']
                    );
                } catch (HttpException $error) {
                    abort($error->getStatusCode(), 'Buổi '.$date.': '.$error->getMessage().' Chưa tạo lịch; hãy điều chỉnh ngày/giờ.');
                }

                $totalPrice = $this->schedule->calculatePrice(
                    $court,
                    $slot['start_time'],
                    $slot['end_time'],
                    $date
                );

                $discount = 0;
                $promotion = null;
                if (! empty($data['promotion_code'])) {
                    $promotion = Promotion::where('code', strtoupper(trim($data['promotion_code'])))
                        ->where('active', true)->whereDate('starts_on', '<=', today())->whereDate('ends_on', '>=', today())
                        ->lockForUpdate()->first();
                    abort_unless($promotion && $totalPrice >= $promotion->min_amount, 422, 'Mã khuyến mãi không hợp lệ, đã hết hạn hoặc chưa đủ tiền tối thiểu mỗi buổi.');
                    $discount = (int) round($totalPrice * $promotion->percent / 100);
                }
                $booking = new Booking([
                    'user_id' => $request->user()->id,
                    'court_id' => $court->id,
                    'booking_date' => $date,
                    'series_id' => $seriesId,
                    'booking_type' => $seriesId ? 'monthly' : 'single',
                    'start_time' => $slot['start_time'],
                    'end_time' => $slot['end_time'],
                    'total_price' => $totalPrice - $discount,
                    'discount_amount' => $discount,
                    'promotion_code' => $promotion?->code,
                    'status' => 'pending',
                    'payment_status' => 'unpaid',
                    'payment_method' => $paymentMethod,
                    'payment_expires_at' => null,
                    'note' => $data['note'] ?? null,
                ]);
                if (! $isPreview) {
                    $booking->save();
                }

                $notificationMessage = 'Yêu cầu đang chờ admin duyệt, chưa giữ sân. Chỉ thanh toán sau khi được duyệt.';

                if (! $isPreview) {
                    Notification::create([
                        'user_id' => $request->user()->id,
                        'booking_id' => $booking->id,
                        'title' => 'Đã tiếp nhận yêu cầu đặt sân',
                        'message' => $notificationMessage,
                        'send_at' => now(),
                    ]);
                }
                $created->push($booking);
            }

            abort_if(
                isset($data['quoted_total']) && (int) $data['quoted_total'] !== (int) $created->sum('total_price'),
                409,
                'Giá đã thay đổi. Vui lòng tải lại và xem lại tổng tiền.'
            );

            return $created;
        });

        $response = [
            'message' => $isPreview ? 'Đã kiểm tra lịch và tính giá. Chưa gửi yêu cầu, chưa giữ sân.' : 'Đã gửi yêu cầu. Chưa giữ sân; vui lòng chờ admin duyệt.',
            'booking' => $booking->first()->load('court'),
            'bookings' => $booking->load('court'),
            'session_count' => $booking->count(),
            'total_price' => $booking->sum('total_price'),
        ];

        return response()->json($response, $isPreview ? 200 : 201);
    }

    public function myBookings(Request $request)
    {
        $this->bankTransfer->expireOldBankTransfers();

        $bookings = Booking::with(
            'court:id,name,area', 'histories.admin:id,name'
        )
            ->where(
                'user_id',
                $request->user()->id
            )
            ->orderByDesc('booking_date')
            ->orderByDesc('start_time')
            ->get();

        $bookings->each(function ($booking) {
            if ($booking->status === 'confirmed' && $booking->payment_method === 'bank_transfer' && $booking->payment_status !== 'paid' && $this->bankTransfer->bankTransferConfigured()) {
                $booking->setAttribute('bank_transfer', $this->bankTransfer->bankTransferData($booking));
            }
        });

        return response()->json($bookings);
    }

    public function cancel(
        Request $request,
        Booking $booking
    ) {
        return DB::transaction(function () use ($request, $booking) {
            Court::whereKey($booking->court_id)->lockForUpdate()->firstOrFail();
            $locked = Booking::whereKey($booking->id)->lockForUpdate()->firstOrFail();
            abort_if($locked->court_id !== $booking->court_id, 409, 'Lịch vừa thay đổi. Vui lòng tải lại.');

            return $this->cancelOwnedBooking($request, $locked);
        });
    }

    private function cancelOwnedBooking(Request $request, Booking $booking)
    {
        if (
            $booking->user_id !==
            $request->user()->id
        ) {
            return response()->json([
                'message' => 'Bạn không thể hủy lịch này.',
            ], 403);
        }

        if (! in_array($booking->status, [
            'pending',
            'confirmed',
        ])) {
            return response()->json([
                'message' => 'Phiếu này không thể hủy.',
            ], 422);
        }

        abort_if(now()->gte(\Carbon\Carbon::parse($booking->booking_date->toDateString().' '.$booking->start_time)), 422, 'Đã qua giờ hủy sân.');
        $this->lifecycle->cancelBooking($booking, 'Khách hàng tự hủy');

        return response()->json([
            'message' => 'Hủy lịch thành công.',
        ]);
    }

    public function submitBankTransfer(
        Request $request,
        Booking $booking
    ) {
        return DB::transaction(function () use ($request, $booking) {
            $locked = Booking::whereKey($booking->id)->lockForUpdate()->firstOrFail();

            return $this->submitOwnedTransfer($request, $locked);
        });
    }

    private function submitOwnedTransfer(Request $request, Booking $booking)
    {
        if ($booking->user_id !== $request->user()->id) {
            abort(403, 'Bạn không thể cập nhật phiếu này.');
        }

        if ($booking->payment_method !== 'bank_transfer') {
            abort(422, 'Phiếu này không thanh toán bằng chuyển khoản.');
        }

        if ($booking->status !== 'confirmed') {
            abort(422, 'Chỉ báo chuyển khoản sau khi admin đã duyệt lịch.');
        }

        abort_if($booking->payment_expires_at?->lte(now()), 422, 'Đã hết thời gian chuyển khoản.');
        if ($booking->payment_status === 'paid') {
            abort(422, 'Phiếu này đã được xác nhận thanh toán.');
        }

        $booking->update([
            'payment_status' => 'pending',
            'payment_expires_at' => null,
        ]);

        return response()->json([
            'message' => 'Đã báo chuyển khoản. Vui lòng chờ admin kiểm tra tiền vào.',
            'booking' => $booking->fresh(),
        ]);
    }

    public function index(Request $request)
    {
        $this->bankTransfer->expireOldBankTransfers();

        $bookings = Booking::with([
            'user:id,name,email,phone',
            'court:id,name,price',
        ])
            ->when(
                $request->status,
                function ($query, $status) {
                    $query->where(
                        'status',
                        $status
                    );
                }
            )
            ->orderByDesc('booking_date')
            ->orderByDesc('start_time')
            ->get();

        return response()->json($bookings);
    }

    public function show(Booking $booking)
    {
        return response()->json(
            $booking->load([
                'user:id,name,email,phone',
                'court:id,name,price',
                'histories.admin:id,name',
            ])
        );
    }

    public function process(
        Request $request,
        Booking $booking
    ) {
        $data = $request->validate([
            'action' => [
                'required',
                Rule::in([
                    'confirm',
                    'reschedule',
                    'start',
                    'complete',
                    'cancel',
                    'mark_paid',
                    'reject_transfer',
                ]),
            ],
            'court_id' => 'nullable|exists:courts,id',
            'booking_date' => 'nullable|date|after_or_equal:today',
            'start_time' => 'nullable|date_format:H:i',
            'end_time' => 'nullable|date_format:H:i',
            'reason' => 'nullable|string|max:255',
        ]);

        $updatedBooking = DB::transaction(function () use (
            $request,
            $booking,
            $data
        ) {
            // All approval paths lock courts before bookings to serialize reservations.
            $courtIds = array_unique([$booking->court_id, $data['court_id'] ?? $booking->court_id]);
            sort($courtIds);
            Court::whereIn('id', $courtIds)->orderBy('id')->lockForUpdate()->get();
            $booking = Booking::where(
                'id',
                $booking->id
            )
                ->lockForUpdate()
                ->firstOrFail();

            abort_unless(in_array($booking->court_id, $courtIds), 409, 'Lịch vừa thay đổi. Vui lòng tải lại.');

            $oldData = [
                'court_id' => $booking->court_id,
                'booking_date' => $booking->booking_date
                    ->format('Y-m-d'),
                'start_time' => $booking->start_time,
                'end_time' => $booking->end_time,
                'status' => $booking->status,
            ];

            $action = $data['action'];

            if ($action === 'confirm') {
                if ($booking->series_id) {
                    $sessions = Booking::where('series_id', $booking->series_id)->orderBy('id')->lockForUpdate()->get();
                    abort_if($sessions->contains(fn ($session) => $session->status !== 'pending'), 422,
                        'Lịch tháng đã có buổi được xử lý. Không duyệt một phần; vui lòng kiểm tra lại.');
                    foreach ($sessions as $session) {
                        try {
                            $this->confirmBooking($session);
                        } catch (HttpException $error) {
                            abort($error->getStatusCode(), 'Buổi '.$session->booking_date->format('d/m/Y').': '.$error->getMessage().' Chưa duyệt bất kỳ buổi nào của lịch tháng.');
                        }
                        if ($session->id !== $booking->id) {
                            BookingHistory::create([
                                'booking_id' => $session->id, 'admin_id' => $request->user()->id,
                                'action' => 'confirm', 'old_status' => 'pending', 'new_status' => 'confirmed',
                                'reason' => 'Duyệt toàn bộ lịch tháng '.$booking->series_id,
                            ]);
                        }
                    }
                } else {
                    $this->confirmBooking($booking);
                }
            }

            if ($action === 'reschedule') {
                $this->rescheduleBooking(
                    $booking,
                    $data
                );
            }

            if ($action === 'start') {
                $this->lifecycle->startBooking($booking);
            }

            if ($action === 'complete') {
                $this->lifecycle->completeBooking($booking);
            }

            if ($action === 'cancel') {
                $this->lifecycle->cancelBooking(
                    $booking,
                    $data['reason'] ?? null
                );
            }

            if ($action === 'reject_transfer') {
                abort_unless($booking->status === 'confirmed' && $booking->payment_method === 'bank_transfer'
                    && $booking->payment_status === 'pending' && trim($data['reason'] ?? '') !== '', 422,
                    'Chỉ từ chối khoản đang đối soát và phải nhập lý do.');
                $booking->update(['payment_status' => 'unpaid', 'action_reason' => $data['reason'],
                    'payment_expires_at' => now()->addMinutes(15)]);
            }

            if ($action === 'mark_paid') {
                $this->lifecycle->markBookingPaid($booking);

            }

            $booking->refresh();

            BookingHistory::create([
                'booking_id' => $booking->id,
                'admin_id' => $request->user()->id,
                'action' => $action,
                'reason' => $data['reason'] ?? null,

                'old_court_id' => $oldData['court_id'],
                'new_court_id' => $booking->court_id,

                'old_booking_date' => $oldData['booking_date'],
                'new_booking_date' => $booking->booking_date,

                'old_start_time' => $oldData['start_time'],
                'new_start_time' => $booking->start_time,

                'old_end_time' => $oldData['end_time'],
                'new_end_time' => $booking->end_time,

                'old_status' => $oldData['status'],
                'new_status' => $booking->status,
            ]);

            return $booking;
        });

        $updatedBooking->load([
            'user:id,name,email,phone',
            'court:id,name,price',
        ]);

        $message = 'Đã xử lý phiếu đặt sân.';
        $emailSent = false;

        if (
            in_array($data['action'], ['confirm', 'mark_paid'], true) &&
            $updatedBooking->payment_method === 'bank_transfer' &&
            in_array($updatedBooking->status, ['confirmed', 'in_use', 'completed'], true) &&
            $updatedBooking->payment_status === 'paid'
        ) {
            try {
                app(TransactionalMailService::class)
                    ->sendBookingConfirmation($updatedBooking);

                $emailSent = true;
                $message = 'Đã xác nhận phiếu và gửi email cho khách hàng.';
            } catch (\Throwable $error) {
                Log::error(
                    'Không gửi được email xác nhận đặt sân.',
                    [
                        'booking_id' => $updatedBooking->id,
                        'error' => $error->getMessage(),
                    ]
                );

                $message = 'Đã xác nhận phiếu nhưng chưa gửi được email. Vui lòng kiểm tra cấu hình dịch vụ gửi thư.';
            }
        }

        return response()->json([
            'message' => $message,
            'email_sent' => $emailSent,
            'booking' => $updatedBooking,
        ]);
    }

    private function confirmBooking(Booking $booking)
    {
        if ($booking->status !== 'pending') {
            abort(422, 'Chỉ xác nhận được phiếu đang chờ.');
        }

        $court = Court::where(
            'id',
            $booking->court_id
        )
            ->lockForUpdate()
            ->firstOrFail();

        $this->schedule->checkCourtAndTime(
            $court,
            $booking->booking_date->format('Y-m-d'),
            $booking->start_time,
            $booking->end_time,
            $booking->id
        );

        $booking->update([
            'status' => 'confirmed',
            'action_reason' => null,
            'payment_expires_at' => $booking->payment_method === 'bank_transfer' ? now()->addMinutes(15) : null,
        ]);

        Notification::create([
            'user_id' => $booking->user_id, 'booking_id' => $booking->id,
            'title' => 'Yêu cầu đặt sân đã được duyệt',
            'message' => 'Admin đã duyệt và giữ sân. Trạng thái thanh toán được quản lý riêng.',
            'send_at' => now(),
        ]);
    }

    private function rescheduleBooking(
        Booking $booking,
        array $data
    ) {
        abort_if($booking->series_id, 422, 'Không đổi riêng một buổi trong lịch tháng.');
        abort_if(in_array($booking->payment_status, ['paid', 'pending'], true) || $booking->promotion_code, 422,
            'Phiếu đã thanh toán hoặc có khuyến mãi cần xử lý riêng trước khi thay đổi giá/lịch.');
        if (! in_array($booking->status, [
            'pending',
            'confirmed',
        ])) {
            abort(
                422,
                'Trạng thái hiện tại không được đổi lịch.'
            );
        }

        foreach ([
            'court_id',
            'booking_date',
            'start_time',
            'end_time',
        ] as $field) {
            if (empty($data[$field])) {
                abort(
                    422,
                    'Vui lòng nhập đầy đủ sân, ngày và giờ mới.'
                );
            }
        }

        if (empty($data['reason'])) {
            abort(
                422,
                'Vui lòng nhập lý do đổi lịch.'
            );
        }

        $court = Court::where(
            'id',
            $data['court_id']
        )
            ->lockForUpdate()
            ->firstOrFail();

        $this->schedule->checkCourtAndTime(
            $court,
            $data['booking_date'],
            $data['start_time'],
            $data['end_time'],
            $booking->id
        );

        $booking->update([
            'court_id' => $court->id,
            'booking_date' => $data['booking_date'],
            'start_time' => $data['start_time'],
            'end_time' => $data['end_time'],
            'total_price' => $this->schedule->calculatePrice(
                $court,
                $data['start_time'],
                $data['end_time'],
                $data['booking_date']
            ),
            'action_reason' => $data['reason'],
        ]);
    }
}
