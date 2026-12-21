<?php
// One-time setup of @artstudiouzbot, opened in a browser:
//   https://artstudio.uz/videotool/bot/setup.php?key=<secret from config.php>
// Sets the webhook, the bot's name, descriptions and commands in Russian and Uzbek.
// Safe to open again after changing texts.php. The picture and avatar are set in @BotFather.
declare(strict_types=1);
require __DIR__ . '/lib.php';

$CFG = bot_config();
$T = require __DIR__ . '/texts.php';
header('Content-Type: text/plain; charset=utf-8');

if (!hash_equals((string) $CFG['secret'], (string) ($_GET['key'] ?? ''))) {
    http_response_code(403);
    exit("Нужен ключ: setup.php?key=<secret из config.php>\n");
}
if (strpos((string) $CFG['secret'], 'change-me') === 0 || strlen((string) $CFG['secret']) < 16) {
    exit("Сначала задайте в config.php свой secret: длинную случайную строку из букв и цифр.\n");
}

$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
$base = ($https ? 'https' : 'http') . '://' . $_SERVER['HTTP_HOST'] . rtrim(dirname($_SERVER['SCRIPT_NAME']), '/');
$hook = "$base/webhook.php";

$steps = [];
$steps['Вебхук ' . $hook] = tg('setWebhook', [
    'url' => $hook,
    'secret_token' => $CFG['secret'],
    'allowed_updates' => ['message', 'callback_query'],
    'drop_pending_updates' => true,
]);
$p = $T['profile'];
$steps['Имя'] = tg('setMyName', ['name' => $p['name']]);
// Uzbek is the default for everyone; Russian Telegram gets Russian.
foreach (['uz' => 'по умолчанию (UZ)', 'ru' => 'RU'] as $code => $label) {
    $lc = $code === 'uz' ? [] : ['language_code' => $code];
    $cmds = [];
    foreach ($p[$code]['commands'] as $c => $d) $cmds[] = ['command' => $c, 'description' => $d];
    $steps["Описание $label"] = tg('setMyDescription', ['description' => $p[$code]['description']] + $lc);
    $steps["Короткое описание $label"] = tg('setMyShortDescription', ['short_description' => $p[$code]['short']] + $lc);
    $steps["Команды $label"] = tg('setMyCommands', ['commands' => $cmds] + $lc);
}
$me = tg('getMe');

foreach ($steps as $what => $r) {
    echo (!empty($r['ok']) ? '✓ ' : '✗ ') . $what . (!empty($r['ok']) ? '' : ' — ' . ($r['description'] ?? 'ошибка')) . "\n";
}
echo "\nБот: @" . ($me['result']['username'] ?? '?') . "\n";
echo $CFG['owner_id'] ? "Автор (owner_id): {$CFG['owner_id']}\n" : "⚠ owner_id не задан: напишите боту /id и впишите число в config.php.\n";
echo "\nГотово. Аватарку и картинку описания поставьте в @BotFather (файлы avatar.png и description.png).\n";
