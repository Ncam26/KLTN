<?php

namespace Tests\Feature;

use App\Models\Court;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class BookingChatTest extends TestCase
{
    use RefreshDatabase;

    public function test_clock_constraints_are_not_expanded_to_other_hours(): void
    {
        Court::create([
            'code' => 'S01',
            'name' => 'Sân thử',
            'area' => 'Gò Vấp',
            'price' => 70000,
            'opening_time' => '06:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);
        foreach ([
            'từ 8 giờ đến 9 giờ' => ['08:00'],
            '08:00–09:00' => ['08:00'],
            '8 giờ hoặc 9 giờ' => ['08:00', '09:00'],
            '8 giờ tối' => ['20:00'],
            '23 giờ' => [],
            'sau 10 giờ sáng' => ['10:00', '11:00'],
        ] as $hours => $expected) {
            $response = $this->postJson('/api/chat', [
                'message' => "Ngày mai còn sân trống $hours không?",
            ])->assertOk();
            $this->assertSame($expected, array_column($response->json('suggestions'), 'start_time'), $hours);
        }
        $this->postJson('/api/chat', [
            'message' => 'vậy còn 8 giờ 9 giờ thì sao còn sân nào trống',
            'context' => ['date' => today()->addDay()->toDateString()],
        ])->assertJsonPath('intent', 'clarify_time')->assertJsonCount(0, 'suggestions');
    }

    public function test_unrequested_ai_date_is_ignored(): void
    {
        $this->mock(\App\Services\GeminiChatIntentService::class)
            ->shouldReceive('interpret')->andReturn(['interpretation' => [
                'intent' => 'find_slots',
                'date' => today()->toDateString(),
            ]]);
        $this->postJson('/api/chat', ['message' => 'Tôi muốn đặt sân một giờ.'])
            ->assertJsonPath('intent', 'clarify_date')
            ->assertJsonPath('context.date', null)
            ->assertJsonCount(0, 'suggestions');
    }

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.gemini.enabled' => false,
            'services.gemini.api_key' => null,
        ]);
    }

    public function test_district_filter_handles_accents_numbers_and_empty_matches(): void
    {
        foreach (['Quận 10', 'Quận 1', 'Phường 16 Quận Gò Vấp'] as $i => $area) {
            Court::create([
                'code' => 'S0'.($i + 1),
                'name' => 'Sân '.($i + 1),
                'area' => $area,
                'price' => 80000,
                'opening_time' => '18:00',
                'closing_time' => '22:00',
                'status' => 'Hoạt động',
            ]);
        }

        foreach (['Gò Vấp' => 'S03', 'go vap' => 'S03', 'Q.1' => 'S02'] as $area => $code) {
            $response = $this->postJson('/api/chat', [
                'message' => "Tối mai ở $area còn sân nào trống 1 tiếng không?",
            ])->assertOk();

            $this->assertSame([$code], collect($response->json('suggestions'))->pluck('court_code')->unique()->values()->all());
        }

        $this->postJson('/api/chat', [
            'message' => 'Tối mai ở Quận 7 còn sân nào trống?',
        ])->assertJsonCount(0, 'suggestions');
    }

    public function test_chat_recommends_real_bookable_slots_without_creating_a_booking(): void
    {
        Court::create([
            'code' => 'S01',
            'name' => 'Sân tiêu chuẩn',
            'area' => 'Quận 7',
            'price' => 80000,
            'opening_time' => '18:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);
        $cheapCourt = Court::create([
            'code' => 'S02',
            'name' => 'Sân tiết kiệm',
            'area' => 'Quận 7',
            'price' => 50000,
            'opening_time' => '18:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);

        $this->postJson('/api/chat', [
            'message' => 'Gợi ý sân rẻ ngày mai, chơi 2 giờ buổi tối',
            'context' => [
                'duration' => 1,
                'period' => 'any',
            ],
        ])
            ->assertOk()
            ->assertJsonPath('mode', 'guided')
            ->assertJsonPath('intent', 'recommendation')
            ->assertJsonPath('context.date', today()->addDay()->format('Y-m-d'))
            ->assertJsonPath('context.duration', 2)
            ->assertJsonPath('suggestions.0.court_id', $cheapCourt->id)
            ->assertJsonPath('suggestions.0.start_time', '18:00')
            ->assertJsonPath('suggestions.0.total_price', 100000);

        $this->assertDatabaseCount('bookings', 0);
    }

    public function test_chat_asks_for_a_date_instead_of_inventing_one(): void
    {
        $this->postJson('/api/chat', [
            'message' => 'Tìm cho tôi một sân rẻ',
        ])
            ->assertOk()
            ->assertJsonPath('intent', 'clarify_date')
            ->assertJsonCount(0, 'suggestions');
    }

    public function test_maximum_price_is_not_misread_as_evening(): void
    {
        Court::create([
            'code' => 'S01',
            'name' => 'Sân ban ngày',
            'area' => 'Quận 7',
            'price' => 80000,
            'opening_time' => '08:00',
            'closing_time' => '12:00',
            'status' => 'Hoạt động',
        ]);

        $this->postJson('/api/chat', [
            'message' => 'Tìm sân ngày mai tối đa 100k',
        ])
            ->assertOk()
            ->assertJsonPath('intent', 'recommendation')
            ->assertJsonPath('context.period', 'any')
            ->assertJsonPath('context.max_price', 100000)
            ->assertJsonPath('suggestions.0.start_time', '08:00');
    }

    public function test_invalid_date_in_message_does_not_reuse_previous_date(): void
    {
        $this->postJson('/api/chat', [
            'message' => 'Tìm sân ngày 2026-09-31',
            'context' => [
                'date' => today()->addDay()->format('Y-m-d'),
                'duration' => 1,
                'period' => 'any',
            ],
        ])
            ->assertOk()
            ->assertJsonPath('intent', 'invalid_date')
            ->assertJsonPath('context.date', null)
            ->assertJsonCount(0, 'suggestions');
    }

    public function test_iso_date_without_zero_padding_is_parsed_as_iso(): void
    {
        Court::create([
            'code' => 'S01',
            'name' => 'Sân thử ngày',
            'area' => 'Quận 7',
            'price' => 50000,
            'opening_time' => '08:00',
            'closing_time' => '12:00',
            'status' => 'Hoạt động',
        ]);

        $tomorrow = today()->addDay();

        $this->postJson('/api/chat', [
            'message' => sprintf(
                'Tìm sân ngày %d-%d-%d',
                $tomorrow->year,
                $tomorrow->month,
                $tomorrow->day
            ),
        ])
            ->assertOk()
            ->assertJsonPath('intent', 'recommendation')
            ->assertJsonPath('context.date', $tomorrow->format('Y-m-d'));
    }

    public function test_weather_best_time_is_also_a_selectable_chat_suggestion(): void
    {
        Cache::flush();
        config(['services.open_meteo.forecast_endpoint' => 'https://api.open-meteo.com/v1/forecast']);
        $date = today()->addDay()->format('Y-m-d');

        Court::create([
            'code' => 'S01',
            'name' => 'Sân có dự báo',
            'area' => 'Quận 7',
            'latitude' => 10.7298,
            'longitude' => 106.7219,
            'price' => 50000,
            'opening_time' => '18:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);

        Http::fake([
            'api.open-meteo.com/*' => Http::response([
                'hourly' => [
                    'time' => [
                        "{$date}T18:00",
                        "{$date}T19:00",
                        "{$date}T20:00",
                        "{$date}T21:00",
                    ],
                    'temperature_2m' => [30, 30, 30, 28],
                    'apparent_temperature' => [31, 31, 31, 29],
                    'precipitation_probability' => [95, 80, 70, 0],
                    'weather_code' => [95, 65, 61, 0],
                ],
            ], 200),
        ]);

        $this->postJson('/api/chat', [
            'message' => 'Ngày mai buổi tối thời tiết giờ nào tốt?',
        ])
            ->assertOk()
            ->assertJsonPath('weather.suggestions.0.start_time', '21:00')
            ->assertJsonPath('suggestions.0.start_time', '21:00');
    }

    public function test_short_budget_is_treated_as_thousands_and_context_can_be_reused(): void
    {
        Court::create([
            'code' => 'S01',
            'name' => 'Sân vừa túi tiền',
            'area' => 'Quận 7',
            'price' => 80000,
            'opening_time' => '18:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);

        $first = $this->postJson('/api/chat', [
            'message' => 'Ngày mai chơi 2 giờ, tối đa 100',
        ])
            ->assertOk()
            ->assertJsonPath('context.max_price', 100000)
            ->assertJsonPath('intent', 'no_match');

        $this->postJson('/api/chat', [
            'message' => 'Tìm lại giúp tôi',
            'context' => $first->json('context'),
        ])
            ->assertOk();
    }

    public function test_stale_court_context_is_cleared_instead_of_returning_validation_error(): void
    {
        $court = Court::create([
            'code' => 'S01',
            'name' => 'Sân còn hoạt động',
            'area' => 'Quận 7',
            'price' => 50000,
            'opening_time' => '08:00',
            'closing_time' => '12:00',
            'status' => 'Hoạt động',
        ]);

        $this->postJson('/api/chat', [
            'message' => 'Tìm sân ngày mai',
            'context' => [
                'court_id' => 999999,
                'last_court_id' => 999998,
            ],
        ])
            ->assertOk()
            ->assertJsonPath('context.court_id', null)
            ->assertJsonPath('context.last_court_id', $court->id)
            ->assertJsonPath('suggestions.0.court_id', $court->id);
    }

    public function test_word_containing_mai_is_not_treated_as_tomorrow(): void
    {
        $this->postJson('/api/chat', [
            'message' => 'Email của tôi cần dùng để đặt sân không?',
        ])
            ->assertOk()
            ->assertJsonPath('intent', 'account_help')
            ->assertJsonPath('context.date', null);
    }

    public function test_common_questions_are_answered_without_forcing_a_booking_date(): void
    {
        Court::create([
            'code' => 'S01',
            'name' => 'Sân phổ thông',
            'area' => 'Quận 7',
            'price' => 50000,
            'opening_time' => '06:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);

        $this->postJson('/api/chat', ['message' => 'Xin chào bạn'])
            ->assertOk()
            ->assertJsonPath('intent', 'greeting')
            ->assertJsonPath('context.date', null);

        $this->postJson('/api/chat', ['message' => 'Giá sân bao nhiêu tiền?'])
            ->assertOk()
            ->assertJsonPath('intent', 'price_info')
            ->assertJsonFragment([
                'message' => 'Giá sân hiện tại là 50.000đ/giờ. Bạn cho mình ngày và thời lượng để tìm lịch phù hợp nhé.',
            ]);

        $this->assertDatabaseCount('bookings', 0);
    }

    public function test_gemini_interprets_free_form_language_but_backend_chooses_real_slots(): void
    {
        config([
            'services.gemini.enabled' => true,
            'services.gemini.api_key' => 'test-key',
            'services.gemini.model' => 'gemini-test',
            'services.gemini.endpoint' => 'https://generativelanguage.googleapis.com/v1beta',
        ]);

        $court = Court::create([
            'code' => 'S01',
            'name' => 'Sân sinh viên',
            'area' => 'Quận 7',
            'price' => 50000,
            'opening_time' => '18:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);
        $date = today()->addDay()->format('Y-m-d');
        $interpretation = [
            'intent' => 'find_slots',
            'date' => $date,
            'duration' => 2,
            'period' => 'evening',
            'earliest_time' => null,
            'max_price' => 120000,
            'court_ref' => null,
            'exclude_current_court' => false,
            'prefer_cheapest' => true,
            'include_weather' => false,
        ];

        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [[
                            'text' => json_encode($interpretation),
                        ]],
                    ],
                ]],
            ]),
        ]);

        $this->postJson('/api/chat', [
            'message' => 'Tan ca xong mình muốn đánh một trận dài, ví mỏng thôi nha',
            'history' => [[
                'role' => 'user',
                'content' => 'Email khach@example.com. Ngày nào gần nhất cũng được, ưu tiên sau giờ làm.',
            ]],
        ])
            ->assertOk()
            ->assertJsonPath('mode', 'hybrid')
            ->assertJsonPath('meta.ai_interpreted', true)
            ->assertJsonPath('context.date', $date)
            ->assertJsonPath('context.duration', 2)
            ->assertJsonPath('suggestions.0.court_id', $court->id)
            ->assertJsonPath('suggestions.0.start_time', '18:00')
            ->assertJsonPath('suggestions.0.total_price', 100000);

        Http::assertSent(function ($request): bool {
            $prompt = data_get($request->data(), 'contents.0.parts.0.text', '');

            return $request->hasHeader('x-goog-api-key', 'test-key') &&
                str_contains($prompt, 'Ngày nào gần nhất cũng được') &&
                str_contains($prompt, '[EMAIL]') &&
                ! str_contains($prompt, 'khach@example.com');
        });
        $this->assertDatabaseCount('bookings', 0);
    }

    public function test_natural_start_after_time_filters_out_earlier_slots_without_ai(): void
    {
        Court::create([
            'code' => 'S01',
            'name' => 'Sân sau giờ làm',
            'area' => 'Quận 7',
            'price' => 50000,
            'opening_time' => '17:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);

        $this->postJson('/api/chat', [
            'message' => 'Mai tôi rảnh từ 18 giờ, tìm sân rẻ giúp nhé',
        ])
            ->assertOk()
            ->assertJsonPath('context.earliest_time', '18:00')
            ->assertJsonPath('suggestions.0.start_time', '18:00');

        $this->assertDatabaseCount('bookings', 0);
    }

    public function test_ai_cannot_filter_to_a_court_reference_the_user_never_mentioned(): void
    {
        config([
            'services.gemini.enabled' => true,
            'services.gemini.api_key' => 'test-key',
            'services.gemini.model' => 'gemini-test',
            'services.gemini.endpoint' => 'https://generativelanguage.googleapis.com/v1beta',
        ]);
        $expectedCourt = Court::create([
            'code' => 'S01',
            'name' => 'Sân thật',
            'area' => 'Quận 7',
            'price' => 50000,
            'opening_time' => '08:00',
            'closing_time' => '12:00',
            'status' => 'Hoạt động',
        ]);
        Court::create([
            'code' => 'VIP',
            'name' => 'Sân không được nhắc tới',
            'area' => 'Quận 7',
            'price' => 100000,
            'opening_time' => '08:00',
            'closing_time' => '12:00',
            'status' => 'Hoạt động',
        ]);
        $interpretation = [
            'intent' => 'find_slots',
            'date' => today()->addDay()->format('Y-m-d'),
            'duration' => 1,
            'period' => 'any',
            'earliest_time' => null,
            'max_price' => null,
            'court_ref' => 'VIP',
            'exclude_current_court' => false,
            'prefer_cheapest' => false,
            'include_weather' => false,
        ];
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [
                            [
                                'text' => json_encode($interpretation),
                            ],
                        ],
                    ],
                ]],
            ]),
        ]);

        $this->postJson('/api/chat', [
            'message' => 'Tìm giúp tôi một sân vào ngày gần nhất',
        ])
            ->assertOk()
            ->assertJsonPath('suggestions.0.court_id', $expectedCourt->id);

        $this->assertDatabaseCount('bookings', 0);
    }

    public function test_invalid_ai_output_falls_back_to_guided_parser(): void
    {
        config([
            'services.gemini.enabled' => true,
            'services.gemini.api_key' => 'test-key',
            'services.gemini.model' => 'gemini-test',
            'services.gemini.endpoint' => 'https://generativelanguage.googleapis.com/v1beta',
        ]);
        Court::create([
            'code' => 'S01',
            'name' => 'Sân dự phòng',
            'area' => 'Quận 7',
            'price' => 50000,
            'opening_time' => '08:00',
            'closing_time' => '12:00',
            'status' => 'Hoạt động',
        ]);

        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [
                            [
                                'text' => '{"intent":"find_slots"}',
                            ],
                        ],
                    ],
                ]],
            ]),
        ]);

        $this->postJson('/api/chat', ['message' => 'Tìm sân ngày mai'])
            ->assertOk()
            ->assertJsonPath('mode', 'guided')
            ->assertJsonPath('meta.fallback', true)
            ->assertJsonPath('meta.fallback_reason', 'schema_invalid')
            ->assertJsonPath('intent', 'recommendation');

        $this->assertDatabaseCount('bookings', 0);
    }

    public function test_guided_mode_understands_a_natural_weekend_request_without_fixed_questions(): void
    {
        Court::create([
            'code' => 'S01',
            'name' => 'Sân tiêu chuẩn',
            'area' => 'Quận 7',
            'price' => 80000,
            'opening_time' => '17:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);
        $cheapCourt = Court::create([
            'code' => 'S02',
            'name' => 'Sân sinh viên',
            'area' => 'Quận 7',
            'price' => 45000,
            'opening_time' => '17:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);
        $expectedDate = today()
            ->startOfWeek(Carbon::MONDAY)
            ->addDays(5)
            ->addWeek()
            ->format('Y-m-d');

        $this->postJson('/api/chat', [
            'message' => 'Mình tính rủ bạn bè đánh cầu cuối tuần sau, sau 6 giờ tối trong hai tiếng, ưu tiên tiết kiệm',
        ])
            ->assertOk()
            ->assertJsonPath('mode', 'guided')
            ->assertJsonPath('intent', 'recommendation')
            ->assertJsonPath('context.date', $expectedDate)
            ->assertJsonPath('context.duration', 2)
            ->assertJsonPath('context.period', 'evening')
            ->assertJsonPath('context.earliest_time', '18:00')
            ->assertJsonPath('suggestions.0.court_id', $cheapCourt->id)
            ->assertJsonPath('suggestions.0.start_time', '18:00')
            ->assertJsonPath('suggestions.0.total_price', 90000);
    }

    public function test_unrelated_question_is_not_forced_into_the_date_flow(): void
    {
        $this->postJson('/api/chat', [
            'message' => 'Bạn có biết nấu món mì Ý không?',
        ])
            ->assertOk()
            ->assertJsonPath('intent', 'unsupported')
            ->assertJsonPath('context.date', null)
            ->assertJsonCount(0, 'suggestions');
    }

    public function test_follow_up_can_clear_time_and_price_filters(): void
    {
        Court::create([
            'code' => 'S01',
            'name' => 'Sân linh hoạt',
            'area' => 'Quận 7',
            'price' => 80000,
            'opening_time' => '08:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);

        $this->postJson('/api/chat', [
            'message' => 'Giờ nào cũng được và không giới hạn giá',
            'context' => [
                'date' => today()->addDay()->format('Y-m-d'),
                'duration' => 1,
                'period' => 'evening',
                'earliest_time' => '18:00',
                'max_price' => 50000,
            ],
        ])
            ->assertOk()
            ->assertJsonPath('intent', 'recommendation')
            ->assertJsonPath('context.period', 'any')
            ->assertJsonPath('context.earliest_time', null)
            ->assertJsonPath('context.max_price', null)
            ->assertJsonPath('suggestions.0.start_time', '08:00');
    }

    public function test_smalltalk_does_not_repeat_a_previous_search(): void
    {
        $this->postJson('/api/chat', [
            'message' => 'Cảm ơn bạn nhé',
            'context' => [
                'date' => today()->addDay()->format('Y-m-d'),
                'duration' => 2,
                'period' => 'evening',
            ],
        ])
            ->assertOk()
            ->assertJsonPath('intent', 'smalltalk')
            ->assertJsonCount(0, 'suggestions');
    }

    public function test_greeting_before_a_booking_request_does_not_hide_the_request(): void
    {
        Court::create([
            'code' => 'S01',
            'name' => 'Sân chào hỏi',
            'area' => 'Quận 7',
            'price' => 50000,
            'opening_time' => '08:00',
            'closing_time' => '12:00',
            'status' => 'Hoạt động',
        ]);

        $this->postJson('/api/chat', [
            'message' => 'Chào bạn, tìm sân ngày mai giúp mình',
        ])
            ->assertOk()
            ->assertJsonPath('intent', 'recommendation')
            ->assertJsonPath('context.date', today()->addDay()->format('Y-m-d'));
    }

    public function test_ambiguous_words_do_not_trigger_tomorrow_or_weather(): void
    {
        $this->postJson('/api/chat', [
            'message' => 'Tôi chờ mãi vẫn chưa thấy mã OTP',
        ])
            ->assertOk()
            ->assertJsonPath('intent', 'account_help')
            ->assertJsonPath('context.date', null)
            ->assertJsonPath('weather', null);

        $this->postJson('/api/chat', [
            'message' => 'Tôi muốn mua vợt mới',
        ])
            ->assertOk()
            ->assertJsonPath('intent', 'unsupported')
            ->assertJsonPath('weather', null);
    }

    public function test_weather_request_prefers_a_court_with_an_exact_location(): void
    {
        Cache::flush();
        config(['services.open_meteo.forecast_endpoint' => 'https://api.open-meteo.com/v1/forecast']);
        $date = today()->addDay()->format('Y-m-d');

        Court::create([
            'code' => 'S01',
            'name' => 'Sân chưa có tọa độ',
            'area' => 'Quận 7',
            'price' => 40000,
            'opening_time' => '18:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);
        $locatedCourt = Court::create([
            'code' => 'S02',
            'name' => 'Sân có tọa độ',
            'area' => 'Quận 7',
            'latitude' => 10.7298,
            'longitude' => 106.7219,
            'price' => 50000,
            'opening_time' => '18:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);

        Http::fake([
            'api.open-meteo.com/*' => Http::response([
                'hourly' => [
                    'time' => [
                        "{$date}T18:00",
                        "{$date}T19:00",
                        "{$date}T20:00",
                        "{$date}T21:00",
                    ],
                    'temperature_2m' => [30, 29, 28, 28],
                    'apparent_temperature' => [31, 30, 29, 29],
                    'precipitation_probability' => [10, 10, 5, 5],
                    'weather_code' => [1, 1, 0, 0],
                ],
            ]),
        ]);

        $this->postJson('/api/chat', [
            'message' => 'Ngày mai trời mưa không, gợi ý giờ chơi giúp tôi',
        ])
            ->assertOk()
            ->assertJsonPath('weather.coordinates.latitude', 10.7298)
            ->assertJsonPath('suggestions.0.court_id', $locatedCourt->id);
    }

    public function test_cheaper_follow_up_compares_against_the_previous_court(): void
    {
        $expensiveCourt = Court::create([
            'code' => 'S01',
            'name' => 'Sân tiêu chuẩn',
            'area' => 'Quận 7',
            'price' => 80000,
            'opening_time' => '18:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);
        $cheapCourt = Court::create([
            'code' => 'S02',
            'name' => 'Sân tiết kiệm',
            'area' => 'Quận 7',
            'price' => 50000,
            'opening_time' => '18:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);

        $this->postJson('/api/chat', [
            'message' => 'Có sân nào rẻ hơn không?',
            'context' => [
                'last_court_id' => $expensiveCourt->id,
                'date' => today()->addDay()->format('Y-m-d'),
                'duration' => 1,
                'period' => 'evening',
            ],
        ])
            ->assertOk()
            ->assertJsonPath('intent', 'recommendation')
            ->assertJsonPath('suggestions.0.court_id', $cheapCourt->id)
            ->assertJsonPath('suggestions.0.total_price', 50000);
    }

    public function test_known_account_question_does_not_send_data_to_ai(): void
    {
        config([
            'services.gemini.enabled' => true,
            'services.gemini.api_key' => 'test-key',
        ]);
        Http::fake();

        $this->postJson('/api/chat', [
            'message' => 'Tôi quên mật khẩu và chưa nhận được mã OTP',
        ])
            ->assertOk()
            ->assertJsonPath('intent', 'account_help')
            ->assertJsonPath('meta.ai_interpreted', false)
            ->assertJsonPath('meta.fallback', false);

        Http::assertNothingSent();
    }

    public function test_tomorrow_evening_and_switching_courts_are_not_misread(): void
    {
        $firstCourt = Court::create([
            'code' => 'S01',
            'name' => 'Sân đầu tiên',
            'area' => 'Quận 7',
            'price' => 80000,
            'opening_time' => '18:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);
        $secondCourt = Court::create([
            'code' => 'S02',
            'name' => 'Sân thay thế',
            'area' => 'Quận 7',
            'price' => 50000,
            'opening_time' => '18:00',
            'closing_time' => '22:00',
            'status' => 'Hoạt động',
        ]);

        $this->postJson('/api/chat', [
            'message' => 'Tối mai chuyển sang sân khác giúp tôi',
            'context' => [
                'court_id' => $firstCourt->id,
                'last_court_id' => $firstCourt->id,
                'period' => 'any',
            ],
        ])
            ->assertOk()
            ->assertJsonPath('context.date', today()->addDay()->format('Y-m-d'))
            ->assertJsonPath('context.period', 'evening')
            ->assertJsonPath('suggestions.0.court_id', $secondCourt->id);
    }
}
