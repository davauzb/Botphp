<?php
// Bu faylni config.php nomi bilan nusxalang va qiymatlarni to'ldiring.
// config.php .gitignore ichida — token GitHub'ga chiqib ketmaydi.

return [
    // @BotFather bergan token
    'token'    => '123456789:AAAA_bu_yerga_token',

    // Admin(lar)ning Telegram ID raqami (@userinfobot orqali bilib olasiz)
    'admins'   => [111111111],

    // Majburiy obuna kanallari (bo'sh qoldirsangiz — tekshirilmaydi).
    // Bot shu kanallarda ADMIN bo'lishi shart.
    'channels' => [
        // '@kanal_username',
    ],

    // Ma'lumotlar saqlanadigan papka
    'data_dir' => __DIR__ . '/data',
];
