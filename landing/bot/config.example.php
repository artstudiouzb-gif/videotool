<?php
// Copy this file to config.php and fill it in. config.php holds the bot token: never publish it.
return [
    // Token from @BotFather (/mybots → ArtStudio → API Token).
    'token' => '123456789:AA...',

    // Your own Telegram id: messages from visitors come here. Send /id to the bot to learn it.
    'owner_id' => 0,

    // Any long random string (letters and digits). Telegram sends it with every update,
    // so nobody else can post fake updates to webhook.php. Also the key for setup.php.
    'secret' => 'change-me-to-a-long-random-string',

    // Where the bot keeps its list of visitors (store.json). Best outside the public site folder,
    // e.g. '/home/USER/bot-data'. By default: the data folder next to this file, closed to the web.
    'data_dir' => __DIR__ . '/data',

    // The landing page, for the «Сайт» button.
    'site' => 'https://artstudio.uz/videotool/',
];
