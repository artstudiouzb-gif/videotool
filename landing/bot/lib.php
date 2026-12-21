<?php
// Small helpers shared by webhook.php and setup.php: Telegram API calls and a JSON store.

function bot_config(): array
{
    $file = __DIR__ . '/config.php';
    if (!is_file($file)) {
        http_response_code(500);
        exit('config.php is missing: copy config.example.php to config.php and fill it in.');
    }
    return require $file;
}

/** Calls a Bot API method; returns the decoded answer (['ok' => false, ...] on any failure). */
function tg(string $method, array $params = []): array
{
    $cfg = $GLOBALS['CFG'];
    $url = rtrim($cfg['api'] ?? 'https://api.telegram.org', '/') . '/bot' . $cfg['token'] . '/' . $method;
    $body = json_encode($params, JSON_UNESCAPED_UNICODE);
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $body,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 15,
        ]);
        $raw = curl_exec($ch);
        curl_close($ch);
    } else {
        $raw = @file_get_contents($url, false, stream_context_create(['http' => [
            'method' => 'POST', 'header' => "Content-Type: application/json\r\n", 'content' => $body,
            'timeout' => 15, 'ignore_errors' => true,
        ]]));
    }
    $res = json_decode((string) $raw, true);
    if (!is_array($res)) $res = ['ok' => false, 'description' => 'no answer from Telegram'];
    if (empty($res['ok'])) error_log("[bot] $method failed: " . ($res['description'] ?? '?'));
    return $res;
}

/**
 * The bot's memory: data/store.json, read and written under a lock.
 * users: id → {lang, name, username, since, acked}; links: owner's message id → visitor's chat id.
 */
function store_update(callable $fn)
{
    $dir = $GLOBALS['CFG']['data_dir'] ?? (__DIR__ . '/data');
    if (!is_dir($dir)) {
        mkdir($dir, 0700, true);
        // Apache: never serve the visitors' list. (On nginx, set data_dir outside the site folder.)
        file_put_contents("$dir/.htaccess", "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\n");
    }
    $fh = fopen("$dir/store.json", 'c+');
    flock($fh, LOCK_EX);
    $data = json_decode(stream_get_contents($fh) ?: '', true) ?: ['users' => [], 'links' => []];
    $result = $fn($data);
    // Keep the newest links only: an owner rarely answers a message from months ago.
    if (count($data['links']) > 5000) $data['links'] = array_slice($data['links'], -4000, null, true);
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, json_encode($data, JSON_UNESCAPED_UNICODE));
    fflush($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
    return $result;
}

if (!function_exists('str_starts_with')) { // PHP 7.4
    function str_starts_with(string $h, string $n): bool { return strncmp($h, $n, strlen($n)) === 0; }
}

function h(?string $s): string
{
    return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}
