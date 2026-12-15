<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Court;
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
        $court = Court::create(['code' => 'AP01', 'name' => 'Sân kiểm thử', 'area' => 'Test', 'price' => 70000, 'status' => 'Hoạt động', 'opening_time' => '06:00', 'closing_time' => '22:00']);

        return ['court_id' => $court->id, 'booking_date' => now()->addDay()->format('Y-m-d'), 'start_time' => '10:00', 'end_time' => '11:00', 'payment_method' => 'pay_at_court'];
    }

    public function test_pending_requests_do_not_reserve_and_only_one_can_be_approved(): void
    {
        $payload = $this->setupBooking();
        $a = $this->postJson('/api/bookings', $payload)->assertCreated()->json('booking.id');
        $b = $this->postJson('/api/bookings', $payload)->assertCreated()->json('booking.id');
        $slots = $this->getJson('/api/bookings/available-times?court_id='.$payload['court_id'].'&date='.$payload['booking_date'])->assertOk()->json('slots');
        $this->assertTrue(collect($slots)->firstWhere('start_time', '10:00')['available']);
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->putJson('/api/admin/bookings/'.$a.'/process', ['action' => 'mark_paid'])->assertUnprocessable();
        $this->putJson('/api/admin/bookings/'.$a.'/process', ['action' => 'confirm'])->assertOk()->assertJsonPath('booking.payment_status', 'unpaid');
        $this->putJson('/api/admin/bookings/'.$b.'/process', ['action' => 'confirm'])->assertConflict();
        $this->assertDatabaseHas('bookings', ['id' => $b, 'status' => 'pending']);
    }

    public function test_monthly_conflict_rolls_back_entire_approval(): void
    {
        $payload = $this->setupBooking();
        $month = $this->postJson('/api/bookings', [...$payload, 'booking_type' => 'monthly', 'weekdays' => [0, 1, 2, 3, 4, 5, 6]])->assertCreated();
        $series = $month->json('booking.series_id');
        $sessions = Booking::where('series_id', $series)->orderBy('booking_date')->get();
        $this->assertGreaterThanOrEqual(28, $sessions->count());
        $other = $this->postJson('/api/bookings', [...$payload, 'booking_date' => $sessions[2]->booking_date->format('Y-m-d')])->assertCreated()->json('booking.id');
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->putJson('/api/admin/bookings/'.$other.'/process', ['action' => 'confirm'])->assertOk();
        $this->putJson('/api/admin/bookings/'.$sessions[0]->id.'/process', ['action' => 'confirm'])->assertConflict();
        $this->assertSame(0, Booking::where('series_id', $series)->where('status', 'confirmed')->count());
    }

    public function test_monthly_approval_keeps_payment_unpaid(): void
    {
        $payload = $this->setupBooking();
        $result = $this->postJson('/api/bookings', [...$payload, 'booking_type' => 'monthly', 'weekdays' => [1, 3, 5]])->assertCreated();
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->putJson('/api/admin/bookings/'.$result->json('booking.id').'/process', ['action' => 'confirm'])->assertOk();
        $this->assertSame($result->json('session_count'), Booking::where('series_id', $result->json('booking.series_id'))->where('status', 'confirmed')->where('payment_status', 'unpaid')->count());
    }

    public function test_preview_does_not_create_records_and_discount_is_calculated_on_server(): void
    {
        $payload = $this->setupBooking();
        Promotion::create(['code' => 'TEST10', 'title' => 'Giảm 10%', 'percent' => 10, 'min_amount' => 50000,
            'starts_on' => today()->toDateString(), 'ends_on' => today()->addDays(10)->toDateString(), 'active' => true]);
        $preview = $this->postJson('/api/bookings/preview', [...$payload, 'promotion_code' => 'TEST10', 'total_price' => 1])
            ->assertOk()->assertJsonPath('total_price', 63000);
        $this->assertDatabaseCount('bookings', 0);
        $this->assertDatabaseCount('notifications', 0);
        $this->postJson('/api/bookings', [...$payload, 'promotion_code' => 'TEST10', 'total_price' => 1])
            ->assertCreated()->assertJsonPath('booking.total_price', 63000)->assertJsonPath('booking.discount_amount', 7000);
        $this->postJson('/api/bookings', [...$payload, 'promotion_code' => 'INVALID'])->assertUnprocessable();
        $this->assertDatabaseCount('bookings', 1);
    }

    public function test_reports_and_promotion_management_require_admin(): void
    {
        $payload = $this->setupBooking();
        $this->getJson('/api/admin/promotions')->assertForbidden();
        $query = '?start_date='.today()->toDateString().'&end_date='.today()->addDays(2)->toDateString();
        $this->getJson('/api/admin/reports/customer-types'.$query)->assertForbidden();
        $id = $this->postJson('/api/bookings', $payload)->assertCreated()->json('booking.id');
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->putJson('/api/admin/bookings/'.$id.'/process', ['action' => 'confirm'])->assertOk();
        $this->putJson('/api/admin/bookings/'.$id.'/process', ['action' => 'mark_paid'])->assertOk();
        $this->getJson('/api/admin/reports/customer-types'.$query)->assertOk()
            ->assertJsonPath('groups.0.cash_received', 70000)->assertJsonPath('groups.0.outstanding', 0)
            ->assertJsonPath('groups.1.sessions', 0);
    }

    public function test_available_court_filter_excludes_approved_booking(): void
    {
        $payload = $this->setupBooking();
        $id = $this->postJson('/api/bookings', $payload)->assertCreated()->json('booking.id');
        $query = '/api/courts?date='.$payload['booking_date'].'&start_time=10:00&duration=1';
        $this->getJson($query)->assertOk()->assertJsonCount(1);
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->putJson('/api/admin/bookings/'.$id.'/process', ['action' => 'confirm'])->assertOk();
        $this->getJson($query)->assertOk()->assertJsonCount(0);
    }
}
