<?php
// 📚 O'yin ma'lumotlari: kamyobliklar, buyumlar, qobiliyatlar, joylar, maxluqlar, do'kon.
// Yangi buyum/qobiliyat qo'shish uchun shu faylni tahrirlab /yangilash yuboring.

const RARITIES = [
    0 => ['name' => 'Oddiy',       'emoji' => '⚪', 'color' => '#9aa4b1', 'mult' => 1.0, 'cap' => 0,    'sell' => 40,    'art' => 'simple worn craftsmanship'],
    1 => ['name' => 'Noyob',       'emoji' => '🔵', 'color' => '#3b8bff', 'mult' => 1.45, 'cap' => 0,   'sell' => 120,   'art' => 'fine craftsmanship, faint blue magical glow'],
    2 => ['name' => 'Epik',        'emoji' => '🟣', 'color' => '#a54bff', 'mult' => 2.1, 'cap' => 0,    'sell' => 450,   'art' => 'epic, glowing purple runes, magical particles'],
    3 => ['name' => 'Afsonaviy',   'emoji' => '🟡', 'color' => '#ffb423', 'mult' => 3.0, 'cap' => 1000, 'sell' => 1800,  'art' => 'legendary, radiant golden aura, ornate gold filigree'],
    4 => ['name' => 'Mifik',       'emoji' => '🔴', 'color' => '#ff3b4e', 'mult' => 4.3, 'cap' => 200,  'sell' => 7000,  'art' => 'mythic, crimson flames, ancient glowing sigils, divine power'],
    5 => ['name' => 'Taqiqlangan', 'emoji' => '⚫', 'color' => '#18e0d0', 'mult' => 6.2, 'cap' => 25,   'sell' => 25000, 'art' => 'forbidden cursed artifact, swirling void energy, cosmic black and cyan, otherworldly'],
];

const SLOTS = [
    'weapon' => ['name' => 'Qurol',     'emoji' => '⚔️'],
    'armor'  => ['name' => 'Zirh',      'emoji' => '🛡'],
    'helmet' => ['name' => "Dubulg'a",  'emoji' => '⛑'],
    'boots'  => ['name' => 'Etik',      'emoji' => '👢'],
    'amulet' => ['name' => 'Tumor',     'emoji' => '📿'],
    'ring'   => ['name' => 'Uzuk',      'emoji' => '💍'],
];

const STAT_NAMES = [
    'atk' => ['Hujum', '⚔️'], 'def' => ['Himoya', '🛡'], 'hp' => ['Jon', '❤️'],
    'spd' => ['Tezlik', '⚡'], 'luck' => ['Omad', '🍀'], 'mana' => ['Mana', '🔮'],
];

