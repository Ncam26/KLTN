<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Court extends Model
{
    protected $fillable = [
        'code',
        'name',
        'area',
        'latitude',
        'longitude',
        'price',
        'rate_bands',
        'opening_time',
        'closing_time',
        'amenities',
        'rating',
        'image',
        'status',
        'maintenance_reason',
        'maintenance_description',
        'maintenance_start',
        'maintenance_end',
        'maintenance_source',
    ];

    protected $casts = [
        'price' => 'integer',
        'rate_bands' => 'array',
        'rating' => 'float',
        'amenities' => 'array',
        'latitude' => 'float',
        'longitude' => 'float',
        'maintenance_start' => 'date:Y-m-d',
        'maintenance_end' => 'date:Y-m-d',
    ];

    public function getImageAttribute(?string $value): ?string
    {
        if (! $value) {
            return $value;
        }

        // Local uploads follow the current backend when its host or port changes.
        $path = parse_url($value, PHP_URL_PATH);
        $host = parse_url($value, PHP_URL_HOST);
        if (is_string($path) && str_starts_with($path, '/storage/courts/') &&
            (! $host || in_array($host, ['localhost', '127.0.0.1', '::1'], true))) {
            return url($path);
        }

        return $value;
    }

    public function bookings()
    {
        return $this->hasMany(Booking::class);
    }

    public function equipment()
    {
        return $this->hasMany(Equipment::class);
    }
}
