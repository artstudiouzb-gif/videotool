<?php
// Telegram webhook of @artstudiouzbot: visitors write to the bot, the owner gets their messages
// and answers by replying to them; the answer goes back to the visitor from the bot.
declare(strict_types=1);
require __DIR__ . '/lib.php';

$CFG = bot_config();
$T = require __DIR__ . '/texts.php';

// Only Telegram knows the secret (set by setup.php): anything else is turned away.
if (!hash_equals((string) $CFG['secret'], (string) ($_SERVER['HTTP_X_TELEGRAM_BOT_API_SECRET_TOKEN'] ?? ''))) {
    http_response_code(403);
    exit;
}
$update = json_decode((string) file_get_contents('php://input'), true);
http_response_code(200);
if (!is_array($update)) exit;

$owner = (int) $CFG['owner_id'];

try {
    if (isset($update['callback_query'])) on_button($update['callback_query']);
    elseif (isset($update['message'])) on_message($update['message']);
} catch (Throwable $e) {
    error_log('[bot] ' . $e->getMessage());
}

/* ------------------------------------------------------------------ */

function lang_of(array $from, ?string $payload = null): string
{
    if ($payload && preg_match('/_(ru|uz)$/', $payload, $m)) return $m[1];
    $id = (string) $from['id'];
    $saved = store_update(fn (&$d) => $d['users'][$id]['lang'] ?? null);
    if ($saved) return $saved;
    return str_starts_with((string) ($from['language_code'] ?? ''), 'uz') ? 'uz' : 'ru';
}

function menu(string $lang): array
{
    global $T, $CFG;
    $t = $T[$lang];
    return ['inline_keyboard' => [
        [['text' => $t['btn_price'], 'callback_data' => 'price'], ['text' => $t['btn_features'], 'callback_data' => 'features']],
        [['text' => $t['btn_ask'], 'callback_data' => 'ask'], ['text' => $t['btn_lang'], 'callback_data' => 'lang']],
        [['text' => $t['btn_site'], 'url' => $CFG['site'] . ($lang === 'uz' ? '?lang=uz' : '')]],
    ]];
}

function back(string $lang): array
{
    global $T;
    return ['inline_keyboard' => [[['text' => $T[$lang]['btn_back'], 'callback_data' => 'menu']]]];
}

function who(array $from): string
{
    $name = trim(($from['first_name'] ?? '') . ' ' . ($from['last_name'] ?? ''));
    $user = isset($from['username']) ? ' @' . $from['username'] : '';
    return '<b>' . h($name ?: 'Без имени') . '</b>' . h($user);
}

/** A line to the owner about a visitor; replying to it answers the visitor. */
function tell_owner(array $from, string $text, string $lang): void
{
    global $owner;
    if (!$owner) return;
    $r = tg('sendMessage', [
        'chat_id' => $owner, 'parse_mode' => 'HTML', 'disable_web_page_preview' => true,
        'text' => $text . "\n" . who($from) . ' · ' . strtoupper($lang) . ' · <code>' . $from['id'] . '</code>',
    ]);
    if (!empty($r['ok'])) link_msg((int) $r['result']['message_id'], (int) $from['id']);
}

function link_msg(int $ownerMsg, int $chat): void
{
    store_update(function (&$d) use ($ownerMsg, $chat) { $d['links'][(string) $ownerMsg] = $chat; });
}

function remember(array $from, string $lang, array $extra = []): bool
{
    $id = (string) $from['id'];
    return store_update(function (&$d) use ($id, $from, $lang, $extra) {
        $isNew = !isset($d['users'][$id]);
        $d['users'][$id] = array_merge($d['users'][$id] ?? ['since' => time()], [
            'lang' => $lang,
            'name' => trim(($from['first_name'] ?? '') . ' ' . ($from['last_name'] ?? '')),
            'username' => $from['username'] ?? null,
        ], $extra);
        return $isNew;
    });
}

function show(int $chat, string $lang, string $key, ?int $editId = null): void
{
    global $T;
    $params = [
        'chat_id' => $chat, 'parse_mode' => 'HTML', 'disable_web_page_preview' => true,
        'text' => $T[$lang][$key],
        'reply_markup' => $key === 'hello' ? menu($lang) : back($lang),
    ];
    if ($editId) {
        $r = tg('editMessageText', $params + ['message_id' => $editId]);
        if (!empty($r['ok'])) return;
    }
    tg('sendMessage', $params);
}

