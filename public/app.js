// ArtStudio frontend — vanilla JS SPA (no build step).
import { checkReferences, REF_ROLES } from './specRules.js';
import { refPictures } from './refPictures.js';
import { ic } from './icons.js';
import { openPicker, groupBadge } from './picker.js';
import { promptConflicts, conflictsHtml, conflictLine, conflictText } from './promptCheck.js';

// ------------------------------------------------------------------ i18n
const I18N = {
  ru: {
    'nav.studio': 'Видео', 'nav.film': 'Из идеи', 'studio.heroes': 'Герои', 'studio.heroFull': 'Модель принимает до {n} фото, {h} не поместится', 'studio.heroFrames': 'Режим «первый и последний кадр» выключен: герои добавляются как референсы',
    'job.extend': 'Продлить', 'ext.title': 'Продлить видео', 'ext.what': 'Что происходит дальше', 'ext.ph': 'Например: она поворачивается к камере и улыбается, камера медленно отъезжает', 'ext.add': 'Добавить секунд', 'ext.hint': 'Gemini Omni вернёт одно целое видео: {a} с + продолжение. Модель видит только конец ролика, поэтому назовите тех, кто должен появиться снова.', 'ext.go': 'Продлить · {p}', 'ext.or': 'Или другой моделью', 'ext.frame': 'Снять продолжение с последнего кадра', 'ext.frameHint': 'Откроется видеостудия: последний кадр станет первым кадром нового видео. Потом соедините оба в «Монтаже».', 'ext.frameFail': 'Не получилось взять последний кадр. Скачайте видео и попробуйте ещё раз', 'ext.started': 'Продление запущено', 'nav.photo': 'Фото', 'studio.motion': 'Как оживить фото:', 'studio.motionPh': 'Опишите движение: что происходит в кадре и как едет камера', 'studio.animated': 'Фото добавлено. Опишите движение и нажмите «Создать видео»', 'studio.animateNone': 'Сейчас нет видеомоделей, которые принимают фото', 'nav.canvas': 'Холст', 'nav.voice': 'Озвучка', 'nav.reel': 'Монтаж', 'job.toReel': 'В ролик', 'job.toReelDone': 'Добавлено в «Монтаж»: клипов {n}', 'job.reelEdit': 'Изменить', 'job.reelWork': 'Собираем ролик…', 'job.reelFree': 'бесплатно', 'job.voice': 'Озвучить', 'job.voiceTitle': 'Перевести речь на другой язык или озвучить другим голосом', 'nav.videos': 'Мои видео', 'nav.wallet': 'Кошелёк', 'nav.more': 'Ещё', 'nav.prices': 'Цены', 'nav.admin': 'Админ',
    'nav.notices': 'Уведомления', 'notices.title': 'Уведомления 888API', 'notices.subtitle': 'Новые модели, цены, технические работы и снятые каналы. Перевод появляется в течение нескольких часов, до этого виден оригинал. Видны только админу.', 'notices.refresh': 'Обновить', 'notices.empty': 'Уведомлений пока нет', 'notices.translate': 'Перевести в Google', 'notices.original': 'Оригинал', 'notices.back': 'Перевод', 'notices.pending': 'Перевода пока нет', 'notices.all': 'Все', 'notices.new': 'Новое', 'notices.k.new': 'Новинка', 'notices.k.price': 'Цена', 'notices.k.maintenance': 'Работы', 'notices.k.restored': 'Снова работает', 'notices.k.delisted': 'Снято', 'notices.k.info': 'Новость', 'notices.source': 'Все уведомления на 888api.xin',
    'auth.login': 'Войти', 'auth.register': 'Регистрация', 'auth.loginField': 'Телефон или e-mail', 'auth.password': 'Пароль',
    'auth.name': 'Имя (необязательно)', 'auth.submitLogin': 'Войти', 'auth.submitRegister': 'Создать аккаунт',
    'auth.welcome': 'Добро пожаловать', 'auth.subtitle': 'Войдите, чтобы создавать видео и пополнять баланс.',
    'auth.loginHint': 'Например: +998 90 123 45 67',
    'tfa.title': 'Подтвердите вход', 'tfa.sent': 'Мы отправили код в Telegram{to}. Он действует 5 минут.',
    'tfa.notSent': 'Не удалось отправить код в Telegram ({err}). Введите один из резервных кодов.',
    'tfa.code': 'Код из Telegram', 'tfa.backupHint': 'Нет доступа к Telegram? Введите резервный код.',
    'tfa.remember': 'Запомнить это устройство на 30 дней', 'tfa.submit': 'Войти', 'tfa.resend': 'Отправить ещё раз',
    'tfa.resendIn': 'Отправить ещё раз через {s} с', 'tfa.resent': 'Новый код отправлен', 'tfa.back': '← Назад',
    'tfa.backupUsed': 'Вы вошли по резервному коду. Он больше не действует.',
    'sum': 'сум',
    'hero.title': 'Создавайте <span>AI-видео</span> за минуту',
    'hero.text': 'Опишите сцену или загрузите фото — нейросеть снимет ролик. Seedance, Wan, MiniMax, Sora. Оплата в сумах.',
    'studio.resize': 'Потяните, чтобы изменить ширину (двойной клик — по умолчанию)', 'studio.prompt': 'Описание видео', 'studio.promptHint': 'Опишите сцену, действие, камеру и стиль',
    'studio.promptPh': 'Например: Девушка в национальном платье идёт по Регистану на закате, камера плавно отъезжает, кинематографичный свет',
    'studio.model': 'Модель', 'studio.choose': 'Выбрать модель', 'studio.duration': 'Длительность', 'studio.ratio': 'Формат кадра',
    'studio.resolution': 'Качество', 'studio.refs': 'Референсы', 'studio.refsHint': 'необязательно',
    'studio.refsRequired': 'нужно хотя бы одно фото',
    'studio.drop': 'Перетащите, вставьте (Ctrl+V) или нажмите', 'studio.dropTypes': 'Фото: PNG, JPG, WebP',
    'studio.total': 'Итого', 'studio.create': 'Создать видео', 'studio.loginToCreate': 'Войти и создать',
    'studio.topup': 'Пополнить баланс', 'studio.notEnough': 'Не хватает {n}',
    'studio.last': 'Последнее видео', 'studio.picked': 'Выбранное видео', 'studio.all': 'Все видео',
    'job.errorOriginal': 'Ответ сервиса', 'job.requestId': 'номер запроса',
   
    'studio.auto': 'Авто-канал', 'studio.autoShort': 'авто',
    'studio.autoOn': ' — самый дешёвый рабочий из {n} каналов «{line}» (работают {w}). Сейчас: {ch}',
    'studio.autoOff': ' — выключен: берётся только выбранный канал. У «{line}» {n} каналов',
    'job.autoHint': 'Канал выбран автоматически: самый дешёвый из работающих',
    'job.channelN': 'канал {n}', 'job.attemptsHint': 'Не получилось на других каналах, видео отправлено дальше само:\n{list}',
    'studio.frames': 'Первый и последний кадр', 'studio.framesHint': ' — картинка 1 начинает видео, картинка 2 заканчивает',
    'studio.firstFrame': 'начало', 'studio.lastFrame': 'конец',
   
   
    'models.minRes': 'Разрешение:', 'models.anyRes': 'любое', 'models.from': 'от ',
    'refs.auto': 'Метки {tags} добавятся в конец описания автоматически — так модель поймёт, какой файл чей. Можно вставить их в нужное место текста.',
    'refs.allTagged': '✓ Все референсы упомянуты в описании',
    'refs.role': 'Что взять из файла', 'refs.role.auto': 'Что взять?',
    'refs.role.person': 'Человек', 'refs.role.product': 'Товар', 'refs.role.place': 'Место', 'refs.role.style': 'Стиль', 'refs.role.pose': 'Поза',
    'refs.role.motion': 'Движение', 'refs.role.camera': 'Камера', 'refs.role.edit': 'Переделать', 'refs.role.voice': 'Голос', 'refs.role.speech': 'Речь', 'refs.role.rhythm': 'Ритм',
    'refs.roleHint': 'Нажмите на метку, чтобы вставить её в описание. Под файлом выберите, что из него взять: модель получит это точным указанием.',
    'refs.badTag': 'В описании есть {tag}, а такого референса нет — уберите метку или добавьте файл.',
    'studio.perSec': '{p} / сек', 'studio.perSecUnit': 'за секунду', 'studio.perVideo': 'за ролик',
    'studio.autoNow': 'самый дешёвый рабочий · работают {w} из {n}', 'studio.autoOffShort': 'только выбранный канал',
    'studio.refVideoBilled': 'Цена за {n} с ролика + {v} с референс-видео.',
    'studio.refVideoUnknown': 'Цена вырастет на длину референс-видео (считаю её…).',
    'studio.refVideoHold': 'При запуске 888API держит ¥{cny} (видео до {n} с), лишнее сразу возвращает.',
    'studio.started': 'Задача создана. Видео появится справа, обычно это 2–10 минут.',
    'now.stageOf': 'Этап {n} из 4', 'now.title': 'Сейчас создаётся', 'now.sent': 'Отправлено', 'now.queue': 'В очереди', 'now.gen': 'Генерация', 'now.done': 'Готово',
    'now.typical': 'обычно ~{n} мин', 'now.slow': 'дольше обычного — у 888API очередь, ждём',
    'now.retry': '888API перегружен и задачу не принял (денег не взял). Отправим ещё раз сами через {t}.',
    'now.retryNow': '888API перегружен — отправляем ещё раз…',
    'now.review': 'Ответ 888API потерялся — ищем задачу в журнале 888API',
    'now.notify': 'Сообщить, когда будет готово', 'now.notifyTitle': 'Уведомление и звук, даже если вкладка свёрнута',
    'now.notifyOn': 'Сообщим, когда будет готово', 'now.notifyDenied': 'Браузер запретил уведомления — разрешите их в настройках сайта (значок замка в адресной строке)',
    'now.open': 'Показать',
    'notify.done': 'Видео готово', 'notify.failed': 'Видео не получилось',
    'studio.retryLater': '888API сейчас перегружен и задачу не принял, денег не взял. Через 2 минуты отправим ещё раз автоматически.',
    'studio.enhance': 'Улучшить', 'studio.enhanceTitle': 'ИИ посмотрит на ваши референсы и перепишет идею в промпт под выбранную модель и длину ролика',
    'studio.translate': 'EN', 'studio.translateTitle': 'Перевести на английский — модели лучше понимают английский',
    'studio.savePrompt': 'Сохранить', 'studio.myPrompts': 'Мои промпты', 'studio.undoEnhance': '↶ Вернуть',
    'studio.enhanced': 'Готово (модель {m}{c}{s}). Не понравилось — «↶ Вернуть».', 'studio.tokens': 'токенов: {n}', 'studio.saw': ' · просмотрено референсов: {n}', 'studio.lostQuotes': 'Проверьте фразы в кавычках: ИИ изменил {q}', 'studio.saved': 'Промпт сохранён в «Мои промпты»',
    'studio.promptsTitle': 'Мои промпты', 'studio.promptsEmpty': 'Сохранённых промптов пока нет. Нажмите «Сохранить» под описанием — или сохраните текст на холсте.',
    'studio.use': 'Вставить', 'studio.needText': 'Сначала напишите описание', 'studio.promptDelete': 'Удалить промпт?',
    'models.title': 'Выбор модели', 'models.sortPrice': 'Дешевле',
    'models.sortRating': 'Надёжные', 'models.rating': 'рейтинг {n}', 'models.held': 'сбои',
    'models.own': 'у вас {ok} из {n}', 'models.ratingHint': '888API за 24 ч: {api}. У вас за 30 дней: {own}.',
    'studio.gone': '«{m}» больше нет в списке, поэтому выбрана другая модель. Проверьте цену и настройки.', 'studio.goneSame': 'Канала «{m}» больше нет. Выбран другой канал той же модели — проверьте цену.', 'studio.goneOff': '«{m}» выключена в настройках, выбрана другая модель.', 'studio.goneOk': 'Понятно',
    'studio.held': '888API просит пока не отправлять видео через этот канал: у него сбои. Включите «Авто-канал» или выберите другой канал.',
    'studio.longClip': '{m} лучше всего держит сюжет до {n} сек. В более длинном ролике сцены могут пропасть или поменяться местами: надёжнее снять частями и соединить в «Монтаже».',
    'studio.lowRating': 'У этой модели рейтинг {n} из 100: многие видео сейчас не получаются. За неудачные 888API денег не берёт, но время уйдёт. Посмотрите модели с рейтингом выше 85.',
    'studio.modelDown': '888API в {t} ответил, что у этой модели сейчас нет рабочего канала, и задачу не принял. Деньги не списаны. Выберите другую модель или попробуйте позже.',
    'job.refundedPM': 'За неудавшуюся задачу 888API деньги не берёт',
    'studio.fromLibrary': 'Из медиатеки', 'studio.libraryTitle': 'Медиатека', 'studio.libraryEmpty': 'Здесь появятся загруженные файлы, картинки с Холста и готовые видео.',
    'studio.libraryHint': 'Все загруженные файлы хранятся на вашем сервере. Нажмите, чтобы добавить.',
    'studio.project': 'Проект', 'studio.noProject': 'Без проекта', 'studio.newProject': 'Новый проект…', 'studio.newProjectPrompt': 'Название проекта (папка в медиатеке):',
    'studio.projectMade': 'Проект «{n}» создан', 'studio.projectHint': 'Загруженные здесь файлы и готовые видео попадут в папку проекта в медиатеке',
    'studio.libAll': 'Все', 'studio.libNone': 'Без папки', 'studio.libFolderEmpty': 'В этой папке нет подходящих файлов.',
    'studio.refsExpired': 'Референсов не вернуть: {n}. Это видео создано до того, как файлы стали храниться на сервере, а ссылки 888API живут 6 часов. Загрузите их заново.',
    'studio.refsMixed': 'Старые ссылки 888API нельзя смешивать с новыми файлами в одном ряду — уберите их и загрузите файлы заново.',
    'money.charged': 'списано ¥{n}', 'money.refunded': 'возвращено ¥{n}', 'money.back': '↩ ¥{n} вернули', 'money.none': 'не списано', 'money.noRefund': 'возврата пока нет',
    'money.hint': 'По журналу 888API (Usage Logs), обновлено в {t}',
   
    'models.loading': 'Загружаем модели…',
    'status.submitting': 'Отправка', 'status.queued': 'В очереди', 'status.in_progress': 'Генерация', 'status.completed': 'Готово',
    'status.failed': 'Ошибка', 'status.review': 'Проверка',
    'stuck.title': 'Видео ждёт слишком долго.', 'stuck.unconfirmed': 'Сервис пока не подтвердил, что генерация началась.',
    'stuck.wait': 'Не отправляйте его повторно: можно заплатить дважды. Программа сама проверяет статус, готовое видео появится здесь.',
    'stuck.support': 'Напишите в поддержку сервиса, текст с номером задачи готов:', 'stuck.copy': 'Скопировать текст', 'stuck.copied': 'Текст скопирован: вставьте его в чат поддержки', 'stuck.show': 'Показать текст', 'stuck.page': 'Контакты поддержки 888API', 'stuck.contact': 'WeChat: QR-код на странице контактов. Или группа QQ {qq}. Пишите администратору группы в личные сообщения, ключ и пароль не отправляйте.', 'stuck.copyFail': 'Браузер не дал скопировать: откройте «Показать текст» и скопируйте вручную',
    'job.waiting': 'Ждём очередь…', 'job.generating': 'Генерируем видео…', 'job.failed': 'Не получилось',
    'job.refunded': 'Деньги возвращены на баланс', 'job.review': '888API не прислал номер задачи, поэтому прогресс не виден. Ищем задачу в журнале 888API.',
    'job.check': 'Проверить в 888API', 'job.setTask': '# Указать номер', 'job.dismiss': 'Не создано',
    'job.setTaskPrompt': 'Номер задачи из консоли 888API (888api.xin → Задачи), например task_…',
    'job.dismissConfirm': 'Отметить видео как несозданное? Делайте это, только если в консоли 888API этой задачи нет.',
    'job.checkedAt': 'проверено в {t}', 'job.found': 'Задача найдена — следим за прогрессом', 'job.stillReview': 'Пока не найдено. Проверим ещё раз автоматически.',
    'job.elapsed': 'идёт {t}', 'job.min': 'мин', 'job.reviewHeld': 'Деньги заморожены и вернутся, если видео не будет создано.',
    'job.noFile': 'Файл видео недоступен', 'job.download': 'Скачать', 'job.repeat': 'Повторить', 'job.edit': 'Изменить', 'job.editTitle': 'Открыть в студии это описание, настройки и файлы: поправьте и запустите заново', 'job.copy': 'Скопировать описание', 'job.copied': 'Описание скопировано', 'job.copyFail': 'Браузер не дал скопировать: нажмите «Изменить» и скопируйте текст в студии', 'job.delete': 'Удалить', 'job.deleteConfirm': 'Удалить это видео?',
    'videos.title': 'Мои видео', 'videos.subtitle': 'Все ваши генерации. Скачайте видео — ссылки хранятся ограниченное время.',
    'videos.new': 'Новое видео', 'videos.search': 'Поиск по описанию или модели', 'videos.nothing': 'Ничего не найдено',
    'videos.f.all': 'Все', 'videos.f.done': 'Готовые', 'videos.f.active': 'В работе', 'videos.f.failed': 'Ошибки',
    'videos.empty': 'Здесь пока пусто', 'videos.emptyText': 'Создайте первое видео в студии', 'videos.toStudio': 'Открыть студию',
    'videos.more': 'Показать ещё',
    'job.play': 'Смотреть видео', 'alt.make': 'Создать на {p} за {s}', 'alt.confirm': 'Создать это видео на {p} ({m}) за {s}? Настройки те же.',
    'disk.low': 'На диске осталось {n}. Освободите место, иначе новые видео не сохранятся.', 'disk.backup': 'Копия базы не создаётся: {e}', 'disk.open': 'Открыть настройки',
    'wallet.title': 'Кошелёк', 'wallet.balance': 'Баланс', 'wallet.spent': 'Потрачено на видео: {n}',
    'wallet.topup': 'Пополнить баланс', 'wallet.amount': 'Сумма, сум', 'wallet.method': 'Способ оплаты',
    'wallet.comment': 'Комментарий (например, последние 4 цифры карты)', 'wallet.submit': 'Отправить заявку',
    'wallet.min': 'Минимум {n}', 'wallet.requests': 'Заявки на пополнение', 'wallet.history': 'История операций',
    'wallet.noHistory': 'Операций пока нет', 'wallet.requestSent': 'Заявка №{n} отправлена. Баланс пополнится после проверки оплаты.',
    'wallet.how': 'Как пополнить',
    'method.card': 'Перевод на карту (Uzcard/Humo)', 'method.click': 'Click', 'method.payme': 'Payme', 'method.cash': 'Наличные', 'method.other': 'Другое',
    'tx.topup': 'Пополнение', 'tx.charge': 'Генерация видео', 'tx.refund': 'Возврат', 'tx.adjust': 'Корректировка', 'tx.bonus': 'Бонус',
    'topup.pending': 'Ожидает', 'topup.approved': 'Зачислено', 'topup.rejected': 'Отклонено',
    'col.date': 'Дата', 'col.type': 'Операция', 'col.amount': 'Сумма', 'col.balance': 'Баланс', 'col.status': 'Статус', 'col.method': 'Способ',
    'prices.title': 'Цены', 'prices.subtitle': 'Стоимость одного ролика в сумах. Если генерация не удалась — деньги возвращаются автоматически.',
    'prices.model': 'Модель', 'prices.quality': 'Качество', 'prices.length': 'Длина', 'prices.refs': 'Референсы',
    'prices.search': 'Поиск модели…', 'prices.forRes': 'цены за {r}', 'prices.channels': 'каналов: {n}', 'prices.working': 'работают: {n}',
    'dup.title': 'Такой запрос уже запущен', 'dup.running': 'Точно такой же вы запустили {t} назад, он ещё создаётся. Второй спишет деньги ещё раз.',
    'dup.recent': 'Точно такой же вы запустили {t} назад. Второй спишет деньги ещё раз.', 'dup.again': 'Запустить ещё один', 'dup.no': 'Не запускать', 'dup.kept': 'Второй запуск отменён, деньги не списаны', 'studio.sending': 'Отправляю…',
    'common.cancel': 'Отмена', 'common.save': 'Сохранить', 'common.error': 'Ошибка', 'common.loading': 'Загрузка…', 'common.sec': 'сек',
    'common.notConfigured': 'Сервис ещё не настроен администратором (нет API-ключа).',
    'err.INSUFFICIENT_FUNDS': 'Недостаточно средств на балансе', 'err.AUTH_REQUIRED': 'Войдите в аккаунт',
    'err.network': 'Нет связи с сервером',
    'err.INSUFFICIENT_888': 'Недостаточно средств на балансе 888API',
    'nav.expenses': 'Расходы', 'nav.settings': 'Настройки',
    'pm.wallet': '888API', 'pm.lowBalance': 'На балансе 888API мало денег — пополните через Alipay и внесите пополнение в «Расходы».',
    'pm.walletKie': 'kie.ai', 'cr': 'кр.',
    'pm.lowKie': 'На балансе kie.ai мало кредитов — пополните kie.ai и внесите пополнение в «Расходы».',
    'pm.notEnoughKie': 'На kie.ai {have} кр., а нужно {need} кр.',
    'pm.costKie': 'себестоимость {c} кр. (${usd}) · {rate} сум за кредит',
    'err.INSUFFICIENT_KIE': 'Недостаточно кредитов на kie.ai',
    'err.INSUFFICIENT_BRIOI': 'Недостаточно денег на балансе Brioi',
    'pm.lowBrioi': 'На балансе Brioi мало денег — пополните Brioi и внесите пополнение в «Расходы».',
    'pm.notEnoughBrioi': 'На Brioi ¥{have}, а нужно ≈ ¥{need}',
    'pm.costBrioi': 'себестоимость ≈ ¥{cny} (оценка Brioi) · курс {rate}',
    'brioi.balance': 'Баланс Brioi', 'brioi.rate': 'Курс юаня Brioi',
    'brioi.rate.funding': 'по вашим пополнениям Brioi', 'brioi.rate.yuan': 'как у 888API — пополнений Brioi пока нет',
    'brioi.funding': 'Пополнения Brioi', 'brioi.fundingHint': 'Записывайте каждое пополнение Brioi: сколько юаней пришло и сколько сумов вы отдали — курс Brioi будет считаться по ним.',
    'brioi.noFunding': 'Пополнений Brioi пока нет.', 'brioi.estimate': 'Цены Brioi в студии — оценка по его прайсу; точное списание — в журнале ниже.',
    'exp.allTotal': 'Всего за период', 'exp.allHint': 'все сервисы, в сумах', 'exp.spentP': 'Потрачено · {p}', 'exp.balanceP': 'Баланс: {b}',
    'models.via': 'через {p}',
    'money.credits': 'списано {n} кр.', 'money.hintKie': 'По данным задачи kie.ai, обновлено в {t}',
    'job.checkKie': 'Номер на kie.ai → Logs', 'job.retryKie': '↻ Забрать с kie.ai',
    'kie.title': 'kie.ai', 'kie.balance': 'Баланс kie.ai', 'kie.spent': 'Потрачено за период',
    'kie.rate': 'Курс кредита', 'kie.rateLine': '{r} сум за кредит · ${u} = {usd} сум',
    'kie.rate.funding': 'по вашим пополнениям kie.ai', 'kie.rate.cbu': 'по курсу доллара ЦБ ($0.005 за кредит)', 'kie.rate.manual': 'по курсу доллара из настроек',
    'kie.funding': 'Пополнения kie.ai', 'kie.fundingHint': 'Записывайте каждое пополнение kie.ai: сколько кредитов пришло (с бонусом) и сколько сумов вы отдали.',
    'kie.credits': 'Пришло, кредитов', 'kie.usd': 'Оплачено, $', 'kie.total': 'Итого: {c} кр. за {u}', 'kie.noFunding': 'Пополнений kie.ai пока нет.',
    'kie.rateCalc': '{r} сум/кр.',
    'pm.notEnough888': 'На 888API ¥{have}, а нужно ¥{need}', 'pm.addFunding': 'Внести пополнение',
    'pm.overBudget': 'Это видео превысит бюджет месяца ({spent} из {budget}). Всё равно создать?',
    'pm.monthBudget': 'Месяц: {spent} из {budget}', 'pm.monthSpent': 'За месяц: {spent}',
    'pm.cost': 'себестоимость ¥{cny} · курс {rate}', 'pm.loginText': 'Войдите, чтобы открыть студию.', 'auth.loginPm': 'Логин', 'auth.showPass': 'Показать пароль', 'auth.hidePass': 'Скрыть пароль', 'auth.needLogin': 'Введите логин', 'auth.needPass': 'Введите пароль',
    'exp.title': 'Расходы', 'exp.subtitle': 'Сколько стоят ваши видео в каждом сервисе — в его деньгах и в сумах по вашему курсу.',
    'exp.today': 'Сегодня', 'exp.week': '7 дней', 'exp.month': 'Этот месяц', 'exp.all': 'Всё время',
    'exp.balance': 'Баланс 888API', 'exp.enough': 'хватит на ~{v} видео · ~{d} дн.', 'exp.enoughV': 'хватит на ~{v} видео',
    'exp.low': 'мало', 'exp.videos': 'генераций: {n}', 'exp.avg': 'Средняя цена видео', 'exp.rate': 'Курс ¥ → сум',
    'exp.rate.funding': 'по вашим пополнениям Alipay', 'exp.rate.cbu': 'ЦБ Узбекистана', 'exp.rate.manual': 'задан вручную',
    'exp.rateHint': 'Внесите пополнения Alipay — курс будет считаться по ним',
    'exp.budget': 'Бюджет месяца', 'exp.budgetLeft': 'осталось {n}', 'exp.budgetOver': 'превышен на {n}', 'exp.noBudget': 'Бюджет не задан',
    'exp.daily': 'Расходы по дням', 'exp.noSpend': 'Пока нет трат за последние 30 дней', 'exp.daily30': 'последние 30 дней', 'exp.table': 'Показать таблицей',
    'exp.byModel': 'По моделям', 'exp.noData': 'Пока нет расходов за этот период',
    'exp.status': 'Готово: {ok} · ошибок: {fail} (не списаны) · в работе: {act}',
    'exp.funding': 'Пополнения Alipay', 'exp.fundingHint': 'Записывайте каждое пополнение 888API: сколько юаней пришло и сколько сумов вы за них отдали.',
    'exp.cny': 'Пришло, ¥', 'exp.uzs': 'Отдал, сум', 'exp.date': 'Дата', 'exp.note': 'Комментарий', 'exp.add': 'Добавить',
    'exp.rateCalc': 'курс {r} сум/¥', 'exp.noFunding': 'Пополнений пока нет. Начните с текущего баланса 888API.',
    'exp.deleteConfirm': 'Удалить это пополнение?', 'exp.total': 'Итого: ¥{c} за {u}',
    'exp.reconcile': 'Сверка с 888API', 'exp.reconcileText': 'Пополнено ¥{f} · сейчас на балансе ¥{w} → 888API списал ¥{s}. В приложении записано ¥{t}.',
    'exp.reconcileOk': 'Сходится', 'exp.reconcileDiff': 'Разница ¥{d}: траты вне приложения, начальный баланс без записи или расчёт по тарифу отличается.',
    'exp.day': 'День', 'exp.rateShort': 'Курс', 'exp.count': 'Видео',
    'led.title': 'Движение денег 888API', 'led.hint': 'Каждая генерация за период: сколько 888API реально списал и вернул — по его журналу (Usage Logs).',
    'led.start': 'На начало периода', 'led.topups': 'Пополнения', 'led.charged': 'Списано', 'led.refunded': 'Возвращено', 'led.now': 'Сейчас',
    'led.spent': 'Ушло на генерации: ¥{n}',
    'led.src.snapshot': 'Баланс на начало — по сохранённому показу баланса 888API ({t}) с поправкой на движения.',
    'led.src.computed': 'Баланс на начало посчитан назад от текущего: сейчас − пополнения + списано − возвращено.',
    'led.src.none': 'Баланс 888API пока неизвестен — нажмите ↻.',
    'led.partial': 'Журнал 888API хранит только последние записи; приложение собирает их с {t}. Списания раньше этого момента могут не попасть.',
    'led.diffOk': '✓ Сходится с балансом 888API', 'led.diff': '⚠ Разница с балансом 888API: {d} — траты на сайте 888API, пополнение без записи или запись журнала ещё не пришла.',
    'led.f.all': 'Все', 'led.f.ok': 'Успешные', 'led.f.failed': 'Неудачные', 'led.f.refunded': 'Возвраты', 'led.f.norecord': 'Без записи', 'led.f.outside': 'Вне приложения',
    'led.when': 'Время', 'led.what': 'Генерация', 'led.status': 'Статус', 'led.estimate': 'Оценка', 'led.took': 'Списано', 'led.back': 'Вернули', 'led.net': 'Итог',
    'led.s.charged': 'оплачено', 'led.s.unrefunded': '⚠ списано, возврата нет', 'led.s.refunded': '↩ вернули', 'led.s.partial': '⚠ вернули часть', 'led.s.none': 'не списано', 'led.s.norecord': 'нет записи в журнале', 'led.s.outside': 'вне приложения',
    'led.st.completed': 'готово', 'led.st.failed': 'ошибка', 'led.st.review': 'проверка', 'led.st.active': 'в работе', 'led.st.charge': 'списание', 'led.st.refund': 'возврат',
    'led.k.video': 'Видео', 'led.k.image': 'Картинка', 'led.k.audio': 'Озвучка', 'led.k.text': 'Текст', 'led.k.outside': 'Журнал 888API',
    'led.empty': 'За этот период генераций нет.', 'led.more': 'Показаны последние 500.',
    'led.noRecordHint': 'Нет записи — 888API ещё не показал её в журнале, или генерация была раньше, чем приложение начало собирать журнал.',
    'exp.refresh': 'Обновить', 'exp.updated': 'обновлено в {t}', 'exp.addFunding': '+ Пополнение', 'exp.period': 'Период',
    'led.f.problems': 'Проблемы', 'led.problems': '{n} шт. — неудачные генерации, за которые 888API взял деньги и вернул не всё: ¥{s}. Обычно возврат приходит за несколько минут; если его нет больше часа — напишите в поддержку 888API и укажите номер задачи.',
    'led.showProblems': 'Показать', 'led.search': 'Поиск по промпту или модели', 'led.csv': 'Скачать CSV', 'led.showMore': 'Показать ещё {n}',
    'led.how': 'Как считается', 'led.diffOkShort': '✓ сходится с балансом 888API', 'led.nothing': 'Ничего не найдено',
    'led.type': 'Тип', 'led.model': 'Модель', 'led.money': 'Деньги', 'led.prompt': 'Промпт',
  },
  uz: {
    'nav.studio': 'Video', 'nav.film': "G'oyadan", 'studio.heroes': 'Qahramonlar', 'studio.heroFull': "Model {n} tagacha rasm oladi, {h} sig'maydi", 'studio.heroFrames': "«Birinchi va oxirgi kadr» rejimi o'chirildi: qahramonlar referens sifatida qo'shiladi",
    'job.extend': 'Davom ettirish', 'ext.title': 'Videoni davom ettirish', 'ext.what': "Keyin nima bo'ladi", 'ext.ph': 'Masalan: u kameraga burilib jilmayadi, kamera sekin uzoqlashadi', 'ext.add': "Necha soniya qo'shish", 'ext.hint': "Gemini Omni bitta yaxlit video qaytaradi: {a} s + davomi. Model faqat rolik oxirini ko'radi, shuning uchun yana ko'rinishi kerak bo'lganlarni ayting.", 'ext.go': 'Davom ettirish · {p}', 'ext.or': 'Yoki boshqa model bilan', 'ext.frame': 'Oxirgi kadrdan davomini olish', 'ext.frameHint': "Video studiya ochiladi: oxirgi kadr yangi videoning birinchi kadri bo'ladi. Keyin ikkalasini «Montaj»da birlashtiring.", 'ext.frameFail': "Oxirgi kadrni olib bo'lmadi. Videoni yuklab olib, qayta urinib ko'ring", 'ext.started': 'Davomi yaratilmoqda', 'nav.photo': 'Rasm', 'studio.motion': 'Rasmni qanday jonlantirish:', 'studio.motionPh': 'Harakatni yozing: kadrda nima bo‘ladi va kamera qanday yuradi', 'studio.animated': 'Rasm qo‘shildi. Harakatni yozing va «Video yaratish»ni bosing', 'studio.animateNone': 'Hozir rasm qabul qiladigan video modeli yo‘q', 'nav.canvas': 'Ijod maydoni', 'nav.voice': 'Ovoz', 'nav.reel': 'Montaj', 'job.toReel': "Rolikka", 'job.toReelDone': "«Montaj»ga qo'shildi: {n} ta klip", 'job.reelEdit': "O'zgartirish", 'job.reelWork': "Rolik yig'ilmoqda…", 'job.reelFree': 'bepul', 'job.voice': 'Ovozlash', 'job.voiceTitle': 'Nutqni boshqa tilga tarjima qilish yoki boshqa ovozda aytish', 'nav.videos': 'Videolarim', 'nav.wallet': 'Hamyon', 'nav.more': 'Yana', 'nav.prices': 'Narxlar', 'nav.admin': 'Admin',
    'nav.notices': 'Xabarnomalar', 'notices.title': '888API xabarnomalari', 'notices.subtitle': 'Yangi modellar, narxlar, texnik ishlar va olib tashlangan kanallar. Tarjima bir necha soat ichida chiqadi, ungacha asl matn ko‘rinadi. Faqat admin ko‘radi.', 'notices.refresh': 'Yangilash', 'notices.empty': 'Hozircha xabarnoma yo‘q', 'notices.translate': 'Google’da tarjima', 'notices.original': 'Asl matn', 'notices.back': 'Tarjima', 'notices.pending': 'Tarjima hali yo‘q', 'notices.all': 'Hammasi', 'notices.new': 'Yangi', 'notices.k.new': 'Yangilik', 'notices.k.price': 'Narx', 'notices.k.maintenance': 'Texnik ishlar', 'notices.k.restored': 'Yana ishlaydi', 'notices.k.delisted': 'Olib tashlandi', 'notices.k.info': 'Xabar', 'notices.source': 'Barcha xabarnomalar: 888api.xin',
    'auth.login': 'Kirish', 'auth.register': "Ro'yxatdan o'tish", 'auth.loginField': 'Telefon yoki e-mail', 'auth.password': 'Parol',
    'auth.name': 'Ism (ixtiyoriy)', 'auth.submitLogin': 'Kirish', 'auth.submitRegister': 'Akkaunt yaratish',
    'auth.welcome': 'Xush kelibsiz', 'auth.subtitle': "Video yaratish va balansni to'ldirish uchun kiring.",
    'auth.loginHint': 'Masalan: +998 90 123 45 67',
    'tfa.title': 'Kirishni tasdiqlang', 'tfa.sent': "Kodni Telegram{to} ga yubordik. U 5 daqiqa amal qiladi.",
    'tfa.notSent': "Kodni Telegramga yuborib bo'lmadi ({err}). Zaxira kodlardan birini kiriting.",
    'tfa.code': 'Telegramdagi kod', 'tfa.backupHint': "Telegramga kira olmayapsizmi? Zaxira kodni kiriting.",
    'tfa.remember': 'Bu qurilmani 30 kunga eslab qolish', 'tfa.submit': 'Kirish', 'tfa.resend': 'Qayta yuborish',
    'tfa.resendIn': '{s} soniyadan keyin qayta yuborish', 'tfa.resent': 'Yangi kod yuborildi', 'tfa.back': '← Orqaga',
    'tfa.backupUsed': 'Zaxira kod bilan kirdingiz. U endi ishlamaydi.',
    'sum': "so'm",
    'hero.title': '<span>AI-video</span>ni bir daqiqada yarating',
    'hero.text': "Sahnani tasvirlang yoki rasm yuklang — neyrotarmoq video tayyorlaydi. Seedance, Wan, MiniMax, Sora. To'lov so'mda.",
    'studio.resize': "Kenglikni o'zgartirish uchun torting (ikki marta bosish — standart)", 'studio.prompt': 'Video tavsifi', 'studio.promptHint': 'Sahna, harakat, kamera va uslubni yozing',
    'studio.promptPh': "Masalan: Milliy libosdagi qiz quyosh botayotganda Registon bo'ylab yuradi, kamera sekin uzoqlashadi, kinematografik yorug'lik",
    'studio.model': 'Model', 'studio.choose': 'Modelni tanlang', 'studio.duration': 'Davomiyligi', 'studio.ratio': 'Kadr formati',
    'studio.resolution': 'Sifat', 'studio.refs': 'Referenslar', 'studio.refsHint': 'ixtiyoriy',
    'studio.refsRequired': 'kamida bitta rasm kerak',
    'studio.drop': "Sudrab tashlang, qo'ying (Ctrl+V) yoki bosing", 'studio.dropTypes': 'Rasm: PNG, JPG, WebP',
    'studio.total': 'Jami', 'studio.create': 'Video yaratish', 'studio.loginToCreate': 'Kirish va yaratish',
    'studio.topup': "Balansni to'ldirish", 'studio.notEnough': '{n} yetishmayapti',
    'studio.last': 'Oxirgi video', 'studio.picked': 'Tanlangan video', 'studio.all': 'Barcha videolar',
    'job.errorOriginal': 'Xizmat javobi', 'job.requestId': "so'rov raqami",
   
    'studio.auto': 'Avto-kanal', 'studio.autoShort': 'avto',
    'studio.autoOn': ' — «{line}» ning {n} ta kanalidan eng arzon ishlayotgani (ishlayapti: {w}). Hozir: {ch}',
    'studio.autoOff': ' — o‘chiq: faqat tanlangan kanal. «{line}» da {n} ta kanal bor',
    'job.autoHint': 'Kanal avtomatik tanlandi: ishlayotganlarning eng arzoni',
    'job.channelN': '{n}-kanal', 'job.attemptsHint': 'Boshqa kanallarda chiqmadi, video o‘zi keyingisiga yuborildi:\n{list}',
    'studio.frames': 'Birinchi va oxirgi kadr', 'studio.framesHint': ' — 1-rasm videoni boshlaydi, 2-rasm tugatadi',
    'studio.firstFrame': 'boshi', 'studio.lastFrame': 'oxiri',
   
   
    'models.minRes': 'Ruxsat:', 'models.anyRes': 'istalgan', 'models.from': 'min. ',
    'refs.auto': "{tags} belgilari tavsif oxiriga avtomatik qo'shiladi — model qaysi fayl nima ekanini tushunadi. Ularni matnning kerakli joyiga qo'yish mumkin.",
    'refs.allTagged': '✓ Barcha referenslar tavsifda tilga olingan',
    'refs.role': 'Fayldan nima olinsin', 'refs.role.auto': 'Nima olinsin?',
    'refs.role.person': 'Odam', 'refs.role.product': 'Mahsulot', 'refs.role.place': 'Joy', 'refs.role.style': 'Uslub', 'refs.role.pose': 'Poza',
    'refs.role.motion': 'Harakat', 'refs.role.camera': 'Kamera', 'refs.role.edit': "O'zgartirish", 'refs.role.voice': 'Ovoz', 'refs.role.speech': 'Nutq', 'refs.role.rhythm': 'Ritm',
    'refs.roleHint': "Tavsifga qo'shish uchun belgini bosing. Fayl ostida undan nima olinishini tanlang: model buni aniq ko'rsatma sifatida oladi.",
    'refs.badTag': "Tavsifda {tag} bor, lekin bunday referens yo'q — belgini olib tashlang yoki fayl qo'shing.",
    'studio.perSec': '{p} / soniya', 'studio.perSecUnit': 'soniyasiga', 'studio.perVideo': 'bitta video',
    'studio.autoNow': 'eng arzon ishlayotgani · {n} tadan {w} tasi ishlayapti', 'studio.autoOffShort': 'faqat tanlangan kanal',
    'studio.refVideoBilled': 'Narx: {n} s video + {v} s referens-video.',
    'studio.refVideoUnknown': 'Narx referens-video uzunligiga qarab oshadi (hisoblanmoqda…).',
    'studio.refVideoHold': 'Ishga tushirishda 888API ¥{cny} ushlab turadi (video {n} s gacha), ortig‘ini darhol qaytaradi.',
    'studio.started': "Vazifa yaratildi. Video o'ng tomonda paydo bo'ladi, odatda 2–10 daqiqa.",
    'now.stageOf': '{n}-bosqich (4 tadan)', 'now.title': 'Hozir yaratilmoqda', 'now.sent': 'Yuborildi', 'now.queue': 'Navbatda', 'now.gen': 'Generatsiya', 'now.done': 'Tayyor',
    'now.typical': 'odatda ~{n} daq', 'now.slow': "odatdagidan uzoqroq — 888API'da navbat, kutamiz",
    'now.retry': "888API ortiqcha yuklangan va vazifani qabul qilmadi (pul olmadi). {t} dan keyin o'zimiz qayta yuboramiz.",
    'now.retryNow': '888API ortiqcha yuklangan — qayta yuboryapmiz…',
    'now.review': "888API javobi yo'qoldi — vazifani 888API jurnalidan qidiryapmiz",
    'now.notify': 'Tayyor bo\'lganda xabar berish', 'now.notifyTitle': "Bildirishnoma va ovoz, hatto tab yig'ilgan bo'lsa ham",
    'now.notifyOn': 'Tayyor bo\'lganda xabar beramiz', 'now.notifyDenied': "Brauzer bildirishnomalarni taqiqladi — sayt sozlamalarida ruxsat bering (manzil qatoridagi qulf belgisi)",
    'now.open': "Ko'rsatish",
    'notify.done': 'Video tayyor', 'notify.failed': 'Video chiqmadi',
    'studio.retryLater': "888API hozir ortiqcha yuklangan va vazifani qabul qilmadi, pul olmadi. 2 daqiqadan keyin avtomatik qayta yuboramiz.",
    'studio.enhance': 'Yaxshilash', 'studio.enhanceTitle': "Sun'iy intellekt referenslaringizni ko'radi va g'oyani tanlangan model va video uzunligiga mos promptga aylantiradi",
    'studio.translate': 'EN', 'studio.translateTitle': 'Ingliz tiliga tarjima — modellar inglizchani yaxshiroq tushunadi',
    'studio.savePrompt': 'Saqlash', 'studio.myPrompts': 'Promptlarim', 'studio.undoEnhance': '↶ Qaytarish',
    'studio.enhanced': "Tayyor (model {m}{c}{s}). Yoqmasa — «↶ Qaytarish».", 'studio.tokens': 'tokenlar: {n}', 'studio.saw': " · ko'rilgan referenslar: {n}", 'studio.lostQuotes': "Qo'shtirnoqdagi gaplarni tekshiring: {q} o'zgargan", 'studio.saved': 'Prompt «Promptlarim»ga saqlandi',
    'studio.promptsTitle': 'Promptlarim', 'studio.promptsEmpty': "Saqlangan promptlar hali yo'q. Tavsif ostidagi «Saqlash»ni bosing — yoki matnni xolstda saqlang.",
    'studio.use': "Qo'yish", 'studio.needText': 'Avval tavsif yozing', 'studio.promptDelete': "Prompt o'chirilsinmi?",
    'models.title': 'Model tanlash', 'models.sortPrice': 'Arzonroq',
    'models.sortRating': 'Ishonchli', 'models.rating': 'reyting {n}', 'models.held': 'nosozlik',
    'models.own': 'sizda {n} tadan {ok}', 'models.ratingHint': '888API 24 soatda: {api}. Sizda 30 kunda: {own}.',
    'studio.gone': "«{m}» endi ro'yxatda yo'q, shuning uchun boshqa model tanlandi. Narx va sozlamalarni tekshiring.", 'studio.goneSame': "«{m}» kanali endi yo'q. O'sha modelning boshqa kanali tanlandi — narxni tekshiring.", 'studio.goneOff': "«{m}» sozlamalarda o'chirilgan, boshqa model tanlandi.", 'studio.goneOk': 'Tushunarli',
    'studio.held': "888API hozircha bu kanal orqali video yubormaslikni so'ragan: unda nosozlik bor. «Avto-kanal»ni yoqing yoki boshqa kanalni tanlang.",
    'studio.longClip': "{m} syujetni {n} soniyagacha yaxshi ushlaydi. Uzunroq videoda sahnalar yo'qolishi yoki o'rni almashishi mumkin: qismlarga bo'lib olib, «Montaj»da birlashtirgan ma'qul.",
    'studio.lowRating': "Bu modelning reytingi 100 dan {n}: hozir ko'p videolar chiqmayapti. Muvaffaqiyatsizlari uchun 888API pul olmaydi, lekin vaqt ketadi. Reytingi 85 dan yuqori modellarni ko'ring.",
    'studio.modelDown': "888API {t} da bu model uchun ishlaydigan kanal yo'qligini aytdi va vazifani qabul qilmadi. Pul yechilmadi. Boshqa modelni tanlang yoki keyinroq urinib ko'ring.",
    'job.refundedPM': "888API muvaffaqiyatsiz vazifa uchun pul olmaydi",
    'studio.fromLibrary': 'Mediatekadan', 'studio.libraryTitle': 'Mediateka', 'studio.libraryEmpty': "Bu yerda yuklangan fayllar, Ijod maydonidagi rasmlar va tayyor videolar paydo bo'ladi.",
    'studio.libraryHint': "Barcha yuklangan fayllar serveringizda saqlanadi. Qo'shish uchun bosing.",
    'studio.project': 'Loyiha', 'studio.noProject': 'Loyihasiz', 'studio.newProject': 'Yangi loyiha…', 'studio.newProjectPrompt': 'Loyiha nomi (mediatekadagi papka):',
    'studio.projectMade': '«{n}» loyihasi yaratildi', 'studio.projectHint': "Bu yerda yuklangan fayllar va tayyor videolar mediatekadagi loyiha papkasiga tushadi",
    'studio.libAll': 'Hammasi', 'studio.libNone': 'Papkasiz', 'studio.libFolderEmpty': "Bu papkada mos fayl yo'q.",
    'studio.refsExpired': "{n} ta referensni qaytarib bo'lmaydi: bu video fayllar serverda saqlanishidan oldin yaratilgan, 888API havolalari esa 6 soat yashaydi. Ularni qayta yuklang.",
    'studio.refsMixed': "Eski 888API havolalarini bir qatorda yangi fayllar bilan aralashtirib bo'lmaydi — ularni olib tashlab, fayllarni qayta yuklang.",
    'money.charged': '¥{n} yechildi', 'money.refunded': '¥{n} qaytarildi', 'money.back': '↩ ¥{n} qaytdi', 'money.none': 'yechilmadi', 'money.noRefund': "hali qaytmadi",
    'money.hint': "888API jurnali (Usage Logs) bo'yicha, yangilangan: {t}",
   
    'models.loading': 'Modellar yuklanmoqda…',
    'status.submitting': 'Yuborilmoqda', 'status.queued': 'Navbatda', 'status.in_progress': 'Generatsiya', 'status.completed': 'Tayyor',
    'status.failed': 'Xato', 'status.review': 'Tekshiruv',
    'stuck.title': 'Video juda uzoq kutmoqda.', 'stuck.unconfirmed': 'Xizmat generatsiya boshlanganini hali tasdiqlamadi.',
    'stuck.wait': "Uni qayta yubormang: ikki marta to'lashingiz mumkin. Dastur holatni o'zi tekshiradi, tayyor video shu yerda chiqadi.",
    'stuck.support': "Xizmatning qo'llab-quvvatlash bo'limiga yozing, vazifa raqami bilan matn tayyor:", 'stuck.copy': 'Matnni nusxalash', 'stuck.copied': "Matn nusxalandi: uni qo'llab-quvvatlash chatiga qo'ying", 'stuck.show': "Matnni ko'rsatish", 'stuck.page': "888API qo'llab-quvvatlash kontaktlari", 'stuck.contact': "WeChat: QR-kod kontaktlar sahifasida. Yoki QQ guruhi {qq}. Guruh administratoriga shaxsiy xabar yozing, kalit va parolni yubormang.", 'stuck.copyFail': "Brauzer nusxalashga ruxsat bermadi: «Matnni ko'rsatish»ni oching va qo'lda nusxalang",
    'job.waiting': 'Navbat kutilmoqda…', 'job.generating': 'Video yaratilmoqda…', 'job.failed': 'Muvaffaqiyatsiz',
    'job.refunded': 'Pul balansga qaytarildi', 'job.review': "888API vazifa raqamini yubormadi, shuning uchun jarayon ko'rinmaydi. Vazifani 888API jurnalidan qidiryapmiz.",
    'job.check': '888API da tekshirish', 'job.setTask': '# Raqamni kiritish', 'job.dismiss': 'Yaratilmadi',
    'job.setTaskPrompt': '888API konsolidagi vazifa raqami (888api.xin → Vazifalar), masalan task_…',
    'job.dismissConfirm': "Video yaratilmadi deb belgilaysizmi? Faqat 888API konsolida bu vazifa bo'lmasa shunday qiling.",
    'job.checkedAt': 'tekshirildi: {t}', 'job.found': 'Vazifa topildi — jarayonni kuzatyapmiz', 'job.stillReview': "Hozircha topilmadi. Avtomatik ravishda yana tekshiramiz.",
    'job.elapsed': '{t} davom etmoqda', 'job.min': 'daq', 'job.reviewHeld': 'Pul muzlatilgan, video yaratilmasa qaytariladi.',
    'job.noFile': 'Video fayli mavjud emas', 'job.download': 'Yuklab olish', 'job.repeat': 'Takrorlash', 'job.edit': "O'zgartirish", 'job.editTitle': "Tavsif, sozlamalar va fayllarni studiyada ochish: tuzating va qayta ishga tushiring", 'job.copy': 'Tavsifni nusxalash', 'job.copied': 'Tavsif nusxalandi', 'job.copyFail': "Brauzer nusxalashga ruxsat bermadi: «O'zgartirish»ni bosing va matnni studiyadan nusxalang", 'job.delete': "O'chirish", 'job.deleteConfirm': "Bu videoni o'chirasizmi?",
    'videos.title': 'Videolarim', 'videos.subtitle': 'Barcha generatsiyalaringiz. Videolarni yuklab oling — havolalar cheklangan muddat saqlanadi.',
    'videos.new': 'Yangi video', 'videos.search': "Tavsif yoki model bo'yicha qidirish", 'videos.nothing': 'Hech narsa topilmadi',
    'videos.f.all': 'Hammasi', 'videos.f.done': 'Tayyor', 'videos.f.active': 'Jarayonda', 'videos.f.failed': 'Xatolar',
    'videos.empty': "Hozircha bo'sh", 'videos.emptyText': 'Studiyada birinchi videoni yarating', 'videos.toStudio': 'Studiyani ochish',
    'videos.more': "Yana ko'rsatish",
    'job.play': "Videoni ko'rish", 'alt.make': '{p} da yaratish: {s}', 'alt.confirm': "Bu video {p} da ({m}) {s} ga yaratilsinmi? Sozlamalar o'sha.",
    'disk.low': "Diskda {n} qoldi. Joy bo'shating, aks holda yangi videolar saqlanmaydi.", 'disk.backup': 'Baza nusxasi yaratilmayapti: {e}', 'disk.open': 'Sozlamalarni ochish',
    'wallet.title': 'Hamyon', 'wallet.balance': 'Balans', 'wallet.spent': 'Videolarga sarflangan: {n}',
    'wallet.topup': "Balansni to'ldirish", 'wallet.amount': "Summa, so'm", 'wallet.method': "To'lov usuli",
    'wallet.comment': "Izoh (masalan, kartaning oxirgi 4 raqami)", 'wallet.submit': 'Ariza yuborish',
    'wallet.min': 'Kamida {n}', 'wallet.requests': "To'ldirish arizalari", 'wallet.history': 'Operatsiyalar tarixi',
    'wallet.noHistory': "Hozircha operatsiyalar yo'q", 'wallet.requestSent': "№{n} ariza yuborildi. To'lov tekshirilgach balans to'ldiriladi.",
    'wallet.how': "Qanday to'ldirish",
    'method.card': "Kartaga o'tkazma (Uzcard/Humo)", 'method.click': 'Click', 'method.payme': 'Payme', 'method.cash': 'Naqd', 'method.other': 'Boshqa',
    'tx.topup': "To'ldirish", 'tx.charge': 'Video generatsiya', 'tx.refund': 'Qaytarish', 'tx.adjust': 'Tuzatish', 'tx.bonus': 'Bonus',
    'topup.pending': 'Kutilmoqda', 'topup.approved': 'Tushdi', 'topup.rejected': 'Rad etildi',
    'col.date': 'Sana', 'col.type': 'Operatsiya', 'col.amount': 'Summa', 'col.balance': 'Balans', 'col.status': 'Holat', 'col.method': 'Usul',
    'prices.title': 'Narxlar', 'prices.subtitle': "Bitta video narxi so'mda. Generatsiya amalga oshmasa — pul avtomatik qaytariladi.",
    'prices.model': 'Model', 'prices.quality': 'Sifat', 'prices.length': 'Uzunlik', 'prices.refs': 'Referenslar',
    'prices.search': 'Model qidirish…', 'prices.forRes': '{r} narxlari', 'prices.channels': 'kanallar: {n}', 'prices.working': 'ishlayapti: {n}',
    'dup.title': 'Bunday so‘rov allaqachon yuborilgan', 'dup.running': 'Xuddi shunisini {t} oldin yuborgansiz, u hali tayyorlanmoqda. Ikkinchisi uchun yana pul yechiladi.',
    'dup.recent': 'Xuddi shunisini {t} oldin yuborgansiz. Ikkinchisi uchun yana pul yechiladi.', 'dup.again': 'Yana birini yaratish', 'dup.no': 'Yubormaslik', 'dup.kept': 'Ikkinchi yuborish bekor qilindi, pul yechilmadi', 'studio.sending': 'Yuborilmoqda…',
    'common.cancel': 'Bekor qilish', 'common.save': 'Saqlash', 'common.error': 'Xato', 'common.loading': 'Yuklanmoqda…', 'common.sec': 'son',
    'common.notConfigured': "Xizmat hali administrator tomonidan sozlanmagan (API kalit yo'q).",
    'err.INSUFFICIENT_FUNDS': "Balansda mablag' yetarli emas", 'err.AUTH_REQUIRED': 'Akkauntga kiring',
    'err.network': "Server bilan aloqa yo'q",
    'err.INSUFFICIENT_888': "888API balansida mablag' yetarli emas",
    'nav.expenses': 'Xarajatlar', 'nav.settings': 'Sozlamalar',
    'pm.wallet': '888API', 'pm.lowBalance': "888API balansida mablag' kam — Alipay orqali to'ldiring va «Xarajatlar»ga yozib qo'ying.",
    'pm.walletKie': 'kie.ai', 'cr': 'kr.',
    'pm.lowKie': "kie.ai balansida kredit kam — kie.ai ni to'ldiring va «Xarajatlar»ga yozib qo'ying.",
    'pm.notEnoughKie': 'kie.ai da {have} kr., kerak {need} kr.',
    'pm.costKie': "tannarx {c} kr. (${usd}) · kredit uchun {rate} so'm",
    'err.INSUFFICIENT_KIE': 'kie.ai da kredit yetarli emas',
    'models.via': '{p} orqali',
    'money.credits': '{n} kr. yechildi', 'money.hintKie': "kie.ai vazifasi ma'lumoti, yangilangan: {t}",
    'job.checkKie': 'Raqam: kie.ai → Logs', 'job.retryKie': '↻ kie.ai dan olish',
    'kie.title': 'kie.ai', 'kie.balance': 'kie.ai balansi', 'kie.spent': 'Davr uchun sarflangan',
    'kie.rate': 'Kredit kursi', 'kie.rateLine': "kredit uchun {r} so'm · ${u} = {usd} so'm",
    'kie.rate.funding': "kie.ai to'ldirishlaringiz bo'yicha", 'kie.rate.cbu': "MB dollar kursi bo'yicha (kredit $0.005)", 'kie.rate.manual': "sozlamalardagi dollar kursi bo'yicha",
    'kie.funding': "kie.ai to'ldirishlari", 'kie.fundingHint': "kie.ai ning har bir to'ldirishini yozing: necha kredit keldi (bonus bilan) va necha so'm berdingiz.",
    'kie.credits': 'Kelgan kredit', 'kie.usd': "To'langan, $", 'kie.total': 'Jami: {c} kr. — {u}', 'kie.noFunding': "kie.ai to'ldirishlari hozircha yo'q.",
    'kie.rateCalc': "{r} so'm/kr.",
    'err.INSUFFICIENT_BRIOI': "Brioi balansida mablag' yetarli emas",
    'pm.lowBrioi': "Brioi balansida mablag' kam — Brioi ni to'ldiring va «Xarajatlar»ga yozib qo'ying.",
    'pm.notEnoughBrioi': "Brioi da ¥{have}, kerak ≈ ¥{need}",
    'pm.costBrioi': 'tannarx ≈ ¥{cny} (Brioi bahosi) · kurs {rate}',
    'brioi.balance': 'Brioi balansi', 'brioi.rate': 'Brioi yuan kursi',
    'brioi.rate.funding': "Brioi to'ldirishlaringiz bo'yicha", 'brioi.rate.yuan': "888API kabi — Brioi to'ldirishlari hali yo'q",
    'brioi.funding': "Brioi to'ldirishlari", 'brioi.fundingHint': "Brioi ning har bir to'ldirishini yozing: necha yuan keldi va necha so'm berdingiz.",
    'brioi.noFunding': "Brioi to'ldirishlari hozircha yo'q.", 'brioi.estimate': "Studiyadagi Brioi narxlari — taxminiy; aniq yechim quyidagi jurnalda.",
    'exp.allTotal': 'Davr uchun jami', 'exp.allHint': "barcha xizmatlar, so'mda", 'exp.spentP': 'Sarflangan · {p}', 'exp.balanceP': 'Balans: {b}',
    'pm.notEnough888': "888API'da ¥{have}, kerak ¥{need}", 'pm.addFunding': "To'ldirishni yozish",
    'pm.overBudget': "Bu video oylik byudjetdan oshadi ({spent} / {budget}). Baribir yaratilsinmi?",
    'pm.monthBudget': 'Oy: {spent} / {budget}', 'pm.monthSpent': 'Oy davomida: {spent}',
    'pm.cost': 'tannarx ¥{cny} · kurs {rate}', 'pm.loginText': 'Studiyani ochish uchun kiring.', 'auth.loginPm': 'Login', 'auth.showPass': "Parolni ko'rsatish", 'auth.hidePass': 'Parolni yashirish', 'auth.needLogin': 'Loginni kiriting', 'auth.needPass': 'Parolni kiriting',
    'exp.title': 'Xarajatlar', 'exp.subtitle': "Har bir xizmatda videolaringiz narxi — uning pulida va kursingiz bo'yicha so'mda.",
    'exp.today': 'Bugun', 'exp.week': '7 kun', 'exp.month': 'Shu oy', 'exp.all': 'Butun vaqt',
    'exp.balance': '888API balansi', 'exp.enough': '~{v} videoga · ~{d} kunga yetadi', 'exp.enoughV': '~{v} videoga yetadi',
    'exp.low': 'kam', 'exp.videos': '{n} ta generatsiya', 'exp.avg': "Videoning o'rtacha narxi", 'exp.rate': "Kurs ¥ → so'm",
    'exp.rate.funding': "Alipay to'ldirishlaringiz bo'yicha", 'exp.rate.cbu': "O'zbekiston MB", 'exp.rate.manual': "qo'lda kiritilgan",
    'exp.rateHint': "Alipay to'ldirishlarini kiriting — kurs ular bo'yicha hisoblanadi",
    'exp.budget': 'Oylik byudjet', 'exp.budgetLeft': '{n} qoldi', 'exp.budgetOver': '{n} ga oshdi', 'exp.noBudget': "Byudjet belgilanmagan",
    'exp.daily': "Kunlar bo'yicha xarajatlar", 'exp.noSpend': "Oxirgi 30 kunda xarajat yo'q", 'exp.daily30': 'oxirgi 30 kun', 'exp.table': "Jadval ko'rinishida",
    'exp.byModel': "Modellar bo'yicha", 'exp.noData': "Bu davrda hali xarajat yo'q",
    'exp.status': 'Tayyor: {ok} · xatolar: {fail} (yechilmagan) · jarayonda: {act}',
    'exp.funding': "Alipay to'ldirishlari", 'exp.fundingHint': "888API'ning har bir to'ldirishini yozing: necha yuan keldi va buning uchun necha so'm berdingiz.",
    'exp.cny': 'Keldi, ¥', 'exp.uzs': "Berdim, so'm", 'exp.date': 'Sana', 'exp.note': 'Izoh', 'exp.add': "Qo'shish",
    'exp.rateCalc': "kurs {r} so'm/¥", 'exp.noFunding': "Hali to'ldirish yo'q. 888API'ning joriy balansidan boshlang.",
    'exp.deleteConfirm': "Bu to'ldirish o'chirilsinmi?", 'exp.total': 'Jami: ¥{c} — {u}',
    'exp.reconcile': '888API bilan solishtirish', 'exp.reconcileText': "To'ldirilgan ¥{f} · hozir balansda ¥{w} → 888API ¥{s} yechgan. Ilovada ¥{t} yozilgan.",
    'exp.reconcileOk': 'Mos keladi', 'exp.reconcileDiff': "Farq ¥{d}: ilovadan tashqari xarajatlar, yozilmagan boshlang'ich balans yoki tarif hisobi farqi.",
    'exp.day': 'Kun', 'exp.rateShort': 'Kurs', 'exp.count': 'Video',
    'led.title': '888API pul harakati', 'led.hint': "Davr ichidagi har bir generatsiya: 888API jurnali (Usage Logs) bo'yicha qancha yechildi va qaytarildi.",
    'led.start': 'Davr boshida', 'led.topups': "To'ldirishlar", 'led.charged': 'Yechildi', 'led.refunded': 'Qaytarildi', 'led.now': 'Hozir',
    'led.spent': 'Generatsiyalarga ketdi: ¥{n}',
    'led.src.snapshot': "Boshlang'ich balans — 888API balansining saqlangan ko'rsatkichi ({t}) bo'yicha, harakatlar hisobga olingan.",
    'led.src.computed': "Boshlang'ich balans hozirgidan orqaga hisoblangan: hozir − to'ldirishlar + yechilgan − qaytarilgan.",
    'led.src.none': "888API balansi hali noma'lum — ↻ ni bosing.",
    'led.partial': "888API jurnali faqat so'nggi yozuvlarni saqlaydi; ilova ularni {t} dan beri yig'moqda. Undan oldingi yechimlar tushmasligi mumkin.",
    'led.diffOk': '✓ 888API balansi bilan mos', 'led.diff': "⚠ 888API balansi bilan farq: {d} — 888API saytidagi xarajatlar, yozilmagan to'ldirish yoki jurnal yozuvi hali kelmagan.",
    'led.f.all': 'Hammasi', 'led.f.ok': 'Muvaffaqiyatli', 'led.f.failed': 'Muvaffaqiyatsiz', 'led.f.refunded': 'Qaytarilgan', 'led.f.norecord': "Yozuvsiz", 'led.f.outside': 'Ilovadan tashqari',
    'led.when': 'Vaqt', 'led.what': 'Generatsiya', 'led.status': 'Holat', 'led.estimate': 'Taxmin', 'led.took': 'Yechildi', 'led.back': 'Qaytdi', 'led.net': 'Natija',
    'led.s.charged': "to'langan", 'led.s.unrefunded': '⚠ yechildi, qaytmadi', 'led.s.refunded': '↩ qaytarildi', 'led.s.partial': '⚠ qisman qaytdi', 'led.s.none': 'yechilmadi', 'led.s.norecord': "jurnalda yozuv yo'q", 'led.s.outside': 'ilovadan tashqari',
    'led.st.completed': 'tayyor', 'led.st.failed': 'xato', 'led.st.review': 'tekshiruv', 'led.st.active': 'jarayonda', 'led.st.charge': 'yechim', 'led.st.refund': 'qaytarish',
    'led.k.video': 'Video', 'led.k.image': 'Rasm', 'led.k.audio': 'Ovoz', 'led.k.text': 'Matn', 'led.k.outside': '888API jurnali',
    'led.empty': "Bu davrda generatsiya yo'q.", 'led.more': "Oxirgi 500 tasi ko'rsatilgan.",
    'led.noRecordHint': "Yozuv yo'q — 888API uni jurnalda hali ko'rsatmagan yoki generatsiya ilova jurnalni yig'ishni boshlashidan oldin bo'lgan.",
    'exp.refresh': 'Yangilash', 'exp.updated': 'yangilangan: {t}', 'exp.addFunding': "+ To'ldirish", 'exp.period': 'Davr',
    'led.f.problems': 'Muammolar', 'led.problems': "{n} ta — 888API pul olgan va to'liq qaytarmagan muvaffaqiyatsiz generatsiyalar: ¥{s}. Odatda pul bir necha daqiqada qaytadi; bir soatdan ko'p qaytmasa — 888API qo'llab-quvvatlashiga vazifa raqami bilan yozing.",
    'led.showProblems': "Ko'rsatish", 'led.search': "Prompt yoki model bo'yicha qidirish", 'led.csv': 'CSV yuklab olish', 'led.showMore': "Yana {n} tasini ko'rsatish",
    'led.how': 'Qanday hisoblanadi', 'led.diffOkShort': '✓ 888API balansi bilan mos', 'led.nothing': 'Hech narsa topilmadi',
    'led.type': 'Turi', 'led.model': 'Model', 'led.money': 'Pul', 'led.prompt': 'Prompt',
  },
};

let lang = localStorage.getItem('vt_lang') || ((navigator.language || '').startsWith('uz') ? 'uz' : 'ru');
if (!I18N[lang]) lang = 'ru';

function t(key, vars = {}) {
  const s = I18N[lang][key] ?? I18N.ru[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

// ------------------------------------------------------------------ helpers
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const sum = (n) => `${fmt(n)} ${t('sum')}`;
const yuan = (n) => `¥${(Number(n) || 0).toFixed(2)}`;
/** kie.ai credits: whole numbers stay whole, otherwise one decimal. */
const credits = (n) => {
  const v = Math.round((Number(n) || 0) * 10) / 10;
  return `${String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ${t('cr')}`;
};
const isKie = (x) => x?.provider === 'kie';
/** Display name: kie.ai models have a readable one, 888API ones show their id. */
/** "720P" → "720p" for names. */
const resLabel = (r) => String(r || '').replace(/P$/, 'p');
/**
 * A readable model name: 888API channels of a known model read "Seedance 2.5 · 720p" instead of
 * "C8-seedance2.5-720p"; channelName() gives the channel to show small under it.
 */
const modelName = (m) => {
  if (!m) return '';
  const line = m.lineName || m.line?.name;
  if (line) return m.resolutions?.length === 1 ? `${line} · ${resLabel(m.resolutions[0])}` : line;
  return m.name || m.id || '';
};
/** The 888API channel (model id) when modelName() hides it, else ''. */
const channelName = (m) => (m && (m.lineName || m.line) ? m.id : '');
const PROVIDER_NAMES = { '888': '888API', kie: 'kie.ai', brioi: 'Brioi' };
const PROVIDERS = ['888', 'kie', 'brioi'];
const isBrioi = (x) => x?.provider === 'brioi';
/** Texts written for 888API, said about another gateway (Brioi has the same usage log). */
const provText = (text, p) => (p === 'brioi' ? String(text).replace(/888API/g, 'Brioi').replace(/888api\.xin/g, 'vip.brioi.com') : text);
/** A provider's balance in its own money: ¥ for 888API and Brioi, credits for kie.ai. */
const walletOf = (p) => (p === '888' ? state.config?.wallet : state.config?.wallets?.[p]);
const walletAmount = (p, w = walletOf(p)) => (p === 'kie' ? (w?.credits != null ? credits(w.credits) : '') : w?.cny != null ? yuan(w.cny) : '');
const compact = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)} ${lang === 'uz' ? 'mln' : 'млн'}` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)} ${lang === 'uz' ? 'ming' : 'тыс'}` : fmt(n));
const PM = () => Boolean(state.config?.personalMode);
const signed = (n) => (n > 0 ? `+${fmt(n)}` : `−${fmt(-n)}`);
const date = (ts) => new Date(ts * 1000).toLocaleString(lang === 'uz' ? 'uz-UZ' : 'ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });

class HttpError extends Error {
  constructor(status, data) {
    super(data?.message || `HTTP ${status}`);
    this.status = status;
    this.code = data?.error;
    this.details = data?.details;
  }
}

async function api(method, path, body, { raw = false, headers = {} } = {}) {
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: raw ? headers : body ? { 'Content-Type': 'application/json' } : {},
      body: raw ? body : body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw new HttpError(0, { message: t('err.network') });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && state.user) setUser(null);
    throw new HttpError(res.status, data);
  }
  return data;
}

const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * Start something paid. One press has one number, so a repeat after a lost connection gets the same job,
 * not a second one; an identical request made a moment ago is sent again only after the user's «yes».
 * Throws { code: 'CANCELLED' } when the user says no.
 */
async function createPaid(path, body) {
  const requestKey = newKey();
  const send = async (extra) => {
    try {
      return await api('POST', path, { ...body, ...extra, requestKey });
    } catch (err) {
      if (err.status !== 0) throw err;
      await new Promise((r) => setTimeout(r, 1500)); // the connection blinked: the same number is safe to repeat
      return api('POST', path, { ...body, ...extra, requestKey });
    }
  };
  try {
    return await send({});
  } catch (err) {
    if (err.code !== 'DUPLICATE') throw err;
    // The twin is only being sent now: a double click, nothing to ask.
    if (err.details?.sending || !(await askTwin(err.details))) throw Object.assign(new Error(t('dup.kept')), { code: 'CANCELLED' });
    return send({ confirmDuplicate: true });
  }
}

function askTwin(d = {}) {
  return new Promise((resolve) => {
    const s = d.secondsAgo ?? 0;
    const ago = s < 60 ? `${s} ${t('common.sec')}` : `${Math.round(s / 60)} ${t('job.min')}`;
    let answered = false;
    const done = (v) => { if (!answered) { answered = true; resolve(v); } };
    const body = openModal(`<h2>${t('dup.title')}</h2>
      <p class="muted">${t(d.running ? 'dup.running' : 'dup.recent', { t: ago })}</p>
      <div class="row wrap" style="margin-top:18px;justify-content:flex-end">
        <button type="button" class="btn btn-ghost" data-twin="yes">${t('dup.again')}</button>
        <button type="button" class="btn btn-primary" data-twin="no">${t('dup.no')}</button>
      </div>`);
    body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-twin]');
      if (!b) return;
      done(b.dataset.twin === 'yes');
      closeModal();
    });
    $('[data-twin=no]', body)?.focus();
    onModalClosed = () => done(false);
  });
}

function errText(err) {
  return (err.code && I18N[lang][`err.${err.code}`]) || err.message || t('common.error');
}

function toast(message, type = 'info', ms = 4200) {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), ms);
}

let onModalClosed = null; // told once when the open modal goes away, whichever way
function modalGone() {
  const cb = onModalClosed;
  onModalClosed = null;
  cb?.();
}
function openModal(html, { wide = false, picker = false } = {}) {
  modalGone();
  // A new element each time: the listeners of the previous modal go with the old one.
  const fresh = $('#modalBody').cloneNode(false);
  $('#modalBody').replaceWith(fresh);
  fresh.innerHTML = html;
  $('.modal-card').classList.toggle('wide', wide);
  // The model picker: filters stay on top, only the list scrolls.
  $('.modal-card').classList.toggle('picker', picker);
  $('.modal-card').classList.remove('pk');
  $('#modal').hidden = false;
  document.body.style.overflow = 'hidden';
  return $('#modalBody');
}
function closeModal() {
  $('#modal').hidden = true;
  $('#modalBody').innerHTML = '';
  document.body.style.overflow = '';
  modalGone();
}
$$('#modal [data-close]').forEach((el) => el.addEventListener('click', closeModal));
document.addEventListener('keydown', (e) => e.key === 'Escape' && !$('#modal').hidden && closeModal());

const familyBadge = (m) => groupBadge(m?.group?.family || m?.family);

// ------------------------------------------------------------------ state
const state = {
  config: null,
  user: null,
  models: [],
  jobs: [],
  route: 'studio',
  form: JSON.parse(localStorage.getItem('vt_form') || 'null') || { model: null, seconds: 5, ratio: '16:9', resolution: null, prompt: '' },
  refs: loadRefs(),
  pollTimer: null,
};
const saveForm = () => localStorage.setItem('vt_form', JSON.stringify(state.form));

// Studio references are files kept on this server ("a:<id>" in the media library,
// "j:<id>" a finished video), so they survive reloads and can be reused later.
function refPreview(ref) {
  const m = /^([aj]):(.+)$/.exec(ref || '');
  if (!m) return '';
  return m[1] === 'a' ? `/api/assets/${encodeURIComponent(m[2])}/file` : `/api/jobs/${encodeURIComponent(m[2])}/video`;
}
function loadRefs() {
  const out = { images: [], videos: [], audios: [] };
  try {
    const saved = JSON.parse(localStorage.getItem('vt_refs') || 'null') || {};
    for (const k of Object.keys(out)) {
      out[k] = (saved[k] || []).filter((r) => typeof r === 'string').map((ref) => ({ ref, preview: refPreview(ref) }));
    }
  } catch {
    /* start empty */
  }
  return out;
}
function saveRefs() {
  const out = {};
  for (const k of ['images', 'videos', 'audios']) out[k] = state.refs[k].filter((r) => r.ref).map((r) => r.ref);
  localStorage.setItem('vt_refs', JSON.stringify(out));
}

function setUser(user) {
  state.user = user;
  $('#loginBtn').hidden = Boolean(user);
  $('#logoutBtn').hidden = !user;
  $('#balancePill').hidden = !user;
  $('#kiePill').hidden = true; // shown by paintBalance when kie.ai is on
  $('#brioiPill').hidden = true; // …and Brioi
  $$('.admin-only').forEach((el) => (el.hidden = !user?.isAdmin));
  pollNotices();
  $$('.pm-only').forEach((el) => (el.hidden = !PM() || !user));
  $$('.rs-only').forEach((el) => (el.hidden = PM()));
  // Personal mode before sign-in: only the sign-in card, no menu that leads back to it.
  document.body.classList.toggle('signed-out', PM() && !user);
  paintBalance();
}
function setBalance(balance) {
  if (!state.user || balance === undefined) return;
  state.user.balance = balance;
  paintBalance();
}
/**
 * Personal mode: each provider's own wallet is a balance (888API in yuan, kie.ai in credits).
 * `kie` is the kie.ai wallet when the caller has it (/api/me, «Расходы»).
 */
function setWallet(wallet, monthSpent, kie, brioi) {
  if (!state.config) return;
  if (wallet !== undefined) state.config.wallet = wallet;
  if (monthSpent !== undefined) state.config.monthSpent = monthSpent;
  if (kie !== undefined) state.config.wallets = { ...(state.config.wallets || {}), kie };
  if (brioi !== undefined) state.config.wallets = { ...(state.config.wallets || {}), brioi };
  paintBalance();
}
/** The wallets from /api/me in one call. */
const setWalletsFrom = (me) => setWallet(me.wallet, me.monthSpent, me.wallets ? me.wallets.kie : undefined, me.wallets ? me.wallets.brioi : undefined);
const kieOn = () => Boolean(state.config?.providers?.kie);
const brioiOn = () => Boolean(state.config?.providers?.brioi);
const on888 = () => state.config?.providers?.['888'] !== false;
function paintBalance() {
  const pill = $('#balancePill');
  const kp = $('#kiePill');
  if (!state.user) return;
  if (PM()) {
    const w = state.config.wallet;
    pill.href = '#/expenses';
    pill.hidden = !on888();
    $('.balance-label', pill).textContent = t('pm.wallet');
    const known = w?.cny != null;
    $('#balanceValue').textContent = known ? yuan(w.cny) : '—';
    $('#balanceSub').textContent = known ? `≈ ${sum(w.uzs)}` : '';
    $('#balanceSub').hidden = !known;
    pill.title = known ? `888API: ${yuan(w.cny)} ≈ ${sum(w.uzs)}${w.stale ? ' (888API не ответил, баланс может быть устаревшим)' : ''}` : w?.error || '';
    pill.classList.toggle('low', Boolean(w?.low));
    // kie.ai has its own balance, in credits.
    const k = state.config.wallets?.kie;
    kp.hidden = !kieOn();
    const kKnown = k?.credits != null;
    $('#kieValue').textContent = kKnown ? credits(k.credits) : '—';
    $('#kieSub').textContent = kKnown ? `≈ ${sum(k.uzs)}` : '';
    $('#kieSub').hidden = !kKnown;
    kp.title = kKnown ? `kie.ai: ${credits(k.credits)} ($${k.usd.toFixed(2)}) ≈ ${sum(k.uzs)}${k.stale ? ' (kie.ai не ответил, баланс может быть устаревшим)' : ''}` : k?.error || '';
    kp.classList.toggle('low', Boolean(k?.low));
    // Brioi: its own balance in yuan.
    const bp = $('#brioiPill');
    const bw = state.config.wallets?.brioi;
    bp.hidden = !brioiOn();
    const bKnown = bw?.cny != null;
    $('#brioiValue').textContent = bKnown ? yuan(bw.cny) : '—';
    $('#brioiSub').textContent = bKnown ? `≈ ${sum(bw.uzs)}` : '';
    $('#brioiSub').hidden = !bKnown;
    bp.title = bKnown ? `Brioi: ${yuan(bw.cny)} ≈ ${sum(bw.uzs)}${bw.stale ? ' (Brioi не ответил, баланс может быть устаревшим)' : ''}` : bw?.error || '';
    bp.classList.toggle('low', Boolean(bw?.low));
    const shown = [on888(), kieOn(), brioiOn()].filter(Boolean).length;
    document.body.classList.toggle('two-wallets', shown >= 2);
    document.body.classList.toggle('three-wallets', shown >= 3);
  } else {
    $('#balanceValue').textContent = sum(state.user.balance);
    $('#balanceSub').hidden = true;
  }
}

function applyStaticI18n() {
  document.documentElement.lang = lang;
  $$('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
  $('#langBtn').textContent = lang === 'ru' ? 'UZ' : 'RU';
  paintBalance();
}

$('#langBtn').addEventListener('click', () => {
  lang = lang === 'ru' ? 'uz' : 'ru';
  localStorage.setItem('vt_lang', lang);
  applyStaticI18n();
  render();
});

// ------------------------------------------------------------------ auth
$('#loginBtn').addEventListener('click', () => openAuth('login'));
$('#logoutBtn').addEventListener('click', async () => {
  await api('POST', '/api/auth/logout').catch(() => {});
  setUser(null);
  state.jobs = [];
  location.hash = '#/studio';
  render();
});

/** The sign-in form, shared by the dialog and the sign-in page. */
function authFormHtml() {
  return `
    <div class="auth-switch" ${PM() ? 'hidden' : ''}>
      <button type="button" data-mode="login">${t('auth.login')}</button>
      <button type="button" data-mode="register">${t('auth.register')}</button>
    </div>
    <form id="authForm" class="stack auth-form" autocomplete="on" novalidate>
      <div class="field">
        <label class="label" for="aLogin">${PM() ? t('auth.loginPm') : t('auth.loginField')}</label>
        <input class="input" id="aLogin" name="login" autocomplete="username" autocapitalize="none" spellcheck="false"
          ${PM() ? '' : 'placeholder="+998 90 123 45 67"'} required />
      </div>
      <div class="field" data-reg>
        <label class="label" for="aName">${t('auth.name')}</label>
        <input class="input" id="aName" name="name" autocomplete="name" maxlength="60" />
      </div>
      <div class="field">
        <label class="label" for="aPass">${t('auth.password')}</label>
        <div class="pass-wrap">
          <input class="input" id="aPass" name="password" type="password" minlength="6" required />
          <button type="button" class="pass-eye" id="aEye" aria-label="${esc(t('auth.showPass'))}" aria-pressed="false">${ic('eye')}</button>
        </div>
      </div>
      <div class="error-text" id="aErr" role="alert"></div>
      <button class="btn btn-primary btn-lg btn-block" type="submit" id="aSubmit"></button>
    </form>`;
}

function wireAuth(root, mode, after) {
  const setMode = (m) => {
    mode = m;
    $$('.auth-switch button', root).forEach((b) => b.classList.toggle('active', b.dataset.mode === m));
    $('[data-reg]', root).hidden = m !== 'register';
    $('#aSubmit', root).textContent = m === 'login' ? t('auth.submitLogin') : t('auth.submitRegister');
    $('#aPass', root).autocomplete = m === 'login' ? 'current-password' : 'new-password';
    $('#aErr', root).textContent = '';
  };
  $$('.auth-switch button', root).forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  setMode(mode);
  $('#aEye', root).addEventListener('click', (e) => {
    const pass = $('#aPass', root);
    const show = pass.type === 'password';
    pass.type = show ? 'text' : 'password';
    e.currentTarget.innerHTML = ic(show ? 'eyeOff' : 'eye');
    e.currentTarget.setAttribute('aria-pressed', String(show));
    e.currentTarget.setAttribute('aria-label', t(show ? 'auth.hidePass' : 'auth.showPass'));
  });
  $('#aLogin', root).focus();
  $('#authForm', root).addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#aSubmit', root);
    const err = $('#aErr', root);
    const fd = Object.fromEntries(new FormData(e.target));
    if (!String(fd.login || '').trim()) { err.textContent = t('auth.needLogin'); return $('#aLogin', root).focus(); }
    if (!fd.password) { err.textContent = t('auth.needPass'); return $('#aPass', root).focus(); }
    btn.disabled = true;
    btn.classList.add('is-busy');
    try {
      const r = await api('POST', mode === 'login' ? '/api/auth/login' : '/api/auth/register', fd);
      if (r.twoFactor) return openTwoFactor(r.twoFactor, after);
      await finishLogin(r.user, after);
    } catch (ex) {
      err.textContent = errText(ex);
      $('#aPass', root).select();
    } finally {
      btn.disabled = false;
      btn.classList.remove('is-busy');
    }
  });
}

function openAuth(mode = 'login', after) {
  const body = openModal(`
    <h2>${t('auth.welcome')}</h2>
    <p class="muted small" style="margin:6px 0 0">${PM() ? t('pm.loginText') : t('auth.subtitle')}</p>
    ${authFormHtml()}`);
  wireAuth(body, mode, after);
}

async function finishLogin(user, after) {
  closeModal();
  await loadConfig();
  setUser(user);
  await Promise.all([loadJobs(), loadModels()]);
  render();
  after?.();
}

/** Second login step: the code the owner's Telegram bot just sent (or a backup code). */
function openTwoFactor(ch, after) {
  const body = openModal(`
    <h2>${t('tfa.title')}</h2>
    <div class="notice ${ch.sent ? '' : 'warn'}" style="margin-top:12px">${ch.sent
      ? esc(t('tfa.sent', { to: ch.to ? ` (${ch.to})` : '' }))
      : esc(t('tfa.notSent', { err: ch.sendError || 'Telegram' }))}</div>
    <form id="tfaForm" class="stack" style="margin-top:16px" autocomplete="off">
      <div class="field">
        <label class="label" for="tfaCode">${t('tfa.code')}</label>
        <input class="input tfa-code" id="tfaCode" name="code" inputmode="${ch.sent ? 'numeric' : 'text'}" autocomplete="one-time-code"
          maxlength="14" placeholder="${ch.sent ? '123456' : 'abcde-23456'}" required />
        <div class="dim small" style="margin-top:6px">${t('tfa.backupHint')}</div>
      </div>
      <label class="row small" style="gap:10px;cursor:pointer"><span class="switch"><input type="checkbox" id="tfaRemember" /><span></span></span>${t('tfa.remember')}</label>
      <div class="error-text" id="tfaErr"></div>
      <button class="btn btn-primary btn-lg btn-block" type="submit" id="tfaSubmit">${t('tfa.submit')}</button>
      <div class="row tfa-foot">
        <button class="btn btn-ghost btn-sm" type="button" id="tfaBack">${t('tfa.back')}</button>
        <button class="btn btn-ghost btn-sm" type="button" id="tfaResend"></button>
      </div>
    </form>`);
  const input = $('#tfaCode', body);
  const resendBtn = $('#tfaResend', body);
  let wait = ch.resendIn || 30;
  const tick = () => {
    if (!document.body.contains(resendBtn)) return clearInterval(timer);
    resendBtn.disabled = wait > 0;
    resendBtn.textContent = wait > 0 ? t('tfa.resendIn', { s: wait }) : t('tfa.resend');
    wait -= 1;
  };
  const timer = setInterval(tick, 1000);
  tick();
  input.focus();

  let busy = false;
  const submit = async () => {
    if (busy) return;
    busy = true;
    $('#tfaSubmit', body).disabled = true;
    $('#tfaErr', body).textContent = '';
    try {
      const r = await api('POST', '/api/auth/2fa', { challenge: ch.challenge, code: input.value, remember: $('#tfaRemember', body).checked });
      clearInterval(timer);
      await finishLogin(r.user, after);
      if (r.usedBackup) toast(t('tfa.backupUsed'), 'info', 7000);
    } catch (err) {
      if (err.status === 410) {
        clearInterval(timer);
        openAuth('login', after);
        $('#aErr').textContent = errText(err);
        return;
      }
      $('#tfaErr', body).textContent = errText(err);
      input.select();
    } finally {
      busy = false;
      const btn = $('#tfaSubmit', body);
      if (btn) btn.disabled = false;
    }
  };
  $('#tfaForm', body).addEventListener('submit', (e) => { e.preventDefault(); submit(); });
  // Six digits typed or pasted: no need to press the button.
  input.addEventListener('input', () => { if (/^\d{6}$/.test(input.value.replace(/\s/g, ''))) submit(); });
  $('#tfaBack', body).addEventListener('click', () => { clearInterval(timer); openAuth('login', after); });
  resendBtn.addEventListener('click', async () => {
    resendBtn.disabled = true;
    try {
      const r = await api('POST', '/api/auth/2fa/resend', { challenge: ch.challenge });
      wait = r.resendIn || 30;
      if (r.sent) toast(t('tfa.resent'), 'ok');
      else $('#tfaErr', body).textContent = t('tfa.notSent', { err: r.sendError || 'Telegram' });
    } catch (err) {
      $('#tfaErr', body).textContent = errText(err);
      if (err.status === 410) wait = 1e9;
    }
    tick();
  });
}

// ------------------------------------------------------------------ data
let modelsAt = 0;
async function loadModels() {
  const { models, hiddenNames, was } = await api('GET', `/api/models${state.form.model ? `?was=${encodeURIComponent(state.form.model)}` : ''}`);
  modelsAt = Date.now();
  state.models = models;
  state.modelNames = hiddenNames || {};
  const f = state.form;
  if (!f.model) f.model = defaultModel()?.id || null;
  if (was && f.known?.id !== f.model) f.known = { id: f.model, ...was };
  normalizeForm();
}

const PREFERRED_DEFAULTS = ['seedance2.5-720p-mix', 'seedance2.5-flash-720p', 'sd_2.0_mini_special', 'wan30-720p'];
function defaultModel() {
  const ms = state.models;
  return (
    ms.find((m) => m.featured) ||
    PREFERRED_DEFAULTS.map((id) => ms.find((m) => m.id === id)).find(Boolean) ||
    ms
      .filter((m) => m.textToVideo && m.resRank >= 2 && m.maxImages > 0 && m.durations.includes(5) && m.ratios.length >= 3)
      .sort((a, b) => priceFor(a, 5) - priceFor(b, 5))[0] ||
    ms[0]
  );
}

function currentModel() {
  return state.models.find((m) => m.id === state.form.model) || null;
}

/** Price in UZS; kie.ai prices also depend on the resolution (the studio's one by default). */
// Video resolutions, lowest first (888API, kie.ai and Brioi spell them the same way).
const RES_RANK = { '360P': 0.5, '480P': 1, '540P': 1.5, '720P': 2, '768P': 2.5, '1080P': 3, '1440P': 3.5, '2K': 4, '4K': 5 };
const resRank = (r) => RES_RANK[String(r).toUpperCase()] ?? 0;
/** The lowest resolution worth showing: 720P unless chosen otherwise ('all' — any). */
const minRes = () => state.form.minRes || '720P';
const resOk = (r) => minRes() === 'all' || resRank(r) >= resRank(minRes());
/** Only the allowed resolutions, unless that leaves none (a model made only in 480p). */
const okOnly = (list, resOf = (x) => x) => {
  const ok = list.filter((x) => resOk(resOf(x)));
  return ok.length ? ok : list;
};

/** Resolutions to choose from in the studio: the model's own, or its 888API variants (one model per resolution). */
function resolutionOptions(m) {
  if (m?.line && autoOn()) return okOnly(lineResolutions(m), (o) => o.resolution);
  if (m?.variants?.length) return okOnly(m.variants.filter((v) => state.models.some((x) => x.id === v.id)), (o) => o.resolution);
  return okOnly((m?.resolutions || []).map((r) => ({ id: m.id, resolution: r })), (o) => o.resolution);
}

function priceFor(m, seconds, res = state.form.resolution) {
  // Some 888API models cost more once a reference video is attached.
  const table = (state.refs.videos.length && m.pricesWithVideo?.[res]) || m.pricesByRes?.[res] || m.prices;
  if (table[seconds] !== undefined) return table[seconds];
  const d = m.durations.reduce((best, x) => (Math.abs(x - seconds) < Math.abs(best - seconds) ? x : best), m.durations[0]);
  return table[d];
}

/** Seconds of the attached reference videos, for models that bill them on top of the result (HappyWan…). */
function refVideoExtra(m) {
  if (!m?.refVideoBilling || !m.perSecond || !state.refs.videos.length) return 0;
  return Math.round(state.refs.videos.reduce((s, r) => s + (r.seconds || 0), 0) * 10) / 10;
}
/** Studio price: per-second models that bill reference videos pay for those seconds as well. */
function studioPrice(m, seconds, res = state.form.resolution) {
  const p = priceFor(m, seconds, res);
  const extra = refVideoExtra(m);
  // `share`: a second of a reference video may cost less than a second of the result (HappyWan Prime at Brioi).
  return extra ? Math.ceil((p * (Number(seconds) + extra * (m.refVideoBilling.share || 1))) / Number(seconds)) : p;
}

/** Cost in the provider's money: {value, unit: 'cny' | 'credits'}. */
function costFor(m, seconds, res = state.form.resolution) {
  const table = (state.refs.videos.length && m.costsWithVideo?.[res]) || m.costsByRes?.[res] || m.costs || {};
  const d = table[seconds] !== undefined ? seconds : m.durations[0];
  return { value: table[d] ?? 0, unit: m.costUnit === 'credits' ? 'credits' : 'cny' };
}
const costText = (c) => (c.unit === 'credits' ? credits(c.value) : yuan(c.value));

// ------------------------------------------------------------------ auto channel (888API)
// One model is sold by 888API through many channels at different prices. With "auto" on, the studio
// keeps the cheapest working channel of the model's line that can make this video (the server picks
// again at create time, by the same rule).
const MIN_CHANNEL_SCORE = 70;
const autoOn = () => state.form.autoChannel !== false;
const channelWorks = (x) => !x.down && !x.rating?.failing && (x.rating?.score == null || x.rating.score >= MIN_CHANNEL_SCORE);
const lineOf = (m) => (m?.line ? state.models.filter((x) => x.line?.key === m.line.key) : []);

/** The channel auto would take for this resolution (and duration, when one fits it). */
function bestChannel(m, res, seconds = Number(state.form.seconds)) {
  const f = state.form;
  const fit = lineOf(m).filter((x) => x.resolutions.includes(res) && x.ratios.includes(f.ratio) && fitsRefs(x) && (!f.frames || x.firstLast));
  if (!fit.length) return null;
  const withDur = fit.filter((x) => x.durations.includes(seconds));
  const list = withDur.length ? withDur : fit;
  const sc = (x) => x.rating?.score ?? MIN_CHANNEL_SCORE + 10;
  const cost = (x) => studioPrice(x, x.durations.includes(seconds) ? seconds : x.durations[0], res);
  return list.slice().sort((a, b) => (channelWorks(b) - channelWorks(a)) || (cost(a) - cost(b)) || (sc(b) - sc(a)))[0];
}

/** Move the form to the channel auto would take now. */
function applyAutoChannel() {
  const m = currentModel();
  if (!m?.line || !autoOn()) return;
  const all = okOnly([...new Set(lineOf(m).flatMap((x) => x.resolutions))].sort((a, b) => resRank(a) - resRank(b)));
  const res = all.includes(state.form.resolution) ? state.form.resolution : all.includes('720P') ? '720P' : all[0];
  const best = bestChannel(m, res);
  if (best && best.id !== m.id) state.form.model = best.id;
}

/** Resolutions of the whole line, each with the channel auto would take for it. */
function lineResolutions(m) {
  const all = [...new Set(lineOf(m).flatMap((x) => x.resolutions))].sort((a, b) => resRank(a) - resRank(b));
  return all.map((r) => ({ resolution: r, id: bestChannel(m, r)?.id })).filter((o) => o.id);
}

/** Clamp the form to what the selected model supports. */
/**
 * What to use instead of a model or channel that is sold no more: the same model (`key` is its group)
 * at another channel or service — first those that keep the settings, then working, then cheap — else the usual one.
 */
function replacementFor(key, models, { keep = () => 0, price, fallback }) {
  const same = key ? models.filter((m) => m.group?.key === key) : [];
  const works = (m) => (m.down || m.rating?.held || (m.rating?.score ?? 100) < MIN_CHANNEL_SCORE ? 0 : 1);
  const m = same.sort((a, b) => keep(b) - keep(a) || works(b) - works(a) || price(a) - price(b))[0];
  return m ? { m, same: true } : { m: fallback(), same: false };
}
function replaceGone() {
  const f = state.form;
  if (!f.model || !state.models.length || currentModel()) return;
  const known = f.known?.id === f.model ? f.known : {};
  const off = Boolean(state.modelNames?.[f.model]); // switched off by the owner, not gone
  const { m, same } = replacementFor(known.key, state.models, {
    keep: (x) => (fitsRefs(x) ? 8 : 0) + (x.resolutions.includes(f.resolution) ? 4 : 0) + (x.durations.includes(Number(f.seconds)) ? 2 : 0) + (x.ratios.includes(f.ratio) ? 1 : 0),
    price: (x) => priceFor(x, x.durations.includes(Number(f.seconds)) ? Number(f.seconds) : x.durations[0]),
    fallback: defaultModel,
  });
  // The auto channel changes channels of one model anyway: nothing to tell.
  f.gone = same && autoOn() && m.line ? null : { name: state.modelNames?.[f.model] || (same ? f.model : known.name || f.model), same, off };
  f.model = m?.id || null;
}
const goneHtml = (g) => (g ? esc(t(g.off ? 'studio.goneOff' : g.same ? 'studio.goneSame' : 'studio.gone', { m: g.name })) : '');
function normalizeForm() {
  replaceGone();
  applyAutoChannel();
  const m = currentModel();
  if (!m) return;
  const f = state.form;
  if (!m.durations.includes(Number(f.seconds)) && m.defaultDuration) f.seconds = m.defaultDuration;
  if (!m.durations.includes(Number(f.seconds))) {
    const target = Number(f.seconds) || 5;
    f.seconds = m.durations.reduce((best, x) => (Math.abs(x - target) < Math.abs(best - target) ? x : best), m.durations[0]);
  }
  if (!m.ratios.includes(f.ratio)) f.ratio = m.defaultRatio || (m.ratios.includes('16:9') ? '16:9' : m.ratios[0]);
  if (!m.firstLast) f.frames = false;
  // 888API prices do not depend on the resolution (take the best); kie.ai ones do (start with 720P, else the cheapest).
  // A model sold one channel per resolution moves to its variant at an allowed resolution (720p+).
  if (m.variants && !m.line && !resOk(m.resolutions[0])) {
    const v = m.variants.find((x) => resOk(x.resolution) && state.models.some((y) => y.id === x.id));
    if (v) { f.model = v.id; f.resolution = v.resolution; return normalizeForm(); }
  }
  const okRes = okOnly(m.resolutions);
  if (!okRes.includes(f.resolution)) f.resolution = (m.pricesByRes ? (okRes.includes('720P') ? '720P' : okRes[0]) : okRes[okRes.length - 1]) || null;
  const frames = framesOn();
  for (const [kind, max] of [['images', frames ? Math.min(2, m.maxImages) : m.maxImages], ['videos', frames ? 0 : m.maxVideos], ['audios', m.maxAudios]]) {
    if (state.refs[kind].length > max) state.refs[kind] = state.refs[kind].slice(0, max);
  }
  f.known = { id: f.model, key: currentModel().group?.key, name: currentModel().group?.name };
  saveForm();
}

async function loadJobs() {
  if (!state.user) {
    state.jobs = [];
    return;
  }
  const { jobs } = await api('GET', '/api/jobs?limit=60&active=1');
  state.jobs = jobs;
}

/** A job on the screen: one of the latest, or an older one from the archive page. */
const findJob = (id) => state.jobs.find((x) => x.id === id) || archive.jobs.find((x) => x.id === id);

const ACTIVE = new Set(['submitting', 'queued', 'in_progress']);

function schedulePoll() {
  clearTimeout(state.pollTimer);
  if (!state.user) return;
  const active = state.jobs.some((j) => ACTIVE.has(j.status));
  // Jobs in review, and the real charge of videos that just ended, come from the
  // 888API log on the server: refresh them slowly.
  const fresh = (j) => PM() && !j.money && ['completed', 'failed'].includes(j.status) && Date.now() / 1000 - (j.completedAt || j.createdAt) < 900;
  if (!active && !state.jobs.some((j) => j.status === 'review' || fresh(j))) return;
  state.pollTimer = setTimeout(async () => {
    const before = new Map(state.jobs.map((j) => [j.id, j.status]));
    try {
      await loadJobs();
      const me = await api('GET', '/api/me');
      setBalance(me.user.balance);
      if (PM()) setWalletsFrom(me);
    } catch {
      /* try again later */
    }
    for (const j of state.jobs) {
      const prev = before.get(j.id);
      if (prev && prev !== j.status && j.status === 'completed') {
        toast(`${t('status.completed')}: ${cleanPrompt(j.prompt).slice(0, 60)}`, 'ok');
        notifyDone(j.id, true, cleanPrompt(j.prompt));
      }
      if (prev && prev !== j.status && j.status === 'failed') {
        toast(`${t('job.failed')}. ${j.refunded && !isReel(j) ? refundedText(j) : ''}`, 'error');
        notifyDone(j.id, false, cleanPrompt(j.prompt));
      }
    }
    updateJobCards();
    schedulePoll();
  }, active ? 4000 : 15000);
}

// ------------------------------------------------------------------ job cards
/** A video put together on the «Монтаж» page: free, no service behind it. */
const isReel = (j) => j?.provider === 'local';
function jobMedia(j) {
  if (j.status === 'completed' && j.hasVideo) {
    // The cover; the video itself is loaded only when it is played.
    return `<button type="button" class="job-cover" data-play="${j.id}" aria-label="${esc(t('job.play'))}">
      ${j.hasPoster ? `<img src="/api/jobs/${j.id}/poster" alt="" loading="lazy" decoding="async" />` : ''}
      <span class="play-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" /></svg></span></button>`;
  }
  if (j.status === 'failed') {
    return `<div class="state"><div class="state-ic bad">${ic('alert')}</div><div>${t('job.failed')}</div>
      ${j.error ? `<div class="small" style="margin-top:6px">${esc(j.error.slice(0, 260))}</div>` : ''}
      ${j.errorOriginal ? `<details class="err-orig"><summary>${t('job.errorOriginal')}</summary>
        <div>${esc(j.errorOriginal.slice(0, 400))}</div>${j.errorRequestId ? `<div>${t('job.requestId')}: <code>${esc(j.errorRequestId)}</code></div>` : ''}</details>` : ''}
      ${j.refunded && !isReel(j) ? `<div class="small" style="color:var(--ok);margin-top:6px">${refundedText(j)}</div>` : ''}</div>`;
  }
  if (j.status === 'completed') return `<div class="state"><div class="state-ic">${ic('film')}</div><div class="small">${t('job.noFile')}</div></div>`;
  if (j.status === 'review') {
    const time = (ts) => new Date(ts * 1000).toLocaleTimeString(lang === 'uz' ? 'uz-UZ' : 'ru-RU', { hour: '2-digit', minute: '2-digit' });
    return `<div class="state job-review"><div class="state-ic">${ic('clock')}</div>
      <div class="small">${provText(t('job.review'), j.provider)}${PM() ? '' : ` ${t('job.reviewHeld')}`}</div>
      ${j.error ? `<div class="dim small" style="margin-top:8px">${esc(j.error.slice(0, 200))}</div>` : ''}
      ${j.reviewNote ? `<div class="small review-note">${esc(j.reviewNote)}${j.checkedAt ? ` <span class="dim">· ${t('job.checkedAt', { t: time(j.checkedAt) })}</span>` : ''}</div>` : ''}</div>`;
  }
  const generating = j.status === 'in_progress';
  if (j.retryAt) return `<div class="state"><div class="state-ic">${ic('clock')}</div><div class="small">${esc(retryText(j))}</div></div>`;
  return `<div class="state"${j.taskId ? ` title="${esc(j.taskId)}"` : ''}><div class="spinner"></div><div>${isReel(j) ? t('job.reelWork') : generating ? t('job.generating') : t('job.waiting')}</div>
    <div class="progress ${j.progress > 0 ? '' : 'indeterminate'}"><i style="width:${Math.max(4, j.progress)}%"></i></div>
    <div class="dim small" style="margin-top:6px"><span data-pct>${j.progress > 0 ? `${j.progress}% · ` : ''}</span><span data-elapsed>${elapsed(j)}</span></div>
</div>`;
}

const refundedText = (j) => provText(t(PM() ? 'job.refundedPM' : 'job.refunded'), j?.provider);

/** Personal mode: what 888API really charged for this video, from its usage log. */
function moneyTag(j) {
  const m = j.money;
  if (!m) return '';
  const when = new Date(m.at * 1000).toLocaleTimeString(lang === 'uz' ? 'uz-UZ' : 'ru-RU', { hour: '2-digit', minute: '2-digit' });
  if (isKie(j)) {
    // kie.ai reports what the task cost; failed tasks are not charged.
    if (!(m.credits > 0)) return j.status === 'failed' ? `<span class="tag-s" title="${esc(t('money.hintKie', { t: when }))}">${t('money.none')}</span>` : '';
    return `<span class="tag-s" title="${esc(t('money.hintKie', { t: when }))}">${ic('coins')}${t('money.credits', { n: Math.round(m.credits * 10) / 10 })}</span>`;
  }
  const n = (v) => v.toFixed(2);
  const hint = esc(provText(t('money.hint', { t: new Date(m.at * 1000).toLocaleTimeString(lang === 'uz' ? 'uz-UZ' : 'ru-RU', { hour: '2-digit', minute: '2-digit' }) }), j.provider));
  let text;
  let cls = '';
  // Colour only when something is wrong with the money; the result itself is shown by the status.
  if (m.charged > 0 && m.refunded >= m.charged - 0.005) {
    text = t('money.back', { n: n(m.refunded) });
  } else if (m.charged > 0 && m.refunded > 0) {
    text = `${ic('coins')}${t('money.charged', { n: n(m.charged) })} · ${t('money.refunded', { n: n(m.refunded) })}`;
    cls = 'mid';
  } else if (m.charged > 0) {
    text = `${ic('coins')}${t('money.charged', { n: n(m.charged) })}`;
    if (j.status === 'failed') {
      text += ` · ${t('money.noRefund')}`;
      cls = 'mid';
    }
  } else if (m.error) {
    text = t('money.none');
  } else return '';
  return `<span class="tag-s ${cls}" title="${hint}">${text}</span>`;
}

/** The channels a video went through: "авто" and "канал 2" with what failed before. */
function attemptsTag(j) {
  const tags = [];
  if (j.params?.auto) tags.push(`<span class="tag-s" title="${esc(t('job.autoHint'))}">${ic('zap')}${t('studio.autoShort')}</span>`);
  if (j.attempts?.length) {
    const hint = j.attempts.map((a, i) => `${i + 1}. ${a.model}: ${a.error || ''}`).join('\n');
    tags.push(`<span class="tag-s mid" title="${esc(t('job.attemptsHint', { list: hint }))}">${ic('repeat')}${t('job.channelN', { n: j.attempts.length + 1 })}</span>`);
  }
  return tags.join('');
}

/** "идёт 3 мин" since the job was created. */
function elapsed(j) {
  const s = Math.max(0, Math.floor(Date.now() / 1000) - j.createdAt);
  const v = s < 60 ? `${s} ${t('common.sec')}` : `${Math.floor(s / 60)} ${t('job.min')}`;
  return t('job.elapsed', { t: v });
}

const tallJob = (j) => { const [w, h] = String(j.params?.ratio || '').split(':').map(Number); return h > w; };

// ---- the studio shows one video large and the latest ones as small pictures under it
const STRIP = 8;
/** The video on show: the one picked, else the newest. */
const shownJob = () => state.jobs.find((j) => j.id === state.shownJob) || state.jobs[0];

function stripHtml() {
  const list = state.jobs.slice(0, STRIP);
  const shown = shownJob();
  if (list.length < 2) return '';
  return list.map((j) => `<button type="button" class="strip-item ${j === shown ? 'active' : ''}" data-show="${j.id}" aria-pressed="${j === shown}" title="${esc(cleanPrompt(j.prompt).slice(0, 160))}" aria-label="${esc(cleanPrompt(j.prompt).slice(0, 80) || t('nav.reel'))}">
    ${j.hasPoster ? `<img src="/api/jobs/${j.id}/poster" alt="" loading="lazy" decoding="async" />` : ACTIVE.has(j.status) ? '<span class="spinner spinner-sm"></span>' : ic(j.status === 'failed' ? 'alert' : j.status === 'review' ? 'clock' : 'film')}</button>`).join('');
}

function updateStrip() {
  const strip = $('#jobStrip');
  if (!strip) return;
  const html = stripHtml();
  if (strip.dataset.html !== html) strip.innerHTML = strip.dataset.html = html;
  const title = $('#shownTitle');
  if (title) title.textContent = t(shownJob() === state.jobs[0] ? 'studio.last' : 'studio.picked');
}

function showJob(id) {
  state.shownJob = id;
  updateJobCards();
}

function aspectStyle(j) {
  const r = String(j.params?.ratio || '16:9').split(':').map(Number);
  return r[0] && r[1] ? `aspect-ratio:${r[0]} / ${r[1]};${r[1] > r[0] ? 'max-height:420px' : ''}` : '';
}

/** The description on a card, with a button that copies all of it. */
const promptRow = (j, plain = false) => `<div class="job-text"><div class="job-prompt" title="${esc(j.prompt)}">${esc(j.prompt)}</div>${plain || !j.prompt ? '' : `<button type="button" class="job-copy" data-copyprompt="${esc(cleanPrompt(j.prompt))}" title="${esc(t('job.copy'))}" aria-label="${esc(t('job.copy'))}">${ic('copy')}</button>`}</div>`;

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // No clipboard outside https and localhost (the studio opened from another device): the old way.
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;opacity:0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

/** Changes when a waiting card has something new to say. */
const noteKey = (j) => String(j.status === 'review' ? j.checkedAt || '' : j.stuck ? `stuck${j.stuck.unconfirmed ? '-u' : ''}` : '');

/** Waiting far too long: do not send it again, and a ready message for the service's support. */
function stuckBox(j) {
  const s = j.stuck;
  if (!s) return '';
  return `<div class="job-stuck small"><b>${t('stuck.title')}</b> ${s.unconfirmed ? `${t('stuck.unconfirmed')} ` : ''}${t('stuck.wait')}
    ${s.support ? `<div style="margin-top:8px">${t('stuck.support')}</div>
      <button type="button" class="btn btn-sm btn-primary" style="margin-top:6px" data-stuckcopy="${esc(s.support)}">${ic('copy')}${t('stuck.copy')}</button>
      ${s.contact ? `<a class="btn btn-sm btn-ghost" style="margin-top:6px" href="${esc(s.contact.url)}" target="_blank" rel="noopener">${t('stuck.page')}</a>
        <div class="dim" style="margin-top:6px">${t('stuck.contact', { qq: esc(s.contact.qq) })}</div>` : ''}
      <details class="err-orig"><summary>${t('stuck.show')}</summary><div class="stuck-text">${esc(s.support)}</div></details>` : ''}
    ${s.original ? `<details class="err-orig"><summary>${t('job.errorOriginal')}</summary><div>${esc(s.original)}</div></details>` : ''}</div>`;
}

function jobCard(j) {
  const p = j.params || {};
  return `<article class="job${tallJob(j) ? ' tall' : ''}" data-job="${j.id}" data-att="${j.attempts?.length || 0}" data-status="${j.status}${j.retryAt ? '-retry' : ''}" data-note="${noteKey(j)}" data-money="${j.money?.at || ''}">
    <div class="job-media" style="${aspectStyle(j)}">${jobMedia(j)}</div>
    <div class="job-body">
      <div class="row" style="justify-content:space-between">
        <span class="status ${j.status}">${t(`status.${j.status}`)}</span>
        <span class="dim small">${date(j.createdAt)}</span>
      </div>
      ${promptRow(j, isReel(j))}
      <div class="job-meta">
        <span class="tag-s" title="${esc(j.model)}">${isReel(j) ? '' : `<i class="pdot" data-p="${j.provider || '888'}" title="${esc(PROVIDER_NAMES[j.provider || '888'] || '')}"></i>`}${isReel(j) ? t('nav.reel') : esc(modelName(state.models.find((x) => x.id === j.model)) || state.modelNames?.[j.model] || j.model)}</span>
        ${p.seconds ? `<span class="tag-s">${esc(p.seconds)} ${t('common.sec')}</span>` : ''}
        <span class="tag-s">${esc(p.ratio)}</span>
        <span class="tag-s">${isReel(j) ? t('job.reelFree') : `${PM() ? '≈ ' : ''}${sum(j.costUzs)}`}</span>
        ${moneyTag(j)}
        ${attemptsTag(j)}
      </div>
      ${stuckBox(j)}
      ${j.status === 'failed' ? `<div class="job-alt" data-alt="${j.id}">${altButtons(j.id)}</div>` : ''}
      <div class="job-actions">
        ${j.status === 'completed' && j.hasVideo ? `<a class="btn btn-sm btn-primary" href="/api/jobs/${j.id}/video?download=1" download>${t('job.download')}</a>` : ''}
        ${j.status === 'review' && (!isKie(j) || j.taskId) ? `<button class="btn btn-sm btn-primary" data-check="${j.id}">${ic('search')}${isKie(j) ? t('job.retryKie') : provText(t('job.check'), j.provider)}</button>` : ''}
        ${j.status === 'review' && isKie(j) && !j.taskId ? `<a class="btn btn-sm btn-primary" href="https://kie.ai/logs" target="_blank" rel="noopener">${ic('search')}${t('job.checkKie')}</a>` : ''}
        ${j.status === 'review' && state.user?.isAdmin ? `<button class="btn btn-sm btn-ghost" data-settask="${j.id}">${t('job.setTask')}</button>
          <button class="btn btn-sm btn-ghost" data-dismiss="${j.id}">${t('job.dismiss')}</button>` : ''}
        ${isReel(j) && p.reel ? `<button class="btn btn-sm btn-ghost" data-reeledit="${j.id}">${t('job.reelEdit')}</button>` : ''}
        ${j.status === 'completed' && j.hasVideo ? `<button class="btn btn-sm btn-ghost" data-reeladd="${j.id}">${ic('film')}${t('job.toReel')}</button>` : ''}
        ${j.status === 'completed' && j.hasVideo && !isReel(j) ? `<button class="btn btn-sm btn-ghost" data-extend="${j.id}">${ic('clock')}${t('job.extend')}</button>` : ''}
        ${ACTIVE.has(j.status) || isReel(j) || p.extend ? '' : `<button class="btn btn-sm btn-ghost" data-repeat="${j.id}" title="${esc(t('job.editTitle'))}">${j.status === 'completed' ? `${ic('pen')}${t('job.edit')}` : t('job.repeat')}</button>`}
        ${j.status === 'completed' && j.hasVideo && state.config?.providers?.['888'] ? `<button class="btn btn-sm btn-ghost" data-voice="${j.id}" title="${esc(t('job.voiceTitle'))}">${ic('mic')}${t('job.voice')}</button>` : ''}
        ${['completed', 'failed'].includes(j.status) ? `<button class="btn btn-sm btn-ghost" data-delete="${j.id}" title="${t('job.delete')}" style="margin-left:auto">✕</button>` : ''}
      </div>
    </div>
  </article>`;
}

// ---- covers and «Создать на …» buttons: asked for only when a card comes into view
const alts = new Map(); // failed job id → its offers

const altButtons = (id) => (alts.get(id) || [])
  .map((a) => `<button type="button" class="btn btn-sm btn-primary" data-altmake="${id}" data-altmodel="${esc(a.model)}">${ic('repeat')}${esc(t('alt.make', { p: a.label, s: sum(a.priceUzs) }))}</button>`).join('');

async function loadAlts(id) {
  if (alts.has(id)) return;
  alts.set(id, []);
  try {
    alts.set(id, (await api('GET', `/api/jobs/${id}/alternatives`)).alternatives);
  } catch {
    return alts.delete(id);
  }
  for (const el of $$(`[data-alt="${id}"]`)) el.innerHTML = altButtons(id);
}

async function makeAlt(btn, confirmOverBudget = false) {
  const id = btn.dataset.altmake;
  const a = alts.get(id)?.find((x) => x.model === btn.dataset.altmodel);
  if (!a || (!confirmOverBudget && !confirm(t('alt.confirm', { p: a.label, m: a.name, s: sum(a.priceUzs) })))) return;
  btn.disabled = true;
  try {
    const { job, balance } = await createPaid(`/api/jobs/${id}/alternative`, { model: a.model, priceUzs: a.priceUzs, confirmOverBudget });
    state.jobs.unshift(job);
    setBalance(balance);
    if (PM()) api('GET', '/api/me').then(setWalletsFrom).catch(() => {});
    toast(job.status === 'failed' ? `${t('job.failed')}: ${job.error || ''}` : t('studio.started'), job.status === 'failed' ? 'error' : 'ok');
    refreshCards();
    schedulePoll();
  } catch (err) {
    if (err.code === 'OVER_BUDGET') {
      if (confirm(t('pm.overBudget', { spent: sum(state.config.monthSpent?.uzs || 0), budget: sum(state.config.monthlyBudget) }))) return makeAlt(btn, true);
      return;
    }
    toast(errText(err), err.code === 'CANCELLED' ? 'info' : 'error');
    if (['PRICE_CHANGED', 'NO_ALTERNATIVE'].includes(err.code)) {
      alts.delete(id);
      loadAlts(id);
    }
  } finally {
    btn.disabled = false;
  }
}

/** One frame of the video as a small picture; kept on the server for every later visit. */
const coverQueue = [];
const coverSeen = new Set();
let coversBusy = 0;
function queueCover(id) {
  if (coverSeen.has(id)) return;
  coverSeen.add(id);
  coverQueue.push(id);
  nextCover();
}
async function nextCover() {
  if (coversBusy >= 2 || !coverQueue.length) return;
  coversBusy++;
  const id = coverQueue.shift();
  const v = document.createElement('video');
  try {
    const blob = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), 30000);
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.onerror = () => { clearTimeout(timer); reject(new Error('video')); };
      v.onloadeddata = () => { v.currentTime = Math.min(0.5, (v.duration || 1) / 2); };
      v.onseeked = () => {
        clearTimeout(timer);
        const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(v.videoWidth * k));
        c.height = Math.max(1, Math.round(v.videoHeight * k));
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        c.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas'))), 'image/jpeg', 0.8);
      };
      v.src = `/api/jobs/${id}/video`;
    });
    await api('PUT', `/api/jobs/${id}/poster`, blob, { raw: true, headers: { 'Content-Type': 'image/jpeg' } });
    const j = findJob(id);
    if (j) j.hasPoster = true;
    updateStrip();
    for (const el of $$(`[data-play="${id}"]`)) {
      if (!$('img', el)) el.insertAdjacentHTML('afterbegin', `<img src="/api/jobs/${id}/poster" alt="" />`);
    }
  } catch {
    /* no cover: the card still plays */
  } finally {
    v.removeAttribute('src');
    v.load();
    coversBusy--;
    nextCover();
  }
}

const cardWatch = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    cardWatch.unobserve(e.target);
    const j = findJob(e.target.dataset.job);
    if (!j) continue;
    if (j.status === 'failed') loadAlts(j.id);
    else if (j.status === 'completed' && j.hasVideo && !j.hasPoster) queueCover(j.id);
  }
}, { rootMargin: '200px' });
const watchCards = () => $$('[data-job]').forEach((el) => cardWatch.observe(el));

/** Re-render only the cards whose status/progress changed, so playing videos are not interrupted. */
function updateJobCards() {
  updateNowPanel();
  const grid = $('[data-jobs-grid]');
  if (!grid) return;
  const limit = Number(grid.dataset.limit) || Infinity;
  if (grid.dataset.filtered) syncArchive();
  const one = 'one' in grid.dataset;
  if (one) updateStrip();
  const jobs = one ? [shownJob()].filter(Boolean) : (grid.dataset.filtered ? archive.jobs : state.jobs).slice(0, limit);
  const existing = new Map($$('[data-job]', grid).map((el) => [el.dataset.job, el]));
  // New cards go in, gone ones go out; the others stay where they are, so a playing video plays on.
  const want = new Set(jobs.map((j) => j.id));
  for (const [id, el] of existing) if (!want.has(id)) el.remove();
  let prev = null;
  for (const j of jobs) {
    let el = existing.get(j.id);
    if (!el) {
      const box = document.createElement('template');
      box.innerHTML = jobCard(j).trim();
      el = box.content.firstElementChild;
      if (prev) prev.after(el);
      else grid.prepend(el);
      existing.set(j.id, el);
    }
    prev = el;
  }
  for (const j of jobs) {
    const el = existing.get(j.id);
    const progressEl = $('.progress > i', el);
    if (el.dataset.status !== `${j.status}${j.retryAt ? '-retry' : ''}` || el.dataset.att !== String(j.attempts?.length || 0) || el.dataset.money !== String(j.money?.at || '') || el.dataset.note !== noteKey(j)) {
      el.outerHTML = jobCard(j);
      continue;
    }
    if (progressEl && j.progress > 0) {
      progressEl.style.width = `${j.progress}%`;
      progressEl.parentElement.classList.remove('indeterminate');
      const pct = $('[data-pct]', el);
      if (pct) pct.textContent = `${j.progress}% · `;
    }
    const el2 = $('[data-elapsed]', el);
    if (el2) el2.textContent = elapsed(j);
  }
  watchCards();
}

/** After a job was added or removed: the archive page may go from empty to a list and back. */
function refreshCards() {
  if (state.route === 'videos' && !$('[data-jobs-grid]')) renderVideos();
  else updateJobCards();
}

// ------------------------------------------------------------------ «Сейчас создаётся»
/** The prompt as typed: without the reference line the server adds. */
const cleanPrompt = (p) => String(p || '').replace(/\n\nReferences: [^\n]*$/, '');

function retryText(j) {
  const left = j.retryAt - Math.floor(Date.now() / 1000);
  if (left <= 0) return provText(t('now.retryNow'), j.provider);
  return provText(t('now.retry', { t: left < 60 ? `${left} ${t('common.sec')}` : `${Math.ceil(left / 60)} ${t('job.min')}` }), j.provider);
}

/** Typical minutes of a model, from the finished videos 888API reports. */
function typicalMin(modelId) {
  const ms = state.models.find((m) => m.id === modelId)?.stats?.avgDurationMs;
  return ms ? Math.max(1, Math.round(ms / 60000)) : null;
}

function nowItem(j) {
  const stage = j.status === 'in_progress' ? 2 : j.status === 'queued' && !j.retryAt ? 1 : 0;
  // One short line per video: the stage now (1/4…), a thin bar and the time; the big cards below
  // show the same videos, so this stays compact.
  const stageName = [t('now.sent'), t('now.queue'), t('now.gen'), t('now.done')][stage];
  const typ = typicalMin(j.model);
  const mins = (Date.now() / 1000 - j.createdAt) / 60;
  let note;
  if (j.retryAt) note = `<span class="now-warn">${esc(retryText(j))}</span>`;
  else if (j.status === 'review') note = `<span class="now-warn">${ic('clock')}${provText(t('now.review'), j.provider)}</span>`;
  else {
    note = `${j.progress > 0 ? `${j.progress}% · ` : ''}${elapsed(j)}${typ ? ` · ${t('now.typical', { n: typ })}` : ''}`;
    if (typ && mins > typ * 1.5 + 2) note += ` · <span class="now-warn">${provText(t('now.slow'), j.provider)}</span>`;
  }
  const pct = j.status === 'in_progress' && j.progress > 0 ? j.progress
    : typ && !j.retryAt && j.status !== 'review' ? Math.min(90, Math.round((mins / typ) * 100)) : 0;
  const p = j.params || {};
  return `<div class="now-item" data-now="${j.id}">
    <div class="now-head"><span class="now-prompt" title="${esc(cleanPrompt(j.prompt))}">${esc(cleanPrompt(j.prompt).slice(0, 90))}</span>
      <span class="dim small nowrap" title="${esc(j.model)}">${isReel(j) ? t('nav.reel') : `${esc(modelName(state.models.find((x) => x.id === j.model)) || state.modelNames?.[j.model] || j.model)} · ${esc(p.seconds)} ${t('common.sec')}`}</span></div>
    <div class="now-line"><span class="now-stage" title="${esc(t('now.stageOf', { n: stage + 1 }))}">${stage + 1}/4 · ${stageName}</span>
      ${j.retryAt || j.status === 'review' ? '' : `<div class="progress ${pct ? '' : 'indeterminate'}"><i style="width:${Math.max(4, pct)}%"></i></div>`}
      <span class="dim small now-note">${note}</span></div>
  </div>`;
}

function nowPanel() {
  const list = state.jobs.filter((j) => !['image', 'audio'].includes(j.kind) && (ACTIVE.has(j.status) || j.status === 'review'));
  const canAsk = 'Notification' in window && Notification.permission === 'default';
  // The only one is already on show with its progress.
  if (!list.length || (list.length === 1 && !canAsk && state.route === 'studio' && list[0] === shownJob())) return '';
  const denied = 'Notification' in window && Notification.permission === 'denied';
  const bell = canAsk
    ? `<button type="button" class="btn btn-sm btn-ghost" id="notifyAsk" title="${esc(t('now.notifyTitle'))}">${ic('bell')}${t('now.notify')}</button>`
    : denied ? `<span class="dim small" title="${esc(t('now.notifyDenied'))}">${ic('bellOff')}</span>`
      : 'Notification' in window ? `<span class="dim small now-bell">${ic('bell')}${t('now.notifyOn')}</span>` : '';
  return `<div class="card now-panel" id="nowPanel">
    <div class="now-top"><h3>${ic('zap')}${t('now.title')} <span class="chip-n">${list.length}</span></h3>${bell}</div>
    ${list.map(nowItem).join('')}
  </div>`;
}

function updateNowPanel() {
  const slot = $('#nowSlot');
  if (slot) slot.innerHTML = nowPanel();
}

// ------------------------------------------------------------------ result notifications
const BASE_TITLE = document.title;
const notified = new Set();
let unseen = 0;
let audio = null;

/** A short chime made on the spot (no file to load). */
function chime(ok) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const notes = ok ? [660, 880] : [440, 330];
    notes.forEach((f, i) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      const at = audio.currentTime + i * 0.16;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.18, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
      o.connect(g).connect(audio.destination);
      o.start(at);
      o.stop(at + 0.32);
    });
  } catch {
    /* no sound: fine */
  }
}

/** Video (or picture) finished: sound, tab title and a system notification when the page is not in view. */
function notifyDone(id, ok, text) {
  if (notified.has(id)) return;
  notified.add(id);
  const away = document.hidden || !document.hasFocus();
  if (!away) return; // the toast on the page is enough
  chime(ok);
  unseen += 1;
  document.title = `${ok ? '✅' : '⚠️'} (${unseen}) ${BASE_TITLE}`;
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const n = new Notification(t(ok ? 'notify.done' : 'notify.failed'), { body: String(text || '').slice(0, 120), tag: id });
      n.onclick = () => {
        window.focus();
        if (!/^#\/(studio|videos|canvas)/.test(location.hash)) location.hash = '#/videos';
        n.close();
      };
    } catch {
      /* some phones only allow notifications from a service worker */
    }
  }
}

function seen() {
  if (document.hidden) return;
  unseen = 0;
  document.title = BASE_TITLE;
}
document.addEventListener('visibilitychange', seen);
window.addEventListener('focus', seen);

// 888API changes its picks during the day: back on the tab after 5 minutes, take the fresh list.
async function refreshModelsOnReturn() {
  if (document.hidden || Date.now() - modelsAt < 5 * 60 * 1000 || !state.models?.length) return;
  modelsAt = Date.now();
  try {
    await loadModels();
  } catch {
    return;
  }
  // Re-draw only pages that list models, and never under an open window or while typing.
  if (!$('#modal').hidden || ['TEXTAREA', 'INPUT'].includes(document.activeElement?.tagName)) return;
  if (state.route === 'studio') renderStudio();
  if (state.route === 'prices') renderPrices();
}
document.addEventListener('visibilitychange', refreshModelsOnReturn);
window.addEventListener('focus', refreshModelsOnReturn);
// Browsers start sound only after a click on the page: get it ready on the first one.
document.addEventListener('pointerdown', () => {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    /* no sound */
  }
}, { once: true });

document.addEventListener('click', async (e) => {
  if (e.target.closest('#notifyAsk')) {
    const r = await Notification.requestPermission().catch(() => 'default');
    if (r === 'denied') toast(t('now.notifyDenied'), 'error', 8000);
    updateNowPanel();
    return;
  }
  const thumb = e.target.closest('[data-show]');
  if (thumb) return showJob(thumb.dataset.show);
  const nowEl = e.target.closest('[data-now]');
  if (nowEl) {
    if (state.route === 'studio') showJob(nowEl.dataset.now);
    const card = $(`[data-job="${nowEl.dataset.now}"]`);
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.classList.add('flash');
      setTimeout(() => card.classList.remove('flash'), 1400);
    }
    return;
  }
  const ext = e.target.closest('[data-extend]');
  if (ext) { const j = findJob(ext.dataset.extend); if (j) openExtend(j); return; }
  const voiceBtn = e.target.closest('[data-voice]');
  if (voiceBtn) {
    // Translate or voice this video on the «Озвучка» page.
    const ref = `j:${voiceBtn.dataset.voice}`;
    const j = findJob(voiceBtn.dataset.voice);
    state.voice = { ...(state.voice || {}), video: { ref, preview: refPreview(ref), name: j?.prompt || '' } };
    if (state.voice.mode === 'voice_text') state.voice.mode = 'voice_translation';
    location.hash = '#/voice';
    return;
  }
  const play = e.target.closest('[data-play]');
  if (play) {
    if (state.route === 'studio') state.shownJob = play.dataset.play; // a newer video does not take its place
    const v = document.createElement('video');
    Object.assign(v, { src: `/api/jobs/${play.dataset.play}/video`, controls: true, autoplay: true, playsInline: true });
    play.replaceWith(v);
    v.focus();
    return;
  }
  const toReel = e.target.closest('[data-reeladd]');
  if (toReel) {
    const { addClip } = await import('./reel.js');
    toast(t('job.toReelDone', { n: addClip({ ref: `j:${toReel.dataset.reeladd}`, kind: 'video', name: cleanPrompt(findJob(toReel.dataset.reeladd)?.prompt || '') }) }), 'ok');
    return;
  }
  const editReel = e.target.closest('[data-reeledit]');
  if (editReel) {
    const j = findJob(editReel.dataset.reeledit);
    const { openReel } = await import('./reel.js');
    if (j && openReel(j)) location.hash = '#/reel';
    return;
  }
  const altBtn = e.target.closest('[data-altmake]');
  if (altBtn) return makeAlt(altBtn);
  const copy = e.target.closest('[data-copyprompt]');
  if (copy) {
    const ok = await copyText(copy.dataset.copyprompt);
    toast(t(ok ? 'job.copied' : 'job.copyFail'), ok ? 'ok' : 'error');
    return;
  }
  const stuck = e.target.closest('[data-stuckcopy]');
  if (stuck) {
    const ok = await copyText(stuck.dataset.stuckcopy);
    toast(t(ok ? 'stuck.copied' : 'stuck.copyFail'), ok ? 'ok' : 'error');
    return;
  }
  const rep = e.target.closest('[data-repeat]');
  if (rep) {
    const j = findJob(rep.dataset.repeat);
    if (!j) return;
    Object.assign(state.form, { model: j.model, prompt: cleanPrompt(j.prompt), seconds: j.params.seconds, ratio: j.params.ratio, resolution: j.params.resolution, frames: Boolean(j.params.frames) });
    state.form.known = { id: j.model, ...j.group };
    state.form.gone = null;
    // Files kept here come back; plain 888API links (older videos) live only 6 hours.
    const fresh = Date.now() / 1000 - j.createdAt < 5.5 * 3600;
    let lost = 0;
    state.refs = { images: [], videos: [], audios: [] };
    for (const k of Object.keys(state.refs)) {
      const kept = j.params.refs?.[k];
      if (kept?.length) state.refs[k] = kept.map((ref) => ({ ref, preview: refPreview(ref) }));
      else if (fresh) state.refs[k] = (j.params[k] || []).map((url) => ({ url }));
      else lost += (j.params[k] || []).length;
      state.refs[k].forEach((r, i) => { r.role = j.params.roles?.[k]?.[i] || null; });
    }
    if (lost) toast(t('studio.refsExpired', { n: lost }), 'error', 8000);
    normalizeForm();
    if (location.hash !== '#/studio') location.hash = '#/studio';
    else render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  const chk = e.target.closest('[data-check]');
  const setTask = e.target.closest('[data-settask]');
  const dismiss = e.target.closest('[data-dismiss]');
  if (chk || setTask || dismiss) {
    const btn = chk || setTask || dismiss;
    const id = btn.dataset.check || btn.dataset.settask || btn.dataset.dismiss;
    try {
      let job;
      if (chk) {
        btn.disabled = true;
        ({ job } = await api('POST', `/api/jobs/${id}/check`));
        toast(job.status === 'review' ? t('job.stillReview') : job.status === 'failed' ? `${t('job.failed')}: ${job.error || ''}` : t('job.found'), job.status === 'failed' ? 'error' : job.status === 'review' ? '' : 'ok', 6000);
      } else if (setTask) {
        const taskId = prompt(t('job.setTaskPrompt'));
        if (!taskId || !taskId.trim()) return;
        ({ job } = await api('POST', `/api/admin/jobs/${id}/resume`, { taskId: taskId.trim() }));
        toast(t('job.found'), 'ok');
      } else {
        if (!confirm(t('job.dismissConfirm'))) return;
        const pj = findJob(id);
        const kieJob = isKie(pj);
        await api('POST', `/api/admin/jobs/${id}/refund`, { note: `Видео не создано (проверено в консоли ${kieJob ? 'kie.ai' : PROVIDER_NAMES[pj?.provider] || '888API'})` });
        ({ job } = await api('GET', `/api/jobs/${id}`));
      }
      const i = state.jobs.findIndex((x) => x.id === id);
      if (i >= 0 && job) state.jobs[i] = job;
      const k = archive.jobs.findIndex((x) => x.id === id);
      if (k >= 0 && job) archive.jobs[k] = job;
      updateJobCards();
      schedulePoll();
      if (PM()) api('GET', '/api/me').then(setWalletsFrom).catch(() => {});
    } catch (err) {
      toast(errText(err), 'error');
    } finally {
      btn.disabled = false;
    }
    return;
  }
  const del = e.target.closest('[data-delete]');
  if (del) {
    if (!confirm(t('job.deleteConfirm'))) return;
    try {
      await api('DELETE', `/api/jobs/${del.dataset.delete}`);
      state.jobs = state.jobs.filter((j) => j.id !== del.dataset.delete);
      archive.jobs = archive.jobs.filter((j) => j.id !== del.dataset.delete);
      updateJobCards();
      refreshCounts();
    } catch (err) {
      toast(errText(err), 'error');
    }
  }
});

// ------------------------------------------------------------------ studio
// The studio form's width: drag the line between the form and the videos (kept between visits),
// double-click for the default.
const STUDIO_FORM_W = 560;
function setStudioWidth(w, save = true) {
  const el = $('.studio');
  if (!el) return 0;
  const max = Math.max(380, Math.min(960, Math.round(el.getBoundingClientRect().width * 0.65)));
  const width = Math.round(Math.min(max, Math.max(380, Number(w) || STUDIO_FORM_W)));
  el.style.setProperty('--studio-form-w', `${width}px`);
  if (save) localStorage.setItem('vt_studio_form_w', String(width));
  return width;
}
function bindStudioResize() {
  const handle = $('#studioResize');
  if (!handle) return;
  setStudioWidth(localStorage.getItem('vt_studio_form_w') || STUDIO_FORM_W, false);
  handle.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = $('#studioForm').getBoundingClientRect().width;
    handle.setPointerCapture(e.pointerId);
    document.body.classList.add('cv-resizing');
    const move = (ev) => setStudioWidth(startW + ev.clientX - startX);
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      document.body.classList.remove('cv-resizing');
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  });
  handle.addEventListener('dblclick', () => setStudioWidth(STUDIO_FORM_W));
  handle.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      setStudioWidth($('#studioForm').getBoundingClientRect().width + (e.key === 'ArrowRight' ? 20 : -20));
    }
  });
}
window.addEventListener('resize', () => setStudioWidth(localStorage.getItem('vt_studio_form_w') || STUDIO_FORM_W, false));

function ratioShape(r) {
  const [w, h] = r.split(':').map(Number);
  if (!w || !h) return '';
  const scale = 16 / Math.max(w, h);
  return `<span class="ratio-shape" style="width:${Math.round(w * scale)}px;height:${Math.round(h * scale)}px"></span>`;
}

/** 888API's steady picks first, then value and promising ones, then the rest of its list. */


/** "★ 92" with where it comes from. */
function ratingTag(m) {
  const r = m.rating;
  if (!r || r.score == null) return ''; // no rating yet: say nothing rather than a «no data» tag on every model
  const own = r.own.ok + r.own.failed ? `${r.own.ok}/${r.own.ok + r.own.failed}` : '—';
  const hint = isKie(m) ? t('models.own', { ok: r.own.ok, n: r.own.ok + r.own.failed })
    : t('models.ratingHint', { api: r.rate888 != null ? `${Math.round(r.rate888)}%` : '—', own });
  if (r.held) return `<span class="tag-s badtag" title="${esc(t('studio.held'))}">${t('models.held')}</span>`;
  const cls = r.score >= 85 ? 'good' : r.score >= 60 ? 'mid' : 'badtag';
  return `<span class="tag-s ${cls}" title="${esc(hint)}">★ ${t('models.rating', { n: r.score })}</span>`;
}

/** A note for a clip longer than the model keeps in order. */
const lengthHint = (m) => (m?.group?.best && Number(state.form.seconds) > m.group.best ? esc(t('studio.longClip', { m: m.group.name, n: m.group.best })) : '');

/** The "auto channel" switch under the model, with how many channels the line has and which one is on. */
function autoChannelRow(m) {
  const list = lineOf(m);
  const working = list.filter(channelWorks).length;
  return `<label class="auto-channel" title="${esc(autoOn() ? t('studio.autoOn', { line: m.line.name, n: list.length, w: working, ch: m.id }) : t('studio.autoOff', { line: m.line.name, n: list.length }))}">
    <span class="ac-ico">${ic('zap')}</span>
    <span class="ac-text"><b>${t('studio.auto')}</b><small>${autoOn() ? t('studio.autoNow', { w: working, n: list.length }) : t('studio.autoOffShort')}</small></span>
    <span class="switch"><input type="checkbox" id="autoChannel" ${autoOn() ? 'checked' : ''} /><span></span></span></label>`;
}

/** Can the model take the references already added in the studio? */
function fitsRefs(m) {
  const r = state.refs;
  if (r.images.length > m.maxImages || r.videos.length > m.maxVideos || r.audios.length > m.maxAudios) return false;
  return m.textToVideo || r.images.length + r.videos.length > 0;
}


let promptUndo = null; // the text before «Улучшить», to go back

/** Which reference tags the server will add, and tags that point to no file (same rule as the server). */
function refTagState(prompt, counts) {
  const missing = [];
  const bad = [];
  for (const kind of ['image', 'video', 'audio']) {
    const n = counts[kind] || 0;
    for (const m of String(prompt).matchAll(new RegExp(`@${kind}(\\d+)`, 'gi'))) {
      const i = Number(m[1]);
      if ((i < 1 || i > n) && !bad.includes(`@${kind}${i}`)) bad.push(`@${kind}${i}`);
    }
    for (let i = 1; i <= n; i++) if (!new RegExp(`@${kind}${i}(?!\\d)`, 'i').test(prompt)) missing.push(`@${kind}${i}`);
  }
  return { missing, bad, total: (counts.image || 0) + (counts.video || 0) + (counts.audio || 0) };
}

/**
 * After file N of a kind is removed: its tags (every mention) leave the text, and tags of the
 * files after it go down by one, so @image3 still means the same picture.
 */
function renumberRefTags(prompt, kind, removed) {
  return String(prompt)
    .replace(new RegExp(`@${kind}(\\d+)(?!\\d)`, 'gi'), (tag, n) => {
      const i = Number(n);
      if (i === removed) return '';
      return i > removed ? `@${kind}${i - 1}` : tag;
    })
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([,.;:!?])/g, '$1')
    .replace(/^[ \t]+/gm, '');
}

function refTagHint(prompt, counts) {
  const st = refTagState(prompt, counts);
  if (!st.total && !st.bad.length) return '';
  if (st.bad.length) return `<div class="ref-tags bad">⚠ ${esc(t('refs.badTag', { tag: st.bad.join(', ') }))}</div>`;
  if (st.missing.length) return `<div class="ref-tags">${ic('link')}${esc(t('refs.auto', { tags: st.missing.join(', ') }))}</div>`;
  return `<div class="ref-tags ok">${t('refs.allTagged')}</div>`;
}

const studioRefCounts = () => ({ image: state.refs.images.length, video: state.refs.videos.length, audio: state.refs.audios.length });

const REF_SLOTS = [['images', 'image'], ['videos', 'video'], ['audios', 'audio']];

/** The chosen roles of the references: { images: ['person', null] }, or null when none is chosen. */
function studioRoles() {
  const out = {};
  for (const [slot, kind] of REF_SLOTS) {
    if (framesOn() && kind === 'image') continue;
    const list = state.refs[slot].map((r) => (REF_ROLES[kind][r.role] ? r.role : null));
    if (list.some(Boolean)) out[slot] = list;
  }
  return Object.keys(out).length ? out : null;
}

/** What «Улучшить» should know: the model, the length, the frame and what the references show. */
async function enhanceContext() {
  const m = currentModel();
  const files = REF_SLOTS.flatMap(([slot, kind]) => state.refs[slot].map((r, i) => ({ tag: `@${kind}${i + 1}`, kind, src: r.preview })));
  return {
    model: m?.id, seconds: Number(state.form.seconds), ratio: state.form.ratio, frames: framesOn(),
    counts: studioRefCounts(), roles: studioRoles() || undefined, pictures: await refPictures(files),
  };
}

async function enhanceStudioPrompt(mode, btn) {
  const text = state.form.prompt.trim();
  if (!text) return toast(t('studio.needText'), 'error');
  const all = $$('[data-enhance]');
  all.forEach((b) => (b.disabled = true));
  btn.insertAdjacentHTML('afterbegin', '<span class="spinner spinner-sm"></span>');
  try {
    const context = mode === 'translate' ? { counts: studioRefCounts() } : await enhanceContext();
    const before = studioConflicts().filter((c) => c.ask);
    const r = await api('POST', '/api/prompt/enhance', { ...context, text, mode });
    promptUndo = state.form.prompt;
    state.form.prompt = r.text.slice(0, promptMax(currentModel()));
    saveForm();
    toast(t('studio.enhanced', { m: r.model, c: r.costCny != null ? ` · ¥${r.costCny}` : r.tokens ? ` · ${t('studio.tokens', { n: r.tokens })}` : '', s: r.saw ? t('studio.saw', { n: r.saw }) : '' }), 'ok');
    // The new text no longer names the format, so the warning under it is gone: say it once more.
    if (before.length && !studioConflicts().length) toast(conflictLine(before[0], lang), 'info', 9000);
    if (r.lostQuotes) toast(t('studio.lostQuotes', { q: r.lostQuotes.map((q) => `«${q}»`).join(', ') }), 'error', 9000);
    renderStudio();
  } catch (err) {
    toast(errText(err), 'error');
    all.forEach((b) => (b.disabled = false));
    btn.querySelector('.spinner')?.remove();
  }
}

async function openPrompts() {
  let list = [];
  try {
    ({ prompts: list } = await api('GET', '/api/prompts'));
  } catch (err) {
    return toast(errText(err), 'error');
  }
  const draw = () => `<h2>${t('studio.promptsTitle')}</h2>
    ${list.length ? `<div class="prompt-list">${list.map((p) => `<div class="prompt-item">
        <div class="prompt-item-text"><b>${esc(p.title)}</b><div class="dim small">${esc(p.text.slice(0, 220))}${p.text.length > 220 ? '…' : ''}</div></div>
        <div class="prompt-item-act"><button class="btn btn-sm btn-primary" data-use-prompt="${p.id}">${t('studio.use')}</button>
        <button class="icon-btn" data-del-prompt="${p.id}" title="✕" aria-label="✕">✕</button></div></div>`).join('')}</div>`
      : `<p class="muted">${t('studio.promptsEmpty')}</p>`}`;
  openModal(`<div id="promptsBox">${draw()}</div>`, { wide: true });
  const root = document.getElementById('promptsBox');
  root.addEventListener('click', async (e) => {
    const use = e.target.closest('[data-use-prompt]');
    if (use) {
      const p = list.find((x) => String(x.id) === use.dataset.usePrompt);
      if (!p) return;
      promptUndo = state.form.prompt || null;
      state.form.prompt = p.text;
      saveForm();
      closeModal();
      renderStudio();
      return;
    }
    const del = e.target.closest('[data-del-prompt]');
    if (del && confirm(t('studio.promptDelete'))) {
      await api('DELETE', `/api/prompts/${del.dataset.delPrompt}`).catch((err) => toast(errText(err), 'error'));
      list = list.filter((x) => String(x.id) !== del.dataset.delPrompt);
      root.innerHTML = draw();
    }
  });
}

function renderStudio() {
  saveRefs();
  const app = $('#app');
  const m = currentModel();
  const f = state.form;
  const loggedIn = Boolean(state.user);
  if (PM() && !loggedIn) return renderNeedLogin();
  const price = m ? studioPrice(m, f.seconds) : 0;
  const costInfo = m && PM() ? costFor(m, f.seconds) : { value: 0, unit: 'cny' };
  const extraSecs = m ? refVideoExtra(m) : 0;
  const perSecCost = m?.perSecond ? costInfo.value / Number(f.seconds) : 0;
  const cost = extraSecs ? perSecCost * (Number(f.seconds) + extraSecs) : costInfo.value;
  // While the task is created 888API holds the reference videos at their longest.
  const reserveSecs = m?.refVideoBilling?.reserveSeconds && state.refs.videos.length ? Math.max(extraSecs, m.refVideoBilling.reserveSeconds) : 0;
  const holdCost = reserveSecs ? perSecCost * (Number(f.seconds) + reserveSecs) : cost;
  // The balance of the provider that makes this model: 888API and Brioi (¥) or kie.ai (credits).
  const onKie = isKie(m);
  const onBrioi = isBrioi(m);
  const wallet = walletOf(m?.provider || '888');
  const have = onKie ? wallet?.credits : wallet?.cny;
  const lack = !loggedIn || !m ? 0 : PM() ? 0 : Math.max(0, price - state.user.balance);
  const lack888 = PM() && m && have != null && have < holdCost;
  const kieRate = state.config?.kieRate;
  const budget = state.config?.monthlyBudget || 0;
  const monthSpent = state.config?.monthSpent?.uzs || 0;
  const refsAllowed = m && (m.maxImages || m.maxVideos || m.maxAudios);
  const shown = shownJob();

  app.innerHTML = `
    ${PM()
      ? (wallet?.low ? `<div class="notice warn" style="margin-bottom:16px">${t(onKie ? 'pm.lowKie' : onBrioi ? 'pm.lowBrioi' : 'pm.lowBalance')} <a href="#/expenses" style="text-decoration:underline">${t('pm.addFunding')} →</a></div>` : '')
      : `<section class="hero">
      <h1>${t('hero.title')}</h1>
      <p>${t('hero.text')}</p>
    </section>`}
    ${state.config && !state.config.apiConfigured ? `<div class="notice warn" style="margin-bottom:16px">${t('common.notConfigured')}</div>` : ''}
    <div class="studio">
      <div class="studio-resize" id="studioResize" tabindex="0" role="separator" aria-orientation="vertical" title="${esc(t('studio.resize'))}"></div>
      <form class="card studio-form" id="studioForm">
        <div class="step">
          <div class="step-title"><label for="prompt">${t('studio.prompt')}</label><span class="hint" id="promptCount">${f.prompt.length}/${promptMax(m)}</span></div>
          <textarea class="textarea" id="prompt" maxlength="${promptMax(m)}" placeholder="${esc(t(state.animating && state.refs.images.length ? 'studio.motionPh' : 'studio.promptPh'))}">${esc(f.prompt)}</textarea>
          ${state.animating && state.refs.images.length ? `<div class="chips motions"><span class="dim small">${t('studio.motion')}</span>${MOTIONS[lang === 'uz' ? 'uz' : 'ru'].map(([label], i) => `<button type="button" class="chip" data-motion="${i}">${esc(label)}</button>`).join('')}</div>` : ''}
          <div id="promptWarn">${conflictsHtml(studioConflicts(), lang)}</div>
          <div id="refTagHint">${refTagHint(f.prompt, studioRefCounts())}</div>
          <div class="prompt-tools">
            <button type="button" class="btn btn-sm" data-enhance="video" title="${esc(t('studio.enhanceTitle'))}">${ic('sparkles')}${t('studio.enhance')}</button>
            <button type="button" class="btn btn-sm btn-ghost" data-enhance="translate" title="${esc(t('studio.translateTitle'))}">${t('studio.translate')}</button>
            ${promptUndo != null ? `<button type="button" class="btn btn-sm btn-ghost" id="promptUndo">${t('studio.undoEnhance')}</button>` : ''}
            <span class="prompt-tools-r">
              <button type="button" class="btn btn-sm btn-ghost" id="savePrompt">${ic('save')}${t('studio.savePrompt')}</button>
              <button type="button" class="btn btn-sm btn-ghost" id="myPrompts">${ic('book')}${t('studio.myPrompts')}</button>
            </span>
          </div>
        </div>

        <div class="step">
          <div class="step-title">${t('studio.model')}</div>
          <div class="model-card${m?.line ? ' has-auto' : ''}" data-p="${m?.provider || '888'}">
            <button type="button" class="model-btn" id="pickModel">
              ${m ? familyBadge(m) : ''}
              <span class="mb-main">
                <span class="name">${m ? esc(modelName(m)) : state.models.length ? t('studio.choose') : t('models.loading')}</span>
                ${m ? `<span class="mb-sub">${ratingTag(m)}<span class="prov-tag" data-p="${m.provider || '888'}"><i class="pdot"></i>${esc(PROVIDER_NAMES[m.provider || '888'])}</span>${channelName(m) ? `<span class="chan" title="${esc(channelName(m))}">${esc(channelName(m))}</span>` : `<span class="mb-fam">${esc(m.family)} · ${esc(m.resolutions.join('/'))}</span>`}</span>` : ''}
              </span>
              ${m ? `<span class="mb-price">${m.perSecond ? `<b>${sum(priceFor(m, f.seconds) / f.seconds)}</b><small>${t('studio.perSecUnit')}</small>` : `<small>${t('studio.perVideo')}</small>`}</span>` : ''}
              <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
            </button>
            ${m?.line ? autoChannelRow(m) : ''}
          </div>
          ${m && f.gone ? `<div class="notice warn gone-note" role="status"><span>${goneHtml(f.gone)}</span><button type="button" class="btn btn-sm btn-ghost" id="goneOk">${t('studio.goneOk')}</button></div>` : ''}
          ${!m?.down && m?.rating?.held ? `<div class="notice warn" style="margin-top:10px">${t('studio.held')}</div>` : !m?.down && m?.rating?.score != null && m.rating.score < 60 ? `<div class="notice warn" style="margin-top:10px">${t('studio.lowRating', { n: m.rating.score })}</div>` : ''}
          ${m?.down ? `<div class="notice warn" style="margin-top:10px">${t('studio.modelDown', { t: new Date(m.down.since * 1000).toLocaleTimeString(lang === 'uz' ? 'uz-UZ' : 'ru-RU', { hour: '2-digit', minute: '2-digit' }) })}</div>` : ''}
        </div>

        ${m ? `
        <div class="step">
          <div class="step-title">${t('studio.duration')}${m.durations.length > 1 ? `<span class="hint">${m.durations[0]}–${m.durations[m.durations.length - 1]} ${t('common.sec')}</span>` : ''}</div>
          ${m.durations.length > 1 ? `
          <div class="range-wrap">
            <input type="range" id="dur" min="0" max="${m.durations.length - 1}" step="1" value="${Math.max(0, m.durations.indexOf(Number(f.seconds)))}" />
            <span class="range-value" id="durVal">${f.seconds} ${t('common.sec')}</span>
          </div>` : `<div class="chips"><span class="chip active">${m.durations[0]} ${t('common.sec')}</span></div>`}
          <div class="dim small" id="lenHint" style="margin-top:8px">${lengthHint(m)}</div>
        </div>

        <div class="step">
          <div class="step-title">${t('studio.ratio')}</div>
          <div class="chips">
            ${m.ratios.map((r) => `<button type="button" class="chip ratio-chip ${r === f.ratio ? 'active' : ''}" data-ratio="${esc(r)}">${ratioShape(r)}${esc(r === 'adaptive' ? 'auto' : r)}</button>`).join('')}
          </div>
        </div>

        ${resolutionOptions(m).length > 1 ? `
        <div class="step">
          <div class="step-title">${t('studio.resolution')}${m.line && autoOn() ? `<span class="hint">${esc(m.line.name)} · ${t('studio.autoShort')}</span>` : m.variants ? `<span class="hint">${esc(m.familyName)}</span>` : ''}</div>
          <div class="chips">${resolutionOptions(m).map((o) => {
            const vm = state.models.find((x) => x.id === o.id) || m;
            const on = o.id === m.id && o.resolution === (m.variants || (m.line && autoOn()) ? (m.resolutions.includes(f.resolution) ? f.resolution : m.resolutions[0]) : f.resolution);
            return `<button type="button" class="chip res-chip ${on ? 'active' : ''}" data-res="${esc(o.resolution)}" data-variant="${esc(o.id)}">${esc(o.resolution)}<small>${PM() ? '≈ ' : ''}${sum(studioPrice(vm, Number(f.seconds), o.resolution))}</small></button>`;
          }).join('')}</div>
        </div>` : ''}

        ${refsAllowed ? `
        <div class="step">
          <div class="step-title">${t('studio.refs')}<span class="hint">${m.textToVideo ? t('studio.refsHint') : t('studio.refsRequired')}</span></div>
          <label class="drop" id="drop">
            <input type="file" id="fileInput" multiple hidden accept="${[m.maxImages ? 'image/png,image/jpeg,image/webp' : '', m.maxVideos ? 'video/mp4,video/quicktime' : '', m.maxAudios ? 'audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a' : ''].filter(Boolean).join(',')}" />
            <div>${ic('clip')}${t('studio.drop')}</div>
            <div class="dim small" style="margin-top:2px">${[
              m.maxImages ? `${ic('image')}≤ ${framesOn() ? Math.min(2, m.maxImages) : m.maxImages}` : '',
              m.maxVideos && !framesOn() ? `${ic('video')}≤ ${m.maxVideos}` : '',
              m.maxAudios ? `${ic('music')}≤ ${m.maxAudios}` : '',
            ].filter(Boolean).join(' · ')} · ≤ 30 MB</div>
          </label>
          <div class="row wrap studio-lib-row">
            <button type="button" class="btn btn-sm btn-ghost" id="fromLibrary">${ic('folder')}${t('studio.fromLibrary')}</button>
            ${m.maxImages ? `<button type="button" class="btn btn-sm btn-ghost" id="fromHeroes">${ic('user')}${t('studio.heroes')}</button>` : ''}
            <label class="studio-project" title="${esc(t('studio.projectHint'))}"><span class="dim small">${t('studio.project')}</span>
              <select class="select select-sm" id="projectSelect">${projectOptions()}</select></label>
          </div>
          ${m.firstLast ? `<label class="row small check-row"><span class="switch"><input type="checkbox" id="framesMode" ${f.frames ? 'checked' : ''} /><span></span></span><span>${ic('film')}${t('studio.frames')}<span class="dim">${t('studio.framesHint')}</span></span></label>` : ''}
          <div class="refs" id="refs">${renderRefs()}</div>
          <div id="refProblem">${refProblemHtml()}</div>
          ${m.hints?.length ? `<ul class="model-hints">${m.hints.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
          ${!framesOn() && state.refs.images.length + state.refs.videos.length + state.refs.audios.length ? `<div class="dim small" style="margin-top:8px">${t('refs.roleHint')}</div>` : ''}
        </div>` : ''}

        <div class="summary">
          <div class="summary-row">
            <span class="muted">${t('studio.total')}</span>
            <span class="price-big">${PM() ? '≈ ' : ''}${fmt(price)} <small>${t('sum')}</small></span>
          </div>
          ${m?.refVideoBilling && state.refs.videos.length ? `<div class="dim small" style="text-align:right">${extraSecs
            ? t('studio.refVideoBilled', { n: f.seconds, v: extraSecs })
            : t('studio.refVideoUnknown')}${reserveSecs && PM() ? ` ${t('studio.refVideoHold', { n: m.refVideoBilling.reserveSeconds, cny: holdCost.toFixed(2) })}` : ''}</div>` : ''}
          ${PM() ? `<div class="dim small" style="text-align:right">${onKie
            ? t('pm.costKie', { c: Math.round(cost * 10) / 10, usd: (cost * (kieRate?.usdPerCredit || 0.005)).toFixed(2), rate: (kieRate?.rate || 0).toFixed(1) })
            : onBrioi ? t('pm.costBrioi', { cny: cost.toFixed(2), rate: fmt(state.config.brioiRate?.rate) })
              : t('pm.cost', { cny: cost.toFixed(2), rate: fmt(state.config.rate?.rate) })}</div>
            <div class="dim small summary-month" style="margin-top:8px">${budget ? t('pm.monthBudget', { spent: sum(monthSpent), budget: sum(budget) }) : t('pm.monthSpent', { spent: sum(monthSpent) })}</div>
            ${budget ? `<div class="meter" style="margin-top:8px"><i class="${monthSpent + price > budget ? 'over' : monthSpent + price > budget * 0.8 ? 'near' : ''}" style="width:${Math.min(100, ((monthSpent + price) / budget) * 100)}%"></i></div>` : ''}
            ${lack888 ? `<div class="small" style="color:var(--warn);margin-top:8px">⚠ ${onKie
              ? t('pm.notEnoughKie', { have: Math.round(have * 10) / 10, need: Math.round(cost * 10) / 10 })
              : t(onBrioi ? 'pm.notEnoughBrioi' : 'pm.notEnough888', { have: have.toFixed(2), need: holdCost.toFixed(2) })}</div>` : ''}` : ''}
          ${lack > 0 ? `<div class="small" style="color:var(--warn);text-align:right">${t('studio.notEnough', { n: sum(lack) })}</div>` : ''}
        </div>
        <div class="create-bar">
          ${!loggedIn
            ? `<button type="button" class="btn btn-primary btn-lg btn-block" id="loginCreate">${t('studio.loginToCreate')}</button>`
            : lack > 0
              ? `<a class="btn btn-primary btn-lg btn-block" href="#/wallet">${t('studio.topup')}</a>`
              : lack888
                ? `<a class="btn btn-primary btn-lg btn-block" href="#/expenses">${t('pm.addFunding')}</a>`
                : `<button type="submit" class="btn btn-primary btn-lg btn-block" id="createBtn" title="Ctrl/⌘ + Enter" ${state.creating ? 'disabled' : ''}><span class="cb-go">${ic('sparkles')}${t('studio.create')} · ${PM() ? '≈ ' : ''}${sum(price)}</span><span class="cb-wait">${t('studio.sending')}</span></button>`}
        </div>` : ''}
      </form>

      <section class="studio-side">
        <div id="nowSlot">${nowPanel()}</div>
        <div class="section-title">
          <h2 id="shownTitle">${t(shown === state.jobs[0] ? 'studio.last' : 'studio.picked')}</h2>
          ${state.jobs.length > 1 ? `<a class="btn btn-sm btn-ghost" href="#/videos">${t('studio.all')} →</a>` : ''}
        </div>
        ${shown
          ? `<div class="one-job" data-jobs-grid data-one>${jobCard(shown)}</div><div class="job-strip" id="jobStrip">${stripHtml()}</div>`
          : `<div class="empty"><div class="big">${ic('video')}</div><div>${t('videos.empty')}</div><div class="dim small">${t('videos.emptyText')}</div></div>`}
      </section>
    </div>`;

  bindStudio();
  watchCards();
}

const promptMax = (m) => m?.promptMax || 5000;
const framesOn = () => Boolean(state.form.frames && currentModel()?.firstLast);

/** Seconds of a video or audio file (read from its metadata in the browser), cached by link. */
const secondsCache = new Map();
function mediaSeconds(src, kind) {
  if (!src) return Promise.resolve(null);
  if (!secondsCache.has(src)) {
    secondsCache.set(src, new Promise((done) => {
      const el = document.createElement(kind === 'audio' ? 'audio' : 'video');
      const finish = (v) => { el.removeAttribute('src'); done(v); };
      el.preload = 'metadata';
      el.onloadedmetadata = () => finish(Number.isFinite(el.duration) ? el.duration : null);
      el.onerror = () => finish(null);
      setTimeout(() => finish(null), 15000);
      el.src = src;
    }));
  }
  return secondsCache.get(src);
}

/** Read the length of attached videos and audio once, then re-check the limits. */
function measureRefs() {
  for (const kind of ['videos', 'audios']) {
    for (const r of state.refs[kind]) {
      if (r.seconds !== undefined) continue;
      r.seconds = null;
      mediaSeconds(r.preview || r.url, kind === 'audios' ? 'audio' : 'video').then((v) => {
        r.seconds = v;
        const box = $('#refProblem');
        if (box) box.innerHTML = refProblemHtml();
        // The price of models that bill reference videos changes with their length.
        if (kind === 'videos' && v && currentModel()?.refVideoBilling && $('#studioForm')
          && document.activeElement?.tagName !== 'TEXTAREA') renderStudio();
      });
    }
  }
}

/** The first rule of the model the attached files break (count, size, type, length), or null. */
function refProblem() {
  const m = currentModel();
  if (!m?.refRules) return null;
  const files = [];
  for (const [slot, kind] of [['images', 'image'], ['videos', 'video'], ['audios', 'audio']]) {
    for (const r of state.refs[slot]) files.push({ kind, size: r.size, mime: r.mime, seconds: r.seconds || null });
  }
  return checkReferences(m.refRules, files, { frames: framesOn() });
}

function refProblemHtml() {
  const p = refProblem();
  return p ? `<div class="notice warn" style="margin-top:10px">⚠ ${esc(p)}</div>` : '';
}

function renderRefs() {
  const out = [];
  const label = { images: '@image', videos: '@video', audios: '@audio' };
  for (const kind of ['images', 'videos', 'audios']) {
    state.refs[kind].forEach((r, i) => {
      const src = r.preview || r.url;
      const media =
        kind === 'images' ? `<img src="${esc(src)}" alt="" />`
          : kind === 'videos' ? `<video src="${esc(src)}" muted></video>`
            : `<div class="ref-audio">${ic('music')}</div>`;
      const frameTag = framesOn() && kind === 'images' ? t(i === 0 ? 'studio.firstFrame' : 'studio.lastFrame') : null;
      const roles = REF_ROLES[kind.slice(0, -1)];
      const role = frameTag ? '' : `<select class="ref-role" data-role="${kind}:${i}" aria-label="${esc(t('refs.role'))} ${label[kind]}${i + 1}" title="${esc(t('refs.role'))}">
        <option value="">${t('refs.role.auto')}</option>${Object.keys(roles).map((x) => `<option value="${x}" ${r.role === x ? 'selected' : ''}>${t(`refs.role.${x}`)}</option>`).join('')}</select>`;
      out.push(`<div class="ref-box"><div class="ref ${r.loading ? 'loading' : ''}">${media}
        ${frameTag ? `<span class="tag">${frameTag}</span>` : `<span class="tag" data-insert="${label[kind]}${i + 1}">${label[kind]}${i + 1}</span>`}
        <button type="button" class="x" data-remove="${kind}:${i}">×</button></div>${role}</div>`);
    });
  }
  return out.join('');
}

function bindStudio() {
  const form = $('#studioForm');
  if (!form) return;
  const prompt = $('#prompt');
  // Ctrl/⌘ + Enter in the prompt starts the generation.
  prompt.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && $('#createBtn')) {
      ev.preventDefault();
      form.requestSubmit($('#createBtn'));
    }
  });
  $('#goneOk')?.addEventListener('click', () => { state.form.gone = null; saveForm(); renderStudio(); });
  $('#framesMode')?.addEventListener('change', (ev) => {
    state.form.frames = ev.target.checked;
    normalizeForm();
    renderStudio();
  });
  measureRefs();
  prompt.addEventListener('input', () => {
    state.form.prompt = prompt.value;
    $('#promptWarn').innerHTML = conflictsHtml(studioConflicts(), lang);
    const hint = $('#refTagHint');
    if (hint) hint.innerHTML = refTagHint(prompt.value, studioRefCounts());
    $('#promptCount').textContent = `${prompt.value.length}/${promptMax(currentModel())}`;
    saveForm();
  });
  $$('[data-enhance]').forEach((b) => b.addEventListener('click', () => enhanceStudioPrompt(b.dataset.enhance, b)));
  $('#promptUndo')?.addEventListener('click', () => {
    state.form.prompt = promptUndo;
    promptUndo = null;
    saveForm();
    renderStudio();
  });
  $('#savePrompt').addEventListener('click', async () => {
    const text = state.form.prompt.trim();
    if (!text) return toast(t('studio.needText'), 'error');
    try {
      await api('POST', '/api/prompts', { text });
      toast(t('studio.saved'), 'ok');
    } catch (err) {
      toast(errText(err), 'error');
    }
  });
  $('#myPrompts').addEventListener('click', openPrompts);
  $('#pickModel').addEventListener('click', openModelPicker);
  $('#promptWarn').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-fix]');
    if (!b) return;
    applyStudioFix(b.dataset.fix, b.dataset.value);
    renderStudio();
  });
  $$('[data-motion]').forEach((b) => b.addEventListener('click', () => {
    state.form.prompt = MOTIONS[lang === 'uz' ? 'uz' : 'ru'][Number(b.dataset.motion)][1];
    saveForm();
    renderStudio();
  }));
  bindStudioResize();
  const dur = $('#dur');
  if (dur) {
    const m = currentModel();
    dur.addEventListener('input', () => {
      state.form.seconds = m.durations[Number(dur.value)];
      $('#durVal').textContent = `${state.form.seconds} ${t('common.sec')}`;
      $('#lenHint').innerHTML = lengthHint(currentModel());
    });
    dur.addEventListener('change', () => {
      saveForm();
      renderStudio();
    });
  }
  $$('[data-ratio]').forEach((b) => b.addEventListener('click', () => { state.form.ratio = b.dataset.ratio; normalizeForm(); renderStudio(); }));
  $('#autoChannel')?.addEventListener('change', (e) => { state.form.autoChannel = e.target.checked; normalizeForm(); renderStudio(); });
  $$('[data-res]').forEach((b) => b.addEventListener('click', () => {
    // 888API variants are separate models: switching the resolution switches the model.
    if (b.dataset.variant && b.dataset.variant !== state.form.model) state.form.model = b.dataset.variant;
    state.form.resolution = b.dataset.res;
    normalizeForm();
    renderStudio();
  }));
  $('#loginCreate')?.addEventListener('click', () => openAuth('register'));

  const fileInput = $('#fileInput');
  const drop = $('#drop');
  if (fileInput) {
    fileInput.addEventListener('change', () => { addFiles([...fileInput.files]); fileInput.value = ''; });
    // Files can be dropped anywhere on the form; dragged text still goes into the description.
    const withFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
    form.addEventListener('dragover', (e) => { if (withFiles(e)) { e.preventDefault(); drop.classList.add('over'); } });
    form.addEventListener('dragleave', (e) => { if (!form.contains(e.relatedTarget)) drop.classList.remove('over'); });
    form.addEventListener('drop', (e) => { if (withFiles(e)) { e.preventDefault(); drop.classList.remove('over'); addFiles([...e.dataTransfer.files]); } });
  }
  $('#fromLibrary')?.addEventListener('click', pickFromLibrary);
  $('#fromHeroes')?.addEventListener('click', pickHeroes);
  $('#projectSelect')?.addEventListener('change', onProjectChange);
  // Folders can be made on the canvas too: read them again when the list is older than 30 s.
  if (state.user && Date.now() - (state.foldersAt || 0) > 30000) { state.foldersAt = Date.now(); loadFolders(); }
  $('#refs')?.addEventListener('change', (e) => {
    if (!e.target.dataset.role) return;
    const [kind, i] = e.target.dataset.role.split(':');
    state.refs[kind][Number(i)].role = e.target.value || null;
  });
  $('#refs')?.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-remove]');
    if (rm) {
      const [kind, i] = rm.dataset.remove.split(':');
      state.refs[kind].splice(Number(i), 1);
      // Files after the removed one move up a number: keep every tag in the text on the same file.
      state.form.prompt = renumberRefTags(state.form.prompt, kind.slice(0, -1), Number(i) + 1);
      saveForm();
      renderStudio();
      return;
    }
    const ins = e.target.closest('[data-insert]');
    if (ins) {
      const pos = prompt.selectionStart ?? prompt.value.length;
      prompt.value = `${prompt.value.slice(0, pos)}${ins.dataset.insert} ${prompt.value.slice(pos)}`;
      prompt.dispatchEvent(new Event('input'));
      prompt.focus();
    }
  });

  form.addEventListener('submit', submitJob);
}

// ------------------------------------------------------------------ project (media folder)
// The studio's project is a media folder (made here or on the canvas): files uploaded here and the
// finished videos go into it.
const projectId = () => (state.folders || []).some((x) => x.id === state.form.folder) ? state.form.folder : '';

function projectOptions() {
  const list = state.folders || [];
  return `<option value="">${esc(t('studio.noProject'))}</option>
    ${list.map((x) => `<option value="${esc(x.id)}" ${x.id === projectId() ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}
    <option value="__new">＋ ${esc(t('studio.newProject'))}</option>`;
}

async function loadFolders() {
  if (!state.user) return;
  try {
    ({ folders: state.folders } = await api('GET', '/api/media-folders'));
  } catch {
    state.folders = state.folders || [];
  }
  const sel = $('#projectSelect');
  if (sel) sel.innerHTML = projectOptions();
}

async function onProjectChange(e) {
  const sel = e.target;
  if (sel.value !== '__new') {
    state.form.folder = sel.value;
    saveForm();
    return;
  }
  const name = prompt(t('studio.newProjectPrompt'));
  if (name && name.trim()) {
    try {
      const { folder } = await api('POST', '/api/media-folders', { name: name.trim() });
      state.folders = [...(state.folders || []), folder].sort((a, b) => a.name.localeCompare(b.name));
      state.form.folder = folder.id;
      saveForm();
      toast(t('studio.projectMade', { n: folder.name }), 'ok');
    } catch (err) {
      toast(errText(err), 'error');
    }
  }
  sel.innerHTML = projectOptions();
}

/** Pick references from the media library kept on this server. */
async function pickHeroes() {
  const { openHeroes, heroText, dropHero } = await import('./heroes.js');
  const has = (h) => h.refs.some((r) => state.refs.images.some((x) => x.ref === r));
  openHeroes({ api, esc, toast, errText, openModal, closeModal, lang: () => lang }, {
    picked: has,
    toggle: (h) => {
      const f = state.form;
      const list = state.refs.images;
      if (has(h)) {
        const at = list.map((r, i) => (h.refs.includes(r.ref) ? i + 1 : 0)).filter(Boolean);
        f.prompt = dropHero(f.prompt, at);
        state.refs.images = list.filter((r) => !h.refs.includes(r.ref));
      } else {
        const m = currentModel();
        if (framesOn()) { f.frames = false; toast(t('studio.heroFrames'), 'info', 7000); }
        const room = m.maxImages - list.length;
        if (room <= 0) return toast(t('studio.heroFull', { n: m.maxImages, h: h.name }), 'error');
        const refs = h.refs.slice(0, room);
        f.prompt = heroText(f.prompt, { ...h, refs }, list.length + 1);
        for (const ref of refs) list.push({ ref, preview: refPreview(ref), mime: 'image/png', role: h.kind });
      }
      saveRefs();
      normalizeForm();
      renderStudio();
    },
  });
}

/** «Продлить»: by the service itself where it can, else a new video from the last frame. */
async function openExtend(j) {
  let o;
  try {
    o = await api('GET', `/api/jobs/${j.id}/extend`);
  } catch (err) {
    return toast(errText(err), 'error');
  }
  let secs = 5;
  const n = o.native;
  const body = openModal(`<h2>${t('ext.title')}</h2>
    ${n ? `<div class="stack"><div><label class="label" for="extPrompt">${t('ext.what')}</label><textarea class="textarea" id="extPrompt" rows="4" maxlength="5000" placeholder="${t('ext.ph')}"></textarea></div>
      <div><div class="label">${t('ext.add')}</div><div class="chips">${n.seconds.map((s) => `<button type="button" class="chip ${s === secs ? 'active' : ''}" data-extsec="${s}">${s}</button>`).join('')}</div></div>
      <div class="dim small">${t('ext.hint', { a: n.from })}</div>
      <button type="button" class="btn btn-primary" data-extgo></button><div class="label">${t('ext.or')}</div></div>` : ''}
    <button type="button" class="btn ${n ? 'btn-ghost' : 'btn-primary'}" data-extframe>${ic('film')}${t('ext.frame')}</button>
    <p class="dim small">${t('ext.frameHint')}</p>`);
  const price = () => { if (n) $('[data-extgo]', body).textContent = t('ext.go', { p: `${PM() ? '≈ ' : ''}${sum(n.prices[secs])}` }); };
  price();
  body.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.extsec) {
      secs = Number(b.dataset.extsec);
      $$('[data-extsec]', body).forEach((x) => x.classList.toggle('active', x === b));
      return price();
    }
    if ('extframe' in b.dataset) {
      b.disabled = true;
      try {
        const file = await lastFrame(`/api/jobs/${j.id}/video`);
        const r = await api('POST', '/api/uploads', file, { raw: true, headers: { 'Content-Type': 'image/png', 'X-File-Name': encodeURIComponent('last-frame.png') } });
        closeModal();
        animatePhoto({ assetId: r.ref.slice(2), ratio: j.params?.ratio, first: true });
        if (state.route === 'studio') { renderStudio(); window.scrollTo({ top: 0, behavior: 'smooth' }); } // no hash change, no redraw
      } catch (err) {
        b.disabled = false;
        toast(err.status ? errText(err) : t('ext.frameFail'), 'error', 8000);
      }
      return;
    }
    if (!('extgo' in b.dataset)) return;
    const prompt = $('#extPrompt', body).value.trim();
    if (!prompt) { $('#extPrompt', body).focus(); return toast(t('ext.what'), 'error'); }
    b.disabled = true;
    const send = (extra = {}) => createPaid(`/api/jobs/${j.id}/extend`, { prompt, seconds: secs, ...extra });
    try {
      let r;
      try {
        r = await send();
      } catch (err) {
        if (err.code !== 'OVER_BUDGET' || !confirm(t('pm.overBudget', { spent: sum(state.config.monthSpent?.uzs || 0), budget: sum(state.config.monthlyBudget) }))) throw err;
        r = await send({ confirmOverBudget: true });
      }
      closeModal();
      setBalance(r.balance);
      state.jobs.unshift(r.job);
      state.shownJob = null;
      toast(r.job.status === 'failed' ? `${t('job.failed')}: ${r.job.error || ''}` : t('ext.started'), r.job.status === 'failed' ? 'error' : 'ok', 8000);
      if (PM()) api('GET', '/api/me').then(setWalletsFrom).catch(() => {});
      if (location.hash === '#/studio') renderStudio(); else location.hash = '#/studio';
      schedulePoll();
    } catch (err) {
      b.disabled = false;
      toast(errText(err), err.code === 'CANCELLED' ? 'info' : 'error');
    }
  });
}

/** The last picture of a video as a PNG file. */
async function lastFrame(src) {
  const v = document.createElement('video');
  v.muted = true;
  v.preload = 'auto';
  v.src = src;
  const on = (name) => new Promise((ok, no) => {
    const timer = setTimeout(() => no(new Error('timeout')), 20000);
    v.addEventListener(name, () => { clearTimeout(timer); ok(); }, { once: true });
    v.addEventListener('error', () => { clearTimeout(timer); no(new Error('video')); }, { once: true });
  });
  try {
    await on('loadeddata');
    const seeked = on('seeked');
    v.currentTime = Math.max(0, v.duration - 0.05);
    await seeked;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    return await new Promise((ok, no) => { c.toBlob((b) => (b ? ok(b) : no(new Error('frame'))), 'image/png'); });
  } finally {
    v.removeAttribute('src');
    v.load();
  }
}

async function pickFromLibrary() {
  const m = currentModel();
  if (!m) return;
  const slots = { image: 'images', video: 'videos', audio: 'audios' };
  const max = { images: m.maxImages, videos: m.maxVideos, audios: m.maxAudios };
  let assets;
  let folders = [];
  try {
    [{ assets }, { folders }] = await Promise.all([api('GET', '/api/assets'), api('GET', '/api/media-folders').catch(() => ({ folders: [] }))]);
  } catch (err) {
    return toast(errText(err), 'error');
  }
  if (framesOn()) Object.assign(max, { images: Math.min(2, max.images), videos: 0 });
  const usable = assets.filter((a) => max[slots[a.kind]] > 0);
  // Folders made on the canvas (projects): one chip each, the last one used is kept.
  state.folders = folders;
  let folder = projectId() || localStorage.getItem('vt_lib_folder') || '';
  if (folder && folder !== 'none' && !folders.some((f) => f.id === folder)) folder = '';
  const picked = () => new Set(Object.values(state.refs).flat().map((r) => r.ref));
  const body = openModal(`
    <h3 style="margin:0 0 6px">${t('studio.libraryTitle')}</h3>
    <div class="dim small" style="margin-bottom:14px">${t('studio.libraryHint')}</div>
    <div class="chips lib-folders" id="libFolders" style="margin-bottom:12px"></div>
    <div id="libGrid"></div>`, { wide: true });
  const draw = () => {
    const shown = usable.filter((a) => !folder || (folder === 'none' ? !a.folder : a.folder === folder));
    const chip = (v, label) => `<button type="button" class="chip ${folder === v ? 'active' : ''}" data-libfolder="${esc(v)}">${esc(label)}</button>`;
    $('#libFolders', body).innerHTML = folders.length
      ? chip('', t('studio.libAll')) + folders.map((f) => chip(f.id, f.name)).join('') + chip('none', t('studio.libNone'))
      : '';
    $('#libFolders', body).hidden = !folders.length;
    const on = picked();
    $('#libGrid', body).innerHTML = shown.length ? `<div class="lib-grid">${shown.map((a) => `
      <button type="button" class="lib-item ${on.has(a.ref) ? 'picked' : ''}" data-ref="${esc(a.ref)}" data-kind="${a.kind}" title="${esc(a.name || '')}">
        ${a.kind === 'image' ? `<img src="${esc(a.url)}" alt="" loading="lazy" />`
          : a.kind === 'video' ? (a.poster ? `<img src="${esc(a.poster)}" alt="" loading="lazy" />` : `<video src="${esc(a.url)}#t=0.1" muted preload="metadata"></video>`)
            : `<div class="ref-audio">${ic('music')}</div>`}
        <span>${esc((a.name || '').slice(0, 28))}</span>
      </button>`).join('')}</div>` : `<div class="empty">${t(folder ? 'studio.libFolderEmpty' : 'studio.libraryEmpty')}</div>`;
  };
  draw();
  body.addEventListener('click', (e) => {
    const lf = e.target.closest('[data-libfolder]');
    if (lf) {
      folder = lf.dataset.libfolder;
      localStorage.setItem('vt_lib_folder', folder);
      return draw();
    }
    const it = e.target.closest('[data-ref]');
    if (!it) return;
    const slot = slots[it.dataset.kind];
    if (state.refs[slot].length >= max[slot]) return toast(`max ${max[slot]}`, 'error');
    if (state.refs[slot].some((r) => r.ref === it.dataset.ref)) return;
    const a = assets.find((x) => x.ref === it.dataset.ref);
    state.refs[slot].push({ ref: it.dataset.ref, preview: refPreview(it.dataset.ref), size: a?.size, mime: a?.mime });
    it.classList.add('picked');
    renderStudio();
  });
}

// Ctrl+V on the studio page: a screenshot or copied files become references.
document.addEventListener('paste', (e) => {
  const files = [...(e.clipboardData?.files || [])];
  // Text copied from Word or Excel brings its own picture along: that is text.
  if (!files.length || state.route !== 'studio' || !$('#fileInput') || !$('#modal').hidden || e.clipboardData.getData('text/plain')) return;
  e.preventDefault();
  addFiles(files);
});

async function addFiles(files) {
  if (!state.user) return openAuth('login');
  const m = currentModel();
  for (const file of files) {
    const kind = file.type.startsWith('image/') ? 'images' : file.type.startsWith('video/') ? 'videos' : file.type.startsWith('audio/') ? 'audios' : null;
    const max = (framesOn() ? { images: Math.min(2, m.maxImages), videos: 0, audios: m.maxAudios } : { images: m.maxImages, videos: m.maxVideos, audios: m.maxAudios })[kind] || 0;
    if (!kind || state.refs[kind].length >= max) {
      toast(`${file.name}: ${kind ? `max ${max}` : 'format'}`, 'error');
      continue;
    }
    if (file.size > 30 * 1024 * 1024) {
      toast(`${file.name}: > 30 MB`, 'error');
      continue;
    }
    const ref = { preview: URL.createObjectURL(file), loading: true, size: file.size, mime: file.type };
    state.refs[kind].push(ref);
    renderStudio();
    api('POST', '/api/uploads', file, { raw: true, headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name.slice(0, 120)), ...(projectId() ? { 'X-Folder-Id': projectId() } : {}) } })
      .then((res) => { ref.ref = res.ref; ref.loading = false; })
      .catch((err) => {
        toast(`${file.name}: ${errText(err)}`, 'error');
        state.refs[kind] = state.refs[kind].filter((r) => r !== ref);
      })
      .finally(() => state.route === 'studio' && renderStudio());
  }
}

/** The button is off while a video is being sent and a moment after, whatever redraws the form. */
function setCreating(on) {
  state.creating = on;
  const btn = $('#createBtn');
  if (!btn) return;
  btn.disabled = on;
  btn.classList.toggle('busy', on);
}

/** What the description says against the chosen settings (public/promptCheck.js). */
function studioConflicts() {
  const m = currentModel();
  const f = state.form;
  if (!m) return [];
  // With auto on, any channel of the model may be taken: what one of them can do, can be chosen.
  const can = m.line && autoOn() ? lineOf(m).filter((x) => channelWorks(x) && fitsRefs(x)) : [m];
  const all = (key) => [...new Set([m, ...can].flatMap((x) => x[key]))];
  return promptConflicts(f.prompt, { ratio: f.ratio, ratios: all('ratios'), seconds: f.seconds, durations: all('durations'), resolution: f.resolution, resolutions: resolutionOptions(m).map((o) => o.resolution) });
}
function applyStudioFix(kind, value) {
  const f = state.form;
  if (kind === 'ratio') f.ratio = value;
  if (kind === 'seconds') f.seconds = Number(value);
  if (kind === 'resolution') {
    const o = resolutionOptions(currentModel()).find((x) => x.resolution === value);
    if (o) f.model = o.id;
    f.resolution = value;
  }
  normalizeForm();
}

const keptAsIs = new Set(); // «create as is» is asked once for the same text and settings
/**
 * Before a launch: the settings differ from the description. Resolves 'go' (nothing to ask, or as is),
 * 'fixed' (settings changed, stop so that the new price is seen) or 'stop'. `fix(kind, value)` changes
 * a setting; `samePrice` — a change of the ratio alone may be launched at once.
 */
function askConflicts(prompt, list, fix, samePrice = true) {
  const ask = list.filter((c) => c.ask);
  const key = JSON.stringify([prompt, ask]);
  if (!ask.length || keptAsIs.has(key)) return Promise.resolve('go');
  const fixes = ask.filter((c) => c.fix);
  const launch = samePrice && fixes.length === ask.length && fixes.every((c) => c.kind === 'ratio');
  return new Promise((resolve) => {
    let answered = false;
    const done = (v) => { if (!answered) { answered = true; resolve(v); } };
    const body = openModal(`<h2>${conflictText(lang, 'title')}</h2>
      ${ask.map((c) => `<p>${conflictLine(c, lang)}</p>`).join('')}
      <p class="muted">${conflictText(lang, 'note')}</p>
      <div class="row wrap" style="margin-top:18px;justify-content:flex-end">
        <button type="button" class="btn btn-ghost" data-answer="asis">${conflictText(lang, 'asis')}</button>
        <button type="button" class="btn btn-primary" data-answer="${fixes.length ? 'fix' : 'back'}">${conflictText(lang, !fixes.length ? 'back' : launch ? 'fixGo' : 'fix')}</button>
      </div>`);
    body.addEventListener('click', (e) => {
      const a = e.target.closest('[data-answer]')?.dataset.answer;
      if (!a) return;
      if (a === 'asis') keptAsIs.add(key);
      if (a === 'fix') for (const c of fixes) fix(c.kind, String(c.fix));
      done(a === 'asis' ? 'go' : a === 'back' ? 'stop' : launch ? 'go' : 'fixed');
      closeModal();
    });
    $('.btn-primary', body)?.focus();
    onModalClosed = () => done('stop');
  });
}

async function submitJob(e, confirmOverBudget = false) {
  e?.preventDefault();
  if (state.creating) return;
  const m = currentModel();
  const f = state.form;
  if (!f.prompt.trim()) {
    $('#prompt').focus();
    return toast(t('studio.promptHint'), 'error');
  }
  const all = [...state.refs.images, ...state.refs.videos, ...state.refs.audios];
  if (all.some((r) => r.loading)) return toast(t('common.loading'), 'info');
  const problem = refProblem();
  if (problem) return toast(problem, 'error', 8000);
  const before = f.ratio;
  const answer = await askConflicts(f.prompt, studioConflicts(), applyStudioFix);
  if (state.route !== 'studio') return;
  if (answer === 'fixed' || f.ratio !== before) renderStudio();
  if (answer !== 'go' || state.creating) return;
  // A fix may have moved the form to another channel of the model: start over with it.
  if (f.ratio !== before) return submitJob(null, confirmOverBudget);
  // Library files go as refs; 888API links (a recent video repeated) go as they are.
  const refs = {};
  const links = { images: [], videos: [], audios: [] };
  for (const k of Object.keys(links)) {
    const list = state.refs[k];
    if (list.length && list.every((r) => r.ref)) refs[k] = list.map((r) => r.ref);
    else if (list.every((r) => !r.ref && r.url)) links[k] = list.map((r) => r.url);
    else return toast(t('studio.refsMixed'), 'error', 8000);
  }
  setCreating(true);
  let pause = 0;
  try {
    const { job, balance } = await createPaid('/api/jobs', {
      model: m.id,
      prompt: f.prompt,
      seconds: f.seconds,
      ratio: f.ratio,
      resolution: f.resolution,
      ...(framesOn() ? { frames: true } : {}),
      ...(studioRoles() ? { roles: studioRoles() } : {}),
      ...(refVideoExtra(m) ? { refVideoSeconds: refVideoExtra(m) } : {}),
      ...(m.line && autoOn() ? { autoChannel: true } : {}),
      ...(projectId() ? { folderId: projectId() } : {}),
      ...links,
      refs,
      confirmOverBudget,
    });
    pause = 1500; // a second click of a double click
    state.shownJob = null; // show the new one
    if (!state.jobs.some((j) => j.id === job.id)) state.jobs.unshift(job);
    setBalance(balance);
    if (PM()) api('GET', '/api/me').then(setWalletsFrom).catch(() => {});
    if (job.status === 'failed') {
      toast(`${t('job.failed')}: ${job.error || ''}. ${refundedText(job)}`, 'error', 9000);
      await loadModels().catch(() => {}); // 888API may have just refused this model
    } else if (job.retryAt) toast(provText(t('studio.retryLater'), job.provider), 'info', 9000);
    else toast(t('studio.started'), 'ok');
    renderStudio();
    schedulePoll();
  } catch (err) {
    if (err.code === 'OVER_BUDGET') {
      const ok = confirm(t('pm.overBudget', { spent: sum(state.config.monthSpent?.uzs || 0), budget: sum(state.config.monthlyBudget) }));
      setCreating(false);
      if (ok) return submitJob(null, true);
      return;
    }
    toast(errText(err), err.code === 'CANCELLED' ? 'info' : 'error');
    if (err.code === 'MODEL_UNAVAILABLE') await loadModels().then(renderStudio).catch(() => {});
  } finally {
    if (pause) setTimeout(() => setCreating(false), pause);
    else setCreating(false);
  }
}

// ------------------------------------------------------------------ model picker
const pickerCtx = () => ({
  esc, sum, openModal, closeModal, ratingTag, lang: () => lang, providerNames: PROVIDER_NAMES,
  balance: (p) => { const w = walletOf(p); return p === '888' ? (w?.cny != null ? yuan(w.cny) : '') : walletAmount(p, w); },
  resRank: (r) => RES_RANK[String(r).toUpperCase()] ?? 0,
});

function openModelPicker() {
  const f = state.form;
  openPicker(pickerCtx(), {
    kind: 'video', models: state.models, currentId: f.model, auto: autoOn(), res: f.resolution, minRes: minRes(), seconds: Number(f.seconds) || 5,
    hasRefs: state.refs.images.length + state.refs.videos.length + state.refs.audios.length > 0,
    fits: fitsRefs,
    price: (m, r) => priceFor(m, Number(f.seconds) || 5, r),
    onMinRes: (r) => { f.minRes = r; normalizeForm(); renderStudio(); },
    onPick: ({ id, res, auto }) => {
      // A channel picked by hand stays: auto is off until it is switched back on.
      f.autoChannel = auto;
      f.gone = null;
      f.model = id;
      f.resolution = res;
      // A model's own defaults (888API specs) when it states them.
      const pm = currentModel();
      if (!auto && pm?.defaultDuration) f.seconds = pm.defaultDuration;
      if (!auto && pm?.defaultRatio) f.ratio = pm.defaultRatio;
      normalizeForm();
      renderStudio();
    },
  });
}

// ------------------------------------------------------------------ videos
let videosFilter = 'all';
let videosQuery = '';
const VIDEO_FILTERS = {
  all: () => true,
  done: (j) => j.status === 'completed',
  active: (j) => ['submitting', 'queued', 'in_progress', 'review'].includes(j.status),
  failed: (j) => j.status === 'failed',
};

/** «Мои видео»: the pages of the archive loaded so far; the server filters, searches and counts. */
const archive = { jobs: [], cursor: null, counts: null, loading: false, seq: 0 };
const VIDEOS_PAGE = 24;
let videosWatch = null;

const archiveUrl = (extra) => `/api/jobs?filter=${videosFilter}&q=${encodeURIComponent(videosQuery.trim())}${extra}`;
const inArchive = (j) => {
  const q = videosQuery.trim().toLowerCase();
  return (VIDEO_FILTERS[videosFilter] || VIDEO_FILTERS.all)(j) && (!q || `${j.prompt} ${j.model}`.toLowerCase().includes(q));
};

/** The next page, or the first one after the filter or the search changed. */
async function loadArchive(reset = false) {
  if (!reset && (archive.loading || !archive.cursor)) return;
  const seq = reset ? ++archive.seq : archive.seq;
  archive.loading = true;
  try {
    const r = await api('GET', archiveUrl(`&limit=${VIDEOS_PAGE}${reset ? '' : `&cursor=${archive.cursor}`}`));
    if (seq !== archive.seq) return; // an answer to an older search
    const have = new Set(reset ? [] : archive.jobs.map((j) => j.id));
    archive.jobs = [...(reset ? [] : archive.jobs), ...r.jobs.filter((j) => !have.has(j.id))];
    archive.cursor = r.nextCursor;
    if (r.counts) archive.counts = r.counts;
  } catch (err) {
    if (seq !== archive.seq) return;
    toast(errText(err), 'error');
    archive.failed = true;
  } finally {
    if (seq === archive.seq) archive.loading = false;
  }
  if (state.route !== 'videos') return;
  if (reset) drawVideos();
  else {
    updateJobCards();
    drawMore();
  }
}

/** Bring the statuses and new videos of the studio's list into the archive on the screen. */
function syncArchive() {
  const fresh = new Map(state.jobs.map((j) => [j.id, j]));
  const before = archive.jobs.map((j) => `${j.id}${j.status}`).join();
  archive.jobs = archive.jobs.map((j) => fresh.get(j.id) || j).filter(inArchive);
  const have = new Set(archive.jobs.map((j) => j.id));
  // Only those newer than what is loaded: older ones come with their own page.
  const oldest = archive.cursor ? archive.jobs.at(-1)?.createdAt ?? Infinity : 0;
  archive.jobs.push(...state.jobs.filter((j) => !have.has(j.id) && j.createdAt >= oldest && inArchive(j)));
  archive.jobs.sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1));
  if (before !== archive.jobs.map((j) => `${j.id}${j.status}`).join()) refreshCounts();
}

async function refreshCounts() {
  if (state.route !== 'videos') return;
  const seq = archive.seq;
  const r = await api('GET', archiveUrl('&limit=1')).catch(() => null);
  if (!r || seq !== archive.seq) return;
  archive.counts = r.counts;
  if ($('#videosChips')) $('#videosChips').innerHTML = videosChips();
}

function videosChips() {
  return Object.keys(VIDEO_FILTERS)
    .map((k) => {
      const n = archive.counts?.[k] ?? 0;
      return k === 'all' || n || k === videosFilter
        ? `<button class="chip ${k === videosFilter ? 'active' : ''}" data-vfilter="${k}" aria-pressed="${k === videosFilter}">${t(`videos.f.${k}`)} <span class="chip-n">${n}</span></button>`
        : '';
    })
    .join('');
}

/** The end of the list: the next page comes by itself; the button is for when it could not. */
function drawMore() {
  const el = $('#videosMore');
  if (!el) return;
  videosWatch?.disconnect();
  el.innerHTML = archive.cursor ? `<button class="btn btn-ghost" id="more">${t('videos.more')}</button>` : '';
  if (!archive.cursor) return;
  $('#more').addEventListener('click', () => { archive.failed = false; loadArchive(); });
  if (archive.failed) return;
  videosWatch = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && loadArchive(), { rootMargin: '600px' });
  videosWatch.observe(el);
}

function drawVideos() {
  if (!$('#videosList')) return;
  $('#videosChips').innerHTML = videosChips();
  $('#videosList').innerHTML = archive.jobs.length
    ? `<div class="jobs-grid" data-jobs-grid data-filtered="1">${archive.jobs.map(jobCard).join('')}</div>
       <div id="videosMore" style="text-align:center;margin-top:20px"></div>`
    : `<div class="empty"><div class="big">${ic('search')}</div><p class="muted">${t('videos.nothing')}</p></div>`;
  drawMore();
  watchCards();
}

function reloadVideos() {
  archive.failed = false;
  return loadArchive(true);
}

function renderVideos() {
  const app = $('#app');
  if (!state.user) return renderNeedLogin();
  if (!state.jobs.length) {
    app.innerHTML = `
      <div class="page-head"><div><h1>${t('videos.title')}</h1><p class="muted">${t('videos.subtitle')}</p></div></div>
      <div class="empty"><div class="big">${ic('video')}</div><h3>${t('videos.empty')}</h3><p class="muted">${t('videos.emptyText')}</p><a class="btn btn-primary" href="#/studio">${t('videos.toStudio')}</a></div>`;
    return;
  }
  app.innerHTML = `
    <div class="page-head"><div><h1>${t('videos.title')}</h1><p class="muted hide-m">${t('videos.subtitle')}</p></div>
      <a class="btn btn-primary" href="#/studio">${ic('sparkles')}${t('videos.new')}</a></div>
    <div class="list-tools">
      <div class="chips" id="videosChips" role="group"></div>
      <input class="input input-sm" id="videosSearch" type="search" placeholder="${t('videos.search')}" value="${esc(videosQuery)}" />
    </div>
    <div id="videosList"><div class="muted">${t('common.loading')}</div></div>`;
  reloadVideos();
  $('#videosChips').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-vfilter]');
    if (!b) return;
    videosFilter = b.dataset.vfilter;
    $('#videosChips').innerHTML = videosChips();
    reloadVideos();
  });
  let timer;
  $('#videosSearch').addEventListener('input', (ev) => {
    clearTimeout(timer);
    timer = setTimeout(() => { videosQuery = ev.target.value; reloadVideos(); }, 250);
  });
}

function renderNeedLogin() {
  // The sign-in form right on the page: no extra click before typing.
  $('#app').innerHTML = `<div class="auth-page">
    <div class="auth-card card">
      <h1 class="auth-title">${t('auth.welcome')}</h1>
      <p class="muted">${PM() ? t('pm.loginText') : t('auth.subtitle')}</p>
      ${authFormHtml()}
    </div>
  </div>`;
  wireAuth($('#app'), 'login');
}

// ------------------------------------------------------------------ wallet
async function renderWallet() {
  const app = $('#app');
  if (!state.user) return renderNeedLogin();
  app.innerHTML = `<div class="muted">${t('common.loading')}</div>`;
  let w;
  try {
    w = await api('GET', '/api/wallet');
  } catch (err) {
    app.innerHTML = `<div class="empty">${esc(errText(err))}</div>`;
    return;
  }
  setBalance(w.balance);
  const min = state.config?.minTopup || 0;
  const presets = [20000, 50000, 100000, 200000].filter((p) => p >= min);
  app.innerHTML = `
    <div class="page-head"><h1>${t('wallet.title')}</h1></div>
    <div class="wallet-grid">
      <div class="stack">
        <div class="card balance-card">
          <div class="muted">${t('wallet.balance')}</div>
          <div class="amount">${fmt(w.balance)} <span style="font-size:20px">${t('sum')}</span></div>
          <div class="muted small">${t('wallet.spent', { n: sum(w.spent) })}</div>
        </div>
        <form class="card" id="topupForm">
          <h2>${t('wallet.topup')}</h2>
          <div class="spacer"></div>
          <div class="field">
            <label class="label" for="tAmount">${t('wallet.amount')}</label>
            <input class="input" id="tAmount" name="amount" type="number" inputmode="numeric" min="${min}" step="1000" value="${presets[1] || presets[0] || min}" required />
            <div class="dim small" style="margin-top:4px">${t('wallet.min', { n: sum(min) })}</div>
          </div>
          <div class="presets" style="margin-top:10px">${presets.map((p) => `<button type="button" class="chip" data-preset="${p}">${fmt(p)}</button>`).join('')}</div>
          <div class="field">
            <label class="label" for="tMethod">${t('wallet.method')}</label>
            <select class="select" id="tMethod" name="method">
              ${['card', 'click', 'payme', 'cash', 'other'].map((m) => `<option value="${m}">${t(`method.${m}`)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label class="label" for="tNote">${t('wallet.comment')}</label>
            <input class="input" id="tNote" name="note" maxlength="300" />
          </div>
          <div class="spacer"></div>
          <div class="notice"><strong>${t('wallet.how')}</strong>\n${esc(state.config?.paymentInstructions || '')}</div>
          <div class="spacer"></div>
          <button class="btn btn-primary btn-lg btn-block" type="submit">${t('wallet.submit')}</button>
        </form>
      </div>
      <div class="stack">
        ${w.topups.length ? `
        <div class="card">
          <h3>${t('wallet.requests')}</h3>
          <div class="table-wrap"><table>
            <thead><tr><th>№</th><th>${t('col.date')}</th><th>${t('col.method')}</th><th class="num">${t('col.amount')}</th><th>${t('col.status')}</th></tr></thead>
            <tbody>${w.topups.map((r) => `<tr><td>${r.id}</td><td class="nowrap">${date(r.created_at)}</td><td>${t(`method.${r.method}`)}</td>
              <td class="num">${sum(r.amount)}</td><td><span class="pill ${r.status}">${t(`topup.${r.status}`)}</span>${r.admin_note ? `<div class="dim small">${esc(r.admin_note)}</div>` : ''}</td></tr>`).join('')}
            </tbody></table></div>
        </div>` : ''}
        <div class="card">
          <h3>${t('wallet.history')}</h3>
          ${w.transactions.length ? `<div class="table-wrap"><table>
            <thead><tr><th>${t('col.date')}</th><th>${t('col.type')}</th><th class="num">${t('col.amount')}</th><th class="num">${t('col.balance')}</th></tr></thead>
            <tbody>${w.transactions.map((x) => `<tr><td class="nowrap">${date(x.created_at)}</td>
              <td>${t(`tx.${x.type}`)}${x.note ? `<div class="dim small">${esc(x.note)}</div>` : ''}</td>
              <td class="num ${x.amount > 0 ? 'plus-amt' : 'minus-amt'}">${signed(x.amount)}</td>
              <td class="num dim">${fmt(x.balance_after)}</td></tr>`).join('')}</tbody></table></div>`
            : `<p class="muted">${t('wallet.noHistory')}</p>`}
        </div>
      </div>
    </div>`;
  $$('[data-preset]').forEach((b) => b.addEventListener('click', () => { $('#tAmount').value = b.dataset.preset; }));
  $('#topupForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('[type=submit]');
    btn.disabled = true;
    try {
      const { id } = await api('POST', '/api/topups', Object.fromEntries(new FormData(e.target)));
      toast(t('wallet.requestSent', { n: id }), 'ok', 7000);
      renderWallet();
    } catch (err) {
      toast(errText(err), 'error');
      btn.disabled = false;
    }
  });
}

// ------------------------------------------------------------------ prices
let pricesSort = 'rating';
const openPriceGroups = new Set();
function renderPrices() {
  const app = $('#app');
  if (PM() && !state.user) return renderNeedLogin();
  const cols = [5, 10, 15];
  let q = '';
  const score = (m) => (m.down ? -1 : m.rating?.score ?? -0.5);
  const sorts = {
    rating: (a, b) => score(b) - score(a) || priceFor(a, 5) - priceFor(b, 5),
    price: (a, b) => priceFor(a, a.durations[0]) / a.durations[0] - priceFor(b, b.durations[0]) / b.durations[0],
    family: (a, b) => a.family.localeCompare(b.family) || priceFor(a, 5) - priceFor(b, 5),
  };
  const draw = () => {
    const ql = q.toLowerCase();
    const list = state.models
      .filter((m) => !ql || m.id.toLowerCase().includes(ql) || modelName(m).toLowerCase().includes(ql) || m.family.toLowerCase().includes(ql))
      .filter((m) => m.resolutions.some(resOk)) // nothing below the chosen quality (720p+ by default)
      .sort(sorts[pricesSort] || sorts.rating);
    $$('[data-pminres]').forEach((b) => b.classList.toggle('active', b.dataset.pminres === minRes()));
    // Durations differ by model: a column shows the closest length within 2 s.
    const near = (m, c) => m.durations.reduce((best, x) => (Math.abs(x - c) < Math.abs(best - c) ? x : best), m.durations[0]);
    const priceAt = (m, d) => m.pricesByRes?.[okOnly(m.resolutions)[0]]?.[d] ?? m.prices[d];
    const cell = (m, c) => {
      const d = near(m, c);
      if (Math.abs(d - c) > 2) return '<span class="dim">—</span>';
      // Models priced by resolution show the price of the lowest allowed one.
      const r = okOnly(m.resolutions)[0];
      const costV = m.costsByRes?.[r]?.[d] ?? m.costs?.[d];
      const cost = m.costs ? `<div class="dim small">${costText({ value: costV, unit: m.costUnit === 'credits' ? 'credits' : 'cny' })}</div>` : '';
      return `${fmt(priceAt(m, d))}${d !== c ? ` <span class="dim small">· ${d}${t('common.sec')}</span>` : ''}${cost}`;
    };
    $$('[data-psort]').forEach((b) => b.classList.toggle('active', b.dataset.psort === pricesSort));
    // One row per model: the channels of one 888API model (a line, or one model per resolution) are
    // folded under it, with the lowest price; the row opens to show every channel.
    const groups = new Map();
    for (const m of list) {
      const key = m.lineName ? `L:${m.lineName}` : m.variants ? `V:${m.familyName}` : `M:${m.id}`;
      if (!groups.has(key)) groups.set(key, { key, name: m.lineName || m.familyName || modelName(m), list: [] });
      groups.get(key).list.push(m);
    }
    const refsOf = (ms) => {
      const mx = (k) => Math.max(...ms.map((m) => m[k] || 0));
      return [mx('maxImages') ? `<span class="ref-n">${ic('image')}${mx('maxImages')}</span>` : '', mx('maxVideos') ? `<span class="ref-n">${ic('video')}${mx('maxVideos')}</span>` : '', mx('maxAudios') ? `<span class="ref-n">${ic('music')}${mx('maxAudios')}</span>` : ''].filter(Boolean).join(' ') || '—';
    };
    const lenOf = (ms) => {
      const lo = Math.min(...ms.map((m) => m.durations[0]));
      const hi = Math.max(...ms.map((m) => m.durations[m.durations.length - 1]));
      return `${lo}${hi > lo ? `–${hi}` : ''} ${t('common.sec')}`;
    };
    const resOfGroup = (ms) => [...new Set(ms.flatMap((m) => m.resolutions))].filter(resOk).sort((x, y) => resRank(x) - resRank(y));
    // The lowest price for a column among the channels that work.
    const groupCell = (ms, c) => {
      const ok = ms.filter((m) => !m.down);
      const vals = (ok.length ? ok : ms).map((m) => {
        const d = near(m, c);
        return Math.abs(d - c) > 2 ? null : priceAt(m, d);
      }).filter((v) => v != null);
      if (!vals.length) return '<span class="dim">—</span>';
      return `<small class="dim">${t('models.from')}</small> ${fmt(Math.min(...vals))}`;
    };
    const channelRow = (m, sub) => `<tr class="${sub ? 'ch-row' : ''}">
        <td><div class="row">${sub ? '<span class="ch-indent"></span>' : familyBadge(m)}<div><div style="font-weight:600">${esc(sub ? m.id : modelName(m))}</div><div class="dim small">${sub ? '' : esc(m.family)}${!sub && channelName(m) ? ` · ${esc(m.id)}` : ''}${m.provider && m.provider !== '888' ? ` · ${t('models.via', { p: PROVIDER_NAMES[m.provider] })}` : ''}${m.perSecond ? `${sub ? '' : ' · '}${t('studio.perSec', { p: sum(priceFor(m, m.durations[0]) / m.durations[0]) })}` : ''}</div>
          <div class="tags" style="margin-top:4px">${ratingTag(m)}</div></div></div></td>
        <td>${esc(okOnly(m.resolutions).join('/'))}${m.pricesByRes ? `<div class="dim small">${t('prices.forRes', { r: esc(okOnly(m.resolutions)[0]) })}</div>` : ''}</td>
        <td class="nowrap">${lenOf([m])}</td>
        <td class="nowrap small">${refsOf([m])}</td>
        ${cols.map((c) => `<td class="num">${cell(m, c)}</td>`).join('')}
        <td><a class="btn btn-sm btn-ghost" href="#/studio" data-use="${esc(m.id)}">→</a></td>
      </tr>`;
    $('#ptable').innerHTML = [...groups.values()]
      .map((g) => {
        if (g.list.length === 1) return channelRow(g.list[0], false);
        const open = openPriceGroups.has(g.key);
        const best = [...g.list].sort((x, y) => score(y) - score(x))[0];
        const working = g.list.filter((m) => !m.down).length;
        return `<tr class="group-row ${open ? 'open' : ''}" data-group="${esc(g.key)}">
          <td><div class="row">${familyBadge(best)}<div><div style="font-weight:600">${esc(g.name)}</div>
            <div class="dim small">${best.family !== g.name ? `${esc(best.family)} · ` : ''}<button type="button" class="link-btn" data-group="${esc(g.key)}">${open ? '▾' : '▸'} ${t('prices.channels', { n: g.list.length })}</button>${working < g.list.length ? ` · ${t('prices.working', { n: working })}` : ''}</div>
            <div class="tags" style="margin-top:4px">${ratingTag(best)}</div></div></div></td>
          <td>${esc(resOfGroup(g.list).join('/'))}</td>
          <td class="nowrap">${lenOf(g.list)}</td>
          <td class="nowrap small">${refsOf(g.list)}</td>
          ${cols.map((c) => `<td class="num">${groupCell(g.list, c)}</td>`).join('')}
          <td>${g.key.startsWith('L:') ? `<a class="btn btn-sm btn-ghost" href="#/studio" data-useline="${esc(g.list[0].id)}" title="${esc(t('studio.auto'))}">${ic('zap')}→</a>` : `<a class="btn btn-sm btn-ghost" href="#/studio" data-use="${esc(best.id)}">→</a>`}</td>
        </tr>${open ? [...g.list].sort((x, y) => !!x.down - !!y.down || priceFor(x, 5) - priceFor(y, 5)).map((m) => channelRow(m, true)).join('') : ''}`;
      })
      .join('');
  };
  app.innerHTML = `
    <div class="page-head">
      <div><h1>${t('prices.title')}</h1><p class="muted">${t('prices.subtitle')}</p></div>
      <div class="exp-head-r">
        <div class="seg" role="group">${[['rating', t('models.sortRating')], ['price', t('models.sortPrice')], ['family', 'A–Z']].map(([k, l]) => `<button data-psort="${k}" class="${k === pricesSort ? 'active' : ''}">${l}</button>`).join('')}</div>
        <div class="seg" role="group" title="${t('models.minRes')}">${['all', '720P', '1080P'].map((r) => `<button data-pminres="${r}" class="${r === minRes() ? 'active' : ''}">${r === 'all' ? t('models.anyRes') : `${r}+`}</button>`).join('')}</div>
        <input class="input input-sm" id="psearch" type="search" placeholder="${t('prices.search')}" />
      </div>
    </div>
    <div class="card" style="padding:6px 8px"><div class="table-wrap"><table>
      <thead><tr><th>${t('prices.model')}</th><th>${t('prices.quality')}</th><th>${t('prices.length')}</th><th>${t('prices.refs')}</th>
        ${cols.map((c) => `<th class="num">${c} ${t('common.sec')}, ${t('sum')}</th>`).join('')}<th></th></tr></thead>
      <tbody id="ptable"></tbody></table></div></div>`;
  draw();
  $('#psearch').addEventListener('input', (e) => { q = e.target.value; draw(); });
  $$('[data-psort]').forEach((b) => b.addEventListener('click', () => { pricesSort = b.dataset.psort; draw(); }));
  $$('[data-pminres]').forEach((b) => b.addEventListener('click', () => { state.form.minRes = b.dataset.pminres; normalizeForm(); saveForm(); draw(); }));
  $('#ptable').addEventListener('click', (e) => {
    const use = e.target.closest('[data-use], [data-useline]');
    if (use) {
      // The bolt on a model row: auto channel; a channel row: that very channel.
      state.form.autoChannel = !!use.dataset.useline;
      state.form.gone = null;
      state.form.model = use.dataset.use || use.dataset.useline;
      normalizeForm();
      return;
    }
    const g = e.target.closest('[data-group]');
    if (g) {
      const k = g.dataset.group;
      if (openPriceGroups.has(k)) openPriceGroups.delete(k); else openPriceGroups.add(k);
      draw();
    }
  });
}

// ------------------------------------------------------------------ admin
let adminTab = 'overview';
async function renderAdmin() {
  const app = $('#app');
  if (!state.user?.isAdmin) return renderNeedLogin();
  let ov = {};
  if (!PM()) {
    try {
      ov = await api('GET', '/api/admin/overview');
    } catch (err) {
      app.innerHTML = `<div class="empty">${esc(errText(err))}</div>`;
      return;
    }
  }
  const tabs = PM()
    ? [['settings', 'Настройки'], ['keys', 'API-ключи'], ['security', 'Безопасность'], ['models', 'Модели'], ['jobs', 'Задачи']]
    : [
      ['overview', 'Обзор'],
      ['topups', 'Заявки', ov.pendingTopups],
      ['jobs', 'Задачи', ov.reviewJobs],
      ['users', 'Пользователи'],
      ['models', 'Модели'],
      ['settings', 'Настройки'],
      ['keys', 'API-ключи'],
      ['security', 'Безопасность'],
    ];
  if (!tabs.some(([k]) => k === adminTab)) adminTab = tabs[0][0];
  app.innerHTML = `
    <div class="page-head"><h1>${PM() ? 'Настройки' : 'Админ-панель'}</h1></div>
    <div class="tabs">${tabs.map(([k, label, badge]) => `<button data-tab="${k}" class="${adminTab === k ? 'active' : ''}">${label}${badge ? `<span class="badge">${badge}</span>` : ''}</button>`).join('')}</div>
    <div id="adminBody"></div>`;
  $$('[data-tab]').forEach((b) => b.addEventListener('click', () => { adminTab = b.dataset.tab; renderAdmin(); }));
  $('.tabs button.active')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  const body = $('#adminBody');
  const views = { overview: adminOverview, topups: adminTopups, jobs: adminJobs, users: adminUsers, models: adminModels, settings: adminSettings, keys: adminKeys, security: adminSecurity };
  await views[adminTab](body, ov);
}

function adminOverview(body, ov) {
  const w = ov.wallet;
  const margin = ov.revenueTotal - ov.costTotalCny * ov.rate.rate;
  body.innerHTML = `
    ${!ov.apiConfigured ? `<div class="notice warn" style="margin-bottom:16px">API_KEY не задан — генерация отключена. Добавьте ключ 888API в .env и перезапустите сервер.</div>` : ''}
    <div class="stats">
      <div class="stat"><div class="k">Баланс 888API</div><div class="v">${w?.error ? '<span class="small" style="color:var(--bad)">ошибка</span>' : w ? `¥ ${Number(w.available_balance ?? w.wallet_balance).toFixed(2)}` : '—'}</div>
        <div class="dim small">${w?.error ? esc(w.error) : w ? `≈ ${sum((w.available_balance ?? w.wallet_balance) * ov.rate.rate)}` : ''}</div></div>
      <div class="stat"><div class="k">Курс ¥ → сум</div><div class="v">${fmt(ov.rate.rate)}</div><div class="dim small">${ov.rate.source === 'cbu' ? `ЦБ РУз ${esc(ov.rate.cbuRateDate || '')}` : 'ручной'} · наценка ${ov.rate.markupPercent}%</div></div>
      <div class="stat"><div class="k">Пользователи</div><div class="v">${fmt(ov.users)}</div><div class="dim small">на балансах ${sum(ov.balancesTotal)}</div></div>
      <div class="stat"><div class="k">Задачи за 24ч</div><div class="v">${fmt(ov.jobs24h)}</div><div class="dim small">активных: ${ov.activeJobs} · на проверке: ${ov.reviewJobs}</div></div>
      <div class="stat"><div class="k">Выручка за 24ч</div><div class="v">${sum(ov.revenue24h)}</div><div class="dim small">себестоимость ¥ ${ov.cost24hCny.toFixed(2)}</div></div>
      <div class="stat"><div class="k">Выручка всего</div><div class="v">${sum(ov.revenueTotal)}</div><div class="dim small">маржа ≈ ${sum(margin)} (по текущему курсу)</div></div>
      <div class="stat"><div class="k">Пополнения всего</div><div class="v">${sum(ov.topupsTotal)}</div><div class="dim small">заявок ждут: ${ov.pendingTopups}</div></div>
    </div>`;
}

async function adminTopups(body) {
  const { topups } = await api('GET', '/api/admin/topups');
  body.innerHTML = topups.length
    ? `<div class="card" style="padding:6px 8px"><div class="table-wrap"><table>
      <thead><tr><th>№</th><th>Дата</th><th>Пользователь</th><th>Способ</th><th>Комментарий</th><th class="num">Сумма</th><th>Статус</th><th></th></tr></thead>
      <tbody>${topups.map((r) => `<tr>
        <td>${r.id}</td><td class="nowrap">${date(r.created_at)}</td><td>${esc(r.login)}<div class="dim small">${esc(r.name)}</div></td>
        <td>${t(`method.${r.method}`)}</td><td class="small">${esc(r.note)}${r.admin_note ? `<div class="dim">→ ${esc(r.admin_note)}</div>` : ''}</td>
        <td class="num">${sum(r.amount)}</td><td><span class="pill ${r.status}">${t(`topup.${r.status}`)}</span></td>
        <td class="nowrap">${r.status === 'pending' ? `<button class="btn btn-sm btn-ok" data-approve="${r.id}" data-amount="${r.amount}">Зачислить</button> <button class="btn btn-sm btn-danger" data-reject="${r.id}">Отклонить</button>` : ''}</td>
      </tr>`).join('')}</tbody></table></div></div>`
    : `<div class="empty">Заявок нет</div>`;
  body.onclick = async (e) => {
    const ap = e.target.closest('[data-approve]');
    const rj = e.target.closest('[data-reject]');
    try {
      if (ap) {
        const amount = prompt('Сумма к зачислению (сум):', ap.dataset.amount);
        if (amount === null) return;
        await api('POST', `/api/admin/topups/${ap.dataset.approve}/approve`, { amount: Number(amount) });
        toast('Зачислено', 'ok');
      } else if (rj) {
        const note = prompt('Причина отказа (увидит пользователь):', 'Оплата не найдена');
        if (note === null) return;
        await api('POST', `/api/admin/topups/${rj.dataset.reject}/reject`, { note });
        toast('Отклонено', 'ok');
      } else return;
      const me = await api('GET', '/api/me');
      setBalance(me.user.balance);
      renderAdmin();
    } catch (err) {
      toast(errText(err), 'error');
    }
  };
}

async function adminJobs(body) {
  const filter = body.dataset.filter || '';
  const { jobs } = await api('GET', `/api/admin/jobs${filter ? `?status=${filter}` : ''}`);
  body.innerHTML = `
    <div class="chips" style="margin-bottom:14px">${[['', 'Все'], ['review', 'На проверке'], ['queued', 'В очереди'], ['in_progress', 'Генерация'], ['completed', 'Готово'], ['failed', 'Ошибки']]
      .map(([k, l]) => `<button class="chip ${filter === k ? 'active' : ''}" data-jf="${k}">${l}</button>`).join('')}</div>
    ${jobs.length ? `<div class="card" style="padding:6px 8px"><div class="table-wrap"><table>
      <thead><tr><th>Дата</th><th>Пользователь</th><th>Модель</th><th>Описание</th><th>Статус</th><th class="num">Цена</th><th class="num">¥</th><th></th></tr></thead>
      <tbody>${jobs.map((j) => `<tr>
        <td class="nowrap">${date(j.createdAt)}</td><td>${esc(j.login)}</td>
        <td class="small">${{ image: ic('image'), text: ic('text'), audio: ic('mic') }[j.kind] || ''}${esc(j.model)}<div class="dim mono">${esc(j.taskId || '—')}</div></td>
        <td class="small" style="max-width:280px">${esc(j.prompt.slice(0, 120))}${j.error ? `<div style="color:var(--bad)">${esc(j.error.slice(0, 200))}</div>` : ''}</td>
        <td><span class="status ${j.status}">${t(`status.${j.status}`)}</span>${j.refunded ? '<div class="dim small">возврат</div>' : ''}</td>
        <td class="num">${fmt(j.costUzs)}</td><td class="num dim">${j.costCny.toFixed(2)}</td>
        <td class="nowrap">
          ${j.hasVideo ? `<a class="btn btn-sm btn-ghost" href="/api/jobs/${j.id}/video" target="_blank">▶</a>` : ''}
          ${j.assetId ? `<a class="btn btn-sm btn-ghost" href="/api/assets/${j.assetId}/file" target="_blank" aria-label="Открыть">${ic('image')}</a>` : ''}
          ${j.status === 'review' && j.kind === 'video' ? `<button class="btn btn-sm btn-ghost" data-resume="${j.id}" data-task="${esc(j.taskId || '')}">Продолжить</button>` : ''}
          ${!j.refunded && j.status !== 'completed' ? `<button class="btn btn-sm btn-danger" data-refund="${j.id}">Вернуть</button>` : ''}
        </td></tr>`).join('')}</tbody></table></div></div>` : '<div class="empty">Нет задач</div>'}`;
  body.onclick = async (e) => {
    const jf = e.target.closest('[data-jf]');
    if (jf) { body.dataset.filter = jf.dataset.jf; return adminJobs(body); }
    try {
      const rf = e.target.closest('[data-refund]');
      const rs = e.target.closest('[data-resume]');
      if (rf) {
        if (!confirm('Вернуть деньги пользователю и пометить задачу как ошибку?')) return;
        await api('POST', `/api/admin/jobs/${rf.dataset.refund}/refund`, {});
        toast('Возвращено', 'ok');
      } else if (rs) {
        const taskId = prompt('Номер задачи в 888API (из консоли 888api.xin → задачи):', rs.dataset.task);
        if (!taskId) return;
        await api('POST', `/api/admin/jobs/${rs.dataset.resume}/resume`, { taskId });
        toast('Опрос задачи возобновлён', 'ok');
      } else return;
      adminJobs(body);
    } catch (err) {
      toast(errText(err), 'error');
    }
  };
}

async function adminUsers(body) {
  const q = body.dataset.q || '';
  const { users } = await api('GET', `/api/admin/users?q=${encodeURIComponent(q)}`);
  body.innerHTML = `
    <input class="input" id="uq" placeholder="Поиск по телефону, e-mail или имени" value="${esc(q)}" style="max-width:360px;margin-bottom:14px" />
    <div class="card" style="padding:6px 8px"><div class="table-wrap"><table>
      <thead><tr><th>ID</th><th>Логин</th><th>Имя</th><th>Создан</th><th class="num">Видео</th><th class="num">Баланс</th><th></th></tr></thead>
      <tbody>${users.map((u) => `<tr style="${u.blocked ? 'opacity:.5' : ''}">
        <td>${u.id}</td><td>${esc(u.login)}${u.is_admin ? ' <span class="pill">admin</span>' : ''}${u.blocked ? ' <span class="pill rejected">заблокирован</span>' : ''}</td>
        <td>${esc(u.name)}</td><td class="nowrap">${date(u.created_at)}</td><td class="num">${u.jobs}</td><td class="num">${sum(u.balance)}</td>
        <td class="nowrap"><button class="btn btn-sm btn-ok" data-credit="${u.id}">± Баланс</button>
          ${u.is_admin ? '' : `<button class="btn btn-sm btn-ghost" data-block="${u.id}" data-blocked="${u.blocked}">${u.blocked ? 'Разблок.' : 'Блок'}</button>`}</td>
      </tr>`).join('')}</tbody></table></div></div>`;
  let timer;
  $('#uq').addEventListener('input', (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => { body.dataset.q = e.target.value; adminUsers(body).then(() => { const el = $('#uq'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); }); }, 300);
  });
  body.onclick = async (e) => {
    const cr = e.target.closest('[data-credit]');
    const bl = e.target.closest('[data-block]');
    try {
      if (cr) {
        const amount = prompt('Сумма в сумах (отрицательная — списание):', '50000');
        if (!amount) return;
        const note = prompt('Комментарий (увидит пользователь):', Number(amount) > 0 ? 'Пополнение' : 'Корректировка') ?? '';
        await api('POST', `/api/admin/users/${cr.dataset.credit}/balance`, { amount: Number(amount), note });
        toast('Готово', 'ok');
      } else if (bl) {
        await api('POST', `/api/admin/users/${bl.dataset.block}/block`, { blocked: bl.dataset.blocked !== '1' });
      } else return;
      const me = await api('GET', '/api/me');
      setBalance(me.user.balance);
      adminUsers(body);
    } catch (err) {
      toast(errText(err), 'error');
    }
  };
}

async function adminModels(body, ov, refresh = false) {
  const [{ models, rate, kieRate, brioiRate, groups, auto }, { settings }] = await Promise.all([
    api('GET', `/api/admin/models${refresh ? '?refresh=1' : ''}`),
    api('GET', '/api/admin/settings'),
  ]);
  const ago = (ts) => (ts ? new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '—');
  const skipped = [...(auto?.kie?.skipped || []).map((x) => `kie.ai: ${x}`), ...(auto?.brioi?.skipped || []).map((x) => `Brioi: ${x}`)];
  const autoCount = (auto?.kie?.auto || 0) + (auto?.brioi?.auto || 0);
  const groupRow = (g) => `<label class="mg-row ${g.on ? '' : 'off'}" data-name="${esc(`${g.name} ${g.family}`.toLowerCase())}">
      ${groupBadge(g.family)}
      <span class="mg-info"><b>${esc(g.name)}</b><small>${g.providers.map((p) => `<span class="prov-tag" data-p="${p}"><i class="pdot"></i>${esc(PROVIDER_NAMES[p])}</span>`).join('')}${g.from ? `<span>от ${sum(g.from)}${g.kind === 'video' ? '/сек' : ''}</span>` : ''}</small></span>
      <span class="switch"><input type="checkbox" data-group="${esc(g.id)}" ${g.on ? 'checked' : ''} aria-label="${esc(g.name)}" /><span></span></span></label>`;
  const groupBlock = (kind, title) => {
    const list = groups.filter((g) => g.kind === kind);
    return list.length ? `<div class="card mg-card"><div class="mg-head"><h3>${title}</h3><span class="muted small" data-count="${kind}"></span>
        <button type="button" class="btn btn-sm btn-ghost" data-all="${kind}">Включить все</button></div>
      <div class="mg-grid">${list.map(groupRow).join('')}</div></div>` : '';
  };
  body.innerHTML = `
    <div class="row wrap" style="justify-content:space-between;margin-bottom:14px">
      <p class="muted" style="margin:0;max-width:620px">Оставьте включёнными модели, которыми пользуетесь. Выключенная пропадает из выбора сразу у всех сервисов; готовые видео и фото остаются.</p>
      <button class="btn btn-sm btn-ghost" id="mref">${ic('refresh')}Обновить модели и цены</button>
    </div>
    <input class="input" id="mgq" type="search" placeholder="Поиск модели…" aria-label="Поиск модели" style="margin-bottom:14px" />
    ${groupBlock('video', 'Видео')}${groupBlock('image', 'Фото')}
    <p class="dim small">Цены и новые модели обновляются сами${kieOn() ? `; kie.ai: ${ago(auto?.kie?.pricesAt)}` : ''}${brioiOn() ? `; Brioi: ${ago(auto?.brioi?.pricesAt)}` : ''}.${autoCount ? ` Подключено автоматически: ${autoCount}.` : ''}</p>
    ${skipped.length ? `<details class="dim small" style="margin-bottom:14px"><summary>Не подключены автоматически: ${skipped.length}</summary><p>Цену или формат запроса не удалось прочитать однозначно, поэтому в выборе этих моделей нет: ${esc(skipped.join(', '))}.</p></details>` : ''}
    <details class="mg-table"><summary>Каналы и себестоимость по отдельности · ${models.length}</summary>
    <p class="muted small">Курс ${fmt(rate.rate)} сум/¥, наценка ${rate.markupPercent}%. Рекомендуемые (★) показываются первыми.</p>
    <div class="card" style="padding:6px 8px"><div class="table-wrap"><table>
      <thead><tr><th>Показ</th><th>★</th><th>Модель</th><th>Тариф</th><th class="num">Пример</th><th class="num">Себест.</th><th class="num">Цена</th><th class="num">Маржа</th><th>Статистика</th></tr></thead>
      <tbody>${models.sort((a, b) => a.family.localeCompare(b.family) || a.samplePriceUzs - b.samplePriceUzs).map((m) => {
        const kieM = m.provider === 'kie';
        const brioiM = m.provider === 'brioi';
        const cost = kieM ? (m.sampleCostCredits || 0) * (kieRate?.rate || 0) : m.sampleCostCny * (brioiM ? brioiRate?.rate || rate.rate : rate.rate);
        return `<tr>
        <td><label class="switch"><input type="checkbox" data-show="${esc(m.id)}" ${m.hidden ? '' : 'checked'} /><span></span></label></td>
        <td><label class="switch"><input type="checkbox" data-feat="${esc(m.id)}" ${settings.featuredModels.includes(m.id) ? 'checked' : ''} /><span></span></label></td>
        <td style="max-width:360px"><div style="font-weight:600">${esc(modelName(m))}${kieM || brioiM ? ` <span class="tag-s via">${PROVIDER_NAMES[m.provider]}</span>` : ''} <button class="icon-btn" style="display:inline-grid;padding:2px" title="Описание для пользователей" data-desc="${esc(m.id)}" data-text="${esc(m.description)}">✎</button></div>
          <div class="dim small">${esc(m.family)} · ${esc(m.resolutions.join('/'))} · ${m.durations[0]}–${m.durations[m.durations.length - 1]}с</div>
          ${m.description ? `<div class="small">${esc(m.description)}</div>` : ''}
          ${m.sourceDescription ? `<details class="dim small"><summary>Описание ${kieM ? 'kie.ai' : '888API'}</summary>${esc(m.sourceDescription)}</details>` : ''}</td>
        <td class="small nowrap">${kieM ? `${credits(m.sampleCostCredits)}` : brioiM ? `≈ ¥${m.sampleCostCny}` : `¥${m.priceCny} ${m.perSecond ? '/ сек' : '/ ролик'}`}</td>
        <td class="num">${m.sampleSeconds}с</td>
        <td class="num dim">${fmt(cost)}</td>
        <td class="num">${fmt(m.samplePriceUzs)}</td>
        <td class="num" style="color:var(--ok)">${fmt(m.samplePriceUzs - cost)}</td>
        <td class="small">${m.stats ? `${esc(m.stats.status)} · ${m.stats.successRate ?? '—'}%` : '—'}</td>
      </tr>`;
      }).join('')}</tbody></table></div></div></details>`;
  const paintCounts = () => $$('[data-count]', body).forEach((x) => {
    const list = groups.filter((g) => g.kind === x.dataset.count);
    const on = list.filter((g) => g.on).length;
    x.textContent = `включено ${on} из ${list.length}`;
    $(`[data-all="${x.dataset.count}"]`, body).hidden = on === list.length;
  });
  paintCounts();
  // Switch models on or off; a refusal puts the switches back.
  const setGroups = async (ids, on) => {
    const paint = (v) => { for (const g of groups) if (ids.includes(g.id)) { g.on = v; const x = $(`[data-group="${CSS.escape(g.id)}"]`, body); x.checked = v; x.closest('.mg-row').classList.toggle('off', !v); } paintCounts(); };
    const kind = ids[0]?.split(':')[0];
    if (!on && !groups.some((g) => g.kind === kind && g.on && !ids.includes(g.id))) { paint(true); return toast('Оставьте включённой хотя бы одну модель', 'error'); }
    paint(on);
    try {
      await api('PUT', '/api/admin/settings', { modelGroups: ids.map((id) => ({ id, on })) });
      await loadModels();
    } catch (err) {
      paint(!on);
      toast(errText(err), 'error');
    }
  };
  $$('[data-all]', body).forEach((b) => b.addEventListener('click', () => setGroups(groups.filter((g) => g.kind === b.dataset.all && !g.on).map((g) => g.id), true)));
  $('#mgq').addEventListener('input', (e) => {
    const words = e.target.value.toLowerCase().split(/\s+/).filter(Boolean);
    $$('.mg-row', body).forEach((r) => { r.hidden = !words.every((w) => r.dataset.name.includes(w)); });
  });
  $('#mref').addEventListener('click', async (e) => { e.currentTarget.disabled = true; await adminModels(body, ov, true).catch((err) => toast(errText(err), 'error')); loadModels().catch(() => {}); });
  body.onclick = async (e) => {
    const d = e.target.closest('[data-desc]');
    if (!d) return;
    const text = prompt(`Описание модели ${d.dataset.desc} для пользователей (пусто — убрать):`, d.dataset.text);
    if (text === null) return;
    try {
      await api('PUT', '/api/admin/settings', { modelDescription: { id: d.dataset.desc, text } });
      await loadModels();
      adminModels(body, ov);
    } catch (err) {
      toast(errText(err), 'error');
    }
  };
  body.onchange = async (e) => {
    const grp = e.target.closest('[data-group]');
    if (grp) return setGroups([grp.dataset.group], grp.checked);
    const show = e.target.closest('[data-show]');
    const feat = e.target.closest('[data-feat]');
    if (!show && !feat) return;
    const hidden = $$('[data-show]', body).filter((x) => !x.checked).map((x) => x.dataset.show);
    const featured = $$('[data-feat]', body).filter((x) => x.checked).map((x) => x.dataset.feat);
    try {
      await api('PUT', '/api/admin/settings', { hiddenModels: hidden, featuredModels: featured });
      await loadModels();
      toast('Сохранено', 'ok', 1500);
    } catch (err) {
      toast(errText(err), 'error');
    }
  };
}

async function adminSettings(body) {
  const { settings: s, rate, kieRate: kr, kieEnabled, brioiRate: br, brioiEnabled } = await api('GET', '/api/admin/settings');
  const brioiBlock = brioiEnabled && br ? `
      <h3 style="margin-top:22px">Brioi</h3>
      <div class="spacer"></div>
      <div class="form-grid">
        <div class="field"><label class="label">Курс юаня Brioi</label>
          <div class="dim small" style="margin-top:4px">Сейчас ${fmt(br.rate)} сум/¥ (${t(`brioi.rate.${br.source}`)}). Пополнения Brioi вносятся в «Расходы» → Brioi.</div></div>
        <div class="field"><label class="label">Предупреждать, когда на Brioi меньше, ¥</label><input class="input" name="lowBalanceBrioi" type="number" step="1" min="0" value="${s.lowBalanceBrioi}" /></div>
      </div>` : '';
  const kieBlock = kieEnabled && kr ? `
      <h3 style="margin-top:22px">kie.ai</h3>
      <div class="spacer"></div>
      <div class="form-grid">
        <div class="field"><label class="label">Курс кредита kie.ai для расчёта в сумах</label>
          <select class="select" name="kieRateSource">
            <option value="funding" ${s.kieRateSource === 'funding' ? 'selected' : ''}>По моим пополнениям kie.ai</option>
            <option value="cbu" ${s.kieRateSource === 'cbu' ? 'selected' : ''}>Доллар ЦБ × $0.005 (авто)</option>
            <option value="manual" ${s.kieRateSource === 'manual' ? 'selected' : ''}>Доллар вручную × $0.005</option></select>
          <div class="dim small" style="margin-top:4px">Сейчас ${kr.rate.toFixed(1)} сум за кредит (${t(`kie.rate.${kr.source}`)}).
            Пополнения: ${kr.fundingRate ? kr.fundingRate.toFixed(1) : 'нет'} · ЦБ $: ${kr.cbuUsd ? `${kr.cbuUsd} (${esc(kr.cbuUsdDate || '')})` : 'недоступен'}</div></div>
        <div class="field"><label class="label">Ручной (и запасной) курс доллара, сум за $</label><input class="input" name="manualUsdRate" type="number" step="1" min="1" value="${s.manualUsdRate}" /></div>
        <div class="field"><label class="label">Предупреждать, когда на kie.ai меньше, кредитов</label><input class="input" name="lowBalanceKie" type="number" step="10" min="0" value="${s.lowBalanceKie}" /></div>
      </div>` : '';
  const rateNote = `<div class="dim small" style="margin-top:4px">Сейчас ${fmt(rate.rate)} сум/¥ (${t(`exp.rate.${rate.source}`)}).
    Alipay: ${rate.fundingRate ? fmt(rate.fundingRate) : 'нет пополнений'} · ЦБ: ${rate.cbuRate ? `${rate.cbuRate} (${esc(rate.cbuRateDate || '')})` : 'недоступен'}</div>`;
  const rateSelect = `<select class="select" name="rateSource">
      ${PM() ? `<option value="funding" ${s.rateSource === 'funding' ? 'selected' : ''}>По моим пополнениям Alipay</option>` : ''}
      <option value="cbu" ${s.rateSource === 'cbu' ? 'selected' : ''}>ЦБ Узбекистана (авто)</option>
      <option value="manual" ${s.rateSource === 'manual' ? 'selected' : ''}>Вручную</option></select>`;
  body.innerHTML = PM()
    ? `
    <form class="card" id="setForm">
      <div class="set-groups">
        <section class="set-group"><h3>${ic('exchange')}Курс</h3>
          <div class="field"><label class="label">Курс юаня для расчёта в сумах</label>${rateSelect}${rateNote}</div>
          <div class="field"><label class="label">Ручной (и запасной) курс, сум за ¥</label><input class="input" name="manualRate" type="number" step="0.01" value="${s.manualRate}" /></div>
          <div class="field"><label class="label">Округлять цены до, сум</label><input class="input" name="roundTo" type="number" step="1" min="1" value="${s.roundTo}" /></div>
        </section>
        <section class="set-group"><h3>${ic('wallet')}Бюджет</h3>
          <div class="field"><label class="label">Бюджет на месяц, сум</label><input class="input" name="monthlyBudget" type="number" step="10000" min="0" value="${s.monthlyBudget}" />
            <div class="dim small" style="margin-top:4px">0 — без лимита. При превышении приложение спросит подтверждение</div></div>
          <div class="field"><label class="label">Предупреждать, когда на 888API меньше, ¥</label><input class="input" name="lowBalanceCny" type="number" step="1" min="0" value="${s.lowBalanceCny}" /></div>
        </section>
        <section class="set-group"><h3>${ic('zap')}Каналы 888API</h3>
          <div class="field"><label class="label">Если задача не удалась</label>
            <select class="select" name="autoFailover">
              <option value="on" ${s.autoFailover !== false ? 'selected' : ''}>Повторить на другом канале</option>
              <option value="off" ${s.autoFailover === false ? 'selected' : ''}>Показать ошибку</option>
            </select>
            <div class="dim small" style="margin-top:4px">До 2 повторов на другом канале той же модели; не при отказе модерации. Неудачная задача 888API денег не стоит</div></div>
        </section>
      </div>
      ${kieBlock}
      ${brioiBlock}
      <div class="row" style="margin-top:16px;flex-wrap:wrap"><button class="btn btn-primary" type="submit">Сохранить</button>
        <button class="btn btn-ghost" type="button" id="rateRefresh">↻ Обновить курс ЦБ</button></div>
    </form>`
    : `
    <form class="card" id="setForm">
      <div class="form-grid">
        <div class="field"><label class="label">Наценка, %</label><input class="input" name="markupPercent" type="number" step="1" value="${s.markupPercent}" /></div>
        <div class="field"><label class="label">Источник курса ¥ → сум</label>${rateSelect}${rateNote}</div>
        <div class="field"><label class="label">Ручной курс (и запасной), сум за ¥</label><input class="input" name="manualRate" type="number" step="0.01" value="${s.manualRate}" /></div>
        <div class="field"><label class="label">Округлять цены до, сум</label><input class="input" name="roundTo" type="number" step="1" value="${s.roundTo}" /></div>
        <div class="field"><label class="label">Мин. пополнение, сум</label><input class="input" name="minTopup" type="number" step="1000" value="${s.minTopup}" /></div>
        <div class="field"><label class="label">Бонус за регистрацию, сум</label><input class="input" name="welcomeBonus" type="number" step="1000" value="${s.welcomeBonus}" /></div>
        <div class="field"><label class="label">Если задача 888API не удалась</label>
          <select class="select" name="autoFailover">
            <option value="on" ${s.autoFailover !== false ? 'selected' : ''}>Повторить на другом канале</option>
            <option value="off" ${s.autoFailover === false ? 'selected' : ''}>Показать ошибку</option>
          </select>
          <div class="dim small" style="margin-top:4px">До 2 повторов; не при отказе модерации. Неудачная задача 888API денег не стоит</div></div>
      </div>
      <div class="field" style="margin-top:14px"><label class="label">Инструкция по оплате (видят пользователи)</label>
        <textarea class="textarea" name="paymentInstructions" style="min-height:90px">${esc(s.paymentInstructions)}</textarea></div>
      <div class="row" style="margin-top:16px;flex-wrap:wrap"><button class="btn btn-primary" type="submit">Сохранить</button>
        <button class="btn btn-ghost" type="button" id="rateRefresh">↻ Обновить курс ЦБ</button></div>
    </form>`;
  const save = async (extra = {}) => {
    const fd = Object.fromEntries(new FormData($('#setForm')));
    await api('PUT', '/api/admin/settings', { ...fd, ...extra });
    await Promise.all([loadModels(), loadConfig()]);
    toast('Сохранено', 'ok');
    adminSettings(body);
  };
  $('#setForm').addEventListener('submit', (e) => { e.preventDefault(); save().catch((err) => toast(errText(err), 'error')); });
  const form = $('#setForm');
  aboutCard(form).catch(() => {}).then(() => form.isConnected && storageCard(form)).catch(() => {});
  $('#rateRefresh').addEventListener('click', () => save({ refreshRate: true }).catch((err) => toast(errText(err), 'error')));
}

// Settings → About: version, author and contacts (about.json), license, what's new.
async function aboutCard(after) {
  const a = await api('GET', '/api/about');
  const row = (k, v) => (v ? `<div class="about-k">${k}</div><div>${v}</div>` : '');
  const link = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>`;
  const date = (d) => new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  const contacts = [
    a.telegram && link(`https://t.me/${a.telegram}`, `Telegram @${a.telegram}`),
    a.email && link(`mailto:${a.email}`, a.email),
    a.phone && link(`tel:${a.phone.replace(/[^\d+]/g, '')}`, a.phone),
    a.website && link(a.website, a.website.replace(/^https?:\/\//, '').replace(/\/$/, '')),
  ].filter(Boolean).join(' · ');
  after.insertAdjacentHTML('afterend', `
    <section class="card about" style="margin-top:16px">
      <div class="row" style="justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px">
        <h3 style="margin:0">О программе</h3>
        <span class="dim small">${esc(a.name)} ${esc(a.version)}${a.released ? ` · ${esc(date(a.released))}` : ''}</span>
      </div>
      <div class="about-grid">
        ${row('Автор', esc(a.author))}
        ${row('Связь', contacts)}
        ${row('Поддержка', esc(a.support))}
        ${row('Лицензия выдана', esc(a.licensee))}
        ${row('Лицензия', esc(a.license))}
        ${row('Режим', esc(a.mode))}
        ${row('Система', `Node.js ${esc(a.node)} · ${esc(a.platform)}`)}
        ${row('Запущено', esc(new Date(a.startedAt).toLocaleString('ru-RU')))}
      </div>
      ${updatesBlock(a)}
      ${a.changes?.length ? `<details style="margin-top:10px"><summary class="small">Что нового в версии ${esc(a.version)}</summary>
        <ul class="small" style="margin:8px 0 0;padding-left:18px">${a.changes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></details>` : ''}
    </section>`);
  $('#checkUpdates')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    e.target.textContent = 'Проверяю…';
    try {
      await api('POST', '/api/about/check');
      await loadConfig();
      $('section.about')?.remove();
      await aboutCard(after);
    } catch (err) { toast(errText(err), 'error'); e.target.disabled = false; }
  });
}

// The «Обновления» part of the About card: a newer version with its notes, or when it last checked.
function updatesBlock(a) {
  const u = a.updates || {};
  const how = `Закройте окно ArtStudio, скачайте архив новой версии и запустите <b>Update.bat</b> (Windows) или <b>update.command</b> (macOS) из папки программы — он сам найдёт архив рядом с программой или в «Загрузках». Настройки и видео сохранятся, прежние файлы — в папке <code>backup</code>.`;
  if (u.available) {
    const v = u.available;
    const where = v.download || a.channel;
    return `<div class="about-update is-new">
      <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
        <b>Доступна версия ${esc(v.version)}${v.released ? ` от ${esc(new Date(v.released).toLocaleDateString('ru-RU'))}` : ''}</b>
        ${where ? `<a class="btn btn-primary btn-sm" href="${esc(where)}" target="_blank" rel="noopener">Скачать</a>` : ''}
      </div>
      ${v.notes.length ? `<ul class="small">${v.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      <div class="dim small">${how}</div>
    </div>`;
  }
  if (!u.enabled) {
    return a.channel ? `<div class="about-update dim small">Новые версии: <a href="${esc(a.channel)}" target="_blank" rel="noopener">${esc(a.channel.replace(/^https?:\/\//, ''))}</a>. ${how}</div>` : '';
  }
  const when = u.checkedAt ? new Date(u.checkedAt).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' }) : '';
  return `<div class="about-update small row" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
    <span class="dim">${u.error ? `Не удалось проверить обновления: ${esc(u.error)}` : when ? `Установлена последняя версия · проверено ${esc(when)}` : 'Обновления проверяются дважды в день'}</span>
    <button class="btn btn-ghost btn-sm" type="button" id="checkUpdates">Проверить сейчас</button>
  </div>`;
}

// ------------------------------------------------------------------ API keys of the providers

const KEY_ABOUT = {
  '888': 'Видео Seedance, Wan, Kling и др., картинки GPT Image / Gemini, помощь с текстом. Баланс в юанях (Alipay).',
  kie: 'Gemini Omni, Kling 4.0, Nano Banana. Баланс в кредитах.',
  brioi: 'Seedance 2.5, Kling 4.0, Gemini Omni, Wan 3.0, MiniMax H3, Grok и др., картинки Nano Banana / Seedream / GPT Image. Баланс в юанях.',
};

/** Status line of a key check: working with the balance, or what is wrong. */
function keyStatusHtml(st) {
  if (!st) return '<span class="dim">не проверен</span>';
  if (st.checking) return '<span class="dim"><span class="spinner spinner-sm"></span>проверяем…</span>';
  if (st.ok) {
    const b = st.balance;
    const money = b ? (b.credits != null ? credits(b.credits) : yuan(b.cny)) : '';
    return `<span class="key-ok">● работает</span>${money ? ` · баланс <strong>${money}</strong>` : ''}`;
  }
  return `<span class="key-bad">● ${esc(st.message || 'не работает')}</span>`;
}

async function adminKeys(body) {
  const { keys } = await api('GET', '/api/admin/keys');
  // 888API is the main service and always shown; the others only once their key is set (else folded away).
  const keyShown = (k) => k.id === '888' || k.set;
  const status = {};
  const card = (k) => `
    <section class="card key-card" data-key="${k.id}">
      <div class="key-head">
        <div><h3>${esc(k.name)}</h3><div class="dim small">${esc(KEY_ABOUT[k.id] || '')}</div></div>
        <a class="btn btn-sm btn-ghost" href="${esc(k.site)}" target="_blank" rel="noopener">Получить ключ ↗</a>
      </div>
      <div class="key-now">
        ${k.set
          ? `<code class="key-mask">${esc(k.masked)}</code><span class="pill">${k.source === 'settings' ? 'задан здесь' : `из .env (${esc(k.envName)})`}</span>`
          : '<span class="muted">Ключ не задан — модели этого сервиса выключены</span>'}
        <span class="key-status" data-status>${k.set ? keyStatusHtml({ checking: true }) : ''}</span>
      </div>
      <form class="key-form" data-form autocomplete="off">
        <input class="input" name="key" type="password" autocomplete="new-password" spellcheck="false" placeholder="${k.set ? 'Новый ключ, чтобы заменить' : 'Вставьте API-ключ'}" aria-label="API-ключ ${esc(k.name)}" />
        <button class="btn btn-primary" type="submit">${k.set ? 'Заменить' : 'Сохранить'}</button>
        <button class="btn btn-ghost" type="button" data-check>Проверить</button>
        ${k.source === 'settings' ? `<button class="btn btn-ghost" type="button" data-remove title="${k.envSet ? 'Вернуться к ключу из .env' : 'Выключить сервис'}">Удалить</button>` : ''}
      </form>
    </section>`;
  body.innerHTML = `
    <p class="muted small" style="margin:0 0 14px">Ключи хранятся только на этом сервере и не показываются целиком. Новый ключ сначала проверяется у сервиса:
      если сервис его не принимает, он не сохраняется. Ключ, заданный здесь, важнее ключа из .env.</p>
    <div class="key-list">${keys.filter(keyShown).map(card).join('')}</div>
    ${keys.some((k) => !keyShown(k)) ? `
    <details class="card key-more">
      <summary><strong>+ ${lang === 'uz' ? 'Boshqa servisni ulash' : 'Подключить другой сервис'}</strong>
        <span class="dim small">${keys.filter((k) => !keyShown(k)).map((k) => esc(k.name)).join(' · ')} — ${lang === 'uz' ? 'ixtiyoriy, asosiysi 888API' : 'необязательно, основной — 888API'}</span></summary>
      <div class="key-list" style="margin-top:12px">${keys.filter((k) => !keyShown(k)).map(card).join('')}</div>
    </details>` : ''}
    <section class="card key-card" id="textAi" style="margin-top:14px"></section>`;
  textAiCard($('#textAi', body)).catch((err) => { $('#textAi', body).innerHTML = `<span class="key-bad">${esc(errText(err))}</span>`; });

  const paint = (id) => {
    const el = $(`[data-key="${id}"] [data-status]`, body);
    if (el) el.innerHTML = keyStatusHtml(status[id]);
  };
  const check = async (id, key) => {
    status[id] = { checking: true };
    paint(id);
    try {
      status[id] = (await api('POST', `/api/admin/keys/${id}/check`, key ? { key } : {})).status;
    } catch (err) {
      status[id] = { ok: false, message: errText(err) };
    }
    paint(id);
    return status[id];
  };
  // Check every saved key at once.
  keys.filter((k) => k.set).forEach((k) => check(k.id));

  for (const k of keys) {
    const box = $(`[data-key="${k.id}"]`, body);
    const form = $('[data-form]', box);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const key = form.key.value.trim();
      if (!key) return form.key.focus();
      const btn = $('button[type=submit]', form);
      btn.disabled = true;
      try {
        const r = await api('PUT', `/api/admin/keys/${k.id}`, { key });
        toast(r.status?.ok ? `${k.name}: ключ сохранён и работает` : `${k.name}: ключ сохранён, но проверить не удалось — ${r.status?.message || ''}`, r.status?.ok ? 'ok' : 'error');
        await Promise.all([loadConfig(), loadModels()]);
        adminKeys(body);
      } catch (err) {
        toast(errText(err), 'error');
        btn.disabled = false;
      }
    });
    $('[data-check]', box).addEventListener('click', () => check(k.id, form.key.value.trim() || undefined));
    $('[data-remove]', box)?.addEventListener('click', async () => {
      if (!confirm(k.envSet ? `Удалить ключ ${k.name}, заданный здесь? Будет использоваться ключ из .env.` : `Удалить ключ ${k.name}? Модели ${k.name} выключатся.`)) return;
      try {
        await api('DELETE', `/api/admin/keys/${k.id}`);
        await Promise.all([loadConfig(), loadModels()]);
        adminKeys(body);
      } catch (err) {
        toast(errText(err), 'error');
      }
    });
  }
}

/** «ИИ для „Улучшить“»: a model of 888API, or the owner's own key of another service. */
async function textAiCard(box, st, view, note = '') {
  st ||= await api('GET', '/api/admin/text-ai');
  view ||= st.provider;
  const own = st.own.find((o) => o.id === view);
  let models = own ? [] : st.models888;
  if (own?.set) {
    box.setAttribute('aria-busy', 'true');
    try {
      ({ models } = await api('GET', `/api/admin/text-ai/${view}/models`));
    } catch (err) {
      note ||= errText(err);
    }
    box.removeAttribute('aria-busy');
  }
  if (!box.isConnected) return;
  const active = st.provider === view;
  const price = (m) => (m.inputPerM ? ` · ¥${+m.inputPerM.toFixed(2)} / ¥${+m.outputPerM.toFixed(2)} за 1 млн токенов` : '');
  // A saved model stays in the list even if the service no longer names it.
  const list = active && st.model && !models.some((m) => m.id === st.model) ? [{ id: st.model }, ...models] : models;
  const nameNow = st.provider === '888' ? '888API' : st.own.find((o) => o.id === st.provider).name;
  box.innerHTML = `
    <div><h3 style="margin:0 0 4px">ИИ для «Улучшить»</h3>
      <div class="dim small">Пишет промпты в студии и на холсте и смотрит на референсы. Сейчас: <strong>${st.now ? `${esc(st.now)} · ${esc(nameNow)}` : 'нет доступной модели'}</strong></div></div>
    <div class="chips" role="group" aria-label="Сервис">
      ${[{ id: '888', name: '888API' }, ...st.own].map((o) => `<button type="button" class="chip ${o.id === view ? 'active' : ''}" aria-pressed="${o.id === view}" data-ai="${o.id}">${esc(o.name)}</button>`).join('')}
    </div>
    ${own ? `
      <div class="dim small">Оплата по токенам на вашем счёте у ${esc(own.name)}. Подписка (ChatGPT Plus, Claude Pro, Google AI Pro) ключа не даёт. Текст и уменьшенные копии референсов уходят в этот сервис.</div>
      ${own.set ? `<div class="key-now"><code class="key-mask">${esc(own.masked)}</code></div>` : ''}
      <form class="key-form" data-aikey autocomplete="off">
        <input class="input" name="key" type="password" autocomplete="new-password" spellcheck="false" placeholder="${own.set ? 'Новый ключ, чтобы заменить' : 'Вставьте API-ключ'}" aria-label="API-ключ ${esc(own.name)}" />
        <button class="btn ${own.set ? 'btn-ghost' : 'btn-primary'}" type="submit">${own.set ? 'Заменить' : 'Сохранить'}</button>
        ${own.set ? '<button class="btn btn-ghost" type="button" data-aidel>Удалить</button>' : ''}
        <a class="btn btn-ghost" href="${esc(own.site)}" target="_blank" rel="noopener">Получить ключ ↗</a>
      </form>` : '<div class="dim small">Новый ключ не нужен: деньги списываются с баланса 888API.</div>'}
    ${note ? `<div class="key-bad small" role="alert">${esc(note)}</div>` : ''}
    ${!own || list.length ? `
      <form class="key-form" data-aimodel>
        <select class="select" name="model" aria-label="Модель" style="flex:1 1 260px;min-width:0">
          ${own ? (active ? '' : '<option value="">Выберите модель</option>') : `<option value="">Автоматически: недорогая модель</option>`}
          ${list.map((m) => `<option value="${esc(m.id)}" ${active && m.id === st.model ? 'selected' : ''}>${esc(m.name ? `${m.name} (${m.id})` : m.id)}${price(m)}</option>`).join('')}
        </select>
        <button class="btn btn-primary" type="submit">Использовать</button>
      </form>` : ''}`;

  $$('[data-ai]', box).forEach((b) => b.addEventListener('click', () => textAiCard(box, st, b.dataset.ai)));
  const act = async (btn, fn) => {
    btn.disabled = true;
    try {
      await fn();
    } catch (err) {
      toast(errText(err), 'error');
      btn.disabled = false;
    }
  };
  $('[data-aikey]', box)?.addEventListener('submit', (e) => {
    e.preventDefault();
    const key = e.target.key.value.trim();
    if (!key) return e.target.key.focus();
    act($('button[type=submit]', e.target), async () => {
      const r = await api('PUT', `/api/admin/text-ai/${view}/key`, { key });
      toast(r.problem ? `Ключ сохранён, но проверить не удалось: ${r.problem}` : 'Ключ работает. Выберите модель и нажмите «Использовать»', r.problem ? 'error' : 'ok');
      await textAiCard(box, r, view);
    });
  });
  $('[data-aidel]', box)?.addEventListener('click', (e) => {
    if (!confirm(`Удалить ключ ${own.name}?${active ? ' «Улучшить» снова будет работать через 888API.' : ''}`)) return;
    act(e.target, async () => textAiCard(box, await api('DELETE', `/api/admin/text-ai/${view}/key`), view));
  });
  $('[data-aimodel]', box)?.addEventListener('submit', (e) => {
    e.preventDefault();
    const model = e.target.model.value;
    if (own && !model) return e.target.model.focus();
    act($('button[type=submit]', e.target), async () => {
      const r = await api('PUT', '/api/admin/text-ai', { provider: view, model });
      toast(`«Улучшить» теперь работает на ${r.now || model}`, 'ok');
      await textAiCard(box, r, view);
    });
  });
}

// ------------------------------------------------------------------ security: login via Telegram
function askPassword(title, text, okLabel, danger = false) {
  return new Promise((resolve) => {
    const body = openModal(`
      <h2>${esc(title)}</h2>
      <p class="muted small" style="margin:6px 0 0">${esc(text)}</p>
      <form id="pwForm" class="stack" style="margin-top:16px">
        <div class="field"><label class="label" for="pwIn">Пароль от ArtStudio</label>
          <input class="input" id="pwIn" type="password" autocomplete="current-password" required /></div>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-block" type="submit">${esc(okLabel)}</button>
      </form>`);
    $('#pwIn', body).focus();
    $('#pwForm', body).addEventListener('submit', (e) => {
      e.preventDefault();
      const v = $('#pwIn', body).value;
      closeModal();
      resolve(v);
    });
  });
}

function showBackupCodes(codes) {
  const text = `Резервные коды ArtStudio (каждый работает один раз)\n\n${codes.join('\n')}\n`;
  const body = openModal(`
    <h2>Резервные коды</h2>
    <p class="muted small" style="margin:6px 0 0">Если Telegram будет недоступен, войдите по одному из этих кодов. Каждый код работает один раз.
      Сохраните их в надёжном месте: больше они не будут показаны.</p>
    <div class="backup-codes">${codes.map((c) => `<code>${esc(c)}</code>`).join('')}</div>
    <div class="row">
      <button class="btn btn-ghost" type="button" id="bcCopy">Скопировать</button>
      <button class="btn btn-ghost" type="button" id="bcSave">Скачать .txt</button>
      <span class="grow"></span>
      <button class="btn btn-primary" type="button" data-close>Я сохранил</button>
    </div>`);
  $('[data-close]', body).addEventListener('click', closeModal);
  $('#bcCopy', body).addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast('Скопировано', 'ok');
    } catch {
      toast('Не удалось скопировать — скачайте файл', 'error');
    }
  });
  $('#bcSave', body).addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    a.download = 'artstudio-backup-codes.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
}

/** Link flow: open the bot, press Start, type the code it sends. */
async function linkTelegram(done) {
  let link;
  try {
    link = await api('POST', '/api/account/2fa/link');
  } catch (err) {
    return toast(errText(err), 'error');
  }
  const body = openModal(`
    <h2>Вход через Telegram</h2>
    <ol class="steps-list">
      <li>Откройте бота <strong>@${esc(link.botUsername)}</strong> и нажмите <strong>«Старт»</strong>.
        <div style="margin-top:10px"><a class="btn btn-primary" href="${esc(link.link)}" target="_blank" rel="noopener">Открыть @${esc(link.botUsername)}</a></div>
        <div class="dim small" style="margin-top:8px">Ссылка с другого устройства: <span class="mono">${esc(link.link)}</span></div></li>
      <li id="lkWait"><span class="spinner spinner-sm"></span> Ждём ваше сообщение боту…</li>
    </ol>
    <form id="lkForm" class="stack" hidden>
      <div class="notice" id="lkFound"></div>
      <div class="field"><label class="label" for="lkCode">Код из Telegram</label>
        <input class="input tfa-code" id="lkCode" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="123456" required /></div>
      <div class="error-text" id="lkErr"></div>
      <button class="btn btn-primary btn-block" type="submit">Включить</button>
    </form>`);
  let stopped = false;
  const form = $('#lkForm', body);
  const alive = () => !stopped && document.body.contains(form);
  const poll = async () => {
    while (alive()) {
      try {
        const r = await api('POST', '/api/account/2fa/link/check', { nonce: link.nonce });
        if (r.found) {
          $('#lkWait', body).innerHTML = '✓ Бот получил ваше сообщение';
          $('#lkFound', body).textContent = `Бот отправил код в Telegram${r.name ? ` (${r.name})` : ''}. Введите его ниже.`;
          $('#lkForm', body).hidden = false;
          $('#lkCode', body).focus();
          return;
        }
      } catch (err) {
        if (!alive()) return;
        $('#lkWait', body).innerHTML = `<span class="error-text">${esc(errText(err))}</span>`;
        if (err.status === 410) return;
      }
      await new Promise((r) => setTimeout(r, 2500));
    }
  };
  poll();
  $('#lkForm', body).addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const r = await api('POST', '/api/account/2fa/enable', { nonce: link.nonce, code: $('#lkCode', body).value });
      stopped = true;
      showBackupCodes(r.backupCodes);
      toast('Вход через Telegram включён', 'ok');
      done();
    } catch (err) {
      $('#lkErr', body).textContent = errText(err);
    }
  });
}

async function adminSecurity(body) {
  const sec = await api('GET', '/api/account/security');
  const tgc = sec.telegram;
  const reload = () => adminSecurity(body);
  const botLine = tgc.bot
    ? `Бот <strong>@${esc(tgc.bot.username)}</strong>${tgc.fromEnv ? ' <span class="dim">(токен из .env)</span>' : ''}`
    : tgc.botError ? `<span class="error-text">${esc(tgc.botError)}</span>` : '';

  let main;
  if (!tgc.configured) {
    main = `
      <p class="muted" style="margin:0 0 14px">При входе, кроме пароля, нужен будет код из вашего Telegram. Для этого нужен свой бот — создать его можно за минуту.</p>
      <ol class="steps-list">
        <li>Откройте <a href="https://t.me/BotFather" target="_blank" rel="noopener"><strong>@BotFather</strong></a> в Telegram и отправьте <span class="mono">/newbot</span>.</li>
        <li>Придумайте название и имя бота (должно заканчиваться на <span class="mono">bot</span>).</li>
        <li>BotFather пришлёт токен вида <span class="mono">123456789:AA…</span> — вставьте его сюда.</li>
      </ol>
      <form id="tokForm" class="row" style="margin-top:12px;align-items:flex-start">
        <input class="input grow mono" id="tokIn" placeholder="123456789:AAE…" autocomplete="off" spellcheck="false" required style="min-width:0" />
        <button class="btn btn-primary" type="submit">Подключить бота</button>
      </form>`;
  } else if (!sec.enabled) {
    main = `
      <div class="row" style="justify-content:space-between;gap:12px;flex-wrap:wrap">
        <div>${botLine}</div>
        ${tgc.fromEnv ? '' : '<button class="btn btn-ghost btn-sm" type="button" id="tokRemove">Отключить бота</button>'}
      </div>
      <div class="spacer"></div>
      <p class="muted" style="margin:0 0 14px">Вход через Telegram выключен: сейчас достаточно пароля.</p>
      <button class="btn btn-primary" type="button" id="tfaOn" ${tgc.bot ? '' : 'disabled'}>Включить вход через Telegram</button>
      <div class="dim small" style="margin-top:10px">Когда вход через Telegram включён, бот также присылает готовые видео и сообщает о неудачах.</div>`;
  } else {
    main = `
      <div class="tfa-status"><span class="status completed">Включён</span>
        <span>Коды приходят в Telegram${sec.chatName ? ` <strong>${esc(sec.chatName)}</strong>` : ''}</span></div>
      <div class="dim small" style="margin-top:8px">${botLine}</div>
      <div class="spacer"></div>
      <div class="${sec.backupLeft <= 2 ? 'notice warn' : 'muted small'}">Резервных кодов осталось: <strong>${sec.backupLeft}</strong> из 8${sec.backupLeft <= 2 ? '. Создайте новые, пока есть доступ.' : ''}</div>
      <label class="row" style="gap:10px;cursor:pointer;margin-top:14px"><span class="switch"><input type="checkbox" id="tgNotify" ${sec.notify ? 'checked' : ''} /><span></span></span>
        <span>Присылать сюда готовые видео (файлом) и сообщения, если видео не получилось</span></label>
      <div class="row" style="margin-top:14px;flex-wrap:wrap">
        <button class="btn btn-ghost" type="button" id="tfaTest">Проверить связь</button>
        <button class="btn btn-ghost" type="button" id="tfaCodes">Новые резервные коды</button>
        <button class="btn btn-danger" type="button" id="tfaOff">Отключить</button>
      </div>`;
  }

  const devices = sec.devices.length
    ? `<div class="table-wrap"><table><thead><tr><th>Устройство</th><th>IP</th><th>Последний вход</th><th>До</th><th></th></tr></thead><tbody>
      ${sec.devices.map((d) => `<tr><td>${esc(d.label)}${d.current ? ' <span class="pill">это устройство</span>' : ''}</td>
        <td class="mono small">${esc(d.ip)}</td><td class="nowrap">${date(d.last_used_at)}</td><td class="nowrap dim">${date(d.expires_at)}</td>
        <td class="num"><button class="btn btn-ghost btn-sm" data-forget="${d.id}">Забыть</button></td></tr>`).join('')}
      </tbody></table></div>
      <div class="row" style="margin-top:12px"><button class="btn btn-ghost btn-sm" type="button" id="forgetAll">Забыть все</button></div>`
    : '<p class="muted small" style="margin:0">Нет. Отметьте «Запомнить это устройство» при входе, чтобы не вводить код 30 дней.</p>';

  body.innerHTML = `
    ${sec.switchedOff ? '<div class="notice warn" style="margin-bottom:16px">В .env стоит TWO_FACTOR_OFF=true — сейчас вход только по паролю. Уберите эту строку и перезапустите сервис.</div>' : ''}
    <div class="card"><h3>Вход через Telegram</h3><div class="spacer"></div>${main}</div>
    <div class="spacer"></div>
    <div class="card"><h3>Запомненные устройства</h3><div class="dim small" style="margin:4px 0 12px">На них код из Telegram не спрашивается 30 дней</div>${devices}</div>
    <div class="spacer"></div>
    <div class="card"><h3>Открытые сеансы</h3>
      <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:12px;margin-top:8px">
        <span class="muted">Вы вошли на устройствах: <strong>${sec.sessions}</strong></span>
        <button class="btn btn-ghost btn-sm" type="button" id="logoutOthers" ${sec.sessions > 1 ? '' : 'disabled'}>Выйти на всех, кроме этого</button>
      </div></div>`;

  const act = async (fn, okMsg) => {
    try {
      await fn();
      if (okMsg) toast(okMsg, 'ok');
      reload();
    } catch (err) {
      toast(errText(err), 'error', 6000);
    }
  };
  $('#tokForm', body)?.addEventListener('submit', (e) => {
    e.preventDefault();
    act(() => api('PUT', '/api/admin/telegram', { token: $('#tokIn', body).value.trim() }), 'Бот подключён');
  });
  $('#tokRemove', body)?.addEventListener('click', () => act(() => api('PUT', '/api/admin/telegram', { token: '' }), 'Бот отключён'));
  $('#tfaOn', body)?.addEventListener('click', () => linkTelegram(reload));
  $('#tgNotify', body)?.addEventListener('change', async (e) => {
    try {
      await api('PUT', '/api/account/notify', { telegram: e.target.checked });
      toast(e.target.checked ? 'Готовые видео будут приходить в Telegram' : 'Сообщения о видео в Telegram выключены', 'ok');
    } catch (err) {
      e.target.checked = !e.target.checked;
      toast(errText(err), 'error');
    }
  });
  $('#tfaTest', body)?.addEventListener('click', () => act(() => api('POST', '/api/account/2fa/test'), 'Сообщение отправлено — проверьте Telegram'));
  $('#tfaCodes', body)?.addEventListener('click', async () => {
    const password = await askPassword('Новые резервные коды', 'Старые коды перестанут работать.', 'Создать коды');
    if (!password) return;
    try {
      const r = await api('POST', '/api/account/2fa/backup-codes', { password });
      showBackupCodes(r.backupCodes);
      reload();
    } catch (err) {
      toast(errText(err), 'error');
    }
  });
  $('#tfaOff', body)?.addEventListener('click', async () => {
    const password = await askPassword('Отключить вход через Telegram?', 'Для входа снова будет достаточно пароля. Резервные коды и запомненные устройства будут удалены.', 'Отключить', true);
    if (password) act(() => api('POST', '/api/account/2fa/disable', { password }), 'Вход через Telegram отключён');
  });
  $$('[data-forget]', body).forEach((b) => b.addEventListener('click', () => act(() => api('DELETE', `/api/account/devices/${b.dataset.forget}`))));
  $('#forgetAll', body)?.addEventListener('click', () => act(() => api('DELETE', '/api/account/devices'), 'Устройства забыты'));
  $('#logoutOthers', body)?.addEventListener('click', () => act(async () => {
    const r = await api('POST', '/api/account/logout-others');
    toast(`Закрыто сеансов: ${r.closed}`, 'ok');
  }));
}

// ------------------------------------------------------------------ expenses (personal mode)
let expPeriod = 'month';
let ledFilter = 'all';
let ledQuery = '';
let ledShown = 30;
const LED_PAGE = 30;

const LED_PROBLEM = (e) => e.state === 'unrefunded' || e.state === 'partial';
const LED_FILTERS = {
  all: () => true,
  problems: LED_PROBLEM,
  ok: (e) => e.status === 'completed',
  failed: (e) => e.status === 'failed',
  refunded: (e) => e.state === 'refunded' || e.state === 'partial',
  norecord: (e) => e.state === 'norecord',
  outside: (e) => e.state === 'outside',
};
const LED_ICON = { video: ic('video'), image: ic('image'), audio: ic('mic'), text: ic('pen'), outside: ic('receipt') };
const ledTime = (ts) => new Date(ts * 1000).toLocaleString(lang === 'uz' ? 'uz-UZ' : 'ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function ledgerStatusText(s) {
  if (['queued', 'in_progress', 'submitting'].includes(s)) return t('led.st.active');
  return I18N[lang][`led.st.${s}`] ? t(`led.st.${s}`) : s;
}

function ledgerStatus(s) {
  const cls = s === 'completed' ? 'led-ok' : s === 'failed' ? 'led-fail' : '';
  return `<span class="${cls}">${s === 'completed' ? '✓ ' : s === 'failed' ? '✕ ' : ''}${esc(ledgerStatusText(s))}</span>`;
}

function ledgerList(L) {
  const q = ledQuery.trim().toLowerCase();
  return L.entries
    .filter(LED_FILTERS[ledFilter] || LED_FILTERS.all)
    .filter((e) => !q || `${e.prompt} ${e.model}`.toLowerCase().includes(q));
}

function ledgerRows(L) {
  const list = ledgerList(L);
  if (!list.length) return `<tr class="led-empty"><td colspan="7" class="muted">${ledQuery ? t('led.nothing') : t('led.empty')}</td></tr>`;
  const money = (n) => (n > 0 ? yuan(n) : '<span class="dim">—</span>');
  const rows = list.slice(0, ledShown).map((e) => `<tr class="led-row${LED_PROBLEM(e) ? ' led-problem' : ''}">
    <td class="c-when nowrap dim small">${ledTime(e.at)}</td>
    <td class="c-what"><div class="led-what"><span class="led-ico" title="${t(`led.k.${e.kind}`)}">${LED_ICON[e.kind] || '•'}</span>
      <div class="led-text"><div class="led-prompt" title="${esc(e.prompt)}">${esc(e.prompt) || '<span class="dim">—</span>'}</div>
      <div class="dim small">${esc(e.model)}<span class="led-when-m"> · ${ledTime(e.at)}</span></div></div></div></td>
    <td class="c-status"><div class="small">${ledgerStatus(e.status)}</div>
      <span class="pill led-pill led-pill-${e.state}" ${e.state === 'norecord' ? `title="${esc(t('led.noRecordHint'))}"` : e.error ? `title="${esc(e.error)}"` : ''}>${t(`led.s.${e.state}`)}</span></td>
    <td class="c-num num dim" data-label="${t('led.estimate')}">${e.estimate != null ? yuan(e.estimate) : '—'}</td>
    <td class="c-num num" data-label="${t('led.took')}">${money(e.charged)}</td>
    <td class="c-num num" data-label="${t('led.back')}">${money(e.refunded)}</td>
    <td class="c-net num"><strong>${e.state === 'norecord' ? '<span class="dim">?</span>' : e.net < 0 ? `+${yuan(-e.net)}` : yuan(e.net)}</strong></td>
  </tr>`).join('');
  const more = list.length - ledShown;
  return rows + (more > 0 ? `<tr class="led-more"><td colspan="7"><button class="btn btn-ghost btn-sm" id="ledMore">${t('led.showMore', { n: Math.min(more, LED_PAGE) })}</button></td></tr>` : '');
}

function ledgerChips(L) {
  return Object.keys(LED_FILTERS)
    .filter((k) => k === 'all' || k === ledFilter || (L.counts[k] ?? 0) > 0)
    .map((k) => `<button class="chip ${k === ledFilter ? 'active' : ''} ${k === 'problems' ? 'chip-bad' : ''}" data-led="${k}" aria-pressed="${k === ledFilter}">${t(`led.f.${k}`)} <span class="chip-n">${L.counts[k] ?? 0}</span></button>`)
    .join('');
}

function ledgerCsv(L) {
  const num = (n) => (n == null ? '' : String(n.toFixed(2)).replace('.', ','));
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = [t('led.when'), t('led.type'), t('led.model'), t('led.prompt'), t('led.status'), t('led.money'), `${t('led.estimate')}, ¥`, `${t('led.took')}, ¥`, `${t('led.back')}, ¥`, `${t('led.net')}, ¥`];
  const lines = ledgerList(L).map((e) => [
    new Date((e.at + 5 * 3600) * 1000).toISOString().slice(0, 16).replace('T', ' '),
    t(`led.k.${e.kind}`), e.model, e.prompt, ledgerStatusText(e.status), t(`led.s.${e.state}`).replace(/^[⚠✓↩]\s*/, ''),
    num(e.estimate), num(e.charged), num(e.refunded), e.state === 'norecord' ? '' : num(e.net),
  ].map(cell).join(';'));
  const blob = new Blob(['﻿' + [head.map(cell).join(';'), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${ledProv === 'brioi' ? 'brioi' : '888api'}-${expPeriod}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

let ledProv = '888';

function ledgerCard(L, p = '888') {
  ledProv = p;
  return provText(ledgerCardHtml(L), p);
}

function ledgerCardHtml(L) {
  const f = L.flow;
  const box = (k, v, sign, cls = '') => `<div class="led-box ${cls}"><div class="k">${k}</div><div class="v">${v == null ? '—' : (v > 0 && sign ? `<span class="led-sign">${sign}</span>` : '') + yuan(v)}</div></div>`;
  const op = (c) => `<div class="led-op" aria-hidden="true">${c}</div>`;
  const problems = L.entries.filter(LED_PROBLEM);
  const problemSum = problems.reduce((a, e) => a + e.net, 0);
  const diffOk = f.diff != null && Math.abs(f.diff) < 0.05;
  return `
    <section class="card led-card" id="ledCard">
      <div class="section-title"><div><h3>${t('led.title')}</h3><p class="dim small" style="margin:4px 0 0">${t('led.hint')}</p></div></div>
      ${problems.length ? `<div class="notice bad led-alert"><span>⚠ ${t('led.problems', { n: problems.length, s: problemSum.toFixed(2) })}</span>
        ${ledFilter !== 'problems' ? `<button class="btn btn-sm btn-ghost" data-led="problems">${t('led.showProblems')}</button>` : ''}</div>` : ''}
      <div class="led-flow">
        ${box(t('led.start'), f.start)}${op('+')}${box(t('led.topups'), f.topups, '+')}${op('−')}${box(t('led.charged'), f.charged, '−')}${op('+')}${box(t('led.refunded'), f.refunded, '+')}${op('=')}${box(t('led.now'), f.now, '', 'strong')}
      </div>
      <div class="led-sub">
        <strong>${t('led.spent', { n: f.spent.toFixed(2) })}</strong>
        ${diffOk ? `<span class="led-okline">${t('led.diffOkShort')}</span>` : ''}
        <details class="led-how"><summary>ℹ ${t('led.how')}</summary>
          <div class="dim small">${f.source === 'snapshot' ? t('led.src.snapshot', { t: ledTime(f.snapshotAt) }) : f.source === 'computed' ? t('led.src.computed') : t('led.src.none')}
          ${!f.complete && f.ledgerSince ? `<br>${t('led.partial', { t: ledTime(f.ledgerSince) })}` : ''}</div>
        </details>
      </div>
      ${f.diff != null && !diffOk ? `<div class="notice warn" style="margin-top:12px">${t('led.diff', { d: (f.diff > 0 ? '+' : '−') + yuan(Math.abs(f.diff)) })}</div>` : ''}
      <div class="led-tools">
        <div class="chips" id="ledChips" role="group">${ledgerChips(L)}</div>
        <div class="led-tools-r">
          <input class="input input-sm" id="ledSearch" type="search" placeholder="${t('led.search')}" value="${esc(ledQuery)}" />
          <button class="btn btn-sm btn-ghost" id="ledCsv" ${L.entries.length ? '' : 'disabled'} title="${t('led.csv')}">⤓ CSV</button>
        </div>
      </div>
      <div class="table-wrap led-wrap"><table class="led-table">
        <thead><tr><th>${t('led.when')}</th><th>${t('led.what')}</th><th>${t('led.status')}</th><th class="num">${t('led.estimate')}</th><th class="num">${t('led.took')}</th><th class="num">${t('led.back')}</th><th class="num">${t('led.net')}</th></tr></thead>
        <tbody id="ledRows">${ledgerRows(L)}</tbody>
      </table></div>
      ${L.truncated ? `<div class="dim small" style="margin-top:8px">${t('led.more')}</div>` : ''}
    </section>`;
}

function bindLedger(L, p = '888') {
  ledProv = p;
  const card = $('#ledCard');
  if (!card) return;
  const redraw = () => {
    $('#ledRows').innerHTML = provText(ledgerRows(L), ledProv);
    $('#ledChips').innerHTML = ledgerChips(L);
    bindRows();
  };
  const bindRows = () => {
    $('#ledMore')?.addEventListener('click', () => { ledShown += LED_PAGE; redraw(); });
  };
  card.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-led]');
    if (!btn) return;
    ledFilter = btn.dataset.led;
    ledShown = LED_PAGE;
    if (btn.closest('.led-alert')) btn.remove();
    redraw();
  });
  let timer;
  $('#ledSearch').addEventListener('input', (ev) => {
    clearTimeout(timer);
    timer = setTimeout(() => { ledQuery = ev.target.value; ledShown = LED_PAGE; redraw(); }, 150);
  });
  $('#ledCsv').addEventListener('click', () => ledgerCsv(L));
  bindRows();
}

function niceMax(v) {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= v);
}

/** Column chart of daily spending: single series, hover tooltip, table fallback. */
function dailyChart(daily, money = yuan) {
  // Nothing spent in 30 days: a line of text, not an empty plot with a made-up axis.
  if (!daily.some((d) => d.uzs > 0)) return `<div class="chart-empty muted">${t('exp.noSpend')}</div>`;
  const max = niceMax(Math.max(...daily.map((d) => d.uzs)));
  const ticks = [0, max / 2, max];
  const dayLabel = (d) => `${d.day.slice(8, 10)}.${d.day.slice(5, 7)}`;
  return `
    <div class="chart" id="dailyChart">
      <div class="chart-plot">
        ${ticks.map((v) => `<div class="chart-grid" style="bottom:${(v / max) * 100}%"><span>${compact(v)}</span></div>`).join('')}
        <div class="chart-cols">
          ${daily.map((d, i) => `<div class="chart-col" tabindex="0" data-i="${i}" aria-label="${dayLabel(d)}: ${sum(d.uzs)}">
            <i style="height:${d.uzs ? Math.max(1.5, (d.uzs / max) * 100) : 0}%"></i></div>`).join('')}
        </div>
        <div class="chart-tip" hidden></div>
      </div>
      <div class="chart-x">${daily.map((d, i) => `<span>${i % 5 === 4 || i === daily.length - 1 ? dayLabel(d) : ''}</span>`).join('')}</div>
    </div>
    <details class="small" style="margin-top:10px"><summary class="muted" style="cursor:pointer">${t('exp.table')}</summary>
      <div class="table-wrap"><table><thead><tr><th>${t('exp.day')}</th><th class="num">${t('exp.count')}</th><th class="num">${money === credits ? t('cr') : '¥'}</th><th class="num">${t('sum')}</th></tr></thead>
      <tbody>${daily.filter((d) => d.count).reverse().map((d) => `<tr><td>${d.day}</td><td class="num">${d.count}</td><td class="num">${money(d.amount)}</td><td class="num">${fmt(d.uzs)}</td></tr>`).join('') || `<tr><td colspan="4" class="muted">${t('exp.noData')}</td></tr>`}</tbody></table></div>
    </details>`;
}

function bindDailyChart(daily, money = yuan) {
  const chart = $('#dailyChart');
  if (!chart) return;
  const tip = $('.chart-tip', chart);
  const show = (col) => {
    const d = daily[Number(col.dataset.i)];
    tip.innerHTML = `<strong>${d.day.slice(8, 10)}.${d.day.slice(5, 7)}.${d.day.slice(0, 4)}</strong><br>${sum(d.uzs)} · ${money(d.amount)}<br><span class="dim">${t('exp.videos', { n: d.count })}</span>`;
    tip.hidden = false;
    const plot = $('.chart-plot', chart).getBoundingClientRect();
    const r = col.getBoundingClientRect();
    const x = Math.min(Math.max(r.left - plot.left + r.width / 2, 70), plot.width - 70);
    tip.style.left = `${x}px`;
  };
  $$('.chart-col', chart).forEach((col) => {
    col.addEventListener('mouseenter', () => show(col));
    col.addEventListener('focus', () => show(col));
  });
  chart.addEventListener('mouseleave', () => (tip.hidden = true));
}

/** Daily chart data of one provider (its UZS, its money and count). */
const dailyOf = (daily, p) => daily.map((d) => ({ day: d.day, uzs: d.p?.[p]?.uzs || 0, amount: d.p?.[p]?.amount || 0, count: d.p?.[p]?.count || 0 }));

let expProv = localStorage.getItem('vt_exp_prov') || '';

/** Providers shown in «Расходы»: those with a key, plus any with spending already recorded. */
function expProviders(e) {
  return PROVIDERS.filter((p) => state.config?.providers?.[p] || (p === '888' ? e.totals.all.by['888'].count > 0 : Boolean(e[p])));
}

/** Top-ups of a gateway in yuan (888API via Alipay, Brioi): form + list. */
function cnyFundingCard(p, f, today) {
  const brioi = p === 'brioi';
  const open = !f.list.length;
  const pre = brioi ? 'bf' : 'f';
  return `
    <div class="card">
      <div class="section-title"><h3>${t(brioi ? 'brioi.funding' : 'exp.funding')}</h3>
        <button class="btn btn-sm ${open ? 'btn-ghost' : 'btn-primary'}" id="${pre}Toggle" aria-expanded="${open}" aria-controls="${pre}Form">${t('exp.addFunding')}</button></div>
      <p class="dim small" style="margin:0 0 12px">${t(brioi ? 'brioi.fundingHint' : 'exp.fundingHint')}</p>
      <form id="${pre}Form" class="fund-form" data-endpoint="${brioi ? '/api/admin/brioi-funding' : '/api/admin/funding'}" ${open ? '' : 'hidden'}>
        <div class="field"><label class="label">${t('exp.cny')}</label><input class="input" name="cny" type="number" step="0.01" min="0.01" required placeholder="500" inputmode="decimal" /></div>
        <div class="field"><label class="label">${t('exp.uzs')}</label><input class="input" name="uzs" type="number" step="1" min="0" required placeholder="900000" inputmode="numeric" /></div>
        <div class="field"><label class="label">${t('exp.date')}</label><input class="input" name="date" type="date" value="${today}" /></div>
        <div class="field"><label class="label">${t('exp.note')}</label><input class="input" name="note" maxlength="200" placeholder="${brioi ? 'Brioi' : 'Alipay'}" /></div>
        <div class="fund-foot"><span class="dim small" data-rate></span><button class="btn btn-primary" type="submit">${t('exp.add')}</button></div>
      </form>
      ${f.list.length ? `
        <div class="table-wrap" style="margin-top:14px"><table>
          <thead><tr><th>${t('exp.date')}</th><th class="num">¥</th><th class="num">${t('sum')}</th><th class="num">${t('exp.rateShort')}</th><th></th></tr></thead>
          <tbody>${f.list.map((x) => `<tr><td class="nowrap">${new Date(x.created_at * 1000).toLocaleDateString(lang === 'uz' ? 'uz-UZ' : 'ru-RU')}${x.note ? `<div class="dim small">${esc(x.note)}</div>` : ''}</td>
            <td class="num">${x.cny.toFixed(2)}</td><td class="num">${fmt(x.uzs)}</td><td class="num dim">${x.rate ? fmt(x.rate) : '—'}</td>
            <td><button class="icon-btn" data-del-fund="${x.id}" data-endpoint="${brioi ? '/api/admin/brioi-funding' : '/api/admin/funding'}" title="✕" aria-label="✕">✕</button></td></tr>`).join('')}</tbody>
        </table></div>
        <div class="dim small" style="margin-top:8px">${t('exp.total', { c: f.totalCny.toFixed(2), u: sum(f.totalUzs) })}</div>`
        : `<p class="muted small" style="margin-top:12px">${t(brioi ? 'brioi.noFunding' : 'exp.noFunding')}</p>`}
    </div>`;
}

/** Spending by model of one provider for the period. */
function byModelCard(e, p, total, money) {
  const list = e.byModel.filter((m) => (m.provider || '888') === p);
  const max = Math.max(1, ...list.map((m) => m.uzs));
  return `
    <div class="card">
      <div class="section-title"><h3>${t('exp.byModel')}</h3><span class="pill">${t(`exp.${expPeriod}`)}</span></div>
      <div class="dim small" style="margin-bottom:12px">${sum(total.uzs)} · ${money(total.amount)} · ${t('exp.videos', { n: total.count })}</div>
      ${list.length ? `<div class="hbars">${list.map((m) => `
        <div class="hbar"><div class="hbar-name" title="${esc(m.model)}">${esc(modelName(state.models.find((x) => x.id === m.model)) || m.model)}${channelName(state.models.find((x) => x.id === m.model)) ? ` <span class="dim small">${esc(m.model)}</span>` : ''}</div>
          <div class="hbar-track"><i style="width:calc((100% - 110px) * ${(m.uzs / max).toFixed(4)})"></i><span>${sum(m.uzs)} <span class="dim">· ${m.count}</span></span></div></div>`).join('')}</div>`
        : `<p class="muted">${t('exp.noData')}</p>`}
    </div>`;
}

function dailyCard(daily, money) {
  return `
    <div class="card" style="margin-top:20px">
      <div class="section-title"><h3>${t('exp.daily')}</h3><span class="dim small">${t('exp.daily30')}</span></div>
      ${dailyChart(daily, money)}
    </div>`;
}

/** The «all services» total tile, put into the provider's row when there is one provider only. */
let expLead = '';

/** Spending of the open provider for the chosen period (the period switch is at the top). */
function periodStat(x, money) {
  return `<div class="stat"><div class="k">${t(`exp.${expPeriod}`)}</div><div class="v">${sum(x.uzs)}</div><div class="dim small">${x.amount ? `${money(x.amount)} · ` : ''}${t('exp.videos', { n: x.count })}</div></div>`;
}

/** Balance tile of a provider. */
function balanceStat(label, w, main, sub, forecast, warn) {
  return `
    <div class="stat stat-main ${w?.low ? 'stat-warn' : ''}">
      <div class="k">${label}${w?.low ? ` <span class="pill pending">⚠ ${t('exp.low')}</span>` : ''}</div>
      <div class="v">${main ?? '—'}</div>
      <div class="dim small">${main != null ? sub : esc(w?.error || '')}${forecast?.videosLeft != null ? `<br>${forecast.daysLeft != null ? t('exp.enough', { v: forecast.videosLeft, d: forecast.daysLeft }) : t('exp.enoughV', { v: forecast.videosLeft })}` : ''}</div>
      ${warn || ''}
    </div>`;
}

/** «Расходы» → 888API. */
function tab888(e, today) {
  const w = e.wallet;
  const by = (k) => e.totals[k].by['888'];
  const total = by(expPeriod === 'all' ? 'all' : expPeriod);
  return `
    ${w?.low ? `<div class="notice warn" style="margin-bottom:16px">${t('pm.lowBalance')}</div>` : ''}
    <div class="stats exp-stats">
      ${expLead}
      ${balanceStat(t('exp.balance'), w, w?.cny != null ? yuan(w.cny) : null, w?.cny != null ? `≈ ${sum(w.uzs)}` : '', e.forecast)}
      ${expLead ? '' : periodStat(by(expPeriod), yuan)}
      <div class="stat"><div class="k">${t('exp.rate')}</div><div class="v">${fmt(e.rate.rate)}</div>
        <div class="dim small">${t(`exp.rate.${e.rate.source}`)}${e.rate.source !== 'funding' ? `<br>${t('exp.rateHint')}` : ''}</div></div>
    </div>
    ${e.ledger ? ledgerCard(e.ledger, '888') : ''}
    ${dailyCard(dailyOf(e.daily, '888'), yuan)}
    <div class="exp-grid">
      ${byModelCard(e, '888', total, yuan)}
      ${cnyFundingCard('888', e.funding, today)}
    </div>`;
}

/** «Расходы» → Brioi: like 888API (same usage log), its own balance, top-ups and rate. */
function tabBrioi(e, today) {
  const b = e.brioi;
  const w = b.wallet;
  const by = (k) => e.totals[k].by.brioi;
  const total = by(expPeriod);
  return `
    ${w?.low ? `<div class="notice warn" style="margin-bottom:16px">${t('pm.lowBrioi')}</div>` : ''}
    <div class="stats exp-stats">
      ${expLead}
      ${balanceStat(t('brioi.balance'), w, w?.cny != null ? yuan(w.cny) : null, w?.cny != null ? `≈ ${sum(w.uzs)}` : '', b.forecast)}
      ${expLead ? '' : periodStat(by(expPeriod), (n) => `≈ ${yuan(n)}`)}
      <div class="stat"><div class="k">${t('brioi.rate')}</div><div class="v">${fmt(b.rate.rate)}</div>
        <div class="dim small">${t(`brioi.rate.${b.rate.source}`)}</div></div>
    </div>
    <p class="dim small" style="margin:0 0 16px">${t('brioi.estimate')}</p>
    ${ledgerCard(b.ledger, 'brioi')}
    ${dailyCard(dailyOf(e.daily, 'brioi'), yuan)}
    <div class="exp-grid">
      ${byModelCard(e, 'brioi', total, (n) => `≈ ${yuan(n)}`)}
      ${cnyFundingCard('brioi', b.funding, today)}
    </div>`;
}

/** «Расходы» → kie.ai: its own balance, spending in credits, rate, top-ups and generations. */
function tabKie(e, today) {
  const k = e.kie;
  const w = k.wallet;
  const r = k.rate;
  const open = !k.funding.list.length;
  const day = (ts) => new Date(ts * 1000).toLocaleDateString(lang === 'uz' ? 'uz-UZ' : 'ru-RU');
  const pill = (x) => `<span class="pill led-pill led-pill-${x.state}" ${x.error ? `title="${esc(x.error)}"` : ''}>${t(`led.s.${x.state}`)}</span>`;
  const by = (key) => e.totals[key].by.kie;
  return `
      ${w?.low ? `<div class="notice warn" style="margin-bottom:16px">${t('pm.lowKie')}</div>` : ''}
      <div class="stats exp-stats">
        ${expLead}
        ${balanceStat(t('kie.balance'), w, w?.credits != null ? credits(w.credits) : null, w?.credits != null ? `$${w.usd.toFixed(2)} ≈ ${sum(w.uzs)}` : '', k.forecast)}
        ${expLead ? '' : periodStat(by(expPeriod), credits)}
        <div class="stat"><div class="k">${t('kie.rate')}</div><div class="v">${r.rate.toFixed(1)}</div>
          <div class="dim small">${t('kie.rateLine', { r: r.rate.toFixed(1), u: 1, usd: fmt(r.usdRate) })}<br>${t(`kie.rate.${r.source}`)}</div></div>
      </div>

      <div class="card" style="margin-top:20px">
        <div class="section-title"><h3>${t('led.title').replace('888API', 'kie.ai')}</h3><a class="btn btn-sm btn-ghost" href="https://kie.ai/logs" target="_blank" rel="noopener">kie.ai → Logs ↗</a></div>
        ${k.entries.length ? `<div class="table-wrap"><table class="kie-table">
          <thead><tr><th>${t('led.when')}</th><th>${t('led.what')}</th><th>${t('led.status')}</th><th class="num">${t('led.estimate')}</th><th class="num">${t('led.took')}</th></tr></thead>
          <tbody>${k.entries.slice(0, 50).map((x) => `<tr>
            <td class="nowrap dim small">${ledTime(x.at)}</td>
            <td><div class="led-prompt" title="${esc(x.prompt)}">${LED_ICON[x.kind] || '•'} ${esc(x.prompt) || '—'}</div><div class="dim small" title="${esc(x.model)}">${esc(modelName(state.models.find((m) => m.id === x.model)) || x.model)}</div></td>
            <td><div class="small">${ledgerStatus(x.status)}</div>${pill(x)}</td>
            <td class="num dim">${x.estimate != null ? credits(x.estimate) : '—'}</td>
            <td class="num"><strong>${x.charged > 0 ? credits(x.charged) : '<span class="dim">—</span>'}</strong></td></tr>`).join('')}</tbody>
        </table></div>` : `<p class="muted">${t('exp.noData')}</p>`}
      </div>

      ${dailyCard(dailyOf(e.daily, 'kie'), credits)}
      <div class="exp-grid">
        ${byModelCard(e, 'kie', by(expPeriod), credits)}
        <div class="card">
          <div class="section-title"><h3>${t('kie.funding')}</h3>
            <button class="btn btn-sm ${open ? 'btn-ghost' : 'btn-primary'}" id="kieFundToggle" aria-expanded="${open}" aria-controls="kieFundForm">${t('exp.addFunding')}</button></div>
          <p class="dim small" style="margin:0 0 12px">${t('kie.fundingHint')}</p>
          <form id="kieFundForm" class="fund-form" ${open ? '' : 'hidden'}>
            <div class="field"><label class="label">${t('kie.credits')}</label><input class="input" name="credits" type="number" step="0.1" min="0.1" required placeholder="1000" inputmode="decimal" /></div>
            <div class="field"><label class="label">${t('kie.usd')}</label><input class="input" name="usd" type="number" step="0.01" min="0" placeholder="5" inputmode="decimal" /></div>
            <div class="field"><label class="label">${t('exp.uzs')}</label><input class="input" name="uzs" type="number" step="1" min="0" required placeholder="64000" inputmode="numeric" /></div>
            <div class="field"><label class="label">${t('exp.date')}</label><input class="input" name="date" type="date" value="${today}" /></div>
            <div class="field"><label class="label">${t('exp.note')}</label><input class="input" name="note" maxlength="200" placeholder="Visa" /></div>
            <div class="fund-foot"><span class="dim small" id="kieFundRate"></span><button class="btn btn-primary" type="submit">${t('exp.add')}</button></div>
          </form>
          ${k.funding.list.length ? `
            <div class="table-wrap" style="margin-top:14px"><table>
              <thead><tr><th>${t('exp.date')}</th><th class="num">${t('cr')}</th><th class="num">$</th><th class="num">${t('sum')}</th><th class="num">${t('exp.rateShort')}</th><th></th></tr></thead>
              <tbody>${k.funding.list.map((f) => `<tr><td class="nowrap">${day(f.created_at)}${f.note ? `<div class="dim small">${esc(f.note)}</div>` : ''}</td>
                <td class="num">${fmt(f.credits)}</td><td class="num">${f.usd ? f.usd.toFixed(2) : '—'}</td><td class="num">${fmt(f.uzs)}</td><td class="num dim">${f.rate ?? '—'}</td>
                <td><button class="icon-btn" data-del-kie-fund="${f.id}" title="✕" aria-label="✕">✕</button></td></tr>`).join('')}</tbody>
            </table></div>
            <div class="dim small" style="margin-top:8px">${t('kie.total', { c: fmt(k.funding.totalCredits), u: sum(k.funding.totalUzs) })}</div>`
            : `<p class="muted small" style="margin-top:12px">${t('kie.noFunding')}</p>`}
        </div>
      </div>`;
}

function bindKieSection() {
  const form = $('#kieFundForm');
  if (!form) return;
  $('#kieFundToggle').addEventListener('click', (ev) => {
    form.hidden = !form.hidden;
    ev.currentTarget.setAttribute('aria-expanded', String(!form.hidden));
    if (!form.hidden) form.credits.focus();
  });
  form.addEventListener('input', () => {
    const c = Number(form.credits.value);
    const u = Number(form.uzs.value);
    $('#kieFundRate').textContent = c > 0 && u > 0 ? t('kie.rateCalc', { r: (u / c).toFixed(1) }) : '';
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      await api('POST', '/api/admin/kie-funding', Object.fromEntries(new FormData(form)));
      await Promise.all([loadConfig(), loadModels()]);
      renderExpenses();
    } catch (err) {
      toast(errText(err), 'error');
    }
  });
  $$('[data-del-kie-fund]').forEach((btn) => btn.addEventListener('click', async () => {
    if (!confirm(t('exp.deleteConfirm'))) return;
    await api('DELETE', `/api/admin/kie-funding/${btn.dataset.delKieFund}`).catch((err) => toast(errText(err), 'error'));
    await Promise.all([loadConfig(), loadModels()]);
    renderExpenses();
  }));
}

/** Yuan top-up forms (888API, Brioi). */
function bindCnyFunding() {
  for (const pre of ['f', 'bf']) {
    const form = $(`#${pre}Form`);
    if (!form) continue;
    $(`#${pre}Toggle`).addEventListener('click', (ev) => {
      form.hidden = !form.hidden;
      ev.currentTarget.setAttribute('aria-expanded', String(!form.hidden));
      if (!form.hidden) form.cny.focus();
    });
    form.addEventListener('input', () => {
      const c = Number(form.cny.value);
      const u = Number(form.uzs.value);
      $('[data-rate]', form).textContent = c > 0 && u > 0 ? t('exp.rateCalc', { r: fmt(u / c) }) : '';
    });
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        await api('POST', form.dataset.endpoint, Object.fromEntries(new FormData(form)));
        await Promise.all([loadConfig(), loadModels()]);
        renderExpenses();
      } catch (err) {
        toast(errText(err), 'error');
      }
    });
  }
  $$('[data-del-fund]').forEach((btn) => btn.addEventListener('click', async () => {
    if (!confirm(t('exp.deleteConfirm'))) return;
    await api('DELETE', `${btn.dataset.endpoint}/${btn.dataset.delFund}`).catch((err) => toast(errText(err), 'error'));
    await Promise.all([loadConfig(), loadModels()]);
    renderExpenses();
  }));
}

async function renderExpenses() {
  const app = $('#app');
  if (!state.user?.isAdmin) return renderNeedLogin();
  if (!$('#expPage')) app.innerHTML = `<div class="muted">${t('common.loading')}</div>`;
  let e;
  try {
    e = await api('GET', `/api/admin/expenses?period=${expPeriod}`);
  } catch (err) {
    app.innerHTML = `<div class="empty">${esc(errText(err))}</div>`;
    return;
  }
  setWallet(e.wallet, e.totals.month, e.kie ? e.kie.wallet : undefined, e.brioi ? e.brioi.wallet : undefined);
  const provs = expProviders(e);
  if (!provs.includes(expProv)) expProv = provs[0] || '888';
  const periodTotal = e.totals[expPeriod];
  const b = e.budget;
  const budgetPct = b ? (b.spent / b.monthly) * 100 : 0;
  const today = new Date(Date.now() + 5 * 3600 * 1000).toISOString().slice(0, 10);
  const periods = ['today', 'week', 'month', 'all'];
  const w = e.wallet;
  const checked = w?.checkedAt ? new Date(w.checkedAt * 1000).toLocaleTimeString(lang === 'uz' ? 'uz-UZ' : 'ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
  const wOf = (p) => (p === '888' ? e.wallet : e[p]?.wallet);
  const amountOf = (p, n) => (p === 'kie' ? credits(n) : p === 'brioi' ? `≈ ${yuan(n)}` : yuan(n));

  const allTile = `      <div class="stat exp-all">
        <div class="k">${t('exp.allTotal')} · ${t(`exp.${expPeriod}`).toLowerCase()}</div>
        <div class="v">${sum(periodTotal.uzs)}</div>
        <div class="dim small">${t('exp.allHint')}</div>
        <div class="dim small">${t('exp.status', { ok: e.counts.completed, fail: e.counts.failed, act: e.counts.active + e.counts.review })}</div>
        ${b ? `<div class="meter" style="margin-top:10px" title="${t('exp.budget')}"><i class="${budgetPct > 100 ? 'over' : budgetPct > 80 ? 'near' : ''}" style="width:${Math.min(100, budgetPct)}%"></i></div>
          <div class="small" style="margin-top:4px">${t('exp.budget')}: ${sum(b.monthly)} · ${b.left >= 0 ? t('exp.budgetLeft', { n: sum(b.left) }) : `<span style="color:var(--bad)">⚠ ${t('exp.budgetOver', { n: sum(-b.left) })}</span>`}</div>`
          : `<div class="dim small" style="margin-top:6px"><a href="#/admin" style="text-decoration:underline">${t('exp.noBudget')}</a></div>`}
      </div>`;
  expLead = provs.length > 1 ? '' : allTile;
  app.innerHTML = `
    <div id="expPage" class="exp-page">
    <div class="page-head exp-head">
      <div><h1>${t('exp.title')}</h1><p class="muted">${t('exp.subtitle')}</p></div>
      <div class="exp-head-r">
        <div class="seg" role="group" aria-label="${t('exp.period')}">${periods.map((p) => `<button class="${p === expPeriod ? 'active' : ''}" data-period="${p}" aria-pressed="${p === expPeriod}">${t(`exp.${p}`)}</button>`).join('')}</div>
        <button class="btn btn-sm btn-ghost" id="expRefresh" title="${checked ? t('exp.updated', { t: checked }) : ''}">↻ <span class="exp-refresh-l">${t('exp.refresh')}</span></button>
      </div>
    </div>

    ${provs.length > 1 ? `<div class="exp-overview">
      ${allTile}
      <div class="tabs prov-tabs exp-prov-tabs" role="tablist" aria-label="${t('exp.title')}">
        ${provs.map((p) => {
          const pw = wOf(p);
          const x = periodTotal.by[p];
          return `<button type="button" role="tab" data-exp-prov="${p}" class="${p === expProv ? 'active' : ''}" aria-selected="${p === expProv}">
            <span class="exp-prov-name">${esc(PROVIDER_NAMES[p])}${pw?.low ? ' <span class="pill pending">⚠</span>' : ''}</span>
            <span class="exp-prov-sum">${sum(x.uzs)}</span>
            <span class="prov-meta">${x.amount ? `${amountOf(p, x.amount)} · ` : ''}${t('exp.videos', { n: x.count })}</span>
            <span class="prov-meta exp-prov-bal">${t('exp.balanceP', { b: walletAmount(p, pw) || '—' })}</span></button>`;
        }).join('')}</div>
    </div>` : ''}

    <div id="expTab" role="tabpanel">
      ${expProv === 'kie' && e.kie ? tabKie(e, today) : expProv === 'brioi' && e.brioi ? tabBrioi(e, today) : tab888(e, today)}
    </div>
    </div>`;

  const shown = expProv === 'kie' && e.kie ? 'kie' : expProv === 'brioi' && e.brioi ? 'brioi' : '888';
  bindDailyChart(dailyOf(e.daily, shown), shown === 'kie' ? credits : yuan);
  if (shown === 'kie') bindKieSection();
  bindCnyFunding();
  if (shown === '888' && e.ledger) bindLedger(e.ledger, '888');
  if (shown === 'brioi') bindLedger(e.brioi.ledger, 'brioi');
  $$('[data-exp-prov]').forEach((btn) => btn.addEventListener('click', () => {
    if (expProv === btn.dataset.expProv) return;
    expProv = btn.dataset.expProv;
    localStorage.setItem('vt_exp_prov', expProv);
    ledFilter = 'all';
    ledQuery = '';
    ledShown = LED_PAGE;
    renderExpenses();
  }));
  $('#expRefresh').addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    btn.classList.add('spinning');
    await api('GET', `/api/admin/expenses?refresh=1&period=${expPeriod}`).catch(() => {});
    renderExpenses();
  });
  $$('[data-period]').forEach((btn) => btn.addEventListener('click', () => {
    if (expPeriod === btn.dataset.period) return;
    expPeriod = btn.dataset.period;
    ledShown = LED_PAGE;
    renderExpenses();
  }));
}

// ------------------------------------------------------------------ canvas
let routeCleanup = null;

async function renderCanvas() {
  if (!state.user) return renderNeedLogin();
  const app = $('#app');
  app.innerHTML = `<div class="empty" style="margin:40px auto;max-width:420px"><div class="spinner"></div>${t('common.loading')}</div>`;
  const { mountCanvas } = await import('./canvas.js');
  if (state.route !== 'canvas') return;
  routeCleanup = mountCanvas(app, {
    api, createPaid, t, esc, sum, fmt, toast, errText, openModal, closeModal, I18N, state, PM, notifyDone, askConflicts, picker: pickerCtx, openPicker, groupBadge,
    lang: () => lang,
    setBalance,
    defaultVideoModel: defaultModel, replacementFor, goneHtml,
    reloadModels: loadModels,
    refreshMe: () =>
      api('GET', '/api/me')
        .then((me) => {
          setBalance(me.user.balance);
          if (PM()) setWalletsFrom(me);
        })
        .catch(() => {}),
  });
}

async function renderPhoto() {
  if (!state.user) return renderNeedLogin();
  const app = $('#app');
  app.innerHTML = `<div class="empty" style="margin:40px auto;max-width:420px"><div class="spinner"></div>${t('common.loading')}</div>`;
  const { mountPhoto } = await import('./photo.js');
  if (state.route !== 'photo') return;
  routeCleanup = mountPhoto(app, {
    api, createPaid, t, esc, sum, toast, errText, state, PM, notifyDone, setBalance, openModal, closeModal, askConflicts, promptRow, picker: pickerCtx, animate: animatePhoto,
    lang: () => lang,
    refreshMe: () =>
      api('GET', '/api/me')
        .then((me) => {
          setBalance(me.user.balance);
          if (PM()) setWalletsFrom(me);
        })
        .catch(() => {}),
  });
}

async function renderFilm() {
  if (!state.user) return renderNeedLogin();
  const { mountFilm } = await import('./film.js');
  if (state.route !== 'film') return;
  routeCleanup = mountFilm($('#app'), {
    api, createPaid, t, esc, sum, toast, errText, state, PM, setBalance, openModal, closeModal, picker: pickerCtx, works: channelWorks, loadModels,
    lang: () => lang,
    refreshMe: () => api('GET', '/api/me').then((me) => { setBalance(me.user.balance); setWalletsFrom(me); }).catch(() => {}),
  });
}

// Ready movements for a still picture: a press puts the text into the description.
const MOTIONS = {
  ru: [['Наезд камеры', 'Камера медленно наезжает на главный объект, лёгкое естественное движение в кадре'], ['Облёт', 'Камера плавно облетает объект по дуге, фон смещается с параллаксом'], ['Живой портрет', 'Человек едва заметно дышит, моргает и слегка поворачивает голову, волосы шевелит ветер'], ['Ожившая природа', 'Лёгкий ветер качает листву, облака медленно плывут, свет мягко меняется'], ['Показ товара', 'Товар медленно поворачивается, по поверхности скользит блик, фон остаётся спокойным']],
  uz: [['Kamera yaqinlashadi', 'Kamera asosiy obyektga sekin yaqinlashadi, kadrda yengil tabiiy harakat'], ['Aylanib o‘tish', 'Kamera obyekt atrofida ravon aylanadi, fon parallaks bilan siljiydi'], ['Jonli portret', 'Odam sezilar-sezilmas nafas oladi, ko‘z qisadi va boshini biroz buradi, sochlarini shamol o‘ynaydi'], ['Tabiat jonlanadi', 'Yengil shamol barglarni tebratadi, bulutlar sekin suzadi, yorug‘lik mayin o‘zgaradi'], ['Mahsulot namoyishi', 'Mahsulot sekin aylanadi, yuzasida yorug‘lik sirpanadi, fon tinch turadi']],
};

/** «Анимировать»: the video studio with this picture in it, as the first frame where the model can. */
function animatePhoto({ assetId, ratio, first = false }) {
  const f = state.form;
  state.refs = { images: [{ ref: `a:${assetId}`, preview: `/api/assets/${encodeURIComponent(assetId)}/file`, mime: 'image/png' }], videos: [], audios: [] };
  const m = currentModel();
  // A continuation must start exactly from the picture: only some models can.
  const starts = (x) => x.firstLast && channelWorks(x) && x.resolutions.some(resOk) && (x.ratios.includes(ratio) || x.ratios.includes('adaptive'));
  const need = first && !m?.firstLast && state.models.some(starts);
  if (!m?.maxImages || need) {
    const can = state.models.filter((x) => (need ? starts(x) : x.maxImages) && channelWorks(x) && x.resolutions.some(resOk));
    if (!can.length) { state.refs.images = []; return toast(t('studio.animateNone'), 'error'); }
    f.model = can.sort((a, b) => priceFor(a, 5, a.resolutions.find(resOk)) - priceFor(b, 5, b.resolutions.find(resOk)))[0].id;
  }
  f.frames = Boolean(currentModel().firstLast);
  // The frame keeps the picture's shape: the video is the same, or follows the picture.
  const ratios = currentModel().ratios;
  if (ratios.includes(ratio)) f.ratio = ratio;
  else if (ratios.includes('adaptive')) f.ratio = 'adaptive';
  // The description of another video would not fit; it can be brought back.
  if (f.prompt.trim()) promptUndo = f.prompt;
  f.prompt = '';
  state.animating = true;
  normalizeForm();
  saveRefs();
  toast(t('studio.animated'), 'ok');
  location.hash = '#/studio';
}

async function renderVoice() {
  if (!state.user) return renderNeedLogin();
  const app = $('#app');
  app.innerHTML = `<div class="empty" style="margin:40px auto;max-width:420px"><div class="spinner"></div>${t('common.loading')}</div>`;
  const { mountVoice } = await import('./voice.js');
  if (state.route !== 'voice') return;
  routeCleanup = mountVoice(app, {
    api, createPaid, t, esc, sum, toast, errText, state, PM, notifyDone, saveRefs,
    lang: () => lang,
    refreshMe: () =>
      api('GET', '/api/me')
        .then((me) => {
          setBalance(me.user.balance);
          if (PM()) setWalletsFrom(me);
        })
        .catch(() => {}),
  });
}

async function renderReel() {
  if (!state.user) return renderNeedLogin();
  const app = $('#app');
  const { mountReel } = await import('./reel.js');
  if (state.route !== 'reel') return;
  routeCleanup = mountReel(app, { api, createPaid, sum, PM, setBalance, providerNames: PROVIDER_NAMES, overBudget: () => confirm(t('pm.overBudget', { spent: sum(state.config.monthSpent?.uzs || 0), budget: sum(state.config.monthlyBudget) })), esc, ic, toast, errText, openModal, closeModal, lang: () => lang, folderId: projectId, admin: () => Boolean(state.user?.isAdmin),
    onJob: (job) => { state.jobs.unshift(job); schedulePoll(); location.hash = '#/videos'; } });
}

// ------------------------------------------------------------------ router
async function loadConfig() {
  state.config = await api('GET', '/api/config');
  updateBanner();
  storageBanner();
  return state.config;
}

const gb = (n) => (n < 1024 ** 2 ? `${Math.ceil(n / 1024)} ${lang === 'uz' ? 'KB' : 'КБ'}` : n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} ${lang === 'uz' ? 'GB' : 'ГБ'}` : `${Math.round(n / 1024 ** 2)} ${lang === 'uz' ? 'MB' : 'МБ'}`);

// Little space on the disk, or database copies that fail: the owner must know at once.
function storageBanner() {
  const s = state.config?.storage;
  $('#diskBar')?.remove();
  if (!s) return;
  const text = [s.low && t('disk.low', { n: gb(s.freeBytes) }), s.backupError && t('disk.backup', { e: s.backupError })].filter(Boolean).join(' ');
  $('#app').insertAdjacentHTML('beforebegin', `<div class="update-bar warn" id="diskBar" role="alert">${ic('alert')}<span>${esc(text)}</span><a href="#/admin">${t('disk.open')}</a></div>`);
}

// Settings → Storage: free space and the daily copies of the database.
async function storageCard(after) {
  const s = await api('GET', '/api/admin/storage');
  const last = s.backups[0];
  after.insertAdjacentHTML('afterend', `
    <section class="card" style="margin-top:16px">
      <h3 style="margin:0 0 10px">Хранилище и копии</h3>
      <div class="about-grid">
        ${s.freeBytes != null ? `<div class="about-k">Свободно на диске</div><div>${gb(s.freeBytes)}</div>` : ''}
        <div class="about-k">Готовые видео</div><div>${gb(s.videos)}</div>
        <div class="about-k">Медиатека</div><div>${gb(s.assets)}</div>
        <div class="about-k">Копия базы</div><div>${last ? `${esc(new Date(last.at * 1000).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }))} · ${gb(last.size)} · хранится копий: ${s.backups.length} из ${s.keep}` : 'ещё нет'}</div>
      </div>
      ${s.backupError ? `<p class="error-text small">Последняя копия не создалась: ${esc(s.backupError)}</p>` : ''}
      <div class="row" style="margin-top:12px;flex-wrap:wrap"><a class="btn btn-ghost btn-sm" href="/api/admin/backup" download>Скачать копию базы</a>
        <span class="dim small">Копия создаётся сама раз в день и лежит на этом же диске: время от времени скачивайте её себе. Внутри история, расходы и ключи сервисов — никому не передавайте. Видео в копию не входят.</span></div>
    </section>`);
}

// A slim bar under the top bar when a newer version is out; closed per version.
function updateBanner() {
  const u = state.config?.update;
  $('#updateBar')?.remove();
  if (!u || localStorage.getItem('vt.updateDismissed') === u.version) return;
  $('#app').insertAdjacentHTML('beforebegin', `
    <div class="update-bar" id="updateBar" role="status">
      <span class="update-dot" aria-hidden="true"></span>
      <span>Вышла версия <b>${esc(u.version)}</b>${u.released ? ` от ${esc(new Date(u.released).toLocaleDateString('ru-RU'))}` : ''}.</span>
      <a href="#/admin" data-about>Что нового и как обновить</a>
      <button class="update-close" type="button" aria-label="Скрыть">×</button>
    </div>`);
  $('#updateBar [data-about]').addEventListener('click', () => { adminTab = 'settings'; setTimeout(() => $('section.about')?.scrollIntoView({ behavior: 'smooth' }), 400); });
  $('#updateBar .update-close').addEventListener('click', () => { localStorage.setItem('vt.updateDismissed', u.version); $('#updateBar').remove(); });
}

// ------------------------------------------------------------------ 888API notices (admins)
let noticesTimer = null;
/** The bell's badge: unread notices, checked every 2 minutes while an admin is signed in. */
async function pollNotices() {
  clearTimeout(noticesTimer);
  if (!state.user?.isAdmin) return paintNoticeBadge(0);
  try {
    const { unread } = await api('GET', '/api/notices/unread');
    paintNoticeBadge(unread);
  } catch { /* offline: try again later */ }
  noticesTimer = setTimeout(pollNotices, 120000);
}
function paintNoticeBadge(n) {
  for (const el of $$('[data-notice-badge]')) {
    el.textContent = n > 99 ? '99+' : String(n);
    el.hidden = !n;
  }
}

const NOTICE_KINDS = { new: 'good', restored: 'good', price: 'mid', maintenance: 'mid', delisted: 'badtag', info: '' };
let noticesFilter = 'all';

async function renderNotices() {
  const app = $('#app');
  if (!state.user?.isAdmin) return (location.hash = '#/studio');
  app.innerHTML = `
    <div class="page-head">
      <div><h1>${t('notices.title')}</h1><p class="muted">${t('notices.subtitle')}</p></div>
      <div class="exp-head-r notice-head">
        <div class="seg" role="group" id="nfilter"></div>
        <button class="btn btn-sm btn-ghost" id="nrefresh" type="button">${t('notices.refresh')}</button>
      </div>
    </div>
    <div class="notice-list" id="nlist"><div class="muted">${t('common.loading')}</div></div>
    <p class="dim small" style="margin-top:18px"><a href="https://888api.xin/rankings?view=notices" target="_blank" rel="noopener">${t('notices.source')}</a></p>`;
  let data = null;
  let alive = true;
  const originals = new Set(); // notices switched to the Chinese text
  const onClick = (e) => {
    const k = e.target.closest('[data-nkind]');
    if (k) { noticesFilter = k.dataset.nkind; draw(); }
    const o = e.target.closest('[data-noriginal]');
    if (o) {
      const id = o.dataset.noriginal;
      if (!originals.delete(id)) originals.add(id);
      draw();
      $(`[data-noriginal="${CSS.escape(id)}"]`)?.focus();
    }
  };
  app.addEventListener('click', onClick);
  routeCleanup = () => { alive = false; app.removeEventListener('click', onClick); };
  // Not translated yet: Google Translate in a new tab.
  const gt = (n) => `https://translate.google.com/?sl=zh-CN&tl=${lang === 'uz' ? 'uz' : 'ru'}&op=translate&text=${encodeURIComponent(`${n.title}\n\n${n.body}`.slice(0, 4500))}`;
  const draw = () => {
    const kinds = ['all', ...Object.keys(NOTICE_KINDS).filter((k) => data.notices.some((n) => n.kind === k))];
    if (!kinds.includes(noticesFilter)) noticesFilter = 'all';
    $('#nfilter').innerHTML = kinds.map((k) => `<button data-nkind="${k}" class="${k === noticesFilter ? 'active' : ''}">${k === 'all' ? t('notices.all') : t(`notices.k.${k}`)}</button>`).join('');
    const list = data.notices.filter((n) => noticesFilter === 'all' || n.kind === noticesFilter);
    $('#nlist').innerHTML = list.length
      ? list.map((n) => {
        const tr = n[lang === 'uz' ? 'uz' : 'ru'];
        const original = !tr || originals.has(n.id);
        const shown = original ? n : tr;
        return `<article class="card ncard ${n.unread ? 'unread' : ''}">
          <div class="ncard-meta">
            <span class="tag-s ${NOTICE_KINDS[n.kind] ?? ''}">${t(`notices.k.${n.kind}`)}</span>
            ${n.unread ? `<span class="tag-s star">${t('notices.new')}</span>` : ''}
            <span class="dim small">${date(n.publishedAt)}</span>
            ${tr ? '' : `<span class="dim small">· ${t('notices.pending')}</span>`}
          </div>
          <div ${original ? 'lang="zh"' : ''}><h3>${esc(shown.title)}</h3>
          ${shown.body ? `<div class="ncard-body">${esc(shown.body)}</div>` : ''}</div>
          ${tr ? `<button class="btn btn-sm btn-ghost ncard-orig" type="button" data-noriginal="${esc(n.id)}">${t(original ? 'notices.back' : 'notices.original')}</button>`
            : `<a class="small" href="${esc(gt(n))}" target="_blank" rel="noopener">${t('notices.translate')} ↗</a>`}
        </article>`;
      }).join('')
      : `<div class="empty">${t('notices.empty')}</div>`;
  };
  const load = async (method = 'GET', path = '/api/notices') => {
    try {
      data = await api(method, path);
    } catch (err) {
      if (!data) $('#nlist').innerHTML = `<div class="empty">${esc(errText(err))}</div>`;
      else toast(errText(err), 'error');
      return;
    }
    if (!alive) return;
    draw();
    // Shown means read: the badge goes out.
    if (data.unread) api('POST', '/api/notices/seen').then(() => paintNoticeBadge(0)).catch(() => {});
  };
  $('#nrefresh').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    await load('POST', '/api/notices/refresh');
    if ($('#nrefresh')) $('#nrefresh').disabled = false;
  });
  await load();
}

function render() {
  const route = (location.hash.replace(/^#\/?/, '') || 'studio').split('?')[0];
  routeCleanup?.();
  routeCleanup = null;
  state.route = ['studio', 'photo', 'film', 'canvas', 'voice', 'reel', 'videos', 'wallet', 'prices', 'admin', 'expenses', 'notices'].includes(route) ? route : 'studio';
  if (PM() && state.route === 'wallet') state.route = 'expenses';
  if (!PM() && state.route === 'expenses') state.route = 'wallet';
  $$('[data-route]').forEach((a) => a.classList.toggle('active', a.dataset.route === state.route));
  $('#tabMore')?.classList.toggle('active', ['voice', 'reel', 'prices', 'admin', 'notices'].includes(state.route));
  $('#tabMoreMenu')?.setAttribute('hidden', '');
  $('#tabMore')?.setAttribute('aria-expanded', 'false');
  ({ studio: renderStudio, photo: renderPhoto, film: renderFilm, canvas: renderCanvas, voice: renderVoice, reel: renderReel, videos: renderVideos, wallet: renderWallet, prices: renderPrices, admin: renderAdmin, expenses: renderExpenses, notices: renderNotices })[state.route]();
  schedulePoll();
}

window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
});

// The bottom tab bar's real height, so pinned buttons sit right above it.
function measureTabbar() {
  const bar = $('#tabbar');
  const h = bar && getComputedStyle(bar).display !== 'none' ? bar.offsetHeight : 0;
  document.documentElement.style.setProperty('--tabbar-h', `${h}px`);
}
window.addEventListener('resize', measureTabbar);
// «Ещё» in the phone tab bar: opens the menu of less used pages; a tap elsewhere closes it.
document.addEventListener('click', (e) => {
  const menu = $('#tabMoreMenu');
  if (!menu) return;
  const btn = e.target.closest('#tabMore');
  if (!btn && e.target.closest('#tabMoreMenu')) return;
  const open = btn ? menu.hidden : false;
  menu.hidden = !open;
  $('#tabMore').setAttribute('aria-expanded', String(open));
});

(async function init() {
  applyStaticI18n();
  measureTabbar();
  try {
    const cfg = await loadConfig();
    if (cfg.personalMode) {
      $$('#navAdmin, #tabAdmin').forEach((el) => (el.dataset.i18n = 'nav.settings'));
      applyStaticI18n();
    }
    setUser(cfg.user);
    if (!cfg.personalMode || cfg.user) await Promise.all([loadModels(), loadJobs()]);
  } catch (err) {
    toast(errText(err), 'error');
  }
  render();
})();