// id => [slot, nom, tier(1-5), bazaviy statlar, rasm tavsifi]
const ITEMS = [
    'rusty_sword'   => ['weapon', 'Zanglagan qilich',    1, ['atk' => 6], 'a rusty iron sword'],
    'hunter_bow'    => ['weapon', 'Ovchi kamoni',        1, ['atk' => 5, 'spd' => 2], 'a wooden hunter bow with arrows'],
    'frost_blade'   => ['weapon', "Muz tig'i",           2, ['atk' => 12, 'spd' => 1], 'an ice crystal sword covered in frost'],
    'storm_spear'   => ['weapon', "Bo'ron nayzasi",      3, ['atk' => 20, 'spd' => 3], 'a spear crackling with lightning'],
    'blood_axe'     => ['weapon', 'Qonli bolta',         3, ['atk' => 26], 'a huge crimson battle axe dripping blood'],
    'shadow_scythe' => ['weapon', "Soya o'rog'i",        4, ['atk' => 38, 'luck' => 3], 'a dark scythe made of living shadows'],
    'dragon_fang'   => ['weapon', 'Ajdar tishi',         5, ['atk' => 55, 'hp' => 40], 'a greatsword forged from a dragon fang, embers'],
    'void_staff'    => ['weapon', "Bo'shliq hassasi",    5, ['atk' => 48, 'mana' => 40], 'a mage staff holding a tiny black hole'],
    'leather_vest'  => ['armor',  'Charm nimcha',        1, ['def' => 5, 'hp' => 15], 'a leather adventurer vest'],
    'chain_mail'    => ['armor',  'Halqali sovut',       2, ['def' => 10, 'hp' => 30], 'a chainmail armor'],
    'frost_plate'   => ['armor',  'Muz sovuti',          3, ['def' => 18, 'hp' => 50], 'a plate armor made of blue ice'],
    'shadow_cloak'  => ['armor',  'Soya plashi',         4, ['def' => 22, 'spd' => 5, 'hp' => 60], 'a hooded cloak woven from shadows'],
    'dragon_scale'  => ['armor',  'Ajdar tangachasi',    5, ['def' => 36, 'hp' => 120], 'a full armor of red dragon scales'],
    'iron_cap'      => ['helmet', 'Temir qalpoq',        1, ['def' => 3, 'hp' => 10], 'a simple iron helmet'],
    'horned_helm'   => ['helmet', "Shoxli dubulg'a",     3, ['def' => 9, 'atk' => 4, 'hp' => 25], 'a viking horned helmet'],
    'crown_of_ash'  => ['helmet', 'Kul toji',            5, ['def' => 16, 'mana' => 30, 'hp' => 60], 'a burnt crown smoldering with ash'],
    'wanderer_boots'=> ['boots',  'Sayyoh etigi',        1, ['spd' => 3, 'def' => 1], 'worn leather travel boots'],
    'wind_boots'    => ['boots',  'Shamol etigi',        3, ['spd' => 8, 'def' => 3], 'winged boots surrounded by wind'],
    'phantom_steps' => ['boots',  'Arvoh qadamlari',     5, ['spd' => 15, 'def' => 6, 'luck' => 4], 'ghostly translucent boots'],
    'wolf_tooth'    => ['amulet', "Bo'ri tishi tumori",  1, ['atk' => 2, 'luck' => 2], 'a necklace with a wolf tooth'],
    'moon_amulet'   => ['amulet', 'Oy tumori',           3, ['mana' => 25, 'luck' => 4], 'a silver crescent moon amulet'],
    'eye_of_abyss'  => ['amulet', "Tubsizlik ko'zi",     5, ['atk' => 15, 'luck' => 10, 'mana' => 30], 'an amulet with a glowing demonic eye'],
    'copper_ring'   => ['ring',   'Mis uzuk',            1, ['hp' => 10, 'luck' => 1], 'a simple copper ring'],
    'ruby_ring'     => ['ring',   'Yoqut uzuk',          2, ['atk' => 6, 'hp' => 15], 'a gold ring with a ruby'],
    'ring_of_fate'  => ['ring',   'Taqdir uzugi',        4, ['luck' => 10, 'atk' => 8, 'hp' => 30], 'a ring with spinning runes of destiny'],
];

const ELEMENTS = [
    'olov'   => ['name' => 'Olov',   'emoji' => '🔥', 'art' => 'fire mage warrior, flames'],
    'suv'    => ['name' => 'Suv',    'emoji' => '🌊', 'art' => 'water and ice sorcerer, frost'],
    'shamol' => ['name' => 'Shamol', 'emoji' => '🌪', 'art' => 'storm wind warrior, lightning'],
    'soya'   => ['name' => 'Soya',   'emoji' => '🌑', 'art' => 'shadow assassin, dark mist'],
];

const TRAITS = [
    'gazab' => ['name' => "G'azab", 'fx' => ['dmg' => 12]],
    'aql'   => ['name' => 'Aql',    'fx' => ['skill' => 20, 'manaregen' => 3]],
    'sabr'  => ['name' => 'Sabr',   'fx' => ['hp' => 12, 'def' => 10]],
    'qasos' => ['name' => 'Qasos',  'fx' => ['reflect' => 8, 'crit' => 4]],
];

