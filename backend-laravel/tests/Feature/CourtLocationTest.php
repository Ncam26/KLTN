<?php

namespace Tests\Feature;

use App\Models\Court;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CourtLocationTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_set_and_clear_exact_court_coordinates(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $court = Court::create([
            'code' => 'S01',
            'name' => 'Sân vị trí',
            'area' => 'Quận 7',
            'price' => 70000,
            'status' => 'Hoạt động',
        ]);

        $this->patchJson("/api/admin/courts/{$court->id}/location", [
            'latitude' => 10.7298,
            'longitude' => 106.7219,
        ])
            ->assertOk()
            ->assertJsonPath('court.latitude', 10.7298)
            ->assertJsonPath('court.longitude', 106.7219);

        $this->patchJson("/api/admin/courts/{$court->id}/location", [
            'latitude' => null,
            'longitude' => null,
        ])
            ->assertOk()
            ->assertJsonPath('court.latitude', null)
            ->assertJsonPath('court.longitude', null);
    }

    public function test_location_requires_a_valid_coordinate_pair(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $court = Court::create([
            'code' => 'S02',
            'name' => 'Sân kiểm tra',
            'area' => 'Quận 7',
            'price' => 70000,
            'status' => 'Hoạt động',
        ]);

        $this->patchJson("/api/admin/courts/{$court->id}/location", [
            'latitude' => 95,
            'longitude' => null,
        ])
            ->assertUnprocessable();
    }
}
