<?php
// WebApp kirish sahifasi. Versiya har yangilanishda o'zgaradi -> brauzer keshi avtomatik tozalanadi.
$v = trim(@file_get_contents(dirname(__DIR__) . '/version.txt') ?: '1');
$bust = $v . '-' . @filemtime(__DIR__ . '/app.js') . @filemtime(__DIR__ . '/fight.js') . @filemtime(__DIR__ . '/audio.js') . @filemtime(__DIR__ . '/moba.js') . @filemtime(__DIR__ . '/fight3d.js') . @filemtime(__DIR__ . '/world.js') . @filemtime(__DIR__ . '/admin.js') . @filemtime(__DIR__ . '/craft.js') . @filemtime(__DIR__ . '/style.css');
header('Cache-Control: no-cache, no-store, must-revalidate');
?><!doctype html>
<html lang="uz">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<title>Soyalar Dunyosi</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;800&family=Inter:wght@400;600;800&family=Philosopher:wght@700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="style.css?b=<?= htmlspecialchars($bust) ?>">
<script src="https://telegram.org/js/telegram-web-app.js"></script>
</head>
<body>
<div id="app">
  <header id="top" class="hidden">
    <div class="who" data-go="home"><img id="t-ava" alt=""><div><b id="t-name"></b><small id="t-lvl"></small></div></div>
    <div class="cur">
      <span class="pill" id="t-energy">⚡ 0</span>
      <span class="pill" id="t-gold">🪙 0</span>
      <span class="pill gem" id="t-gems" data-go="donate">💎 0 <i>+</i></span>
      <span class="pill" id="t-snd" onclick="soundSettings()">🔊</span>
    </div>
  </header>
  <main id="view"><div class="loader"><div class="sigil"></div><p>Soyalar uyg'onmoqda...</p></div></main>
  <nav id="nav" class="hidden">
    <button data-go="home"><span>🏠</span>Uy</button>
    <button data-go="hunt"><span>⚔️</span>O'ynash</button>
    <button data-go="inv"><span>🎒</span>Inventar</button>
    <button data-go="shop"><span>🛒</span>Do'kon</button>
    <button data-go="market"><span>🏪</span>Bozor</button>
    <button data-go="craft"><span>⚒️</span>Ustaxona</button>
  </nav>
</div>
<div id="modal" class="hidden"><div class="m-back"></div><div class="m-box"><button class="m-x">✕</button><div id="m-body"></div></div></div>
<div id="toast"></div>
<script>window.APP_VERSION = <?= json_encode($v) ?>;</script>
<script src="audio.js?b=<?= htmlspecialchars($bust) ?>"></script>
<script src="vendor/three.min.js?v=r128"></script>
<script src="fight3d.js?b=<?= htmlspecialchars($bust) ?>"></script>
<script src="fight.js?b=<?= htmlspecialchars($bust) ?>"></script>
<script src="moba.js?b=<?= htmlspecialchars($bust) ?>"></script>
<script src="world.js?b=<?= htmlspecialchars($bust) ?>"></script>
<script src="craft.js?b=<?= htmlspecialchars($bust) ?>"></script>
<script src="app.js?b=<?= htmlspecialchars($bust) ?>"></script>
<script src="admin.js?b=<?= htmlspecialchars($bust) ?>"></script>
<script src="ui3d.js?b=<?= htmlspecialchars($bust) ?>"></script>
</body>
</html>
