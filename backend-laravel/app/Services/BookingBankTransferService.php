<?php

namespace App\Services;

use App\Models\Booking;

class BookingBankTransferService
{
    public function bankTransferConfigured(): bool
    {
        return
            filled(config('bank.bin')) &&
            filled(config('bank.account_number')) &&
            filled(config('bank.account_name'));
    }

    public function bankTransferData(Booking $booking): array
    {
        $transferContent =
            'DAT SAN PHIEU '.$booking->id;

        $query = http_build_query([
            'amount' => $booking->total_price,
            'addInfo' => $transferContent,
            'accountName' => config('bank.account_name'),
        ]);

        $qrUrl = sprintf(
            'https://img.vietqr.io/image/%s-%s-compact2.png?%s',
            rawurlencode(config('bank.bin')),
            rawurlencode(config('bank.account_number')),
            $query
        );

        return [
            'booking_id' => $booking->id,
            'bank_name' => config('bank.name'),
            'bank_bin' => config('bank.bin'),
            'account_number' => config('bank.account_number'),
            'account_name' => config('bank.account_name'),
            'amount' => $booking->total_price,
            'transfer_content' => $transferContent,
            'qr_url' => $qrUrl,
            'expires_at' => optional(
                $booking->payment_expires_at
            )->toISOString(),
        ];
    }

    public function expireOldBankTransfers(): void
    {
        $now = now();
        // Hết hạn cả chuỗi chờ duyệt nếu buổi đầu đã qua.
        $past = Booking::where('status', 'pending')->where(function ($q) use ($now) {
            $q->whereDate('booking_date', '<', $now->toDateString())
                ->orWhere(function ($q) use ($now) {
                    $q->whereDate('booking_date', $now->toDateString())->where('start_time', '<=', $now->format('H:i:s'));
                });
        });
        $series = (clone $past)->whereNotNull('series_id')->distinct()->pluck('series_id');
        $expired = ['status' => 'cancelled', 'action_reason' => 'Hết hạn chờ duyệt'];
        (clone $past)->whereNull('series_id')->update($expired);
        if ($series->isNotEmpty()) {
            Booking::whereIn('series_id', $series)->where('status', 'pending')->update($expired);
        }
        Booking::whereIn('status', ['pending', 'confirmed'])
            ->where('payment_method', 'bank_transfer')
            ->where('payment_status', 'unpaid')
            ->whereNotNull('payment_expires_at')
            ->where('payment_expires_at', '<=', now())
            ->update([
                'status' => 'cancelled',
                'payment_status' => 'expired',
                'action_reason' => 'Hết thời gian chuyển khoản ngân hàng',
            ]);
    }
}
