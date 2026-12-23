<?php

namespace App\Services;

use App\Models\Booking;

class BookingLifecycleService
{
    public function startBooking(Booking $booking)
    {
        if ($booking->status !== 'confirmed') {
            abort(
                422,
                'Chỉ bắt đầu được phiếu đã xác nhận.'
            );
        }

        if (
            $booking->booking_date->format('Y-m-d')
            !== now()->format('Y-m-d')
        ) {
            abort(
                422,
                'Chỉ bắt đầu phiếu trong đúng ngày đặt sân.'
            );
        }

        $day = $booking->booking_date->toDateString();
        abort_unless(now()->gte(\Carbon\Carbon::parse($day.' '.$booking->start_time)->subMinutes(15))
            && now()->lt(\Carbon\Carbon::parse($day.' '.$booking->end_time)), 422,
            'Chỉ nhận sân từ 15 phút trước giờ chơi đến trước giờ kết thúc.');
        if ($booking->payment_status !== 'paid') {
            abort(
                422,
                'Vui lòng xác nhận khách đã thanh toán tại sân trước khi bắt đầu.'
            );
        }

        $booking->update([
            'status' => 'in_use',
        ]);
    }

    public function completeBooking(Booking $booking)
    {
        if ($booking->status !== 'in_use' || $booking->payment_status !== 'paid') {
            abort(
                422,
                'Phiếu này chưa thể hoàn thành.'
            );
        }

        $booking->update([
            'status' => 'completed',
        ]);
    }

    public function cancelBooking(
        Booking $booking,
        ?string $reason
    ) {
        if (! in_array($booking->status, [
            'pending',
            'confirmed',
        ])) {
            abort(
                422,
                'Trạng thái hiện tại không được hủy.'
            );
        }

        if (! $reason) {
            abort(
                422,
                'Vui lòng nhập lý do hủy phiếu.'
            );
        }

        abort_if(in_array($booking->payment_status, ['paid', 'pending'], true), 422,
            'Cần xử lý khoản tiền đã thu hoặc đang đối soát trước khi hủy.');

        if ($booking->series_id && $booking->status === 'pending') {
            $sessions = Booking::where('series_id', $booking->series_id)->orderBy('id')->lockForUpdate()->get();
            abort_if($sessions->contains(fn ($session) => $session->status !== 'pending' && $session->status !== 'cancelled'
                || in_array($session->payment_status, ['paid', 'pending'], true)), 422, 'Chuỗi đã có buổi được xử lý.');
            Booking::whereIn('id', $sessions->where('status', 'pending')->modelKeys())->update([
                'status' => 'cancelled',
                'action_reason' => $reason,
            ]);

            return;
        }

        $booking->update([
            'status' => 'cancelled',
            'action_reason' => $reason,
        ]);
    }

    public function markBookingPaid(Booking $booking)
    {
        if ($booking->status === 'pending') {
            abort(422, 'Vui lòng duyệt lịch trước khi xác nhận thu tiền.');
        }
        if ($booking->status === 'cancelled') {
            abort(422, 'Không thể thu tiền cho phiếu đã hủy.');
        }

        if ($booking->payment_status === 'paid') {
            abort(422, 'Phiếu này đã được xác nhận thanh toán.');
        }

        $booking->update([
            'payment_status' => 'paid',
            'paid_at' => now(),
            'payment_method' => $booking->payment_method ?: 'pay_at_court',
            'payment_expires_at' => null,
        ]);
    }
}
