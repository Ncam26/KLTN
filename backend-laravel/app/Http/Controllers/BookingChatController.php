<?php

namespace App\Http\Controllers;

use App\Services\BookingChatService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class BookingChatController extends Controller
{
    public function reply(Request $request, BookingChatService $chat)
    {
        $data = $request->validate([
            'message' => ['required', 'string', 'max:500'],
            'context' => ['nullable', 'array'],
            'context.court_id' => ['nullable', 'integer', 'min:1'],
            'context.last_court_id' => ['nullable', 'integer', 'min:1'],
            'context.date' => ['nullable', 'date_format:Y-m-d'],
            'context.duration' => ['nullable', 'integer', 'min:1', 'max:3'],
            'context.period' => ['nullable', Rule::in(['any', 'morning', 'afternoon', 'evening'])],
            'context.earliest_time' => ['nullable', 'date_format:H:i'],
            'context.start_times' => ['nullable', 'array', 'max:2'],
            'context.start_times.*' => ['date_format:H:i'],
            'context.max_price' => ['nullable', 'integer', 'min:1000', 'max:10000000'],
            'history' => ['nullable', 'array', 'max:8'],
            'history.*.role' => ['required_with:history', Rule::in(['user', 'assistant'])],
            'history.*.content' => ['required_with:history', 'string', 'max:500'],
        ]);

        return response()->json($chat->reply(
            $data['message'],
            $data['context'] ?? [],
            $data['history'] ?? []
        ));
    }
}
