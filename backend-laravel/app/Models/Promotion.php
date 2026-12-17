<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Promotion extends Model
{
    protected $fillable = ['code', 'title', 'percent', 'min_amount', 'starts_on', 'ends_on', 'active'];

    protected $casts = ['active' => 'boolean', 'percent' => 'integer', 'min_amount' => 'integer'];
}