const DOORS = [
    'oltin' => ['name' => 'Oltin eshik',  'fx' => ['gold' => 15]],
    'qora'  => ['name' => 'Qora eshik',   'fx' => ['dodge' => 3]],   // + kamyob qobiliyat ehtimoli yuqori
    'qonli' => ['name' => 'Qonli eshik',  'fx' => ['lifesteal' => 4]],
    'yorug' => ['name' => "Yorug' eshik", 'fx' => ['xp' => 12, 'regen' => 1]],
];

// Effekt kalitlari tavsifi (WebApp'da ko'rsatish uchun)
const FX_NAMES = [
    'dmg' => ['Zarar', '%'], 'crit' => ['Kritik ehtimoli', '%'], 'critx' => ['Kritik kuchi', '%'],
    'dodge' => ['Chetlab o\'tish', '%'], 'lifesteal' => ['Jon so\'rish', '%'], 'regen' => ['Har raund tiklanish', '%'],
    'def' => ['Himoya', '%'], 'hp' => ['Maks. jon', '%'], 'spd' => ['Tezlik', '%'], 'stun' => ['Karaxt qilish', '%'],
    'extra' => ['Qo\'shimcha zarba', '%'], 'reflect' => ['Zararni qaytarish', '%'], 'revive' => ['Qayta tirilish', '% jon bilan'],
    'burn' => ['Kuydirish (har raund)', '% hujumdan'], 'gold' => ['Oltin', '%'], 'xp' => ['Tajriba', '%'],
    'skill' => ['Qobiliyat zarbasi', '%'], 'manaregen' => ['Mana tiklanishi', ''], 'night' => ['Tunda zarar', '%'],
    'all' => ['Barcha statlar', '%'], 'execute' => ['Qatl (jon <20%)', '%'],
];

// Sir ochish shartlari (har bir stixiya uchun 2, 3 va 4-bosqich)
const UNLOCKS = [
    'olov'   => [2 => ['kills', 50, 10],       3 => ['boss_kills', 5, 25],   4 => ['boss_kills', 30, 50]],
    'suv'    => [2 => ['chests', 5, 10],       3 => ['streak', 7, 25],       4 => ['kills', 1000, 50]],
    'shamol' => [2 => ['pvp_wins', 10, 10],    3 => ['kills', 300, 25],      4 => ['pvp_wins', 100, 50]],
    'soya'   => [2 => ['night_kills', 20, 10], 3 => ['night_kills', 100, 25], 4 => ['boss_kills', 20, 50]],
    'any'    => [2 => ['kills', 100, 10],      3 => ['chests', 30, 25],      4 => ['pvp_wins', 50, 50]],
];

const UNLOCK_HINTS = [
    'kills'       => 'Belgi qon hidini sezadi... ko\'proq maxluqni yeng.',
    'boss_kills'  => 'Ulkan soyalarning yuragi belgini uyg\'otadi.',
    'night_kills' => 'Belgi faqat yarim tunda titraydi...',
    'chests'      => 'Qadimiy sandiqlarda eski xotira yashiringan.',
    'streak'      => 'Har kuni qaytgan kishiga sir ochiladi.',
    'pvp_wins'    => 'Boshqa uyg\'onganlar bilan to\'qnashuv belgini charxlaydi.',
];

const STAGE_NAMES = [1 => 'Uyg\'onish', 2 => 'Sir', 3 => 'Kuch', 4 => 'Ilohiy uyg\'onish'];

