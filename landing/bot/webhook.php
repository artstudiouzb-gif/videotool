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

/**
 * The /start payload: <source>[-<plan>|-topup][_<lang>], e.g. site_uz, site-pro_uz, site-topup_uz, insta, blogger1_ru.
 * Telegram allows A-Z a-z 0-9 _ - in it, up to 64 characters.
 */
function parse_payload(string $p): array
{
    global $T;
    $lang = null;
    if (preg_match('/^(.*)_(ru|uz)$/', $p, $m)) { $p = $m[1]; $lang = $m[2]; }
    [$source, $plan] = array_pad(explode('-', $p, 2), 2, null);
    if ($plan !== null && $plan !== 'topup' && !isset($T['plans'][$plan])) $plan = null;
    return ['source' => $source !== '' ? $source : null, 'plan' => $plan, 'lang' => $lang];
}

function lang_of(array $from, ?string $fromPayload = null): string
{
    if ($fromPayload) return $fromPayload;
    $id = (string) $from['id'];
    $saved = store_update(fn (&$d) => $d['users'][$id]['lang'] ?? null);
    if ($saved) return $saved;
    // Uzbek first: only a Russian Telegram gets Russian. The 🌐 button switches.
    return str_starts_with((string) ($from['language_code'] ?? ''), 'ru') ? 'ru' : 'uz';
}

function sum_fmt(int $n, string $lang): string
{
    global $T;
    return number_format($n, 0, '', "\u{00A0}") . "\u{00A0}" . $T[$lang]['sum'];
}

function price_text(string $lang): string
{
    global $T;
    $out = $T[$lang]['price_head'] . "\n";
    foreach ($T['plans'] as $p) {
        $old = !empty($p['old']) ? '<s>' . number_format($p['old'], 0, '', "\u{00A0}") . '</s> ' : '';
        $out .= "\n<b>" . h($p['name'][$lang]) . '</b>' . (!empty($p['star']) ? ' ⭐' : '') . ' — ' . $old . '<b>' . sum_fmt($p['price'], $lang) . "</b>\n" . h($p['d'][$lang]) . "\n";
    }
    return $out . "\n" . $T[$lang]['price_foot'];
}

function price_keys(string $lang): array
{
    global $T;
    $rows = [];
    foreach ($T['plans'] as $id => $p) {
        $rows[] = [['text' => (!empty($p['star']) ? '⭐ ' : '') . $p['name'][$lang] . ' — ' . sum_fmt($p['price'], $lang), 'callback_data' => "plan:$id"]];
    }
    $rows[] = [['text' => $T[$lang]['btn_topup'], 'callback_data' => 'topup']];
    $rows[] = [['text' => $T[$lang]['btn_back'], 'callback_data' => 'menu']];
    return ['inline_keyboard' => $rows];
}

function menu(string $lang): array
{
    global $T, $CFG;
    $t = $T[$lang];
    return ['inline_keyboard' => [
        [['text' => $t['btn_price'], 'callback_data' => 'price'], ['text' => $t['btn_features'], 'callback_data' => 'features']],
        [['text' => $t['btn_topup'], 'callback_data' => 'topup'], ['text' => $t['btn_ask'], 'callback_data' => 'ask']],
        [['text' => $t['btn_site'], 'url' => $CFG['site'] . ($lang === 'ru' ? '?lang=ru' : '')], ['text' => $t['btn_lang'], 'callback_data' => 'lang']],
    ]];
}

function back(string $lang, string $to = 'menu'): array
{
    global $T;
    return ['inline_keyboard' => [[['text' => $T[$lang][$to === 'price' ? 'btn_prices' : 'btn_back'], 'callback_data' => $to]]]];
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
    $id = (string) $from['id'];
    $source = store_update(fn (&$d) => $d['users'][$id]['source'] ?? null);
    $r = tg('sendMessage', [
        'chat_id' => $owner, 'parse_mode' => 'HTML', 'disable_web_page_preview' => true,
        'text' => $text . "\n" . who($from) . ' · ' . strtoupper($lang) . ($source ? ' · ' . h($source) : '') . ' · <code>' . $from['id'] . '</code>',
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
        // The first source is where the visitor came from; later /start links only update last_source.
        if (!$isNew && isset($extra['source'])) {
            $extra['last_source'] = $extra['source'];
            if (!empty($d['users'][$id]['source'])) unset($extra['source']);
        }
        $d['users'][$id] = array_merge($d['users'][$id] ?? ['since' => time()], [
            'lang' => $lang,
            'name' => trim(($from['first_name'] ?? '') . ' ' . ($from['last_name'] ?? '')),
            'username' => $from['username'] ?? null,
        ], $extra);
        return $isNew;
    });
}

function show(int $chat, string $lang, string $key, ?int $editId = null, ?string $text = null, ?array $keys = null): void
{
    global $T;
    $params = [
        'chat_id' => $chat, 'parse_mode' => 'HTML', 'disable_web_page_preview' => true,
        'text' => $text ?? ($key === 'price' ? price_text($lang) : $T[$lang][$key]),
        'reply_markup' => $keys ?? ($key === 'hello' ? menu($lang) : ($key === 'price' ? price_keys($lang) : back($lang))),
    ];
    if ($editId) {
        $r = tg('editMessageText', $params + ['message_id' => $editId]);
        if (!empty($r['ok'])) return;
    }
    tg('sendMessage', $params);
}

