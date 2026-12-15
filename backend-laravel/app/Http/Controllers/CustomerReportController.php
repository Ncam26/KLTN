<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use Carbon\Carbon;
use Illuminate\Http\Request;

class CustomerReportController extends Controller
{
    public function index(Request $request)
    {
        $data = $request->validate([
            'start_date' => 'required|date_format:Y-m-d',
            'end_date' => 'required|date_format:Y-m-d|after_or_equal:start_date',
            'court_id' => 'nullable|exists:courts,id',
        ]);
        abort_if(Carbon::parse($data['start_date'])->diffInDays($data['end_date']) > 366, 422, 'Chọn tối đa 366 ngày.');
        $base = Booking::when($data['court_id'] ?? null, fn ($query, $id) => $query->where('court_id', $id));
        $rows = (clone $base)->whereBetween('booking_date', [$data['start_date'], $data['end_date']])->get();
        $receipts = (clone $base)->where('payment_status', 'paid')->whereBetween('paid_at', [$data['start_date'].' 00:00:00', $data['end_date'].' 23:59:59'])->get();
        $groups = [];
        foreach (['single' => 'Khách vãng lai / đặt lẻ', 'monthly' => 'Khách cố định / đặt tháng'] as $type => $label) {
            $group = $rows->where('booking_type', $type);
            $approved = $group->whereIn('status', ['confirmed', 'in_use', 'completed']);
            $groups[] = [
                'type' => $type, 'label' => $label, 'customers' => $group->pluck('user_id')->unique()->count(),
                'sessions' => $group->count(), 'orders' => $group->map(fn ($b) => $b->series_id ?: 'single-'.$b->id)->unique()->count(),
                'pending' => $group->where('status', 'pending')->count(), 'approved' => $approved->count(),
                'cancelled' => $group->where('status', 'cancelled')->count(),
                'hours' => round($approved->sum(fn ($b) => Carbon::parse($b->start_time)->diffInMinutes(Carbon::parse($b->end_time)) / 60), 2),
                'discount' => (int) $approved->sum('discount_amount'),
                'paid_for_sessions' => (int) $approved->where('payment_status', 'paid')->sum('total_price'),
                'outstanding' => (int) $approved->where('payment_status', '!=', 'paid')->sum('total_price'),
                'cash_received' => (int) $receipts->where('booking_type', $type)->sum('total_price'),
                'legacy_paid_without_date' => $group->where('payment_status', 'paid')->whereNull('paid_at')->count(),
            ];
        }

        return response()->json(['groups' => $groups, 'period' => $data]);
    }
}
