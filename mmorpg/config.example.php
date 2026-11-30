<?php
// ⚙️ Bu faylni config.php nomi bilan nusxalab, qiymatlarni to'ldiring.
// config.php /yangilash paytida HECH QACHON o'zgartirilmaydi.
return [
    // @BotFather dan olingan token
    'bot_token'    => '123456:ABC-DEF...',
    'bot_username' => 'SoyalarDunyosiBot',

    // Adminlar Telegram ID raqamlari
    'admins'       => [123456789],

    // Bot joylashgan papkaning to'liq manzili (oxirida / yo'q), HTTPS bo'lishi shart
    'base_url'     => 'https://sizningsayt.uz/mmorpg',

    // install.php va ichki so'rovlar uchun maxfiy kalit (o'zingiz o'ylab toping)
    'admin_key'    => 'BU_YERGA_UZUN_TASODIFIY_SOZ',

    // SQLite baza fayli
    'db_path'      => __DIR__ . '/data/game.db',

    // 🔄 /yangilash: kod shu GitHub repodan yuklab olinadi
    'update' => [
        'repo'         => 'davauzb/Botphp',
        'branch'       => 'main',
        'subdir'       => 'mmorpg',  // repodagi papka
        'github_token' => '',        // repo private bo'lsa: GitHub token (repo:read)
    ],

    // 💳 Donat
    'payment' => [
        'card_number'    => '9860 0000 0000 0000',
        'card_holder'    => 'ISM FAMILIYA',
        // Humobot / to'lov xabarlari keladigan kanal yoki guruh ID (bot admin bo'lishi kerak). 0 = o'chiq
        'listen_chat_id' => 0,
        // pay.php ga so'rov yuborish uchun maxfiy kalit
        'secret'         => 'PAY_SECRET_KALIT',
        // Hisob-faktura amal qilish vaqti (soniya)
        'invoice_ttl'    => 900,
        // Telegram Stars orqali to'lov (to'liq avtomatik)
        'stars_enabled'  => true,
        // To'lovlar haqida xabar boradigan kanal (ixtiyoriy, masalan -100123...)
        'log_chat_id'    => 0,
    ],

    // 🎨 Rasm generatsiyasi (ochiq va bepul: pollinations.ai)
    'images' => [
        'model' => 'flux',
        'cache' => true,
    ],
];