// id => [nom, stixiya, kamyoblik, [skill nomi, ko'paytma, mana], [1..4 bosqich effektlari], rasm tavsifi]
const ABILITIES = [
    'olov_uchqun'   => ['Olov uchquni',      'olov',   0, ['Uchqun', 1.6, 15],            [['burn' => 5], ['crit' => 5], ['dmg' => 10], ['all' => 10, 'burn' => 10]], 'a small magical fire spark in a palm'],
    'qizil_yurak'   => ['Qizil yurak',       'olov',   1, ['Yurak alangasi', 1.9, 20],    [['dmg' => 8, 'hp' => 5], ['regen' => 2], ['lifesteal' => 8], ['all' => 15]], 'a burning crimson heart'],
    'vulqon'        => ['Vulqon g\'azabi',   'olov',   2, ['Lava to\'lqini', 2.3, 25],    [['dmg' => 15], ['burn' => 12], ['stun' => 10], ['all' => 20, 'dmg' => 20]], 'an erupting volcano made of rage'],
    'feniks'        => ['Feniks qoni',       'olov',   3, ['Feniks qanoti', 2.6, 30],     [['regen' => 3, 'burn' => 8], ['revive' => 30], ['revive' => 30, 'burn' => 7], ['all' => 30, 'revive' => 40]], 'a phoenix rising from fire'],
    'quyosh'        => ['Quyosh yutuvchi',   'olov',   5, ['Qora quyosh', 3.6, 45],       [['dmg' => 30, 'burn' => 15], ['crit' => 15, 'critx' => 50], ['execute' => 15], ['all' => 60]], 'a black sun being devoured, eclipse'],
    'tomchi'        => ['Shifobaxsh tomchi', 'suv',    0, ['Suv o\'qi', 1.5, 12],         [['regen' => 2], ['hp' => 8], ['def' => 8], ['all' => 10]], 'a glowing healing water drop'],
    'muz_nafas'     => ['Muz nafasi',        'suv',    1, ['Muz bo\'roni', 1.9, 20],      [['stun' => 6], ['def' => 10], ['dmg' => 12], ['all' => 15, 'stun' => 8]], 'icy breath freezing the air'],
    'okean'         => ['Okean qa\'ri',      'suv',    2, ['Girdob', 2.2, 25],            [['hp' => 15, 'regen' => 2], ['reflect' => 10], ['stun' => 10], ['all' => 20]], 'a dark ocean abyss whirlpool'],
    'vaqt_muzi'     => ['Vaqtni muzlatish',  'suv',    3, ['Abadiy qish', 2.7, 35],       [['spd' => 20, 'dodge' => 8], ['stun' => 15], ['extra' => 15], ['all' => 30]], 'a frozen hourglass stopping time'],
    'leviafan'      => ['Leviafan uyg\'onishi','suv',  4, ['Leviafan to\'lqini', 3.2, 40], [['hp' => 25, 'dmg' => 15], ['reflect' => 20], ['regen' => 5], ['all' => 45]], 'a giant leviathan sea serpent rising'],
    'tez_qadam'     => ['Tez qadam',         'shamol', 0, ['Shamol tig\'i', 1.5, 12],     [['spd' => 10, 'dodge' => 4], ['extra' => 6], ['crit' => 5], ['all' => 10]], 'swift wind trails around running feet'],
    'chaqmoq'       => ['Chaqmoq zarbasi',   'shamol', 1, ['Momaqaldiroq', 2.0, 20],      [['crit' => 8], ['stun' => 6], ['extra' => 10], ['all' => 15, 'critx' => 30]], 'a lightning bolt striking'],
    'boron'         => ['Bo\'ron ko\'zi',    'shamol', 2, ['Tornado', 2.3, 25],           [['dodge' => 10, 'spd' => 15], ['extra' => 12], ['crit' => 12], ['all' => 20]], 'the eye of a giant storm'],
    'osmon_hukmi'   => ['Osmon hukmi',       'shamol', 3, ['Samoviy hukm', 2.8, 35],      [['crit' => 15, 'critx' => 40], ['stun' => 12], ['execute' => 10], ['all' => 30]], 'heavenly judgment, divine lightning from clouds'],
    'taqdir'        => ['Taqdir shamoli',    'shamol', 5, ['Taqdir qaychisi', 3.5, 45],   [['dodge' => 18, 'extra' => 20], ['gold' => 50, 'xp' => 30], ['execute' => 20], ['all' => 60]], 'golden threads of fate cut by wind scissors'],
    'soya_qadam'    => ['Soya qadami',       'soya',   0, ['Soya pichog\'i', 1.5, 12],    [['dodge' => 6], ['night' => 10], ['crit' => 6], ['all' => 10]], 'a figure stepping out of shadows'],
    'qon_sorish'    => ['Qon so\'rish',      'soya',   1, ['Qonli tishlash', 1.9, 20],    [['lifesteal' => 10], ['night' => 12], ['regen' => 2], ['all' => 15, 'lifesteal' => 10]], 'vampire fangs, blood moon'],
    'soya_yeyuvchi' => ['Soya yeyuvchi',     'soya',   2, ['Soyani yutish', 2.4, 25],     [['lifesteal' => 12], ['dodge' => 12], ['execute' => 8], ['all' => 25]], 'a creature devouring shadows'],
    'soya_klon'     => ['Soya klon',         'soya',   3, ['Klonlar hujumi', 2.7, 35],    [['extra' => 18], ['dodge' => 12], ['extra' => 12, 'night' => 20], ['all' => 30]], 'multiple shadow clones of a warrior'],
    'qora_tuynuk'   => ['Qora tuynuk',       'soya',   4, ['Hodisa ufqi', 3.3, 40],       [['dmg' => 25, 'lifesteal' => 10], ['stun' => 15], ['execute' => 15], ['all' => 45]], 'a black hole swallowing light'],
    'xudo_lanati'   => ['Xudolar la\'nati',  'soya',   5, ['La\'nat', 3.8, 50],           [['dmg' => 35, 'lifesteal' => 15], ['reflect' => 25], ['revive' => 50], ['all' => 70]], 'a cursed god in chains, dark divine'],
    'temir_teri'    => ['Temir teri',        'any',    0, ['Temir musht', 1.4, 10],       [['def' => 12], ['hp' => 10], ['reflect' => 8], ['all' => 10]], 'skin turning into iron'],
    'oltin_qol'     => ['Oltin qo\'l',       'any',    1, ['Oltin zarba', 1.7, 18],       [['gold' => 25], ['xp' => 20], ['gold' => 25], ['all' => 15, 'gold' => 25]], 'a golden glowing hand with coins'],
    'ruh_chaqirish' => ['Ruh chaqirish',     'any',    2, ['Ruhlar to\'dasi', 2.2, 25],   [['extra' => 10, 'regen' => 2], ['hp' => 15], ['revive' => 40], ['all' => 22]], 'a necromancer summoning spirits'],
    'abadiy_uyqu'   => ['Abadiy uyqu',       'any',    4, ['Uyqu la\'nati', 3.1, 40],     [['stun' => 15], ['dmg' => 20], ['execute' => 12], ['all' => 45]], 'eternal sleep, a moth of dreams'],
];

