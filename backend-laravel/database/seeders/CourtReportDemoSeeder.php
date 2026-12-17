<?php

namespace Database\Seeders;

use App\Models\Court;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Ramsey\Uuid\Uuid;

class CourtReportDemoSeeder extends Seeder
{
    public function run(): void
    {
        $db = DB::connection()->getConfig();
        if (! app()->environment(['local', 'testing']) || ! in_array($db['host'] ?? '', ['localhost', '127.0.0.1', '::1'], true) || ! empty($db['url'])) {
            throw new \RuntimeException('Chỉ tạo dữ liệu mẫu trên database local.');
        }
        $month = today()->startOfMonth();
        DB::transaction(function () use ($month) {
            $courts = Court::where('status', 'Hoạt động')->where('code', 'not like', 'DEMO-%')->orderBy('id')->lockForUpdate()->get();
            foreach ($courts as $court) {
                foreach (['single', 'monthly'] as $type) {
                    $marker = 'Mẫu thống kê local: '.$month->format('Y-m').'/'.$court->id.'/'.$type;
                    if ($court->bookings()->where('note', $marker)->exists()) {
                        continue;
                    }
                    $dates = [];
                    for ($day = 1; $day <= $month->daysInMonth; $day++) {
                        $date = $month->copy()->day($day);
                        if ($type === 'monthly' ? $date->isTuesday() || $date->isThursday() : ($day <= today()->day && in_array($day, [1, 3, 5, 7]))) {
                            $dates[] = $date->toDateString();
                        }
                    }
                    if (! $dates) {
                        continue;
                    }
                    for ($h = 6; $h < 23; $h++) {
                        $start = sprintf('%02d:00:00', $h);
                        $end = sprintf('%02d:00:00', $h + 1);
                        if ($start < $court->opening_time || $end > $court->closing_time) {
                            continue;
                        }
                        if ($court->bookings()->whereIn('booking_date', $dates)->where('start_time', '<', $end)->where('end_time', '>', $start)->exists()) {
                            continue;
                        }
                        $name = ($type === 'monthly' ? 'Khách mẫu tháng ' : 'Khách mẫu lẻ ').$court->code;
                        $user = User::firstOrCreate(['email' => "court-report-{$court->id}-$type@example.invalid"], [
                            'name' => $name, 'password' => Str::random(48), 'reminder_enabled' => false,
                        ]);
                        throw_unless($user->name === $name, 'Email mẫu đang được sử dụng.');
                        $series = $type === 'monthly' ? Uuid::uuid5(Uuid::NAMESPACE_URL, $marker)->toString() : null;
                        foreach ($dates as $date) {
                            $paid = $type === 'single' && $date < today()->toDateString();
                            $court->bookings()->create(['user_id' => $user->id, 'booking_date' => $date,
                                'start_time' => $start, 'end_time' => $end, 'series_id' => $series,
                                'booking_type' => $type, 'total_price' => $court->price, 'note' => $marker,
                                'status' => $paid ? 'completed' : 'pending', 'payment_status' => $paid ? 'paid' : 'unpaid',
                                'paid_at' => $paid ? "$date $end" : null,
                            ]);
                        }
                        break;
                    }
                }
            }
        });
    }
}
