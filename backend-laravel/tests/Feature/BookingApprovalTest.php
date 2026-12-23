<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Court;
use App\Models\Equipment;
use App\Models\Promotion;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BookingApprovalTest extends TestCase
{
    use RefreshDatabase;

    private function setupBooking(): array
    {
        $this->travelTo(now()->startOfDay()->setTime(8, 0));
        $user = User::factory()->create();
        Sanctum::actingAs($user);
        $court = Court::create([
            'code' => 'AP01',
            'name' => 'Sân kiểm thử',
            'area' => 'Test',
            'price' => 70000,
            'status' => 'Hoạt động',
            'opening_time' => '06:00',
            'closing_time' => '22:00',
        ]);

        return [
            'court_id' => $court->id,
            'booking_date' => now()->addDay()->format('Y-m-d'),
            'start_time' => '10:00',
            'end_time' => '11:00',
            'payment_method' => 'pay_at_court',
        ];
    }

    private function applyRates(array $payload): void
    {
        $customer = auth()->user();
        $uri = '/api/admin/courts/'.$payload['court_id'].'/rates';
        $band = [
            'from' => '17:30',
            'to' => '20:00',
            'weekday' => 100000,
            'weekend' => 140000,
        ];
        $form = ['price' => 70000, 'rate_bands' => [$band]];
        $this->patchJson($uri, $form)->assertForbidden();
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->patchJson($uri, array_replace($form, ['rate_bands' => [$band, $band]]))
            ->assertStatus(422);
        $this->patchJson($uri, $form)->assertOk();
        Sanctum::actingAs($customer);
    }

    public function test_weekly_times_preview_and_approval_match_prices(): void
    {
        $payload = $this->setupBooking();
        $this->applyRates($payload);
        $payload['booking_date'] = today()->next('Monday')->toDateString();
        $payload['booking_type'] = 'monthly';
        $payload['weekdays'] = [1, 6];
        $payload['weekly_slots'] = [
            ['day' => 1, 'start_time' => '17:00', 'end_time' => '19:00'],
            ['day' => 6, 'start_time' => '18:00', 'end_time' => '19:00'],
        ];
        $preview = $this->postJson('/api/bookings/preview', $payload)->assertOk();
        $this->assertDatabaseCount('bookings', 0);
        $payload['quoted_total'] = $preview->json('total_price');
        $result = $this->postJson('/api/bookings', $payload)
            ->assertCreated()
            ->assertJsonPath('total_price', $payload['quoted_total']);
        $this->assertGreaterThanOrEqual(8, $result->json('session_count'));
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->putJson('/api/admin/bookings/'.$result->json('booking.id').'/process', [
            'action' => 'confirm',
        ])->assertOk();
        foreach (Booking::all() as $booking) {
            $this->assertContains($booking->booking_date->dayOfWeek, [1, 6]);
            $monday = $booking->booking_date->isMonday();
            $this->assertSame($monday ? '17:00' : '18:00', substr($booking->start_time, 0, 5));
            $this->assertSame($monday ? 185000 : 140000, (int) $booking->total_price);
            $this->assertSame('confirmed', $booking->status);
        }
    }

    public function test_missing_weekday_or_invalid_session_rejects_whole_series(): void
    {
        $payload = $this->setupBooking();
        $payload['booking_date'] = today()->next('Monday')->toDateString();
        $payload['booking_type'] = 'monthly';
        $payload['weekdays'] = [1, 2];
        $payload['weekly_slots'] = [
            ['day' => 1, 'start_time' => '10:00', 'end_time' => '11:00'],
        ];
        $this->postJson('/api/bookings', $payload)->assertStatus(422);
        $payload['weekly_slots'][] = ['day' => 2, 'start_time' => '21:00', 'end_time' => '23:00'];
        $this->postJson('/api/bookings', $payload)->assertStatus(422);
        $this->assertDatabaseCount('bookings', 0);
    }

    public function test_stale_quote_cannot_change_customer_total(): void
    {
        $payload = $this->setupBooking();
        $this->applyRates($payload);
        $payload['quoted_total'] = 50000;
        $this->postJson('/api/bookings', $payload)->assertConflict();
        $this->assertDatabaseCount('bookings', 0);
        $payload['quoted_total'] = 70000;
        $this->postJson('/api/bookings', $payload)->assertCreated();
    }

    public function test_rejected_transfer_can_retry_then_expires_and_releases_slot(): void
    {
        $payload = $this->setupBooking();
        $customer = auth()->user();
        config([
            'bank.bin' => '970416',
            'bank.account_number' => '123',
            'bank.account_name' => 'TEST',
        ]);
        $payload['payment_method'] = 'bank_transfer';
        $id = $this->postJson('/api/bookings', $payload)
            ->assertCreated()
            ->json('booking.id');
        $admin = User::factory()->create(['role' => 'admin']);
        Sanctum::actingAs($admin);
        $url = '/api/admin/bookings/'.$id.'/process';
        $this->putJson($url, ['action' => 'confirm'])
            ->assertOk();
        Sanctum::actingAs($customer);
        $this->putJson('/api/bookings/'.$id.'/transfer-submitted')
            ->assertOk();
        Sanctum::actingAs($admin);
        $this->putJson($url, ['action' => 'reject_transfer'])
            ->assertUnprocessable();
        $this->putJson($url, [
            'action' => 'reject_transfer',
            'reason' => 'Chưa nhận tiền',
        ])
            ->assertOk();
        $this->travel(16)->minutes();
        $slots = $this->getJson('/api/bookings/available-times?court_id='.$payload['court_id'].'&date='.$payload['booking_date'])
            ->assertOk()
            ->json('slots');
        $this->assertTrue(collect($slots)->firstWhere('start_time', '10:00')['available']);
        $this->assertDatabaseHas('bookings', [
            'id' => $id,
            'payment_status' => 'expired',
        ]);
    }

    public function test_overdue_blocking_repair_and_actual_cost(): void
    {
        $payload = $this->setupBooking();
        $equipment = Equipment::create([
            'name' => 'Quạt',
            'code' => 'F1',
            'category' => 'Quạt',
            'court_id' => $payload['court_id'],
        ]);
        $ticket = $equipment->repairTickets()->create([
            'court_id' => $payload['court_id'],
            'reason' => 'Hỏng',
            'start_date' => today()->subDays(2),
            'expected_end_date' => today()->subDay(),
            'estimated_cost' => 500000,
            'status' => 'in_progress',
            'blocks_court' => true,
        ]);
        $this->postJson('/api/bookings', $payload)
            ->assertUnprocessable();
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $url = '/api/admin/equipment/'.$equipment->id.'/complete';
        $this->putJson($url, [])
            ->assertJsonValidationErrors('actual_cost');
        $this->putJson($url, ['actual_cost' => 0])
            ->assertOk();
        $this->assertDatabaseHas('repair_tickets', [
            'id' => $ticket->id,
            'actual_cost' => 0,
            'status' => 'completed',
        ]);
        $this->postJson('/api/bookings', $payload)
            ->assertCreated();
    }

    public function test_pending_booking_expires_after_start(): void
    {
        $payload = $this->setupBooking();
        $id = $this->postJson('/api/bookings', $payload)
            ->assertCreated()
            ->json('booking.id');
        $this->travel(2)->days();
        $this->getJson('/api/my-bookings')
            ->assertOk();
        $this->assertDatabaseHas('bookings', [
            'id' => $id,
            'status' => 'cancelled',
        ]);
    }

    public function test_pending_requests_do_not_reserve_and_only_one_can_be_approved(): void
    {
        $payload = $this->setupBooking();
        $a = $this->postJson('/api/bookings', $payload)
            ->assertCreated()
            ->json('booking.id');
        $b = $this->postJson('/api/bookings', $payload)
            ->assertCreated()
            ->json('booking.id');
        $slots = $this->getJson('/api/bookings/available-times?court_id='.$payload['court_id'].'&date='.$payload['booking_date'])
            ->assertOk()
            ->json('slots');
        $this->assertTrue(collect($slots)->firstWhere('start_time', '10:00')['available']);
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->putJson('/api/admin/bookings/'.$a.'/process', ['action' => 'mark_paid'])
            ->assertUnprocessable();
        $this->putJson('/api/admin/bookings/'.$a.'/process', ['action' => 'confirm'])
            ->assertOk()
            ->assertJsonPath('booking.payment_status', 'unpaid');
        $this->putJson('/api/admin/bookings/'.$b.'/process', ['action' => 'confirm'])
            ->assertConflict();
        $this->assertDatabaseHas('bookings', [
            'id' => $b,
            'status' => 'pending',
        ]);
    }

    public function test_monthly_conflict_rolls_back_entire_approval(): void
    {
        $payload = $this->setupBooking();
        $month = $this->postJson('/api/bookings', [
            ...$payload,
            'booking_type' => 'monthly',
            'weekdays' => [0, 1, 2, 3, 4, 5, 6],
        ])
            ->assertCreated();
        $series = $month->json('booking.series_id');
        $sessions = Booking::where('series_id', $series)
            ->orderBy('booking_date')
            ->get();
        $this->assertGreaterThanOrEqual(28, $sessions->count());
        $other = $this->postJson('/api/bookings', [
            ...$payload,
            'booking_date' => $sessions[2]->booking_date->format('Y-m-d'),
        ])
            ->assertCreated()
            ->json('booking.id');
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->putJson('/api/admin/bookings/'.$other.'/process', ['action' => 'confirm'])
            ->assertOk();
        $this->putJson('/api/admin/bookings/'.$sessions[0]->id.'/process', ['action' => 'confirm'])
            ->assertConflict();
        $this->assertSame(0, Booking::where('series_id', $series)
            ->where('status', 'confirmed')
            ->count());
    }

    public function test_monthly_approval_keeps_payment_unpaid(): void
    {
        $payload = $this->setupBooking();
        $result = $this->postJson('/api/bookings', [
            ...$payload,
            'booking_type' => 'monthly',
            'weekdays' => [1, 3, 5],
        ])
            ->assertCreated();
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->putJson('/api/admin/bookings/'.$result->json('booking.id').'/process', ['action' => 'confirm'])
            ->assertOk();
        $this->assertSame($result->json('session_count'), Booking::where('series_id', $result->json('booking.series_id'))
            ->where('status', 'confirmed')
            ->where('payment_status', 'unpaid')
            ->count());
    }

    public function test_preview_does_not_create_records_and_discount_is_calculated_on_server(): void
    {
        $payload = $this->setupBooking();
        Promotion::create([
            'code' => 'TEST10',
            'title' => 'Giảm 10%',
            'percent' => 10,
            'min_amount' => 50000,
            'starts_on' => today()->toDateString(),
            'ends_on' => today()->addDays(10)->toDateString(),
            'active' => true,
        ]);
        $preview = $this->postJson('/api/bookings/preview', [
            ...$payload,
            'promotion_code' => 'TEST10',
            'total_price' => 1,
        ])
            ->assertOk()
            ->assertJsonPath('total_price', 63000);
        $this->assertDatabaseCount('bookings', 0);
        $this->assertDatabaseCount('notifications', 0);
        $this->postJson('/api/bookings', [
            ...$payload,
            'promotion_code' => 'TEST10',
            'total_price' => 1,
        ])
            ->assertCreated()
            ->assertJsonPath('booking.total_price', 63000)
            ->assertJsonPath('booking.discount_amount', 7000);
        $this->postJson('/api/bookings', [
            ...$payload,
            'promotion_code' => 'INVALID',
        ])
            ->assertUnprocessable();
        $this->assertDatabaseCount('bookings', 1);
    }

    public function test_reports_and_promotion_management_require_admin(): void
    {
        $payload = $this->setupBooking();
        $this->getJson('/api/admin/promotions')
            ->assertForbidden();
        $query = '?start_date='.today()->toDateString().'&end_date='.today()->addDays(2)->toDateString();
        $this->getJson('/api/admin/reports/customer-types'.$query)
            ->assertForbidden();
        $id = $this->postJson('/api/bookings', $payload)
            ->assertCreated()
            ->json('booking.id');
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->putJson('/api/admin/bookings/'.$id.'/process', ['action' => 'confirm'])
            ->assertOk();
        $this->putJson('/api/admin/bookings/'.$id.'/process', ['action' => 'mark_paid'])
            ->assertOk();
        $this->getJson('/api/admin/reports/customer-types'.$query)
            ->assertOk()
            ->assertJsonPath('groups.0.cash_received', 70000)
            ->assertJsonPath('groups.0.outstanding', 0)
            ->assertJsonPath('groups.1.sessions', 0);
    }

    public function test_available_court_filter_excludes_approved_booking(): void
    {
        $payload = $this->setupBooking();
        $id = $this->postJson('/api/bookings', $payload)
            ->assertCreated()
            ->json('booking.id');
        $query = '/api/courts?date='.$payload['booking_date'].'&start_time=10:00&duration=1';
        $this->getJson($query)
            ->assertOk()
            ->assertJsonCount(1);
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->putJson('/api/admin/bookings/'.$id.'/process', ['action' => 'confirm'])
            ->assertOk();
        $this->getJson($query)
            ->assertOk()
            ->assertJsonCount(0);
    }
}