// Joylar: id => [nom, min daraja, maks daraja, buyum tier, [maxluqlar], boss, rasm]
const LOCATIONS = [
    'orman'   => ["Qorong'u o'rmon",   1,  10, 1, ["Bo'ri", 'Goblin', "Zaharli o'rgimchak"], "O'rmon jodugari", 'a dark haunted forest at night'],
    'tog'     => ["Muz tog'lari",      10, 20, 2, ['Muz troll', 'Yeti', "Qor bo'risi"], 'Muz giganti', 'frozen ice mountains in a blizzard'],
    'chol'    => ['Qonli cho\'l',      20, 30, 3, ['Qum iloni', 'Mumiyo', 'Chayon'], 'Chayon qiroli', 'a red blood desert with ruins'],
    'botqoq'  => ['Zaharli botqoq',    30, 40, 4, ['Botqoq maxluqi', 'Zombi', 'Gidra boshi'], 'Uch boshli gidra', 'a toxic green swamp with fog'],
    'vulqon'  => ['Vulqon zindoni',    40, 55, 5, ['Olov elementali', 'Lava golem', 'Yosh ajdar'], 'Qadimiy ajdar', 'a volcanic dungeon with lava rivers'],
    'soyalar' => ['Soyalar o\'lkasi',  55, 99, 5, ['Soya ritsari', "Bo'shliq ko'zi", 'Yiqilgan farishta'], 'Soyalar Hukmdori', 'a realm of shadows with a purple void sky'],
];

