<?php
/** CLI: php backtest.php [XAUUSD] — backtestni qayta hisoblash va hisobot. */
if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }
require __DIR__ . '/bootstrap.php';
$e = new Engine(app_config());
$list = isset($argv[1]) ? [$argv[1]] : array_keys($e->cfg['symbols']);
foreach ($list as $s) {
    try { $bt = $e->backtest($s, true); } catch (Throwable $x) { echo "$s: {$x->getMessage()}\n"; continue; }
    $t = $bt['test']; $f = $bt['full'];
    printf("%-8s shamlar=%d nomzod=%d chegara=%d\n", $s, $bt['bars'], $bt['candidates'], $bt['chosen_threshold']);
    printf("  OOS (30%%): n=%d yutuq=%s%% (min %s%%) TP1=%s%% avgR=%s PF=%s DD=%sR\n", $t['trades'] ?? 0, $t['win_rate'] ?? '-', $t['win_rate_low'] ?? '-', $t['tp1_rate'] ?? '-', $t['avg_r'] ?? '-', $t['profit_factor'] ?? '-', $t['max_dd_r'] ?? '-');
    printf("  Hammasi : n=%d yutuq=%s%% avgR=%s jami=%sR\n", $f['trades'] ?? 0, $f['win_rate'] ?? '-', $f['avg_r'] ?? '-', $f['total_r'] ?? '-');
    foreach ($bt['table'] as $row) printf("    >=%d  train n=%-3d avgR=%-6s | test n=%-3d yutuq=%-5s avgR=%s\n", $row['threshold'], $row['train']['trades'] ?? 0, $row['train']['avg_r'] ?? '-', $row['test']['trades'] ?? 0, $row['test']['win_rate'] ?? '-', $row['test']['avg_r'] ?? '-');
}
