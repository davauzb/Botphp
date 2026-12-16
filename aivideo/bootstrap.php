<?php
declare(strict_types=1);
require __DIR__ . '/src/App.php';
$cfgFile = getenv('BOT_CONFIG') ?: __DIR__ . '/config.php';
if (!is_file($cfgFile)) {
    fwrite(STDERR, "config.php topilmadi. Avval: cp config.example.php config.php\n");
    exit(1);
}
return new App(require $cfgFile);