const MONSTER_ART = [
    "Bo'ri" => 'a snarling dark wolf', 'Goblin' => 'a green goblin with a dagger', "Zaharli o'rgimchak" => 'a giant poisonous spider',
    "O'rmon jodugari" => 'a forest witch with glowing eyes', 'Muz troll' => 'an ice troll', 'Yeti' => 'a furious yeti',
    "Qor bo'risi" => 'a white snow wolf', 'Muz giganti' => 'a colossal frost giant', 'Qum iloni' => 'a giant sand serpent',
    'Mumiyo' => 'an undead mummy', 'Chayon' => 'a giant desert scorpion', 'Chayon qiroli' => 'a crowned scorpion king',
    'Botqoq maxluqi' => 'a swamp monster made of mud', 'Zombi' => 'a rotting zombie', 'Gidra boshi' => 'a hydra head',
    'Uch boshli gidra' => 'a three-headed hydra', 'Olov elementali' => 'a fire elemental', 'Lava golem' => 'a lava golem',
    'Yosh ajdar' => 'a young red dragon', 'Qadimiy ajdar' => 'an ancient colossal dragon', 'Soya ritsari' => 'a shadow knight',
    "Bo'shliq ko'zi" => 'a floating void eye monster', 'Yiqilgan farishta' => 'a fallen dark angel', 'Soyalar Hukmdori' => 'the lord of shadows on a throne',
];

// Sandiqlar: id => [nom, narx, valyuta, kamyoblik og'irliklari]
const CHESTS = [
    'wood'    => ["Yog'och sandiq",     600,  'gold', [70, 25, 5, 0, 0, 0],      'a wooden treasure chest'],
    'silver'  => ['Kumush sandiq',      2500, 'gold', [35, 42, 19, 4, 0, 0],     'a silver treasure chest'],
    'crystal' => ['Kristall sandiq',    60,   'gems', [0, 40, 38, 17, 4.4, 0.6], 'a glowing blue crystal treasure chest'],
    'royal'   => ['Afsonaviy sandiq',   220,  'gems', [0, 0, 40, 40, 16, 4],     'a royal golden legendary treasure chest with jewels'],
];

// Donat paketlari (so'm) va Telegram Stars paketlari
const GEM_PACKS = [
    'p1' => ['sum' => 10000,  'stars' => 50,   'gems' => 100],
    'p2' => ['sum' => 25000,  'stars' => 120,  'gems' => 270],
    'p3' => ['sum' => 50000,  'stars' => 240,  'gems' => 600],
    'p4' => ['sum' => 100000, 'stars' => 480,  'gems' => 1300],
    'p5' => ['sum' => 250000, 'stars' => 1200, 'gems' => 3500],
];

// Rejimlar qaysi darajadan ochiladi (o'yinchi asta-sekin o'rganadi)
const MODE_LEVEL = ['hunt' => 1, 'world' => 2, 'arena' => 3, 'boss' => 4, 'moba' => 5];
const MODE_NAME = ['hunt' => 'Ov', 'world' => 'Sarguzasht', 'arena' => 'Arena', 'boss' => 'Boss', 'moba' => 'Soyalar Jangi 5v5'];

function mode_check(array $p, string $mode): void
{
    if ((int)$p['level'] < MODE_LEVEL[$mode]) throw new GameError('🔒 ' . MODE_NAME[$mode] . ' ' . MODE_LEVEL[$mode] . '-darajadan ochiladi.');
}

const ENERGY_MAX = 30;
const ENERGY_REGEN_SEC = 180;
const POTION_PRICE = 150;
const ENERGY_REFILL_GEMS = 15;
const REROLL_GEMS = 350;
const MARKET_FEE = 5; // %
const MAX_PLUS = 15;