function on_message(array $msg): void
{
    global $owner, $T;
    if (($msg['chat']['type'] ?? '') !== 'private') return;
    $from = $msg['from'];
    $chat = (int) $msg['chat']['id'];
    $text = (string) ($msg['text'] ?? '');

    if (preg_match('~^/id\b~', $text)) {
        tg('sendMessage', ['chat_id' => $chat, 'parse_mode' => 'HTML', 'text' => 'Ваш id: <code>' . $from['id'] . '</code>']);
        return;
    }

    if ($owner && $from['id'] === $owner) { on_owner($msg); return; }

    if (preg_match('~^/start(?:\s+(\S+))?~', $text, $m)) {
        $payload = $m[1] ?? '';
        $lang = lang_of($from, $payload);
        $isNew = remember($from, $lang, $payload ? ['source' => $payload] : []);
        show($chat, $lang, 'hello');
        if ($isNew) tell_owner($from, '🆕 <b>Новый посетитель</b>' . (str_starts_with($payload, 'site') ? ' с сайта' : ''), $lang);
        return;
    }
    $lang = lang_of($from);
    if (preg_match('~^/(price|features)\b~', $text, $m)) { show($chat, $lang, $m[1]); if ($m[1] === 'price') tell_owner($from, '💰 Спросил цену', $lang); return; }
    if (preg_match('~^/lang\b~', $text)) { $lang = $lang === 'uz' ? 'ru' : 'uz'; remember($from, $lang); show($chat, $lang, 'hello'); return; }
    if (preg_match('~^/menu\b~', $text)) { show($chat, $lang, 'hello'); return; }

    // Any other message: hand it to the owner. Replying to either the header or the copy answers it.
    if (!$owner) return;
    tell_owner($from, '✉️ Сообщение', $lang);
    $copy = tg('copyMessage', ['chat_id' => $owner, 'from_chat_id' => $chat, 'message_id' => $msg['message_id']]);
    if (!empty($copy['ok'])) link_msg((int) $copy['result']['message_id'], $chat);

    // Say «got it» once in a while, not after every message of a conversation.
    $acked = store_update(fn (&$d) => $d['users'][(string) $from['id']]['acked'] ?? 0);
    if (time() - (int) $acked > 3600) {
        tg('sendMessage', ['chat_id' => $chat, 'text' => $T[$lang]['got']]);
        remember($from, $lang, ['acked' => time()]);
    }
}

function on_owner(array $msg): void
{
    global $owner;
    $reply = $msg['reply_to_message']['message_id'] ?? null;
    $to = $reply ? store_update(fn (&$d) => $d['links'][(string) $reply] ?? null) : null;
    if ($to) {
        $r = tg('copyMessage', ['chat_id' => $to, 'from_chat_id' => $owner, 'message_id' => $msg['message_id']]);
        if (!empty($r['ok'])) {
            link_msg((int) $msg['message_id'], (int) $to); // a reply to your own answer reaches the same visitor
            tg('setMessageReaction', ['chat_id' => $owner, 'message_id' => $msg['message_id'], 'reaction' => [['type' => 'emoji', 'emoji' => '👍']]]);
        } else {
            tg('sendMessage', ['chat_id' => $owner, 'text' => '⚠️ Не доставлено: ' . ($r['description'] ?? 'ошибка Telegram') . '. Возможно, клиент остановил бота.']);
        }
        return;
    }
    $users = store_update(fn (&$d) => count($d['users']));
    tg('sendMessage', ['chat_id' => $owner, 'parse_mode' => 'HTML', 'text' =>
        "Это панель автора.\n\n• Сообщения клиентов приходят сюда.\n• Чтобы ответить, сделайте <b>Ответить (Reply)</b> на сообщение клиента — ответ уйдёт ему от имени бота. Можно текст, фото, файл, голосовое.\n\nВсего посетителей: <b>$users</b>"]);
}

function on_button(array $q): void
{
    $from = $q['from'];
    $chat = (int) ($q['message']['chat']['id'] ?? $from['id']);
    $msgId = (int) ($q['message']['message_id'] ?? 0);
    $lang = lang_of($from);
    $data = (string) ($q['data'] ?? '');
    tg('answerCallbackQuery', ['callback_query_id' => $q['id']]);

    switch ($data) {
        case 'lang':
            $lang = $lang === 'uz' ? 'ru' : 'uz';
            remember($from, $lang);
            show($chat, $lang, 'hello', $msgId);
            break;
        case 'price':
            show($chat, $lang, 'price', $msgId);
            tell_owner($from, '💰 Спросил цену', $lang);
            break;
        case 'features':
        case 'ask':
            show($chat, $lang, $data, $msgId);
            break;
        default:
            show($chat, $lang, 'hello', $msgId);
    }
}
