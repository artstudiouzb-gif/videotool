<?php
// Everything the bot says, in Uzbek and Russian. HTML parse mode: <b>, <i>, <s>, <a href>.
// Prices live in 'plans' below: change them there, the price screen and the buttons follow.
return [
    // Packages: price now and the crossed-out price before the launch discount (0 = no discount shown).
    'plans' => [
        'start' => [
            'name' => ['uz' => 'Start', 'ru' => 'Старт'],
            'price' => 345000, 'old' => 690000,
            'd' => [
                'uz' => '1 ta kompyuter, 3 oylik yangilanishlar, bot orqali yordam.',
                'ru' => '1 компьютер, обновления 3 месяца, помощь в боте.',
            ],
        ],
        'pro' => [
            'name' => ['uz' => 'Pro', 'ru' => 'Про'],
            'price' => 645000, 'old' => 1290000, 'star' => true,
            'd' => [
                'uz' => '1 ta kompyuter, 12 oylik yangilanishlar. O‘rnatish, 888API kaliti va birinchi to‘lovda yordam beramiz.',
                'ru' => '1 компьютер, обновления 12 месяцев. Поможем с установкой, ключом 888API и первым пополнением.',
            ],
        ],
        'studio' => [
            'name' => ['uz' => 'Studiya', 'ru' => 'Студия'],
            'price' => 1245000, 'old' => 2490000,
            'd' => [
                'uz' => '3 tagacha kompyuter, 12 oylik yangilanishlar, hammasini o‘rnatib beramiz, jamoaga 1 soatlik o‘quv.',
                'ru' => 'До 3 компьютеров, обновления 12 месяцев, установим на все, обучение команды 1 час.',
            ],
        ],
    ],

    'uz' => [
        'hello' => "👋 Assalomu alaykum! Bu <b>ArtStudio</b> boti.\n\n"
            . "ArtStudio — Seedance, Kling, HappyWan, MiniMax, Gemini Omni va boshqa video AI’larni bitta qulay oynaga jamlaydigan dastur.\n\n"
            . "💰 Har bir rolik narxini so‘mda oldindan ko‘rasiz\n"
            . "🖥 Kompyuteringizda ishlaydi: Windows, macOS, Linux\n"
            . "🔥 Ilk xaridorlarga −50%\n\n"
            . "Savolingizni shu yerga yozing — muallifning o‘zi javob beradi. Yoki pastdagi tugmalardan birini tanlang 👇",
        'features' => "✨ <b>ArtStudio’da nimalar bor</b>\n\n"
            . "• <b>Studiya</b> — sahnani yozasiz, modelni tanlaysiz, narxini ko‘rib boshlaysiz\n"
            . "• <b>Holst</b> — bloklar zanjiri: matn → rasm → video\n"
            . "• <b>Avto-kanal</b> — ishlab turgan eng arzon kanal; nosozlik bo‘lsa, vazifa o‘zi keyingisiga o‘tadi\n"
            . "• <b>Xarajatlar</b> — yuan kursi va barcha sarflar so‘mda\n"
            . "• <b>Ovoz, kutubxona, papkalar</b> — hammasi bitta dasturda\n"
            . "• <b>Yangilanishlar</b> — yangi versiya chiqsa, dastur o‘zi xabar beradi\n\n"
            . "ArtStudio neyrotarmoq sotmaydi: bu ularga sizning kalitingiz orqali ulanadigan qulay dastur. Generatsiya uchun provayderga (888API va boshqalar) alohida to‘laysiz.",
        'price_head' => "💰 <b>Narxlar</b> — bir marta to‘laysiz, dastur sizniki.\n🔥 Ilk xaridorlarga −50%",
        'price_foot' => "ℹ️ Generatsiya narxga kirmaydi: u uchun provayderga uning narxida to‘laysiz, bizdan ustama yo‘q.\n\nPaketni tanlang 👇",
        'chosen' => "✅ <b>%s</b> — %s\n\nAjoyib tanlov! Muallif to‘lov ma’lumotlarini shu yerga yuboradi.\n\n"
            . "Ishni tezlashtirish uchun bitta xabarda yozing: kompyuteringiz qanaqa (Windows yoki Mac) va dastur nima uchun kerak (biznes, blog, studiya).",
        'topup' => "💳 <b>Provayder balansini to‘ldirish</b>\n\n"
            . "888API’ni Alipay orqali to‘ldirish noqulay bo‘lsa, yordam beramiz: siz so‘mda to‘laysiz, biz balansingizni to‘ldiramiz.\n\n"
            . "Qancha summa kerakligini va qaysi provayder ekanini (888API, Brioi yoki kie.ai) bitta xabarda yozing — narx va shartlarni yuboramiz.",
        'ask' => "💬 Savolingizni bitta xabarda yozing — rasm yoki ovozli xabar yuborsangiz ham bo‘ladi. Javob shu yerga keladi.",
        'got' => "✅ Xabaringiz yetib bordi! Muallif tez orada shu yerda javob beradi.",
        'sum' => 'so‘m',
        'btn_price' => '💰 Narxlar',
        'btn_features' => '✨ Imkoniyatlar',
        'btn_topup' => '💳 Balansni to‘ldirish',
        'btn_ask' => '💬 Savol berish',
        'btn_lang' => '🌐 Русский',
        'btn_site' => '🔗 Sayt',
        'btn_back' => '← Orqaga',
        'btn_prices' => '← Narxlarga',
    ],
    'ru' => [
        'hello' => "👋 Здравствуйте! Это бот <b>ArtStudio</b>.\n\n"
            . "ArtStudio — программа, которая собирает Seedance, Kling, HappyWan, MiniMax, Gemini Omni и другие видео-нейросети в одном удобном окне.\n\n"
            . "💰 Цена каждого ролика в сумах — заранее\n"
            . "🖥 Работает на вашем компьютере: Windows, macOS, Linux\n"
            . "🔥 Первым покупателям −50%\n\n"
            . "Напишите вопрос прямо сюда — автор ответит лично. Или выберите кнопку ниже 👇",
        'features' => "✨ <b>Что есть в ArtStudio</b>\n\n"
            . "• <b>Студия</b> — описали сцену, выбрали модель, видите цену и запускаете\n"
            . "• <b>Холст</b> — цепочки блоков: текст → картинка → видео\n"
            . "• <b>Авто-канал</b> — самый дешёвый рабочий канал; при сбое задача сама уходит на следующий\n"
            . "• <b>Расходы</b> — курс юаня и все траты в сумах\n"
            . "• <b>Озвучка, библиотека, папки</b> — всё в одной программе\n"
            . "• <b>Обновления</b> — программа сама сообщает о новой версии\n\n"
            . "ArtStudio не продаёт нейросети: это удобная оболочка, которая подключается к ним по вашему ключу. Генерации оплачиваются провайдеру (888API и др.) отдельно.",
        'price_head' => "💰 <b>Цены</b> — платите один раз, программа ваша.\n🔥 Первым покупателям −50%",
        'price_foot' => "ℹ️ Генерации в цену не входят: их вы оплачиваете провайдеру по его ценам, без нашей наценки.\n\nВыберите пакет 👇",
        'chosen' => "✅ <b>%s</b> — %s\n\nОтличный выбор! Автор пришлёт сюда данные для оплаты.\n\n"
            . "Чтобы было быстрее, напишите одним сообщением: какой у вас компьютер (Windows или Mac) и для чего программа (бизнес, блог, студия).",
        'topup' => "💳 <b>Пополнение баланса провайдера</b>\n\n"
            . "Если пополнять 888API через Alipay неудобно, поможем: вы платите в сумах, мы пополняем ваш баланс.\n\n"
            . "Напишите одним сообщением, какая сумма нужна и у какого провайдера (888API, Brioi или kie.ai) — пришлём цену и условия.",
        'ask' => "💬 Напишите вопрос одним сообщением — можно с фото или голосовым. Ответ придёт сюда.",
        'got' => "✅ Сообщение получено! Автор ответит здесь в ближайшее время.",
        'sum' => 'сум',
        'btn_price' => '💰 Цены',
        'btn_features' => '✨ Что умеет',
        'btn_topup' => '💳 Пополнить баланс',
        'btn_ask' => '💬 Задать вопрос',
        'btn_lang' => "🌐 O‘zbekcha",
        'btn_site' => '🔗 Сайт',
        'btn_back' => '← Назад',
        'btn_prices' => '← К ценам',
    ],
    // For setup.php: what Telegram shows before the first /start. Uzbek is also the default for everyone else.
    'profile' => [
        'name' => 'ArtStudio',
        'uz' => [
            'short' => 'ArtStudio — barcha video AI bitta dasturda. Narxlar, savollar, o‘rnatishda yordam. Ilk xaridorlarga −50%.',
            'description' => "Seedance, Kling, HappyWan, MiniMax, Gemini Omni va boshqa video AI’lar bitta qulay oynada.\n\n"
                . "• Har bir rolik narxi so‘mda — oldindan\n• Kompyuteringizda ishlaydi\n• Interfeys o‘zbek va rus tilida\n• Ilk xaridorlarga −50%\n\n"
                . "Narxlarni ko‘rish yoki muallifga savol berish uchun «Start»ni bosing.",
            'commands' => ['start' => 'Boshlash', 'price' => 'Narxlar', 'features' => 'Imkoniyatlar', 'topup' => 'Balansni to‘ldirish', 'lang' => "Русский / O‘zbekcha"],
        ],
        'ru' => [
            'short' => 'ArtStudio — все видео-нейросети в одном окне. Цены, вопросы, помощь с установкой. Первым покупателям −50%.',
            'description' => "Seedance, Kling, HappyWan, MiniMax, Gemini Omni и другие видео-нейросети в одном удобном окне.\n\n"
                . "• Цена каждого ролика в сумах — заранее\n• Работает на вашем компьютере\n• Интерфейс на узбекском и русском\n• Первым покупателям −50%\n\n"
                . "Нажмите «Старт», чтобы посмотреть цены или задать вопрос автору.",
            'commands' => ['start' => 'Начать', 'price' => 'Цены', 'features' => 'Что умеет программа', 'topup' => 'Пополнить баланс', 'lang' => "O‘zbekcha / Русский"],
        ],
    ],
];