/** Price screen, a chosen package or the top-up request: shown to the visitor and told to the owner. */
function act(array $from, int $chat, string $lang, string $what, ?int $editId = null): void
{
    global $T;
    if ($what === 'price') {
        show($chat, $lang, 'price', $editId);
        remember($from, $lang, ['price_at' => time()]);
        tell_owner($from, '💰 Смотрит цены', $lang);
    } elseif ($what === 'topup') {
        show($chat, $lang, 'topup', $editId, null, back($lang, 'price'));
        remember($from, $lang, ['topup_at' => time()]);
        tell_owner($from, '💳 <b>Хочет пополнить баланс провайдера</b>', $lang);
    } elseif (str_starts_with($what, 'plan:') && isset($T['plans'][substr($what, 5)])) {
        $id = substr($what, 5);
        $p = $T['plans'][$id];
        show($chat, $lang, 'chosen', $editId, sprintf($T[$lang]['chosen'], h($p['name'][$lang]), sum_fmt($p['price'], $lang)), back($lang, 'price'));
        remember($from, $lang, ['plan' => $id, 'plan_at' => time()]);
        tell_owner($from, '🛒 <b>Выбрал пакет ' . h($p['name']['ru']) . '</b> — ' . sum_fmt($p['price'], 'ru'), $lang);
    }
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
        $pl = parse_payload($m[1] ?? '');
        $lang = lang_of($from, $pl['lang']);
        $isNew = remember($from, $lang, $pl['source'] ? ['source' => $pl['source']] : []);
        if ($isNew) tell_owner($from, '🆕 <b>Новый посетитель</b>' . ($pl['source'] === 'site' ? ' с сайта' : ''), $lang);
        show($chat, $lang, 'hello');
        // «Tanlash» on a price card opens its package; the site's top-up block opens the top-up request.
        if ($pl['plan']) act($from, $chat, $lang, $pl['plan'] === 'topup' ? 'topup' : 'plan:' . $pl['plan']);
        return;
    }
    $lang = lang_of($from);
    if (preg_match('~^/(price|topup)\b~', $text, $m)) { act($from, $chat, $lang, $m[1]); return; }
    if (preg_match('~^/features\b~', $text)) { show($chat, $lang, 'features'); return; }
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
    if (preg_match('~^/stats\b~', (string) ($msg['text'] ?? ''))) {
        tg('sendMessage', ['chat_id' => $owner, 'parse_mode' => 'HTML', 'text' => stats_text()]);
        return;
    }
    $users = store_update(fn (&$d) => count($d['users']));
    tg('sendMessage', ['chat_id' => $owner, 'parse_mode' => 'HTML', 'text' =>
        "Это панель автора.\n\n• Сообщения клиентов приходят сюда.\n• Чтобы ответить, сделайте <b>Ответить (Reply)</b> на сообщение клиента — ответ уйдёт ему от имени бота. Можно текст, фото, файл, голосовое.\n• /stats — посетители по источникам, кто смотрел цены и выбрал пакет.\n\nВсего посетителей: <b>$users</b>"]);
}

/** For the owner: visitors per source, and how far they got (prices → package → top-up). */
function stats_text(): string
{
    global $T;
    $users = store_update(fn (&$d) => $d['users']);
    $week = time() - 7 * 86400;
    $by = [];
    $tot = ['all' => 0, 'week' => 0, 'price' => 0, 'plan' => 0, 'topup' => 0];
    $plans = [];
    foreach ($users as $u) {
        $s = $u['source'] ?? '—';
        $by[$s] ??= ['all' => 0, 'price' => 0, 'plan' => 0];
        $by[$s]['all']++;
        $tot['all']++;
        if (($u['since'] ?? 0) >= $week) $tot['week']++;
        if (!empty($u['price_at'])) { $by[$s]['price']++; $tot['price']++; }
        if (!empty($u['plan'])) { $by[$s]['plan']++; $tot['plan']++; $plans[$u['plan']] = ($plans[$u['plan']] ?? 0) + 1; }
        if (!empty($u['topup_at'])) $tot['topup']++;
    }
    uasort($by, fn ($a, $b) => $b['all'] <=> $a['all']);
    $out = "📊 <b>Статистика бота</b>\n\nВсего: <b>{$tot['all']}</b> · за 7 дней: <b>{$tot['week']}</b>\n"
        . "Смотрели цены: <b>{$tot['price']}</b> · выбрали пакет: <b>{$tot['plan']}</b> · пополнение: <b>{$tot['topup']}</b>\n";
    if ($plans) {
        $out .= "\nПакеты:";
        foreach ($plans as $id => $n) $out .= ' ' . h($T['plans'][$id]['name']['ru'] ?? $id) . " — <b>$n</b>;";
        $out = rtrim($out, ';') . "\n";
    }
    $out .= "\n<b>Источники</b> (посетители / цены / пакет):\n";
    foreach (array_slice($by, 0, 15, true) as $s => $r) $out .= '• ' . h((string) $s) . " — {$r['all']} / {$r['price']} / {$r['plan']}\n";
    return $out . "\nСвои ссылки: <code>t.me/artstudiouzbot?start=insta_uz</code> — вместо insta любое имя источника.";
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
        case 'topup':
            act($from, $chat, $lang, $data, $msgId);
            break;
        case 'features':
        case 'ask':
            show($chat, $lang, $data, $msgId);
            break;
        default:
            if (str_starts_with($data, 'plan:')) { act($from, $chat, $lang, $data, $msgId); break; }
            show($chat, $lang, 'hello', $msgId);
    }
}
