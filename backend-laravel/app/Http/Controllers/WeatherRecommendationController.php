<?php

namespace App\Http\Controllers;

use App\Models\Court;
use App\Services\CourtAvailabilityService;
use App\Services\WeatherRecommendationService;
use Illuminate\Http\Request;

class WeatherRecommendationController extends Controller
{
    public function show(
        Request $request,
        WeatherRecommendationService $weather,
        CourtAvailabilityService $availability
    ) {
        $data = $request->validate([
            'court_id' => 'required|exists:courts,id',
            'date' => [
                'required',
                'date_format:Y-m-d',
                'after_or_equal:today',
                'before_or_equal:'.now()->addDays(30)->format('Y-m-d'),
            ],
            'duration' => 'required|integer|min:1|max:3',
        ]);
        $court = Court::findOrFail($data['court_id']);
        $availableTimes = $availability->bookableStarts(
            $court,
            $data['date'],
            (int) $data['duration']
        );

        return response()->json($weather->recommend(
            $court,
            $data['date'],
            (int) $data['duration'],
            $availableTimes
        ));
    }
}
