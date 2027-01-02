<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A person's own layout of the app launcher in a panel: the pinned shortcuts in
 * their order and the default ones they removed. One row per person and panel;
 * kept on the server so that it follows the person to another browser.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('admin_launcher_states', function (Blueprint $table): void {
            $table->comment('Раскладка панели приложений пользователя: закреплённые ярлыки и убранные по умолчанию');

            $table->id();

            // Whose layout it is, usually an AdminUser.
            $table->string('owner_type')->comment('Класс (morph) владельца, то есть пользователя панели');
            $table->string('owner_id')->comment('Идентификатор владельца');

            $table->string('panel', 64)->default('admin')->comment('Панель (Panels), к которой относится раскладка');

            $table->json('pinned')->nullable()->comment('Закреплённые ярлыки необязательных: ключи по порядку');
            $table->json('removed')->nullable()->comment('Ярлыки «по умолчанию», которые человек убрал: ключи');

            $table->timestamps();

            $table->unique(['owner_type', 'owner_id', 'panel'], 'admin_launcher_states_owner_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_launcher_states');
    }
};
