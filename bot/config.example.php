<?php
// Bu faylni config.php nomi bilan nusxalang va qiymatlarni to'ldiring.
// config.php hech qachon git'ga qo'shilmaydi (.gitignore).
return [
    // @BotFather bergan token
    'bot_token'      => '123456:ABC-DEF...',
    // Bot username (@ belgisisiz) — havolalar uchun
    'bot_username'   => 'mangauz_bot',
    // Webhook so'rovlarini tekshirish uchun maxfiy so'z (o'zingiz o'ylab toping, 1-256 belgi: A-Z a-z 0-9 _ -)
    'webhook_secret' => 'uzun-tasodifiy-satr',
    // Mini App manzili (HTTPS shart)
    'webapp_url'     => 'https://sizning-domen.uz/webapp/',
    // Adminlar Telegram ID lari (raqam). O'z ID ingizni @userinfobot dan bilib olasiz
    'admins'         => [123456789],
    // SQLite bazasi joyi (public papkadan tashqarida bo'lsin)
    'db_path'        => __DIR__ . '/data/bot.sqlite',
    // Videolar saqlanadigan papka (public'dan TASHQARIDA bo'lsin) va havolalarni imzolash uchun maxfiy so'z
    'video_dir'      => __DIR__ . '/data/videos',
    'stream_secret'  => 'boshqa-uzun-tasodifiy-satr',
    // Premium narxi (Telegram Stars) va muddati (kun)
    'premium_price_stars' => 100,
    'premium_days'        => 30,
    // To'lov bo'yicha murojaat uchun (Telegram talab qiladi: /paysupport)
    'support_contact' => '@mangauz_admin',
    // Instagram sahifa
    'instagram_url'   => 'https://www.instagram.com/mangauz_ai/',
];
