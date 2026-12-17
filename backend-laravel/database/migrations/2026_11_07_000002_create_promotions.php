<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('promotions', function (Blueprint $table) {
            $table->id();
            $table->string('code', 40)->unique();
            $table->string('title');
            $table->unsignedInteger('percent');
            $table->unsignedBigInteger('min_amount')->default(0);
            $table->date('starts_on');
            $table->date('ends_on');
            $table->boolean('active')->default(true);
            $table->timestamps();
        });
        Schema::table('bookings', function (Blueprint $table) {
            $table->string('promotion_code', 40)->nullable();
            $table->unsignedBigInteger('discount_amount')->default(0);
            $table->timestamp('paid_at')->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::table('bookings', fn (Blueprint $table) => $table->dropColumn(['promotion_code', 'discount_amount', 'paid_at']));
        Schema::dropIfExists('promotions');
    }
};
