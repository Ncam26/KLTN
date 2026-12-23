<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Court;
use App\Models\RepairTicket;
use Carbon\Carbon;

class CourtAvailabilityService
{
    public function slots(Court $court, string $date): array
    {
        $openingTime = substr((string) ($court->opening_time ?: '06:00'), 0, 5);
        $closingTime = substr((string) ($court->closing_time ?: '22:00'), 0, 5);
        $start = Carbon::createFromFormat('Y-m-d H:i', "{$date} {$openingTime}");
        $closing = Carbon::createFromFormat('Y-m-d H:i', "{$date} {$closingTime}");
        $bookings = Booking::where('court_id', $court->id)
            ->whereDate('booking_date', $date)
            ->whereIn('status', ['confirmed', 'in_use', 'completed'])
            ->get([
                'start_time',
                'end_time',
                'status',
                'payment_status',
                'payment_method',
                'payment_expires_at',
            ]);

        $maintenanceStart = $court->maintenance_start?->format('Y-m-d');
        $maintenanceEnd = $court->maintenance_end?->format('Y-m-d');
        $hasBlockingRepair = RepairTicket::where('court_id', $court->id)
            ->where('status', 'in_progress')
            ->where('blocks_court', true)
            ->whereDate('start_date', '<=', $date)
            ->where(function ($query) use ($date) {
                $query->whereDate('expected_end_date', '>=', $date)
                    ->orWhereDate('expected_end_date', '<', today());
            })
            ->exists();
        $isMaintenanceDate = $hasBlockingRepair || (
            $court->status === 'Bảo trì' &&
            (
                ! $maintenanceStart ||
                ! $maintenanceEnd ||
                ($date >= $maintenanceStart && $date <= $maintenanceEnd)
            )
        );
        $slots = [];

        while ($start->lt($closing)) {
            $slotEnd = $start->copy()->addHour();

            if ($slotEnd->gt($closing)) {
                break;
            }

            $startTime = $start->format('H:i');
            $endTime = $slotEnd->format('H:i');
            $blockingBooking = $bookings->first(function (Booking $booking) use ($startTime, $endTime) {
                $bookingStart = substr((string) $booking->start_time, 0, 5);
                $bookingEnd = substr((string) $booking->end_time, 0, 5);

                return $startTime < $bookingEnd && $endTime > $bookingStart;
            });
            $isTooLate = $start->lt(now()->addMinutes(30));
            $available = ! $isMaintenanceDate && $blockingBooking === null && ! $isTooLate;

            $slots[] = [
                'start_time' => $startTime,
                'end_time' => $endTime,
                'available' => $available,
                'reason' => $this->reason($isMaintenanceDate, $blockingBooking, $isTooLate),
            ];
            $start->addHour();
        }

        return $slots;
    }

    public function bookableStarts(Court $court, string $date, int $duration): array
    {
        $slots = $this->slots($court, $date);

        return collect($slots)
            ->filter(function (array $slot, int $index) use ($slots, $duration): bool {
                if (! $slot['available'] || $index + $duration > count($slots)) {
                    return false;
                }

                for ($position = $index; $position < $index + $duration; $position++) {
                    if (! ($slots[$position]['available'] ?? false)) {
                        return false;
                    }

                    if (
                        $position > $index &&
                        $slots[$position - 1]['end_time'] !== $slots[$position]['start_time']
                    ) {
                        return false;
                    }
                }

                return true;
            })
            ->pluck('start_time')
            ->values()
            ->all();
    }

    private function reason(bool $maintenance, ?Booking $booking, bool $tooLate): ?string
    {
        if ($maintenance) {
            return 'Sân bảo trì';
        }

        if ($booking) {
            if ($booking->payment_method === 'bank_transfer' && $booking->payment_status === 'unpaid') {
                return 'Đang giữ chỗ thanh toán';
            }

            if ($booking->payment_method === 'bank_transfer' && $booking->payment_status === 'pending') {
                return 'Chờ kiểm tra chuyển khoản';
            }

            return $booking->status === 'pending' ? 'Đang chờ xác nhận' : 'Đã có người đặt';
        }

        return $tooLate ? 'Đã qua giờ đặt' : null;
    }
}
