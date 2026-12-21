<?php
// Everything the bot says, in Russian and Uzbek. HTML parse mode: <b>, <i>, <a href>.
return [
    'ru' => [
        'hello' => "👋 Здравствуйте! Это бот <b>ArtStudio</b> — программы для создания видео нейросетями.\n\n"
            . "🎬 Seedance, Kling, HappyWan, MiniMax, Gemini Omni и другие модели в одном окне\n"
            . "💰 Цена каждой генерации в сумах — заранее\n"
            . "🖥 Работает на вашем компьютере: Windows, macOS, Linux\n\n"
            . "Напишите вопрос прямо сюда — автор ответит лично. Или выберите кнопку ниже 👇",
        'features' => "✨ <b>Что умеет ArtStudio</b>\n\n"
            . "• <b>Студия</b> — описали сцену, выбрали модель, видите цену и запускаете\n"
            . "• <b>Холст</b> — цепочки из узлов: текст → картинка → видео\n"
            . "• <b>Авто-канал</b> — самый дешёвый рабочий канал, при сбое задача сама уходит на следующий\n"
            . "• <b>Расходы</b> — курс юаня и все траты в сумах\n"
            . "• <b>Озвучка, библиотека, папки</b> — всё в одной программе\n"
            . "• <b>Обновления</b> — программа сама сообщает о новой версии\n\n"
            . "Генерации оплачиваются отдельно — на балансе провайдера (888API и др.).",
        'price' => "💰 <b>Цена — по запросу.</b>\n\n"
            . "Напишите в ответ пару слов: для чего вам программа (бизнес, блог, студия) и какой у вас компьютер — Windows или Mac. Пришлю цену и условия.",
        'ask' => "💬 Напишите вопрос одним сообщением — можно с фото или голосовым. Я передам его автору, ответ придёт сюда.",
        'got' => "✅ Получил! Автор ответит здесь в ближайшее время.",
        'btn_price' => '💰 Узнать цену',
        'btn_features' => '✨ Что умеет',
        'btn_ask' => '💬 Задать вопрос',
        'btn_lang' => "🌐 O‘zbekcha",
        'btn_site' => '🔗 Сайт',
        'btn_back' => '← Назад',
    ],
    'uz' => [
        'hello' => "👋 Assalomu alaykum! Bu <b>ArtStudio</b> boti — neyrotarmoqlar yordamida video yaratish dasturi.\n\n"
            . "🎬 Seedance, Kling, HappyWan, MiniMax, Gemini Omni va boshqa modellar bitta oynada\n"
            . "💰 Har bir generatsiya narxi so‘mda — oldindan\n"
            . "🖥 Kompyuteringizda ishlaydi: Windows, macOS, Linux\n\n"
            . "Savolingizni shu yerga yozing — muallif shaxsan javob beradi. Yoki quyidagi tugmani tanlang 👇",
        'features' => "✨ <b>ArtStudio nimalar qila oladi</b>\n\n"
            . "• <b>Studiya</b> — sahnani yozasiz, modelni tanlaysiz, narxni ko‘rib ishga tushirasiz\n"
            . "• <b>Holst</b> — tugunlar zanjiri: matn → rasm → video\n"
            . "• <b>Avto-kanal</b> — eng arzon ishlayotgan kanal, nosozlikda vazifa o‘zi keyingisiga o‘tadi\n"
            . "• <b>Xarajatlar</b> — yuan kursi va barcha sarflar so‘mda\n"
            . "• <b>Ovoz, kutubxona, papkalar</b> — hammasi bitta dasturda\n"
            . "• <b>Yangilanishlar</b> — dastur yangi versiya haqida o‘zi xabar beradi\n\n"
            . "Generatsiyalar alohida to‘lanadi — provayder balansidan (888API va boshqalar).",
        'price' => "💰 <b>Narxi — so‘rov bo‘yicha.</b>\n\n"
            . "Javobda bir-ikki so‘z yozing: dastur nima uchun kerak (biznes, blog, studiya) va kompyuteringiz qanaqa — Windows yoki Mac. Narx va shartlarni yuboraman.",
        'ask' => "💬 Savolingizni bitta xabarda yozing — rasm yoki ovozli xabar ham bo‘ladi. Men uni muallifga yetkazaman, javob shu yerga keladi.",
        'got' => "✅ Qabul qildim! Muallif tez orada shu yerda javob beradi.",
        'btn_price' => '💰 Narxini bilish',
        'btn_features' => '✨ Imkoniyatlar',
        'btn_ask' => '💬 Savol berish',
        'btn_lang' => '🌐 Русский',
        'btn_site' => '🔗 Sayt',
        'btn_back' => '← Orqaga',
    ],
    // For setup.php: what Telegram shows before the first /start.
    'profile' => [
        'name' => 'ArtStudio',
        'ru' => [
            'short' => 'ArtStudio — своя ИИ-видеостудия на вашем компьютере. Цена, вопросы, помощь с установкой.',
            'description' => "Программа для создания видео нейросетями: Seedance, Kling, HappyWan, MiniMax, Gemini Omni и другие модели в одном окне.\n\n"
                . "• Цена каждой генерации в сумах — заранее\n• Работает на вашем компьютере\n• Интерфейс на русском и узбекском\n\n"
                . "Нажмите «Старт», чтобы узнать цену или задать вопрос автору.",
            'commands' => ['start' => 'Начать', 'price' => 'Узнать цену', 'features' => 'Что умеет программа', 'lang' => "O‘zbekcha / Русский"],
        ],
        'uz' => [
            'short' => 'ArtStudio — kompyuteringizdagi o‘z AI-videostudiyangiz. Narx, savollar, o‘rnatishda yordam.',
            'description' => "Neyrotarmoqlar yordamida video yaratish dasturi: Seedance, Kling, HappyWan, MiniMax, Gemini Omni va boshqa modellar bitta oynada.\n\n"
                . "• Har bir generatsiya narxi so‘mda — oldindan\n• Kompyuteringizda ishlaydi\n• Interfeys rus va o‘zbek tillarida\n\n"
                . "Narxini bilish yoki muallifga savol berish uchun «Start»ni bosing.",
            'commands' => ['start' => 'Boshlash', 'price' => 'Narxini bilish', 'features' => 'Dastur imkoniyatlari', 'lang' => "Русский / O‘zbekcha"],
        ],
    ],
];
