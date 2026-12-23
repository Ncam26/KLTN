<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Court;
use App\Models\RepairTicket;
use Carbon\Carbon;

class BookingScheduleService
{
    public function checkCourtAndTime(
        Court $court,
        string $date,
        string $startTime,
        string $endTime,
        ?int $ignoreBookingId = null
    ) {
        $startTime = substr($startTime, 0, 5);
        $endTime = substr($endTime, 0, 5);
        if ($endTime <= $startTime) {
            abort(
                422,
                'Giờ kết thúc phải sau giờ bắt đầu.'
            );
        }

        $bookingDateTime = Carbon::parse(
            $date.' '.$startTime
        );

        if (
            $bookingDateTime->lessThan(
                now()->addMinutes(30)
            )
        ) {
            abort(
                422,
                'Phải đặt sân trước ít nhất 30 phút.'
            );
        }

        if (
            $court->opening_time &&
            $startTime < substr(
                $court->opening_time,
                0,
                5
            )
        ) {
            abort(
                422,
                'Giờ đặt nằm ngoài giờ mở cửa.'
            );
        }

        if (
            $court->closing_time &&
            $endTime > substr(
                $court->closing_time,
                0,
                5
            )
        ) {
            abort(
                422,
                'Giờ đặt nằm ngoài giờ đóng cửa.'
            );
        }

        $hasBlockingRepair = RepairTicket::where(
            'court_id',
            $court->id
        )
            ->where('status', 'in_progress')
            ->where('blocks_court', true)
            ->whereDate('start_date', '<=', $date)
            ->where(function ($query) use ($date) {
                $query->whereDate('expected_end_date', '>=', $date)
                    ->orWhereDate('expected_end_date', '<', today());
            })
            ->exists();

        $isMaintenanceDate =
            $hasBlockingRepair ||
            $court->status === 'Bảo trì' &&
            (
                ! $court->maintenance_start ||
                ! $court->maintenance_end ||
                (
                    $date >= $court->maintenance_start
                        ->format('Y-m-d') &&
                    $date <= $court->maintenance_end
                        ->format('Y-m-d')
                )
            );

        if ($isMaintenanceDate) {
            abort(
                422,
                'Sân đang bảo trì trong ngày đã chọn.'
            );
        }

        $conflictQuery = Booking::where(
            'court_id',
            $court->id
        )
            ->whereDate('booking_date', $date)
            ->whereIn('status', [
                'confirmed',
                'in_use',
                'completed',
            ])
            ->where('start_time', '<', $endTime)
            ->where('end_time', '>', $startTime);

        if ($ignoreBookingId) {
            $conflictQuery->where(
                'id',
                '!=',
                $ignoreBookingId
            );
        }

        if ($conflictQuery->exists()) {
            abort(
                409,
                'Sân đã có người đặt trong khung giờ này.'
            );
        }
    }

    public function calculatePrice(
        Court $court,
        string $startTime,
        string $endTime,
        string $date
    ): int {
        $from = $this->minutes($startTime);
        $to = $this->minutes($endTime);
        $column = Carbon::parse($date)->isWeekend() ? 'weekend' : 'weekday';
        $amount = ($to - $from) * $court->price;

        // Only replace the base rate for minutes inside a configured band.
        foreach ($court->rate_bands ?? [] as $band) {
            $left = max($from, $this->minutes($band['from']));
            $right = min($to, $this->minutes($band['to']));
            $amount += max(0, $right - $left) * ($band[$column] - $court->price);
        }

        return (int) round($amount / 60);
    }

    private function minutes(string $time): int
    {
        return (int) substr($time, 0, 2) * 60 + (int) substr($time, 3, 2);
    }
}
