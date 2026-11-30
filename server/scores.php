<?php
// Gedeeld scorebord voor SuperTony, voor gewone PHP-hosting. Zet dit bestand in dezelfde map als index.html.
//   GET  scores.php                 -> de beste 50 scores
//   POST scores.php {n,s,m,l}       -> score toevoegen (l is het level, 1 of 2), antwoordt met de nieuwe lijst en het id van de inzending
//   POST scores.php {del,key}       -> score wissen; key moet gelijk zijn aan de code in scores-key.php
// De scores staan in scores-data.php. Dat bestand begint met een regel die PHP laat stoppen,
// zodat het niet rechtstreeks via het web te lezen is.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

const DATA = __DIR__ . '/scores-data.php';
const KEYFILE = __DIR__ . '/scores-key.php';
const GUARD = "<?php exit; ?>\n";
const MAX_SCORE = 25000;
const KEEP = 200;

function out($data, $status = 200) { http_response_code($status); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }
// De beste 50 per level: elk level heeft zijn eigen lijst.
function top($all) {
    usort($all, function ($a, $b) { return $b['s'] <=> $a['s']; });
    $out = []; $n = [];
    foreach ($all as $r) { $l = $r['l'] ?? 1; $n[$l] = ($n[$l] ?? 0) + 1; if ($n[$l] <= 50) $out[] = $r; }
    return $out;
}
function parse($raw) { $a = json_decode(substr($raw, strlen(GUARD)), true); return is_array($a) ? $a : []; }

// Lezen en schrijven onder één slot, zodat twee spelers tegelijk elkaars score niet overschrijven.
function change(callable $fn) {
    $h = fopen(DATA, 'c+');
    if (!$h) out(['error' => 'storage'], 500);
    flock($h, LOCK_EX);
    $all = $fn(parse(stream_get_contents($h)));
    usort($all, function ($a, $b) { return $b['s'] <=> $a['s']; });
    $all = array_slice($all, 0, KEEP * 2);
    ftruncate($h, 0); rewind($h);
    fwrite($h, GUARD . json_encode($all, JSON_UNESCAPED_UNICODE));
    fflush($h); flock($h, LOCK_UN); fclose($h);
    return $all;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') { http_response_code(204); exit; }

if ($method === 'GET') {
    $raw = is_file(DATA) ? file_get_contents(DATA) : GUARD . '[]';
    out(['scores' => top(parse($raw))]);
}

if ($method === 'POST') {
    $b = json_decode(file_get_contents('php://input'), true);
    if (!is_array($b)) out(['error' => 'bad json'], 400);

    if (isset($b['del'])) {
        $key = is_file(KEYFILE) ? (string) include KEYFILE : '';
        if ($key === '' || !hash_equals($key, (string) ($b['key'] ?? ''))) out(['error' => 'forbidden'], 403);
        $id = (string) $b['del'];
        out(['scores' => top(change(function ($all) use ($id) { return array_values(array_filter($all, function ($r) use ($id) { return $r['id'] !== $id; })); }))]);
    }

    $n = trim(preg_replace('/[\x00-\x1f<>]/u', '', (string) ($b['n'] ?? '')) ?? '');
    $n = mb_substr($n, 0, 12) ?: 'Anoniem';
    $s = (int) round((float) ($b['s'] ?? 0));
    if ($s <= 0 || $s > MAX_SCORE) out(['error' => 'bad score'], 400);
    $m = in_array($b['m'] ?? '', ['std', 'easy', 'one'], true) ? $b['m'] : 'std';
    $l = (int) ($b['l'] ?? 1) === 2 ? 2 : 1;
    $id = base_convert((string) (int) (microtime(true) * 1000), 10, 36) . bin2hex(random_bytes(3));
    $all = change(function ($all) use ($id, $n, $s, $m, $l) { $all[] = ['id' => $id, 'n' => $n, 's' => $s, 'm' => $m, 'l' => $l, 't' => time()]; return $all; });
    out(['id' => $id, 'scores' => top($all)]);
}
out(['error' => 'method not allowed'], 405);
