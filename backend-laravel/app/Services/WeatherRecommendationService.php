<?php

namespace App\Services;

use App\Models\Court;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class WeatherRecommendationService
{
    private const FORECAST_DAYS = 16;

    public function recommend(Court $court, string $date, int $duration, array $availableTimes = []): array
    {
        $timezone = (string) config('services.open_meteo.timezone', 'Asia/Ho_Chi_Minh');
        $base = $this->metadata($court);
        $targetDate = Carbon::createFromFormat('Y-m-d', $date, $timezone)->startOfDay();
        $today = Carbon::today($timezone);

        if ($today->diffInDays($targetDate, false) >= self::FORECAST_DAYS) {
            return $base + $this->emptyResult(
                'forecast_pending',
                'Chưa có dự báo cho ngày này',
                'Dự báo theo giờ hiện chỉ có trong 16 ngày tới. Bạn có thể chọn lịch trước và kiểm tra lại gần ngày chơi.'
            );
        }

        if ($court->latitude === null || $court->longitude === null) {
            return $base + $this->emptyResult(
                'location_required',
                'Chưa xác định vị trí dự báo',
                'Sân này chưa được quản trị viên nhập tọa độ chính xác nên hệ thống không hiển thị thời tiết để tránh gợi ý sai địa điểm.'
            );
        }

        if ($availableTimes === []) {
            return $base + $this->emptyResult(
                'no_available_slots',
                'Chưa có khung giờ để so sánh',
                'Không còn khung giờ liên tiếp phù hợp với thời lượng đã chọn. Hãy thử đổi ngày, thời lượng hoặc sân.'
            );
        }

        try {
            $forecastResult = $this->forecast(
                (float) $court->latitude,
                (float) $court->longitude,
                $date,
                $timezone
            );
        } catch (Throwable $error) {
            Log::warning('Không tải được dự báo thời tiết.', [
                'court_id' => $court->id,
                'date' => $date,
                'error' => $error->getMessage(),
            ]);

            return $base + $this->emptyResult(
                'temporarily_unavailable',
                'Chưa tải được thời tiết',
                'Bạn vẫn có thể xem giờ trống và đặt sân bình thường. Hãy thử cập nhật dự báo lại sau.'
            );
        }

        $hourly = $this->hourlyRows($forecastResult['forecast']);
        $allSuggestions = [];

        foreach (array_values(array_unique($availableTimes)) as $startTime) {
            $suggestion = $this->scoreTime(
                $hourly,
                $date,
                (string) $startTime,
                $duration,
                $timezone
            );

            if ($suggestion !== null) {
                $allSuggestions[] = $suggestion;
            }
        }

        usort($allSuggestions, function (array $left, array $right): int {
            if ($left['risky'] !== $right['risky']) {
                return $left['risky'] <=> $right['risky'];
            }

            return $right['score'] <=> $left['score'];
        });

        $riskyCount = count(array_filter($allSuggestions, fn (array $item) => $item['risky']));
        $assessment = [
            'total_windows' => count($allSuggestions),
            'risky_windows' => $riskyCount,
            'favorable_windows' => count($allSuggestions) - $riskyCount,
            'all_risky' => $allSuggestions !== [] && $riskyCount === count($allSuggestions),
        ];
        $base['fetched_at'] = $forecastResult['fetched_at'];

        if ($allSuggestions === []) {
            return $base + [
                'status' => 'no_forecast_slots',
                'headline' => 'Chưa đủ dữ liệu để gợi ý',
                'message' => 'Dự báo theo giờ chưa bao phủ các khung sân đang trống. Bạn vẫn có thể chọn giờ trực tiếp.',
                'suggestions' => [],
                'assessment' => $assessment,
            ];
        }

        $suggestions = array_slice($allSuggestions, 0, 3);
        $best = $suggestions[0];
        $dateLabel = $targetDate->isSameDay($today) ? 'hôm nay' : 'ngày '.$targetDate->format('d/m');

        if ($assessment['all_risky']) {
            $status = 'adverse_weather';
            $headline = 'Các giờ còn trống đều có rủi ro thời tiết';
            $message = "Dự báo {$dateLabel} chưa có khung giờ thật sự thuận lợi. Nếu vẫn chơi, hãy xem kỹ mưa, dông hoặc nhiệt độ ở từng gợi ý.";
        } elseif ($best['apparent_temperature'] >= 35) {
            $status = 'hot_weather';
            $headline = 'Khung giờ phù hợp nhất vẫn khá nóng';
            $message = "Trong các giờ đang trống {$dateLabel}, khung {$best['start_time']} – {$best['end_time']} phù hợp hơn nhưng bạn nên chuẩn bị nước uống.";
        } else {
            $status = 'good_weather';
            $headline = 'Có khung giờ thời tiết tương đối thuận lợi';
            $message = "Trong các giờ đang trống {$dateLabel}, bạn có thể cân nhắc {$best['start_time']} – {$best['end_time']}.";
        }

        return $base + [
            'status' => $status,
            'headline' => $headline,
            'message' => $message,
            'suggestions' => $suggestions,
            'assessment' => $assessment,
        ];
    }

    private function metadata(Court $court): array
    {
        $hasCoordinates = $court->latitude !== null && $court->longitude !== null;

        return [
            'location' => trim((string) $court->area) ?: null,
            'coordinates' => $hasCoordinates ? [
                'latitude' => (float) $court->latitude,
                'longitude' => (float) $court->longitude,
            ] : null,
            'source' => 'Open-Meteo',
            'source_url' => 'https://open-meteo.com/en/docs',
            'fetched_at' => null,
            'disclaimer' => 'Dự báo được tính theo ô lưới thời tiết gần tọa độ sân và có thể khác điều kiện thực tế tại sân.',
        ];
    }

    private function emptyResult(string $status, string $headline, string $message): array
    {
        return [
            'status' => $status,
            'headline' => $headline,
            'message' => $message,
            'suggestions' => [],
            'assessment' => [
                'total_windows' => 0,
                'risky_windows' => 0,
                'favorable_windows' => 0,
                'all_risky' => false,
            ],
        ];
    }

    private function forecast(float $latitude, float $longitude, string $date, string $timezone): array
    {
        $cacheKey = sprintf(
            'weather:v2:%s:%s:%s',
            round($latitude, 4),
            round($longitude, 4),
            $date
        );

        return Cache::remember($cacheKey, now()->addMinutes(20), function () use (
            $latitude,
            $longitude,
            $date,
            $timezone
        ): array {
            $forecast = Http::acceptJson()
                ->timeout((int) config('services.open_meteo.timeout', 8))
                ->retry(2, 200)
                ->get((string) config('services.open_meteo.forecast_endpoint'), [
                    'latitude' => $latitude,
                    'longitude' => $longitude,
                    'hourly' => 'temperature_2m,apparent_temperature,precipitation_probability,weather_code',
                    'timezone' => $timezone,
                    'start_date' => $date,
                    'end_date' => $date,
                ])
                ->throw()
                ->json();

            return [
                'forecast' => $forecast,
                'fetched_at' => now($timezone)->toIso8601String(),
            ];
        });
    }

    private function hourlyRows(array $forecast): array
    {
        $hourly = $forecast['hourly'] ?? [];
        $rows = [];

        foreach (($hourly['time'] ?? []) as $index => $time) {
            if (
                ! isset($hourly['temperature_2m'][$index]) ||
                ! isset($hourly['apparent_temperature'][$index]) ||
                ! isset($hourly['precipitation_probability'][$index]) ||
                ! isset($hourly['weather_code'][$index])
            ) {
                continue;
            }

            $rows[(string) $time] = [
                'temperature' => (float) $hourly['temperature_2m'][$index],
                'apparent_temperature' => (float) $hourly['apparent_temperature'][$index],
                'rain_probability' => (int) $hourly['precipitation_probability'][$index],
                'weather_code' => (int) $hourly['weather_code'][$index],
            ];
        }

        return $rows;
    }

    private function scoreTime(
        array $hourly,
        string $date,
        string $startTime,
        int $duration,
        string $timezone
    ): ?array {
        if (preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $startTime) !== 1) {
            return null;
        }

        $start = Carbon::createFromFormat('Y-m-d H:i', "{$date} {$startTime}", $timezone);
        $end = $start->copy()->addHours($duration);
        $forecastHour = $start->copy()->startOfHour();
        $rows = [];

        while ($forecastHour->lt($end)) {
            $key = $forecastHour->format('Y-m-d\TH:00');

            if (! isset($hourly[$key])) {
                return null;
            }

            $rows[] = $hourly[$key];
            $forecastHour->addHour();
        }

        $rainProbability = max(array_column($rows, 'rain_probability'));
        $temperature = round(array_sum(array_column($rows, 'temperature')) / count($rows), 1);
        $apparentTemperature = round(array_sum(array_column($rows, 'apparent_temperature')) / count($rows), 1);
        $worstCode = 0;
        $weatherPenalty = 0;

        foreach ($rows as $row) {
            $penalty = $this->weatherPenalty($row['weather_code']);

            if ($penalty > $weatherPenalty) {
                $weatherPenalty = $penalty;
                $worstCode = $row['weather_code'];
            }
        }

        $riskReasons = [];

        if ($rainProbability >= 50) {
            $riskReasons[] = "Khả năng mưa {$rainProbability}%";
        }

        if ($weatherPenalty >= 28) {
            $riskReasons[] = $this->weatherDescription($worstCode, $rainProbability);
        }

        if ($apparentTemperature >= 37) {
            $riskReasons[] = "Cảm giác như {$apparentTemperature}°C";
        }

        $heatPenalty = $apparentTemperature > 33 ? 8 + (($apparentTemperature - 33) * 4) : 0;
        $timeBonus = in_array((int) $start->format('G'), [6, 7, 8, 17, 18, 19, 20], true) ? 4 : 0;
        $score = (int) round(max(
            0,
            min(100, 100 - ($rainProbability * 0.65) - $weatherPenalty - $heatPenalty + $timeBonus)
        ));

        return [
            'start_time' => $start->format('H:i'),
            'end_time' => $start->copy()->addHours($duration)->format('H:i'),
            'temperature' => $temperature,
            'apparent_temperature' => $apparentTemperature,
            'rain_probability' => $rainProbability,
            'weather_code' => $worstCode,
            'weather_penalty' => $weatherPenalty,
            'condition' => $this->weatherDescription($worstCode, $rainProbability),
            'score' => $score,
            'risky' => $riskReasons !== [],
            'risk_reasons' => array_values(array_unique($riskReasons)),
        ];
    }

    private function weatherPenalty(int $code): int
    {
        return match (true) {
            $code === 0 => 0,
            in_array($code, [1, 2, 3], true) => 3,
            in_array($code, [45, 48], true) => 10,
            in_array($code, [51, 53, 55, 56, 57], true) => 18,
            in_array($code, [61, 63, 66, 80, 81], true) => 28,
            in_array($code, [65, 67, 82], true) => 42,
            $code >= 95 => 55,
            default => 24,
        };
    }

    private function weatherDescription(int $code, int $rainProbability): string
    {
        if ($code >= 95) {
            return 'Có thể có dông';
        }

        if (in_array($code, [61, 63, 65, 66, 67, 80, 81, 82], true) || $rainProbability >= 50) {
            return 'Có khả năng mưa';
        }

        if (in_array($code, [51, 53, 55, 56, 57], true)) {
            return 'Có thể mưa phùn';
        }

        if (in_array($code, [45, 48], true)) {
            return 'Có sương mù';
        }

        return $code === 0 ? 'Trời quang' : 'Ít mây';
    }
}
