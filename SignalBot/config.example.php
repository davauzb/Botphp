<?php
/**
 * Sozlamalar. Bu faylni config.php nomi bilan nusxalang va to'ldiring.
 * config.php gitga tushmaydi (.gitignore).
 */
return [
    'bot_token' => 'BOT_TOKENINGIZ',          // @BotFather dan
    'owner_id'  => 123456789,                 // Sizning Telegram ID (faqat siz foydalanasiz)
    'webapp_url' => 'https://sizning-domen.uz/SignalBot/webapp/', // HTTPS bo'lishi shart
    'twelvedata_key' => '',                   // twelvedata.com bepul kalit (forex/oltin). Bo'sh bo'lsa — Yahoo
    'data_mode' => 'live',                    // 'live' yoki 'demo' (sun'iy ma'lumot, faqat sinov)
    'dev_key' => '',                          // Brauzerda ochish uchun: webapp/?key=SHU (bo'sh = o'chiq)
    'timezone' => 'Asia/Tashkent',

    'entry_tf' => '1h',                       // kirish vaqt oralig'i: 15m | 1h | 4h
    'htf' => '4h',                            // trend vaqt oralig'i: 1h | 4h | 1d
    'history' => 3000,                        // backtest uchun shamlar soni
    'min_score' => 70,                        // eng kam ball (0–100)
    'auto_threshold' => true,                 // backtest tanlagan chegara kattaroq bo'lsa — o'shani olish
    'allow_without_edge' => false,            // tarixiy test salbiy bo'lsa ham signal yuborish (tavsiya etilmaydi)

    'risk' => [
        'sl_atr' => 1.5,                      // swing topilmasa SL = 1.5 ATR
        'tp1_r' => 1.0, 'tp2_r' => 2.0, 'tp3_r' => 3.0,
        'partials' => [0.5, 0.3, 0.2],        // TP1/TP2/TP3 da yopiladigan ulush
        'expire_bars' => 48,                  // shuncha shamda natija bo'lmasa — bozor narxida yopiladi
    ],

    // pip: 1 pip qiymati narxda; pip_value: 1 lot uchun 1 pip = $; spread: narx birligida
    'symbols' => [
        'XAUUSD' => ['name' => 'Oltin', 'source' => 'twelvedata', 'td' => 'XAU/USD', 'yahoo' => 'GC=F',
                     'pip' => 0.1, 'pip_value' => 10, 'spread' => 0.30, 'digits' => 2, 'session' => true,
                     'demo_price' => 2650, 'demo_vol' => 0.0012],
        'EURUSD' => ['name' => 'Yevro/Dollar', 'source' => 'twelvedata', 'td' => 'EUR/USD', 'yahoo' => 'EURUSD=X',
                     'pip' => 0.0001, 'pip_value' => 10, 'spread' => 0.00012, 'digits' => 5, 'session' => true,
                     'demo_price' => 1.08, 'demo_vol' => 0.0006],
        'GBPUSD' => ['name' => 'Funt/Dollar', 'source' => 'twelvedata', 'td' => 'GBP/USD', 'yahoo' => 'GBPUSD=X',
                     'pip' => 0.0001, 'pip_value' => 10, 'spread' => 0.00015, 'digits' => 5, 'session' => true,
                     'demo_price' => 1.27, 'demo_vol' => 0.0007],
        'USDJPY' => ['name' => 'Dollar/Iena', 'source' => 'twelvedata', 'td' => 'USD/JPY', 'yahoo' => 'JPY=X',
                     'pip' => 0.01, 'pip_value_quote' => 1000, 'spread' => 0.015, 'digits' => 3, 'session' => true,
                     'demo_price' => 150, 'demo_vol' => 0.0007],
        'BTCUSDT' => ['name' => 'Bitkoin', 'source' => 'binance', 'pip' => 1, 'spread' => 2, 'digits' => 1,
                      'session' => false, 'demo_price' => 95000, 'demo_vol' => 0.003],
        'ETHUSDT' => ['name' => 'Efir', 'source' => 'binance', 'pip' => 0.1, 'spread' => 0.2, 'digits' => 2,
                      'session' => false, 'demo_price' => 3400, 'demo_vol' => 0.0035],
    ],
];
