<?php

namespace Tests\Feature;

use App\Models\Court;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class WeatherRecommendationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Cache::flush();

        config([
            'services.open_meteo.forecast_endpoint' => 'https://api.open-meteo.com/v1/forecast',
            'services.open_meteo.timezone' => 'Asia/Ho_Chi_Minh',
        ]);
    }

    public function test_it_recommends_the_best_available_hour(): void
    {
        $date = now('Asia/Ho_Chi_Minh')->addDay()->format('Y-m-d');
        $court = Court::create([
            'name' => 'Sân thời tiết',
            'area' => 'Quận 7, TP.HCM',
            'latitude' => 10.7298,
            'longitude' => 106.7219,
            'price' => 80000,
            'status' => 'Hoạt động',
        ]);

        Http::fake([
            'api.open-meteo.com/*' => Http::response([
                'hourly' => [
                    'time' => [
                        "{$date}T16:00",
                        "{$date}T17:00",
                        "{$date}T18:00",
                    ],
                    'temperature_2m' => [33, 30, 29],
                    'apparent_temperature' => [38, 32, 30],
                    'precipitation_probability' => [90, 35, 10],
                    'weather_code' => [95, 2, 1],
                ],
            ], 200),
        ]);

        $this->getJson('/api/weather/recommendation?'.http_build_query([
            'court_id' => $court->id,
            'date' => $date,
            'duration' => 1,
        ]))
            ->assertOk()
            ->assertJsonPath('suggestions.0.start_time', '18:00')
            ->assertJsonPath('suggestions.0.rain_probability', 10)
            ->assertJsonPath('source', 'Open-Meteo');

        Http::assertSentCount(1);
    }

    public function test_it_does_not_call_weather_api_before_forecast_is_available(): void
    {
        $court = Court::create([
            'name' => 'Sân đặt trước',
            'area' => 'Quận 7, TP.HCM',
            'latitude' => 10.7298,
            'longitude' => 106.7219,
            'price' => 80000,
            'status' => 'Hoạt động',
        ]);

        Http::fake();

        $this->getJson('/api/weather/recommendation?'.http_build_query([
            'court_id' => $court->id,
            'date' => now('Asia/Ho_Chi_Minh')->addDays(20)->format('Y-m-d'),
            'duration' => 1,
        ]))
            ->assertOk()
            ->assertJsonPath('status', 'forecast_pending')
            ->assertJsonCount(0, 'suggestions');

        Http::assertNothingSent();
    }

    public function test_it_does_not_guess_weather_location_when_coordinates_are_missing(): void
    {
        $court = Court::create([
            'name' => 'Sân chưa có tọa độ',
            'area' => 'Một địa chỉ nhập tự do',
            'price' => 80000,
            'status' => 'Hoạt động',
        ]);

        Http::fake();

        $this->getJson('/api/weather/recommendation?'.http_build_query([
            'court_id' => $court->id,
            'date' => now('Asia/Ho_Chi_Minh')->addDay()->format('Y-m-d'),
            'duration' => 1,
        ]))
            ->assertOk()
            ->assertJsonPath('status', 'location_required')
            ->assertJsonPath('coordinates', null)
            ->assertJsonCount(0, 'suggestions');

        Http::assertNothingSent();
    }

    public function test_it_scores_every_forecast_hour_overlapped_by_an_offset_court_slot(): void
    {
        $date = now('Asia/Ho_Chi_Minh')->addDay()->format('Y-m-d');
        $court = Court::create([
            'name' => 'Sân mở giờ lẻ',
            'area' => 'Quận 7, TP.HCM',
            'latitude' => 10.7298,
            'longitude' => 106.7219,
            'price' => 80000,
            'opening_time' => '06:30',
            'closing_time' => '08:30',
            'status' => 'Hoạt động',
        ]);

        Http::fake([
            'api.open-meteo.com/*' => Http::response([
                'hourly' => [
                    'time' => [
                        "{$date}T06:00",
                        "{$date}T07:00",
                        "{$date}T08:00",
                    ],
                    'temperature_2m' => [28, 28, 28],
                    'apparent_temperature' => [29, 29, 29],
                    'precipitation_probability' => [0, 80, 0],
                    'weather_code' => [0, 61, 0],
                ],
            ], 200),
        ]);

        $response = $this->getJson('/api/weather/recommendation?'.http_build_query([
            'court_id' => $court->id,
            'date' => $date,
            'duration' => 1,
        ]))
            ->assertOk();

        $suggestions = collect($response->json('suggestions'));

        $this->assertSame(80, $suggestions->firstWhere('start_time', '06:30')['rain_probability']);
        $this->assertSame(80, $suggestions->firstWhere('start_time', '07:30')['rain_probability']);
    }
}
