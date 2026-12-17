<?php

namespace App\Http\Controllers;

use App\Models\Promotion;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PromotionController extends Controller
{
    public function index()
    {
        return Promotion::where('active', true)->whereDate('starts_on', '<=', today())->whereDate('ends_on', '>=', today())->orderBy('ends_on')->get();
    }

    public function adminIndex()
    {
        return Promotion::latest()->get();
    }

    public function save(Request $request, ?Promotion $promotion = null)
    {
        $request->merge(['code' => strtoupper(trim((string) $request->input('code')))]);
        $data = $request->validate([
            'code' => ['required', 'regex:/^[A-Z0-9_-]{2,40}$/', Rule::unique('promotions')->ignore($promotion?->id)],
            'title' => 'required|string|max:255', 'percent' => 'required|integer|min:1|max:100',
            'min_amount' => 'required|integer|min:0|max:100000000',
            'starts_on' => 'required|date_format:Y-m-d', 'ends_on' => 'required|date_format:Y-m-d|after_or_equal:starts_on',
            'active' => 'required|boolean',
        ]);
        $promotion ??= new Promotion;
        $promotion->fill($data)->save();

        return response()->json($promotion);
    }
}
