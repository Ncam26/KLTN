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
        Booking::where('status', 'pending')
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
