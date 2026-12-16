<?php
// Nusxa oling: cp config.example.php config.php  — va qiymatlarni to'ldiring.
// Kalitlarni muhit o'zgaruvchilari (BOT_TOKEN, FAL_KEY) orqali ham berish mumkin.
return [
    'bot_token'      => getenv('BOT_TOKEN') ?: 'BOT_TOKEN_BU_YERGA',   // @BotFather bergan token
    'fal_key'        => getenv('FAL_KEY') ?: 'FAL_KEY_BU_YERGA',       // https://fal.ai/dashboard/keys
    'webhook_secret' => getenv('WEBHOOK_SECRET') ?: '',               // ixtiyoriy, setwebhook.php bilan bir xil bo'lsin
    'admin_ids'      => [123456789],    // o'zingizning Telegram ID raqamingiz (@userinfobot dan bilib olasiz)
    'free_credits'   => 3,              // yangi foydalanuvchiga beriladigan bepul kredit
    'job_timeout'    => 30 * 60,        // shuncha soniyadan keyin tayyor bo'lmasa — bekor, kredit qaytariladi
    'db_path'        => __DIR__ . '/data/bot.db',
    'telegram_api'   => 'https://api.telegram.org',
    'fal_queue'      => 'https://queue.fal.run',

    // AI modellar. Model ID lari o'zgarib turadi — https://fal.ai/models dan tekshirib yangilang.
    // i2v = rasmdan video, t2v = matndan video, extra = modelga qo'shimcha parametrlar.
    'models' => [
        'hailuo' => [
            'title'  => 'Hailuo 02',
            'cost'   => 1,
            'i2v'    => 'fal-ai/minimax/hailuo-02/standard/image-to-video',
            't2v'    => 'fal-ai/minimax/hailuo-02/standard/text-to-video',
            'aspect' => false,
            'extra'  => ['duration' => '6'],
        ],
        'kling' => [
            'title'  => 'Kling 2.1',
            'cost'   => 2,
            'i2v'    => 'fal-ai/kling-video/v2.1/standard/image-to-video',
            't2v'    => 'fal-ai/kling-video/v2.1/master/text-to-video',
            'aspect' => true,
            'extra'  => ['duration' => '5'],
        ],
        'veo' => [
            'title'  => 'Google Veo 3 Fast (ovozli)',
            'cost'   => 4,
            'i2v'    => 'fal-ai/veo3/fast/image-to-video',
            't2v'    => 'fal-ai/veo3/fast',
            'aspect' => true,
            'extra'  => [],
        ],
    ],

    // Higgsfield uslubidagi kamera harakatlari — promptga qo'shiladi.
    'motions' => [
        'none'        => ['🎞 Oddiy',        ''],
        'dolly_in'    => ['🎥 Dolly In',     'slow cinematic dolly in camera movement toward the subject'],
        'dolly_out'   => ['🎥 Dolly Out',    'slow cinematic dolly out camera movement away from the subject'],
        'orbit'       => ['🔄 360 Orbit',    'camera smoothly orbits 360 degrees around the subject'],
        'crash_zoom'  => ['💥 Crash Zoom',   'fast dramatic crash zoom into the subject'],
        'fpv'         => ['🚁 FPV Drone',    'fast FPV drone fly-through shot with dynamic movement'],
        'crane_up'    => ['⬆️ Crane Up',     'camera cranes up and rises high, revealing the whole scene'],
        'handheld'    => ['📱 Handheld',     'handheld camera with natural subtle shake, documentary style'],
        'bullet_time' => ['⏱ Bullet Time',  'bullet time effect, frozen moment while the camera rotates around'],
        'slowmo'      => ['🐢 Slow Motion',  'dramatic slow motion, cinematic lighting'],
    ],
];
