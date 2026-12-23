<?php

namespace App\Services;

use Illuminate\Support\Str;

class ChatTimeFilter
{
    public function apply(string $message, array $parsed, array &$context): ?string
    {
        $message = str_replace(['–', '—', 'tôi', 'tới'], ['-', '-', 'minh', 'den'], Str::lower($message));
        $text = Str::ascii($message);
        $text = preg_replace('/\btoi da\b/', '', $text);
        $clock = '(?:[01]?\d|2[0-3])';
        $unit = '(?:\s*(?:gio|h)(?:[0-5]\d)?|:[0-5]\d)';
        $part = '(?:\s*(?:sang|chieu|toi))?';
        $pair = "/\b($clock$unit?$part)\s*(den|hoac|hay|or|-|va|(?<=gio)|(?<=h)|(?<=\d\d:\d\d))\s*($clock$unit$part)\b/";
        if (preg_match($pair, $text, $m)) {
            $context['start_times'] = [];
            $context['earliest_time'] = null;
            $context['period'] = 'any';
            $context['duration'] = $parsed['duration'];
            $first = $this->minutes($m[1], $text);
            $last = $this->minutes($m[3], $text);
            $a = $this->format($first);
            $b = $this->format($last);
            if (! $m[2] || $m[2] === 'va') {
                return "Bạn muốn chơi từ $a đến $b hay tìm sân bắt đầu lúc $a hoặc $b?";
            }
            if (in_array($m[2], ['hoac', 'hay', 'or'], true)) {
                $context['start_times'] = [$a, $b];
                return null;
            }
            if (! in_array($last - $first, [60, 120, 180], true)) {
                return 'Bạn chọn khoảng giờ liên tục dài 1, 2 hoặc 3 tiếng nhé.';
            }
            $context['start_times'] = [$a];
            $context['duration'] = intdiv($last - $first, 60);
            return null;
        }

        if (preg_match("/\b((?:tu|sau)\s+)?($clock$unit$part)\b/", $text, $m)
            && ! preg_match('/^[1-3]\s*(gio|h)$/', $m[2])) {
            $time = $this->format($this->minutes($m[2], $text));
            $context['start_times'] = $m[1] ? [] : [$time];
            $context['earliest_time'] = $m[1] ? $time : null;
            $context['period'] = ! $m[1] ? 'any' : match (true) {
                str_contains($text, 'sang') => 'morning',
                str_contains($text, 'toi') => 'evening',
                str_contains($text, 'chieu') => 'afternoon',
                default => 'any',
            };
        } elseif (preg_match('/\b(buoi|sang|chieu|toi nay|toi mai|gio nao cung duoc|bat ky gio nao)\b/', $text)) {
            $context['start_times'] = [];
        } elseif (! empty($context['start_times'])) {
            $context['earliest_time'] = null;
            $context['period'] = 'any';
        }
        return null;
    }

    private function minutes(string $clock, string $text): int
    {
        $hour = (int) $clock;
        if ($hour < 12 && ! str_contains($clock, 'sang')
            && preg_match('/\b(chieu|toi)\b/', $clock.' '.preg_replace('/\btoi (muon|can|dat|tim)\b/', '', $text))) {
            $hour += 12;
        }
        preg_match('/[:h](\d{2})/', $clock, $minute);
        return $hour * 60 + (int) ($minute[1] ?? 0);
    }

    private function format(int $minutes): string
    {
        return sprintf('%02d:%02d', intdiv($minutes, 60), $minutes % 60);
    }
}
