<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\Court;
use App\Models\RepairTicket;
use App\Services\CourtAvailabilityService;
use App\Services\BookingScheduleService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CourtController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'date' => 'nullable|date_format:Y-m-d|after_or_equal:today',
            'start_time' => 'nullable|date_format:H:i|required_with:date',
            'duration' => 'nullable|integer|min:1|max:8',
            'min_price' => 'nullable|integer|min:0',
            'max_price' => 'nullable|integer|min:0',
        ]);
        $search = $request->query('search');

        $courts = Court::when(
            $search,
            function ($query) use ($search) {
                $query->where(function ($item) use ($search) {
                    $item->where('name', 'like', "%{$search}%")
                        ->orWhere('code', 'like', "%{$search}%")
                        ->orWhere('area', 'like', "%{$search}%");
                });
            }
        )
            ->orderBy('code')
            ->get();

        $courts = $courts->filter(function ($court) use ($filters) {
            $price = $court->price;
            if (! empty($filters['date'])) {
                $hours = (int) ($filters['duration'] ?? 1);
                $end = \Carbon\Carbon::parse($filters['start_time'])->addHours($hours);
                $price = app(BookingScheduleService::class)->calculatePrice(
                    $court, $filters['start_time'], $end->format('H:i'), $filters['date']
                ) / $hours;
            }
            if (isset($filters['min_price']) && $price < $filters['min_price']) {
                return false;
            }
            if (isset($filters['max_price']) && $price > $filters['max_price']) {
                return false;
            }
            if (! empty($filters['date'])) {
                return in_array($filters['start_time'], app(CourtAvailabilityService::class)
                    ->bookableStarts($court, $filters['date'], $filters['duration'] ?? 1), true);
            }

            return true;
        });

        return response()->json($courts->values());
    }

    public function rates(Request $request, Court $court)
    {
        $data = $request->validate([
            'price' => 'required|integer|min:1000|max:10000000',
            'rate_bands' => 'present|array|list|max:24',
            'rate_bands.*' => 'array:from,to,weekday,weekend',
            'rate_bands.*.from' => 'required|date_format:H:i',
            'rate_bands.*.to' => 'required|date_format:H:i',
            'rate_bands.*.weekday' => 'required|integer|min:1000|max:10000000',
            'rate_bands.*.weekend' => 'required|integer|min:1000|max:10000000',
        ]);

        $bands = collect($data['rate_bands'])->sortBy('from')->values();
        $previous = substr($court->opening_time ?: '06:00', 0, 5);
        $close = substr($court->closing_time ?: '22:00', 0, 5);
        foreach ($bands as $band) {
            abort_if(
                $band['from'] < $previous || $band['to'] <= $band['from'] || $band['to'] > $close,
                422,
                'Khung giá phải nằm trong giờ hoạt động, có giờ kết thúc sau giờ bắt đầu và không chồng lấn.'
            );
            $previous = $band['to'];
        }
        $court->update(['price' => $data['price'], 'rate_bands' => $bands->all()]);

        return response()->json(['court' => $court->fresh()]);
    }

    public function show(Court $court)
    {
        return response()->json($court);
    }

    public function store(Request $request)
    {
        $request->merge([
            'code' => strtoupper(
                trim((string) $request->code)
            ),
        ]);

        $data = $request->validate(
            [
                'code' => [
                    'required',
                    'string',
                    'max:20',
                    'unique:courts,code',
                ],
                'name' => [
                    'required',
                    'string',
                    'max:120',
                ],
                'area' => [
                    'required',
                    'string',
                    'max:200',
                ],
                'price' => [
                    'required',
                    'integer',
                    'min:1000',
                ],
                'opening_time' => [
                    'required',
                    'date_format:H:i',
                ],
                'closing_time' => [
                    'required',
                    'date_format:H:i',
                    'after:opening_time',
                ],
                'amenities' => [
                    'nullable',
                    'array',
                ],
                'amenities.*' => [
                    'string',
                    'max:100',
                ],
                'image_file' => [
                    'nullable',
                    'image',
                    'mimes:jpg,jpeg,png,webp',
                    'max:2048',
                ],
            ],
            [
                'code.required' => 'Vui lòng nhập mã sân.',
                'code.unique' => 'Mã sân này đã tồn tại.',
                'name.required' => 'Vui lòng nhập tên sân.',
                'area.required' => 'Vui lòng nhập khu vực hoặc địa chỉ.',
                'price.required' => 'Vui lòng nhập giá sân.',
                'price.min' => 'Giá sân phải lớn hơn hoặc bằng 1.000 đồng.',
                'opening_time.required' => 'Vui lòng nhập giờ mở cửa.',
                'closing_time.required' => 'Vui lòng nhập giờ đóng cửa.',
                'closing_time.after' => 'Giờ đóng cửa phải sau giờ mở cửa.',
                'image_file.image' => 'File đã chọn phải là hình ảnh.',
                'image_file.mimes' => 'Ảnh phải có định dạng JPG, PNG hoặc WEBP.',
                'image_file.max' => 'Ảnh không được vượt quá 2MB.',
            ]
        );

        if ($request->hasFile('image_file')) {
            $path = $request
                ->file('image_file')
                ->store('courts', 'public');

            $data['image'] = '/storage/'.$path;
        }

        unset($data['image_file']);

        $data['rating'] = 0;
        $data['status'] = 'Hoạt động';

        $court = Court::create($data);

        return response()->json([
            'message' => 'Thêm sân thành công.',
            'court' => $court,
        ], 201);
    }

    public function update(
        Request $request,
        Court $court
    ) {
        $request->merge([
            'code' => strtoupper(
                trim((string) $request->code)
            ),
        ]);

        $data = $request->validate([
            'code' => [
                'required',
                'string',
                'max:20',
                Rule::unique('courts', 'code')
                    ->ignore($court->id),
            ],
            'name' => [
                'required',
                'string',
                'max:120',
            ],
            'area' => [
                'required',
                'string',
                'max:200',
            ],
            'price' => [
                'required',
                'integer',
                'min:1000',
            ],
            'opening_time' => [
                'required',
                'date_format:H:i',
            ],
            'closing_time' => [
                'required',
                'date_format:H:i',
                'after:opening_time',
            ],
            'amenities' => [
                'nullable',
                'array',
            ],
            'amenities.*' => [
                'string',
                'max:100',
            ],
            'image_file' => [
                'nullable',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:2048',
            ],
        ]);

        if ($request->hasFile('image_file')) {
            $path = $request
                ->file('image_file')
                ->store('courts', 'public');

            $data['image'] = '/storage/'.$path;
        }

        unset($data['image_file']);

        $court->update($data);

        return response()->json([
            'message' => 'Cập nhật sân thành công.',
            'court' => $court->fresh(),
        ]);
    }

    public function maintenance(
        Request $request,
        Court $court
    ) {
        $data = $request->validate([
            'reason' => [
                'required',
                'string',
                'max:200',
            ],
            'description' => [
                'nullable',
                'string',
            ],
            'start_date' => [
                'required',
                'date',
            ],
            'end_date' => [
                'required',
                'date',
                'after_or_equal:start_date',
            ],
        ]);

        return \Illuminate\Support\Facades\DB::transaction(function () use ($court, $data) {
        $court = Court::whereKey($court->id)->lockForUpdate()->firstOrFail();
        abort_if(RepairTicket::where('court_id', $court->id)->where('blocks_court', true)
            ->where('status', 'in_progress')->exists(), 409, 'Cần hoàn tất sửa chữa đang khóa sân trước.');
        $affectedBookings = Booking::where('court_id', $court->id)
            ->whereBetween('booking_date', [
                $data['start_date'],
                $data['end_date'],
            ])
            ->whereIn('status', [
                'pending',
                'confirmed',
                'in_use',
            ])
            ->count();

        if ($affectedBookings > 0) {
            return response()->json([
                'message' => 'Không thể bảo trì vì sân đang có lịch đặt trong khoảng ngày này.',
                'affected_count' => $affectedBookings,
            ], 409);
        }

        $court->update([
            'status' => 'Bảo trì',
            'maintenance_reason' => $data['reason'],
            'maintenance_description' => $data['description'] ?? null,
            'maintenance_start' => $data['start_date'],
            'maintenance_end' => $data['end_date'],
            'maintenance_source' => 'court',
        ]);

        return response()->json([
            'message' => 'Đã chuyển sân sang bảo trì.',
            'court' => $court->fresh(),
        ]);
        });
    }

    public function updateLocation(
        Request $request,
        Court $court
    ) {
        $data = $request->validate([
            'latitude' => [
                'present',
                'nullable',
                'numeric',
                'between:-90,90',
                'required_with:longitude',
            ],
            'longitude' => [
                'present',
                'nullable',
                'numeric',
                'between:-180,180',
                'required_with:latitude',
            ],
        ], [
            'latitude.required_with' => 'Vui lòng nhập đủ cả vĩ độ và kinh độ.',
            'longitude.required_with' => 'Vui lòng nhập đủ cả vĩ độ và kinh độ.',
            'latitude.between' => 'Vĩ độ phải nằm trong khoảng -90 đến 90.',
            'longitude.between' => 'Kinh độ phải nằm trong khoảng -180 đến 180.',
        ]);

        $court->update([
            'latitude' => $data['latitude'],
            'longitude' => $data['longitude'],
        ]);

        return response()->json([
            'message' => $data['latitude'] === null
                ? 'Đã xóa vị trí dự báo của sân.'
                : 'Đã cập nhật vị trí dự báo của sân.',
            'court' => $court->fresh(),
        ]);
    }

    public function reopen(Court $court)
    {
        $hasBlockingRepair = RepairTicket::where('court_id', $court->id)
            ->where('status', 'in_progress')
            ->where('blocks_court', true)
            ->exists();

        if ($hasBlockingRepair) {
            return response()->json([
                'message' => 'Chưa thể mở sân vì vẫn còn thiết bị đang sửa và khóa sân.',
            ], 422);
        }

        $court->update([
            'status' => 'Hoạt động',
            'maintenance_reason' => null,
            'maintenance_description' => null,
            'maintenance_start' => null,
            'maintenance_end' => null,
            'maintenance_source' => null,
        ]);

        return response()->json([
            'message' => 'Đã mở lại sân.',
            'court' => $court->fresh(),
        ]);
    }

    public function destroy(Court $court)
    {
        if ($court->bookings()->exists()) {
            return response()->json([
                'message' => 'Sân đã có lịch sử đặt nên không thể xóa.',
            ], 422);
        }

        $court->delete();

        return response()->json([
            'message' => 'Xóa sân thành công.',
        ]);
    }
}
