// ArtStudio canvas: an infinite board of nodes (text, picture, video, audio) wired together.
// Text feeds prompts, pictures/videos/audio feed references; generation runs through our API.
import { checkReferences } from './specRules.js';
import { ic } from './icons.js';
import { refPictures } from './refPictures.js';

const STR = {
  ru: {
    'nav.canvas': 'Холст',
    'cv.tab.nodes': 'Холст', 'cv.tab.media': 'Медиа', 'cv.tab.prompts': 'Промпты',
    'cv.search': 'Поиск узлов…', 'cv.noNodes': 'На холсте пока нет узлов. Добавьте их кнопками внизу.',
    'cv.node.text': 'Текст', 'cv.node.image': 'Картинка', 'cv.node.video': 'Видео', 'cv.node.audio': 'Аудио',
    'cv.add.text': 'Текст (промпт)', 'cv.add.image': 'Картинка (генерация)', 'cv.add.video': 'Видео (генерация)', 'cv.add.audio': 'Аудио',
    'cv.upload': 'Загрузить файл', 'cv.undo': 'Отменить (Ctrl+Z)', 'cv.redo': 'Повторить (Ctrl+Shift+Z)',
    'cv.zoomIn': 'Приблизить', 'cv.zoomOut': 'Отдалить', 'cv.fit': 'Показать всё', 'cv.help': 'Подсказки',
    'cv.saved': 'Сохранено', 'cv.saving': 'Сохраняем…', 'cv.saveError': 'Не сохранилось — повторим',
    'cv.new': 'Новый холст', 'cv.rename': 'Переименовать', 'cv.delete': 'Удалить холст', 'cv.deleteConfirm': 'Удалить холст «{t}»? Файлы останутся в «Медиа».',
    'cv.untitled': 'Холст {n}', 'cv.titlePh': 'Название холста',
    'cv.textPh': 'Напишите идею или промпт. Подключите этот узел к картинке или видео — текст станет их описанием.',
    'cv.imagePh': 'Опишите картинку… или подключите узел «Текст»',
    'cv.videoPh': 'Опишите видео: действие, камера, стиль… или подключите узел «Текст»',
    'cv.enhance': 'Улучшить', 'cv.enhanceTitle': 'ИИ посмотрит на подключённые картинки и видео и перепишет идею в промпт под выбранную модель',
    'cv.translate': 'EN', 'cv.translateTitle': 'Перевести на английский', 'cv.toLibrary': 'В библиотеку',
    'cv.tokens': 'токенов: {n}', 'cv.enhanced': 'Промпт улучшен (модель {m}{c})', 'cv.savedPrompt': 'Сохранено в «Промпты»',
    'cv.transparent': 'Прозрачный фон (PNG)',
    'cv.model': 'Модель', 'cv.channel': 'Канал', 'cv.from': 'от', 'cv.channels': 'каналов: {n}', 'cv.ratio': 'Кадр', 'cv.quality': 'Качество', 'cv.autoQuality': 'Авто', 'cv.duration': 'Длина',
    'cv.generate': 'Сгенерировать', 'cv.createVideo': 'Создать видео', 'cv.regenerate': 'Ещё вариант',
    'cv.editAi': 'Изменить с ИИ', 'cv.hideGen': 'Скрыть настройки',
    'cv.genImage': 'Рисуем картинку… обычно 30–120 сек', 'cv.genVideo': 'Генерируем видео…', 'cv.queued': 'В очереди…',
    'cv.retry': '888API перегружен, денег не взял — отправим ещё раз сами в {t}',
    'cv.review': 'Ответ 888API потерялся — проверяем статус задачи автоматически. Повторно не отправляем, чтобы не списать дважды.',
    'cv.check': 'Проверить сейчас', 'cv.checking': 'Проверяем…', 'cv.inVideos': 'Подробнее в «Мои видео»',
    'cv.failed': 'Не получилось', 'cv.refunded': 'деньги вернулись на баланс',
    'cv.m.back': '↩ 888API вернул ¥{n}', 'cv.m.none': '888API денег не взял', 'cv.m.noRefund': '888API взял ¥{n}, возврата пока нет',
    'cv.modelDown': 'Модель сейчас не отвечает в 888API — лучше выбрать другую.', 'cv.lowRating': 'У модели низкий рейтинг ({n}) — видео часто не получаются.',
    'cv.empty.image': 'Здесь появится картинка', 'cv.empty.video': 'Здесь появится видео', 'cv.empty.audio': 'Загрузите аудиофайл',
    'cv.inputs': 'Входы', 'cv.inputsHint': 'Нажмите на метку, чтобы вставить её в описание',
    'cv.autoTags': '{tags} добавятся в конец описания автоматически', 'cv.badTag': 'В описании есть {tag}, а такого входа нет',
    'cv.connectHint': 'Тяните от правой точки узла к другому узлу, чтобы связать',
    'cv.needPrompt': 'Напишите описание или подключите узел «Текст»',
    'cv.inputNotReady': 'Узел «{n}» ещё пустой — сначала создайте или загрузите в нём файл',
    'cv.tooMany': 'Модель принимает не больше: {lim}', 'cv.lim.image': 'картинок — {n}', 'cv.lim.video': 'видео — {n}', 'cv.lim.audio': 'аудио — {n}', 'cv.needImage': 'Эта модель работает только по фото — подключите картинку',
    'cv.audioNeedsImage': 'Аудио нужно дополнить картинкой или видео',
    'cv.cantConnect': 'Так соединить нельзя: {a} → {b}', 'cv.loop': 'Получилась бы петля',
    'cv.done.image': 'Картинка готова: {n}', 'cv.done.video': 'Видео готово: {n}', 'cv.fail': 'Не получилось: {n}',
    'cv.sideResize': 'Потяните, чтобы изменить ширину (двойной щелчок — как было)', 'cv.dup': 'Дублировать', 'cv.del': 'Удалить', 'cv.download': 'Скачать', 'cv.open': 'Открыть',
    'cv.edgeDel': '✕ Удалить связь',
    'cv.media.all': 'Все', 'cv.media.image': 'Фото', 'cv.media.video': 'Видео', 'cv.media.audio': 'Аудио',
    'cv.media.empty': 'Здесь будут загруженные файлы, созданные картинки и видео.',
    'cv.f.all': 'Все файлы', 'cv.f.board': 'Этот холст', 'cv.f.none': 'Без папки', 'cv.f.folders': 'Папки',
    'cv.f.new': 'Новая папка', 'cv.f.newPrompt': 'Название папки (например, проект или клиент):', 'cv.f.rename': 'Переименовать папку',
    'cv.f.delete': 'Удалить папку', 'cv.f.deleteConfirm': 'Удалить папку «{n}»? Файлы останутся в медиатеке, без папки.',
    'cv.f.move': 'В папку…', 'cv.f.moveTo': 'Переместить в папку', 'cv.f.out': 'Убрать из папки', 'cv.f.moved': 'Перемещено в «{n}»',
    'cv.f.emptyFolder': 'В этой папке пока пусто. Загрузите файл, пока папка открыта, или перенесите сюда файл кнопкой с папкой.',
    'cv.f.emptyBoard': 'На этом холсте пока нет файлов.', 'cv.f.uploadInto': 'Новые файлы и результаты этого холста попадут в «{n}»',
    'cv.media.hint': 'Перетащите на холст или нажмите, чтобы добавить',
    'cv.media.delConfirm': 'Удалить файл из медиатеки? Узлы на холстах, где он используется, станут пустыми.',
    'cv.media.delAll': 'Удалить все', 'cv.media.delAllDone': 'Удалено файлов: {n}',
    'cv.media.delAllConfirm': 'Удалить все файлы из медиатеки ({n} шт.){k}? Это нельзя отменить. Узлы на холстах с этими файлами станут пустыми. Готовые видео останутся в «Мои видео».',
    'cv.prompts.mine': 'Мои промпты', 'cv.prompts.none': 'Сохраняйте удачные тексты кнопкой «В библиотеку» в узле «Текст».',
    'cv.prompts.templates': 'Шаблоны', 'cv.prompts.hint': 'Нажмите — появится узел «Текст»',
    'cv.uploading': 'Загружаем {n}…', 'cv.uploadFail': '{n}: {e}',
    'cv.overBudget': 'Генерация превысит бюджет месяца. Всё равно создать?',
    'cv.priceApprox': '≈ {p}', 'cv.hist': '{i} из {n}',
    'cv.help.title': 'Как работает холст',
    'cv.help.body': `<ol class="steps-list">
      <li><b>Добавьте узлы</b> кнопками внизу: «Текст» — идея или промпт, «Картинка» и «Видео» — генерация, «Аудио» — музыка или голос.</li>
      <li><b>Свяжите узлы</b>: потяните от точки справа у одного узла к другому. Текст станет описанием, картинки, видео и аудио — референсами (@image1, @video1, @audio1).</li>
      <li><b>Нажмите «Сгенерировать»</b> в узле. Цена видна на кнопке, расходы попадают в «Расходы».</li>
      <li>Готовую картинку можно подключить к видео или к другой картинке — так строится цепочка: идея → кадр → ролик.</li>
      <li>«Улучшить» переписывает идею на русском или узбекском в подробный английский промпт (стоит меньше 1 сума).</li>
    </ol>
    <p class="muted small" style="margin-top:14px">Мышь: тяните фон — перемещение, колесо — масштаб. Клавиши: Delete — удалить, Ctrl+D — дублировать, Ctrl+Z / Ctrl+Shift+Z — отмена и повтор. Файлы можно перетащить прямо на холст. Всё сохраняется автоматически.</p>`,
  },
  uz: {
    'nav.canvas': 'Ijod maydoni',
    'cv.tab.nodes': 'Bloklar', 'cv.tab.media': 'Media', 'cv.tab.prompts': 'Promptlar',
    'cv.search': 'Tugunlarni qidirish…', 'cv.noNodes': "Ijod maydonida hali tugun yo'q. Pastdagi tugmalar bilan qo'shing.",
    'cv.node.text': 'Matn', 'cv.node.image': 'Rasm', 'cv.node.video': 'Video', 'cv.node.audio': 'Audio',
    'cv.add.text': 'Matn (prompt)', 'cv.add.image': 'Rasm (generatsiya)', 'cv.add.video': 'Video (generatsiya)', 'cv.add.audio': 'Audio',
    'cv.upload': 'Fayl yuklash', 'cv.undo': 'Bekor qilish (Ctrl+Z)', 'cv.redo': 'Qaytarish (Ctrl+Shift+Z)',
    'cv.zoomIn': 'Yaqinlashtirish', 'cv.zoomOut': 'Uzoqlashtirish', 'cv.fit': "Hammasini ko'rsatish", 'cv.help': 'Yordam',
    'cv.saved': 'Saqlandi', 'cv.saving': 'Saqlanmoqda…', 'cv.saveError': 'Saqlanmadi — qayta urinamiz',
    'cv.new': 'Yangi ijod maydoni', 'cv.rename': "Nomini o'zgartirish", 'cv.delete': "Ijod maydonini o'chirish", 'cv.deleteConfirm': "«{t}» ijod maydoni o'chirilsinmi? Fayllar «Media»da qoladi.",
    'cv.untitled': 'Ijod maydoni {n}', 'cv.titlePh': 'Ijod maydoni nomi',
    'cv.textPh': "G'oya yoki promptni yozing. Bu tugunni rasm yoki videoga ulang — matn ularning tavsifi bo'ladi.",
    'cv.imagePh': 'Rasmni tasvirlang… yoki «Matn» tugunini ulang',
    'cv.videoPh': 'Videoni tasvirlang: harakat, kamera, uslub… yoki «Matn» tugunini ulang',
    'cv.enhance': 'Yaxshilash', 'cv.enhanceTitle': "Sun'iy intellekt ulangan rasm va videolarni ko'radi va g'oyani tanlangan modelga mos promptga aylantiradi",
    'cv.translate': 'EN', 'cv.translateTitle': 'Ingliz tiliga tarjima', 'cv.toLibrary': 'Kutubxonaga',
    'cv.tokens': 'tokenlar: {n}', 'cv.enhanced': 'Prompt yaxshilandi (model {m}{c})', 'cv.savedPrompt': '«Promptlar»ga saqlandi',
    'cv.transparent': 'Shaffof fon (PNG)',
    'cv.model': 'Model', 'cv.channel': 'Kanal', 'cv.from': 'min.', 'cv.channels': 'kanallar: {n}', 'cv.ratio': 'Kadr', 'cv.quality': 'Sifat', 'cv.autoQuality': 'Avto', 'cv.duration': 'Davomiylik',
    'cv.generate': 'Yaratish', 'cv.createVideo': 'Video yaratish', 'cv.regenerate': 'Yana variant',
    'cv.editAi': "Sun'iy intellekt bilan o'zgartirish", 'cv.hideGen': 'Sozlamalarni yashirish',
    'cv.genImage': 'Rasm chizilmoqda… odatda 30–120 soniya', 'cv.genVideo': 'Video yaratilmoqda…', 'cv.queued': 'Navbatda…',
    'cv.retry': "888API ortiqcha yuklangan, pul olmadi — {t} da o'zimiz qayta yuboramiz",
    'cv.review': "888API javobi yo'qoldi — vazifa holatini avtomatik tekshiryapmiz. Ikki marta yechilmasligi uchun qayta yubormaymiz.",
    'cv.check': 'Hozir tekshirish', 'cv.checking': 'Tekshirilmoqda…', 'cv.inVideos': "Batafsil «Videolarim»da",
    'cv.failed': 'Muvaffaqiyatsiz', 'cv.refunded': 'pul balansga qaytdi',
    'cv.m.back': '↩ 888API ¥{n} qaytardi', 'cv.m.none': '888API pul olmadi', 'cv.m.noRefund': '888API ¥{n} oldi, hali qaytmadi',
    'cv.modelDown': "Model hozir 888API'da javob bermayapti — boshqasini tanlang.", 'cv.lowRating': "Model reytingi past ({n}) — videolar ko'pincha chiqmaydi.",
    'cv.empty.image': 'Bu yerda rasm paydo bo\'ladi', 'cv.empty.video': 'Bu yerda video paydo bo\'ladi', 'cv.empty.audio': 'Audio faylni yuklang',
    'cv.inputs': 'Kirishlar', 'cv.inputsHint': "Tavsifga qo'shish uchun belgini bosing",
    'cv.autoTags': "{tags} tavsif oxiriga avtomatik qo'shiladi", 'cv.badTag': "Tavsifda {tag} bor, lekin bunday kirish yo'q",
    'cv.connectHint': "Bog'lash uchun tugunning o'ng nuqtasidan boshqa tugunga torting",
    'cv.needPrompt': 'Tavsif yozing yoki «Matn» tugunini ulang',
    'cv.inputNotReady': "«{n}» tuguni hali bo'sh — avval unda fayl yarating yoki yuklang",
    'cv.tooMany': 'Model ko\'pi bilan qabul qiladi: {lim}', 'cv.lim.image': 'rasm — {n}', 'cv.lim.video': 'video — {n}', 'cv.lim.audio': 'audio — {n}', 'cv.needImage': 'Bu model faqat rasm bilan ishlaydi — rasmni ulang',
    'cv.audioNeedsImage': "Audioga rasm yoki video qo'shish kerak",
    'cv.cantConnect': "Bunday bog'lab bo'lmaydi: {a} → {b}", 'cv.loop': "Halqa hosil bo'lardi",
    'cv.done.image': 'Rasm tayyor: {n}', 'cv.done.video': 'Video tayyor: {n}', 'cv.fail': 'Muvaffaqiyatsiz: {n}',
    'cv.sideResize': "Kengligini o'zgartirish uchun torting (ikki marta bosish — avvalgidek)", 'cv.dup': 'Nusxalash', 'cv.del': "O'chirish", 'cv.download': 'Yuklab olish', 'cv.open': 'Ochish',
    'cv.edgeDel': "✕ Bog'lanishni o'chirish",
    'cv.media.all': 'Hammasi', 'cv.media.image': 'Rasm', 'cv.media.video': 'Video', 'cv.media.audio': 'Audio',
    'cv.media.empty': 'Bu yerda yuklangan fayllar, yaratilgan rasmlar va videolar bo\'ladi.',
    'cv.f.all': 'Barcha fayllar', 'cv.f.board': 'Shu ijod maydoni', 'cv.f.none': 'Papkasiz', 'cv.f.folders': 'Papkalar',
    'cv.f.new': 'Yangi papka', 'cv.f.newPrompt': 'Papka nomi (masalan, loyiha yoki mijoz):', 'cv.f.rename': "Papka nomini o'zgartirish",
    'cv.f.delete': "Papkani o'chirish", 'cv.f.deleteConfirm': "«{n}» papkasi o'chirilsinmi? Fayllar mediatekada papkasiz qoladi.",
    'cv.f.move': 'Papkaga…', 'cv.f.moveTo': "Papkaga ko'chirish", 'cv.f.out': 'Papkadan chiqarish', 'cv.f.moved': "«{n}» papkasiga ko'chirildi",
    'cv.f.emptyFolder': "Bu papka hozircha bo'sh. Papka ochiq paytda fayl yuklang yoki papka tugmasi bilan fayl ko'chiring.",
    'cv.f.emptyBoard': "Bu ijod maydonida hozircha fayl yo'q.", 'cv.f.uploadInto': "Yangi fayllar va shu ijod maydoni natijalari «{n}» papkasiga tushadi",
    'cv.media.hint': "Ijod maydoniga sudrang yoki qo'shish uchun bosing",
    'cv.media.delConfirm': "Fayl mediatekadan o'chirilsinmi? U ishlatilgan tugunlar bo'sh qoladi.",
    'cv.media.delAll': "Hammasini o'chirish", 'cv.media.delAllDone': "O'chirildi: {n} ta fayl",
    'cv.media.delAllConfirm': "Mediatekadagi barcha fayllar ({n} ta){k} o'chirilsinmi? Buni qaytarib bo'lmaydi. Shu fayllar ishlatilgan tugunlar bo'sh qoladi. Tayyor videolar «Mening videolarim»da qoladi.",
    'cv.prompts.mine': 'Mening promptlarim', 'cv.prompts.none': "Yaxshi matnlarni «Matn» tugunidagi «Kutubxonaga» tugmasi bilan saqlang.",
    'cv.prompts.templates': 'Shablonlar', 'cv.prompts.hint': "Bosing — «Matn» tuguni paydo bo'ladi",
    'cv.uploading': '{n} yuklanmoqda…', 'cv.uploadFail': '{n}: {e}',
    'cv.overBudget': 'Generatsiya oylik byudjetdan oshadi. Baribir yaratilsinmi?',
    'cv.priceApprox': '≈ {p}', 'cv.hist': '{i} / {n}',
    'cv.help.title': 'Ijod maydoni qanday ishlaydi',
    'cv.help.body': `<ol class="steps-list">
      <li><b>Tugunlarni qo'shing</b>: «Matn» — g'oya yoki prompt, «Rasm» va «Video» — generatsiya, «Audio» — musiqa yoki ovoz.</li>
      <li><b>Tugunlarni bog'lang</b>: bir tugunning o'ng nuqtasidan boshqasiga torting. Matn tavsif bo'ladi, rasm, video va audio — referens (@image1, @video1, @audio1).</li>
      <li>Tugunda <b>«Yaratish»</b>ni bosing. Narx tugmada ko'rinadi, xarajat «Xarajatlar»ga yoziladi.</li>
      <li>Tayyor rasmni videoga yoki boshqa rasmga ulash mumkin: g'oya → kadr → video.</li>
      <li>«Yaxshilash» o'zbek yoki rus tilidagi g'oyani batafsil inglizcha promptga aylantiradi (1 so'mdan arzon).</li>
    </ol>
    <p class="muted small" style="margin-top:14px">Sichqoncha: fonni torting — siljitish, g'ildirak — masshtab. Tugmalar: Delete — o'chirish, Ctrl+D — nusxa, Ctrl+Z / Ctrl+Shift+Z — bekor qilish va qaytarish. Fayllarni to'g'ridan-to'g'ri ijod maydoniga sudrash mumkin. Hammasi avtomatik saqlanadi.</p>`,
  },
};

const TEMPLATES = {
  ru: [
    ['Предметная съёмка', 'Товар на чистом светлом фоне, мягкий студийный свет, аккуратные отражения, премиальная реклама, крупный план, высокая детализация'],
    ['Кинематографично', 'Кинематографичный кадр, широкоугольный объектив, мягкий контровой свет, лёгкая дымка, плавное движение камеры, плёночная цветокоррекция'],
    ['Модель в одежде', 'Модель в @image1 идёт по улице вечернего Ташкента, камера плавно следует за ней, тёплый свет фонарей, fashion-съёмка'],
    ['Еда крупным планом', 'Узбекский плов в казане, пар поднимается, медленный наезд камеры, тёплый свет, аппетитно, макро'],
    ['Город ночью', 'Аэросъёмка ночного города, неоновые огни, медленный пролёт камеры, кинематографичный стиль'],
    ['Оживить фото', 'Оживи @image1: лёгкое естественное движение, ветер в волосах, моргание, камера медленно приближается'],
    ['Сменить стиль', 'Тот же сюжет, что на @image1, в стиле акварельной иллюстрации, мягкие пастельные цвета'],
    ['Логотип', 'Логотип с @image1 собирается из светящихся частиц на тёмном фоне, эффектное появление, 3D, блики'],
  ],
  uz: [
    ['Mahsulot surati', "Mahsulot toza och fonda, yumshoq studiya yorug'i, aks ettirishlar, premium reklama, yaqin plan, yuqori detallar"],
    ['Kinematografik', "Kinematografik kadr, keng burchakli obyektiv, yumshoq kontr yorug'lik, yengil tuman, kamera ravon harakati"],
    ['Kiyimdagi model', "@image1 dagi model kechki Toshkent ko'chasida yuradi, kamera ravon kuzatadi, chiroqlarning iliq yorug'i, fashion surat"],
    ['Taom yaqin planda', "Qozondagi o'zbek oshi, bug' ko'tariladi, kamera sekin yaqinlashadi, iliq yorug'lik, makro"],
    ['Tungi shahar', "Tungi shaharning havodan surati, neon chiroqlar, kamera sekin uchadi, kinematografik uslub"],
    ['Rasmni jonlantirish', "@image1 ni jonlantir: tabiiy yengil harakat, sochlarda shamol, ko'z qisish, kamera sekin yaqinlashadi"],
    ['Uslubni almashtirish', "@image1 dagi syujet akvarel illyustratsiya uslubida, yumshoq pastel ranglar"],
    ['Logotip', "@image1 dagi logotip qorong'i fonda yorqin zarrachalardan yig'iladi, 3D, yorqin aks"],
  ],
};

const TYPES = {
  text: { icon: ic('text'), width: 300, out: 'text', accepts: [] },
  image: { icon: ic('image'), width: 320, out: 'image', accepts: ['text', 'image'] },
  video: { icon: ic('video'), width: 340, out: 'video', accepts: ['text', 'image', 'video', 'audio'] },
  audio: { icon: ic('music'), width: 280, out: 'audio', accepts: [] },
};
const PORT_Y = 22;
const ACTIVE = new Set(['submitting', 'queued', 'in_progress']);
const IMG_PREFERRED = ['gpt-image-2.6', 'gpt-image-2', 'seedream-5.5', 'gemini-3.1-flash-image-preview'];

const uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Mount the canvas page into `root`. Returns a cleanup function. */
export function mountCanvas(root, ctx) {
  const { api, esc, sum, toast, errText, openModal, closeModal, I18N } = ctx;
  for (const l of Object.keys(STR)) Object.assign(I18N[l], STR[l]);
  const t = ctx.t;
  const lang = ctx.lang();

  const S = {
    list: [], // [{id,title}]
    id: null,
    title: '',
    nodes: [],
    edges: [],
    view: { x: 80, y: 60, z: 1 },
    selected: null, // node id
    selectedEdge: null,
    imageModels: [],
    textModel: null,
    media: [],
    mediaFilter: '',
    folders: [],
    folder: '', // '' all · 'board' files on this canvas · 'none' no folder · a folder id (kept per canvas)
    prompts: [],
    tab: localStorage.getItem('vt_cv_tab') || 'nodes',
    search: '',
    undo: [],
    redo: [],
    snapshot: '',
    typingAt: 0,
    saveTimer: null,
    saveState: 'saved',
    pollTimer: null,
    dead: false,
    sidebar: window.innerWidth > 900,
  };
  const listeners = [];
  const on = (el, ev, fn, opts) => {
    el.addEventListener(ev, fn, opts);
    listeners.push(() => el.removeEventListener(ev, fn, opts));
  };

  // ---------------------------------------------------------------- layout
  root.innerHTML = `
    <div class="cv" id="cv">
      <aside class="cv-side" id="cvSide">
        <div class="cv-tabs">
          <button data-tab="nodes">${t('cv.tab.nodes')}</button>
          <button data-tab="media">${t('cv.tab.media')}</button>
          <button data-tab="prompts">${t('cv.tab.prompts')}</button>
        </div>
        <div class="cv-side-body" id="cvSideBody"></div>
        <div class="cv-side-resize" id="cvSideResize" tabindex="0" role="separator" aria-orientation="vertical" title="${esc(t('cv.sideResize'))}"></div>
      </aside>
      <section class="cv-main">
        <div class="cv-top">
          <button class="icon-btn" id="cvToggleSide" title="Панель" aria-label="Панель"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
          <select class="cv-board-select" id="cvBoards"></select>
          <input class="cv-title" id="cvTitle" maxlength="80" placeholder="${esc(t('cv.titlePh'))}" />
          <button class="icon-btn" id="cvNew" title="${esc(t('cv.new'))}"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>
          <button class="icon-btn" id="cvDelete" title="${esc(t('cv.delete'))}"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>
          <span class="cv-save dim small" id="cvSave"></span>
          <button class="icon-btn" id="cvHelp" title="${esc(t('cv.help'))}" style="margin-left:auto"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 015 0c0 1.7-2.5 2-2.5 4M12 17h.01"/></svg></button>
        </div>
        <div class="cv-viewport" id="cvView">
          <div class="cv-world" id="cvWorld">
            <svg class="cv-edges" id="cvEdges"><g id="cvEdgeLayer"></g><path id="cvTemp" class="cv-edge-temp" d=""/></svg>
            <div id="cvNodes"></div>
          </div>
          <button class="btn btn-sm cv-edge-del" id="cvEdgeDel" hidden>${t('cv.edgeDel')}</button>
          <div class="cv-empty" id="cvEmpty" hidden>
            <div class="cv-empty-ic">${ic('nodes')}</div>
            <div>${t('cv.noNodes')}</div>
            <div class="dim small" style="margin-top:6px">${t('cv.connectHint')}</div>
          </div>
          <div class="cv-drop" id="cvDrop" hidden>${ic('download')}</div>
        </div>
        <div class="cv-toolbar">
          <button class="icon-btn" data-tool="undo" title="${esc(t('cv.undo'))}"><svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/></svg></button>
          <button class="icon-btn" data-tool="redo" title="${esc(t('cv.redo'))}"><svg viewBox="0 0 24 24"><path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 000 10h3"/></svg></button>
          <span class="cv-sep"></span>
          <button class="cv-tool" data-add="text" title="${esc(t('cv.add.text'))}"><span>${ic('text')}</span><small>${t('cv.node.text')}</small></button>
          <button class="cv-tool" data-add="image" title="${esc(t('cv.add.image'))}"><span>${ic('image')}</span><small>${t('cv.node.image')}</small></button>
          <button class="cv-tool" data-add="video" title="${esc(t('cv.add.video'))}"><span>${ic('video')}</span><small>${t('cv.node.video')}</small></button>
          <button class="cv-tool" data-add="audio" title="${esc(t('cv.add.audio'))}"><span>${ic('music')}</span><small>${t('cv.node.audio')}</small></button>
          <span class="cv-sep"></span>
          <button class="cv-tool" data-tool="upload" title="${esc(t('cv.upload'))}"><span>${ic('upload')}</span><small>${t('cv.upload').split(' ')[0]}</small></button>
          <span class="cv-sep"></span>
          <button class="icon-btn" data-tool="zoomOut" title="${esc(t('cv.zoomOut'))}"><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button>
          <span class="cv-zoom" id="cvZoom">100%</span>
          <button class="icon-btn" data-tool="zoomIn" title="${esc(t('cv.zoomIn'))}"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>
          <button class="icon-btn" data-tool="fit" title="${esc(t('cv.fit'))}"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
        </div>
        <input type="file" id="cvFile" hidden multiple accept="image/png,image/jpeg,image/webp,video/mp4,video/quicktime,audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a" />
      </section>
    </div>`;

  const $ = (sel) => root.querySelector(sel);
  const view = $('#cvView');
  const world = $('#cvWorld');
  const nodesEl = $('#cvNodes');
  const edgeLayer = $('#cvEdgeLayer');
  const tempPath = $('#cvTemp');

  const layout = () => {
    const top = document.querySelector('.topbar')?.offsetHeight || 0;
    const tab = document.querySelector('.tabbar');
    const bottom = tab && getComputedStyle(tab).display !== 'none' ? tab.offsetHeight : 0;
    root.style.top = `${top}px`;
    root.style.bottom = `${bottom}px`;
  };
  document.body.classList.add('canvas-mode');
  layout();
  on(window, 'resize', layout);
  $('#cv').classList.toggle('side-hidden', !S.sidebar);

  // The left panel's width: drag its right edge (kept between visits), double-click for the default.
  const SIDE_DEFAULT = 270;
  const sideMax = () => Math.max(240, Math.min(720, Math.round(window.innerWidth * 0.6)));
  const setSideWidth = (w, save = true) => {
    const width = Math.round(Math.min(sideMax(), Math.max(220, Number(w) || SIDE_DEFAULT)));
    $('#cv').style.setProperty('--cv-side-w', `${width}px`);
    if (save) localStorage.setItem('vt_cv_side_w', String(width));
    return width;
  };
  setSideWidth(localStorage.getItem('vt_cv_side_w') || SIDE_DEFAULT, false);
  on($('#cvSideResize'), 'pointerdown', (e) => {
    e.preventDefault();
    const handle = e.currentTarget;
    const startX = e.clientX;
    const startW = $('#cvSide').getBoundingClientRect().width;
    handle.setPointerCapture(e.pointerId);
    document.body.classList.add('cv-resizing');
    const move = (ev) => setSideWidth(startW + ev.clientX - startX);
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
  on($('#cvSideResize'), 'dblclick', () => setSideWidth(SIDE_DEFAULT));
  on($('#cvSideResize'), 'keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      setSideWidth($('#cvSide').getBoundingClientRect().width + (e.key === 'ArrowRight' ? 20 : -20));
    }
  });
  on(window, 'resize', () => setSideWidth(localStorage.getItem('vt_cv_side_w') || SIDE_DEFAULT, false));

  // ---------------------------------------------------------------- helpers
  const node = (id) => S.nodes.find((n) => n.id === id);
  const nodeEl = (id) => nodesEl.querySelector(`[data-node="${id}"]`);
  const typeName = (type) => t(`cv.node.${type}`);
  const videoModels = () => ctx.state.models || [];
  const findVideoModel = (id) => videoModels().find((m) => m.id === id);
  const findImageModel = (id) => S.imageModels.find((m) => m.id === id);

  // kie.ai and Brioi models are priced per resolution; without one, the cheapest (m.prices) applies.
  function videoPrice(m, seconds, res, withVideo = false) {
    if (!m) return 0;
    const table = (withVideo && res && m.pricesWithVideo?.[res]) || (res && m.pricesByRes?.[res]) || m.prices;
    if (table[seconds] !== undefined) return table[seconds];
    return table[m.durations[0]];
  }
  const imagePrice = (m, res) => (res && m.pricesByRes?.[res]) ?? m.priceUzs;
  // Models that bill the reference videos' seconds too (HappyWan…): their length, when every input knows it.
  function refVideoSeconds(m, vids) {
    if (!m?.refVideoBilling || !m.perSecond || !vids.length) return 0;
    const secs = vids.map((x) => Number(x.data.seconds) || 0);
    return secs.every((v) => v > 0) ? secs.reduce((a, b) => a + b, 0) : 0;
  }
  const nameOf = (m) => m.name || m.id;
  const VIA = { kie: ' · kie.ai', brioi: ' · Brioi' };
  const via = (m) => VIA[m.provider] || '';

  // ---- grouping for the model lists: family (optgroup) → line → channel
  // 888API spells some families in Chinese or by vendor: one readable name per family.
  const FAMILY_ALIAS = { 'GPT 图片': 'GPT Image', GPT: 'GPT Image', OpenAI: 'GPT Image', '可灵': 'Kling', '可灵图片': 'Kling', ByteDance: 'Seedream', Gemini: 'Nano Banana' };
  const familyOf = (m) => {
    const f = FAMILY_ALIAS[m.family] || m.family || '';
    return /[^\x00-\x7f]/.test(f) ? m.lineName || m.name || m.id : f || m.lineName || m.name || m.id;
  };
  const lineOf = (m) => m.lineName || m.name || m.id;
  const RES_RANK = { '360P': 0.5, '480P': 1, '720P': 2, '768P': 2.5, '1080P': 3, '2K': 4, '4K': 5 };
  const resRank = (r) => RES_RANK[String(r).toUpperCase()] ?? 0;
  const minRes = () => ctx.state.form?.minRes || '720P';
  const resOk = (r) => minRes() === 'all' || resRank(r) >= resRank(minRes());
  const modelResOk = (m) => !m.resolutions?.length || m.resolutions.some(resOk);
  const score = (x) => (x.down ? -1 : x.rating?.score ?? -0.5);
  /** 5-second price at the lowest allowed resolution (a variant group: its cheapest allowed variant). */
  const cheap5 = (x) => {
    const secs = (y) => (y.durations.includes(5) ? 5 : y.durations[0]);
    const vs = (x.variants || []).map((v) => findVideoModel(v.id)).filter(Boolean);
    const okVs = vs.filter((y) => y.resolutions.some(resOk));
    if (okVs.length > 1 || (okVs.length && !x.resolutions.some(resOk))) return Math.min(...okVs.map((y) => videoPrice(y, secs(y))));
    const res = [...x.resolutions].sort((a, b) => resRank(a) - resRank(b)).find(resOk);
    return videoPrice(x, secs(x), x.pricesByRes && res ? res : undefined);
  };
  /** Channels first by rating, then by price. */
  const byQuality = (a, b) => score(b) - score(a) || cheap5(a) - cheap5(b);

  /** `<select>` with `<optgroup>`s: groups = [[label, [[value, text], …]], …]. */
  function selGroups(field, groups, value) {
    const opt = ([v, label]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(label)}</option>`;
    return `<select class="select cv-select" data-field="${field}">${groups
      .map(([g, opts]) => (groups.length > 1 ? `<optgroup label="${esc(g)}">${opts.map(opt).join('')}</optgroup>` : opts.map(opt).join('')))
      .join('')}</select>`;
  }

  /** Video lines: [{ family, line, list(channels: one model per variant group) }], best families first. */
  function videoLines(current) {
    const all = videoModels();
    const ok = all.filter(modelResOk);
    const pool = ok.length ? ok : all;
    const lines = new Map();
    for (const m of pool) {
      const key = lineOf(m);
      if (!lines.has(key)) lines.set(key, { family: familyOf(m), line: key, groups: new Map() });
      // 888API sells each resolution as its own model: one entry per variant group (quality picks the rest).
      const gk = m.variants?.length > 1 ? m.familyName || m.id : m.id;
      const L = lines.get(key);
      if (!L.groups.has(gk)) L.groups.set(gk, []);
      L.groups.get(gk).push(m);
    }
    const out = [];
    for (const L of lines.values()) {
      const lowRes = (x) => Math.min(...x.resolutions.filter(resOk).map(resRank), 99);
      const list = [...L.groups.values()].map((ms) => ms.find((x) => x.id === current?.id) || [...ms].sort((a, b) => lowRes(a) - lowRes(b) || byQuality(a, b))[0]);
      list.sort(byQuality);
      out.push({ family: L.family, line: L.line, list });
    }
    if (current && !out.some((L) => L.list.some((x) => x.id === current.id))) {
      // The node's model is hidden by the quality filter: keep it choosable.
      const L = out.find((x) => x.line === lineOf(current));
      if (L) L.list.unshift(current);
      else out.push({ family: familyOf(current), line: lineOf(current), list: [current] });
    }
    return out;
  }
  /** The channel to take when a line is picked: best rated, cheapest, allowed resolution. */
  function bestOfLine(line) {
    const L = videoLines().find((x) => x.line === line);
    if (!L) return null;
    const m = L.list.find((x) => !x.down) || L.list[0];
    const v = m.variants?.find((x) => resOk(x.resolution) && findVideoModel(x.id));
    return v && !m.resolutions.some(resOk) ? findVideoModel(v.id) : m;
  }
  /** Group a list into [[family, items]] keeping families in first-seen order of the sorted list. */
  function byFamily(list, famOf) {
    const g = new Map();
    for (const x of list) {
      const f = famOf(x);
      if (!g.has(f)) g.set(f, []);
      g.get(f).push(x);
    }
    return [...g.entries()];
  }

  function defaultImageModel() {
    const ms = S.imageModels;
    return ms.find((m) => m.featured) || IMG_PREFERRED.map((id) => ms.find((m) => m.id === id)).find(Boolean) || [...ms].sort((a, b) => a.priceUzs - b.priceUzs)[0];
  }

  function nextTitle(type) {
    const n = S.nodes.filter((x) => x.type === type).length + 1;
    return `${typeName(type)} ${n}`;
  }

  /** Incoming edges of a node grouped by source type, in connection order. */
  function inputsOf(n) {
    const out = { text: [], image: [], video: [], audio: [] };
    for (const e of S.edges) {
      if (e.to !== n.id) continue;
      const src = node(e.from);
      if (src) out[TYPES[src.type].out].push(src);
    }
    return out;
  }

  const outputRef = (n) => (n.type === 'text' ? null : n.data.ref || null);
  const outputUrl = (n) => n.data.url || null;

  function composePrompt(n) {
    const ins = inputsOf(n);
    const parts = ins.text.map((x) => String(x.data.text || '').trim()).filter(Boolean);
    const own = String(n.data.prompt || '').trim();
    if (own) parts.push(own);
    return parts.join('\n\n');
  }

  // ---------------------------------------------------------------- history & save
  const TRANSIENT = new Set(['busy', 'sending', 'checking']);
  const serialize = () => JSON.stringify({ nodes: S.nodes, edges: S.edges }, (k, v) => (TRANSIENT.has(k) ? undefined : v));

  function changed({ typing = false } = {}) {
    const snap = serialize();
    if (snap === S.snapshot) return;
    const nowMs = Date.now();
    if (!typing || nowMs - S.typingAt > 1500) {
      S.undo.push(S.snapshot);
      if (S.undo.length > 80) S.undo.shift();
      S.redo = [];
    }
    S.typingAt = typing ? nowMs : 0;
    S.snapshot = snap;
    scheduleSave();
    paintToolbar();
    if (S.tab === 'nodes') renderSide();
  }

  function restore(snap) {
    const d = JSON.parse(snap || '{"nodes":[],"edges":[]}');
    S.nodes = d.nodes;
    S.edges = d.edges;
    S.snapshot = snap;
    S.selected = null;
    S.selectedEdge = null;
    renderAll();
    scheduleSave();
    schedulePoll();
  }

  function undo() {
    if (!S.undo.length) return;
    S.redo.push(S.snapshot);
    restore(S.undo.pop());
  }
  function redo() {
    if (!S.redo.length) return;
    S.undo.push(S.snapshot);
    restore(S.redo.pop());
  }

  function setSaveState(s) {
    S.saveState = s;
    const el = $('#cvSave');
    if (el) el.textContent = s === 'saving' ? t('cv.saving') : s === 'error' ? t('cv.saveError') : s === 'dirty' ? '' : `✓ ${t('cv.saved')}`;
    el?.classList.toggle('err', s === 'error');
  }

  function scheduleSave(delay = 800) {
    if (!S.id) return;
    setSaveState('dirty');
    clearTimeout(S.saveTimer);
    S.saveTimer = setTimeout(save, delay);
  }

  function boardData() {
    return { ...JSON.parse(serialize()), view: S.view, v: 1 };
  }

  async function save() {
    clearTimeout(S.saveTimer);
    if (!S.id) return;
    setSaveState('saving');
    try {
      await api('PUT', `/api/canvases/${S.id}`, { data: boardData() });
      if (S.saveState === 'saving') setSaveState('saved');
    } catch (err) {
      setSaveState('error');
      if (err.status === 413) toast(errText(err), 'error', 7000);
      else S.saveTimer = setTimeout(save, 5000);
    }
  }

  function flush() {
    if (S.id && S.saveState !== 'saved') {
      fetch(`/api/canvases/${S.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: boardData() }),
        credentials: 'same-origin',
        keepalive: true,
      }).catch(() => {});
      S.saveState = 'saved';
    }
  }
  on(window, 'pagehide', flush);

  // ---------------------------------------------------------------- boards
  async function loadBoards() {
    const { canvases } = await api('GET', '/api/canvases');
    S.list = canvases;
    if (!S.list.length) {
      const { canvas } = await api('POST', '/api/canvases', { title: t('cv.untitled', { n: 1 }) });
      S.list = [{ id: canvas.id, title: canvas.title }];
    }
    const last = localStorage.getItem('vt_cv_last');
    await openBoard(S.list.find((c) => c.id === last)?.id || S.list[0].id);
  }

  async function openBoard(id) {
    flush();
    const { canvas } = await api('GET', `/api/canvases/${id}`);
    if (S.dead) return;
    S.id = canvas.id;
    S.title = canvas.title;
    restoreFolder();
    S.nodes = Array.isArray(canvas.data.nodes) ? canvas.data.nodes : [];
    // Flags of a request that was running when the board was saved would block the buttons forever.
    for (const n of S.nodes) {
      if (!n.data) n.data = {};
      delete n.data.busy;
      delete n.data.sending;
      delete n.data.checking;
    }
    S.edges = Array.isArray(canvas.data.edges) ? canvas.data.edges : [];
    S.view = canvas.data.view && Number.isFinite(canvas.data.view.z) ? canvas.data.view : { x: 80, y: 60, z: 1 };
    S.undo = [];
    S.redo = [];
    S.snapshot = serialize();
    S.selected = null;
    localStorage.setItem('vt_cv_last', S.id);
    paintBoards();
    renderAll();
    setSaveState('saved');
    schedulePoll(0);
  }

  function paintBoards() {
    const sel = $('#cvBoards');
    sel.innerHTML = S.list.map((c) => `<option value="${esc(c.id)}" ${c.id === S.id ? 'selected' : ''}>${esc(c.title)}</option>`).join('')
      + `<option value="__new">+ ${esc(t('cv.new'))}</option>`;
    $('#cvTitle').value = S.title;
  }

  on($('#cvBoards'), 'change', async (e) => {
    const v = e.target.value;
    if (v === '__new') return newBoard();
    await openBoard(v).catch((err) => toast(errText(err), 'error'));
  });

  async function newBoard() {
    try {
      flush();
      const { canvas } = await api('POST', '/api/canvases', { title: t('cv.untitled', { n: S.list.length + 1 }) });
      S.list.unshift({ id: canvas.id, title: canvas.title });
      await openBoard(canvas.id);
      $('#cvTitle').focus();
      $('#cvTitle').select();
    } catch (err) {
      toast(errText(err), 'error');
      paintBoards();
    }
  }
  on($('#cvNew'), 'click', newBoard);

  on($('#cvTitle'), 'change', async (e) => {
    const title = e.target.value.trim() || S.title;
    try {
      const r = await api('PUT', `/api/canvases/${S.id}`, { title });
      S.title = r.title;
      const item = S.list.find((c) => c.id === S.id);
      if (item) item.title = r.title;
      paintBoards();
    } catch (err) {
      toast(errText(err), 'error');
    }
  });
  on($('#cvTitle'), 'keydown', (e) => e.key === 'Enter' && e.target.blur());

  on($('#cvDelete'), 'click', async () => {
    if (!confirm(t('cv.deleteConfirm', { t: S.title }))) return;
    try {
      clearTimeout(S.saveTimer);
      await api('DELETE', `/api/canvases/${S.id}`);
      S.list = S.list.filter((c) => c.id !== S.id);
      S.id = null;
      localStorage.removeItem('vt_cv_last');
      await loadBoards();
    } catch (err) {
      toast(errText(err), 'error');
    }
  });

  on($('#cvHelp'), 'click', () => openModal(`<h2>${t('cv.help.title')}</h2><div style="margin-top:14px">${t('cv.help.body')}</div>`));
  on($('#cvToggleSide'), 'click', () => {
    S.sidebar = !S.sidebar;
    $('#cv').classList.toggle('side-hidden', !S.sidebar);
  });
  // Phones: the panel floats over the board; a tap on the board closes it.
  on(root.querySelector('.cv-main'), 'pointerdown', (e) => {
    if (window.innerWidth > 900 || !S.sidebar || e.target.closest('#cvToggleSide')) return;
    S.sidebar = false;
    $('#cv').classList.add('side-hidden');
  }, true);

  // ---------------------------------------------------------------- view transform
  function applyView() {
    const { x, y, z } = S.view;
    world.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
    const g = 24 * z;
    view.style.backgroundSize = `${g}px ${g}px`;
    view.style.backgroundPosition = `${x}px ${y}px`;
    $('#cvZoom').textContent = `${Math.round(z * 100)}%`;
  }

  function zoomAt(factor, cx, cy) {
    const z = clamp(S.view.z * factor, 0.2, 2.5);
    const k = z / S.view.z;
    S.view.x = cx - (cx - S.view.x) * k;
    S.view.y = cy - (cy - S.view.y) * k;
    S.view.z = z;
    applyView();
    scheduleSave(1500);
  }

  function toWorld(clientX, clientY) {
    const r = view.getBoundingClientRect();
    return { x: (clientX - r.left - S.view.x) / S.view.z, y: (clientY - r.top - S.view.y) / S.view.z };
  }

  function viewCenter() {
    const r = view.getBoundingClientRect();
    return toWorld(r.left + r.width / 2, r.top + r.height / 2);
  }

  function fit() {
    if (!S.nodes.length) {
      S.view = { x: 80, y: 60, z: 1 };
      return applyView();
    }
    let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
    for (const n of S.nodes) {
      const el = nodeEl(n.id);
      const w = el?.offsetWidth || TYPES[n.type].width;
      const h = el?.offsetHeight || 200;
      minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + w); maxY = Math.max(maxY, n.y + h);
    }
    const r = view.getBoundingClientRect();
    const pad = 60;
    const z = clamp(Math.min((r.width - pad * 2) / (maxX - minX), (r.height - pad * 2) / (maxY - minY)), 0.2, 1.2);
    S.view = { z, x: (r.width - (maxX - minX) * z) / 2 - minX * z, y: (r.height - (maxY - minY) * z) / 2 - minY * z };
    applyView();
    scheduleSave(1500);
  }

  function focusNode(id) {
    const n = node(id);
    if (!n) return;
    const el = nodeEl(id);
    const r = view.getBoundingClientRect();
    const w = (el?.offsetWidth || 300) * S.view.z;
    const h = (el?.offsetHeight || 200) * S.view.z;
    S.view.x = r.width / 2 - n.x * S.view.z - w / 2;
    S.view.y = r.height / 2 - n.y * S.view.z - h / 2;
    applyView();
    select(id);
  }

  // ---------------------------------------------------------------- rendering
  function renderAll() {
    nodesEl.innerHTML = '';
    for (const n of S.nodes) mountNode(n);
    applyView();
    drawEdges();
    paintToolbar();
    renderSide();
    $('#cvEmpty').hidden = S.nodes.length > 0;
  }

  function mountNode(n) {
    const el = document.createElement('div');
    el.className = `cv-node cvn-${n.type}`;
    el.dataset.node = n.id;
    el.style.width = `${TYPES[n.type].width}px`;
    nodesEl.append(el);
    paintNode(n);
  }

  function paintNode(n) {
    const el = nodeEl(n.id);
    if (!el) return;
    // Keep what the user is typing: only repaint when nothing inside has focus, else patch.
    el.style.left = `${n.x}px`;
    el.style.top = `${n.y}px`;
    el.classList.toggle('selected', S.selected === n.id);
    el.dataset.status = n.data.status || '';
    const active = document.activeElement;
    const focusField = el.contains(active) && active.dataset?.field ? { field: active.dataset.field, start: active.selectionStart, end: active.selectionEnd } : null;
    el.innerHTML = nodeHtml(n);
    if (focusField) {
      const f = el.querySelector(`[data-field="${focusField.field}"]`);
      if (f) {
        f.focus();
        if (f.setSelectionRange && focusField.start != null) f.setSelectionRange(focusField.start, focusField.end);
      }
    }
    requestAnimationFrame(drawEdges);
  }

  function header(n) {
    const T = TYPES[n.type];
    return `<div class="cv-node-head" data-drag>
      ${T.accepts.length ? '<span class="cv-port in" data-port="in" title=""></span>' : ''}
      <span class="cv-node-icon">${T.icon}</span>
      <span class="cv-node-title" data-rename title="${esc(t('cv.rename'))} (2×)">${esc(n.title)}</span>
      <span class="cv-node-actions">
        <button class="cv-mini" data-act="dup" title="${esc(t('cv.dup'))}">⧉</button>
        <button class="cv-mini" data-act="del" title="${esc(t('cv.del'))}">✕</button>
      </span>
      <span class="cv-port out ${T.out}" data-port="out" title="${esc(t('cv.connectHint'))}"></span>
    </div>`;
  }

  function nodeHtml(n) {
    if (n.type === 'text') return header(n) + textBody(n);
    if (n.type === 'audio') return header(n) + audioBody(n);
    return header(n) + genBody(n);
  }

  function textBody(n) {
    const text = n.data.text || '';
    return `<div class="cv-node-body">
      <textarea class="textarea cv-text" data-field="text" rows="6" maxlength="5000" placeholder="${esc(t('cv.textPh'))}">${esc(text)}</textarea>
      <div class="cv-row">
        <button class="btn btn-sm" data-act="enhance" data-mode="video" title="${esc(t('cv.enhanceTitle'))}" ${n.data.busy ? 'disabled' : ''}>${n.data.busy ? '<span class="spinner spinner-sm"></span>' : ic('sparkles')}${t('cv.enhance')}</button>
        <button class="btn btn-sm btn-ghost" data-act="enhance" data-mode="translate" title="${esc(t('cv.translateTitle'))}" ${n.data.busy ? 'disabled' : ''}>${t('cv.translate')}</button>
        <button class="btn btn-sm btn-ghost" data-act="toLibrary">${ic('save')}${t('cv.toLibrary')}</button>
        <span class="dim small" style="margin-left:auto">${text.length}</span>
      </div>
    </div>`;
  }

  function audioBody(n) {
    return `<div class="cv-node-body">
      ${n.data.url
        ? `<audio src="${esc(n.data.url)}" controls preload="metadata"></audio><div class="dim small cv-ellipsis">${esc(n.data.name || '')}</div>`
        : `<button class="cv-placeholder" data-act="upload" data-kind="audio">${ic('music')}${t('cv.empty.audio')}</button>`}
    </div>`;
  }

  function moneyLine(d) {
    if (!ctx.PM()) return t('cv.refunded');
    const m = d.money;
    if (!m) return '';
    if (m.charged > 0 && m.refunded >= m.charged - 0.005) return t('cv.m.back', { n: m.refunded.toFixed(2) });
    if (m.charged > 0) return t('cv.m.noRefund', { n: (m.charged - m.refunded).toFixed(2) });
    return m.error ? t('cv.m.none') : '';
  }

  function mediaPreview(n) {
    const d = n.data;
    const st = d.status;
    if (ACTIVE.has(st)) {
      const at = d.retryAt ? new Date(d.retryAt * 1000).toLocaleTimeString(ctx.lang() === 'uz' ? 'uz-UZ' : 'ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
      const msg = n.type === 'image' ? t('cv.genImage') : st === 'in_progress' ? t('cv.genVideo') : d.retryAt ? `${t('cv.retry', { t: at })}` : t('cv.queued');
      return `<div class="cv-media cv-media-state"><div class="spinner"></div><div class="small">${msg}</div>
        ${n.type === 'video' ? `<div class="progress ${d.progress > 0 ? '' : 'indeterminate'}"><i style="width:${Math.max(4, d.progress || 0)}%"></i></div>` : ''}</div>`;
    }
    const err = st === 'review'
      ? `<div class="cv-err cv-review">${ic('clock')}${esc(d.reviewNote || t('cv.review'))}
          <div class="cv-row" style="margin-top:6px"><button class="btn btn-sm btn-ghost" data-act="check" ${d.checking ? 'disabled' : ''}>${d.checking ? t('cv.checking') : `↻ ${t('cv.check')}`}</button>
          <a class="cv-link" href="#/videos">${t('cv.inVideos')}</a></div></div>`
      : st === 'failed'
        ? `<div class="cv-err" ${d.errorOriginal ? `title="${esc(String(d.errorOriginal).slice(0, 400))}"` : ''}>⚠ ${t('cv.failed')}${d.error ? `: ${esc(String(d.error).slice(0, 240))}` : ''}${moneyLine(d) ? ` · ${moneyLine(d)}` : ''}</div>`
        : '';
    if (!d.url) return `${err}<div class="cv-media cv-media-empty">${ic(n.type === 'image' ? 'image' : 'video')}<div class="small">${t(`cv.empty.${n.type}`)}</div>
      <button class="btn btn-sm btn-ghost" data-act="upload" data-kind="${n.type}">${ic('upload')}${t('cv.upload')}</button></div>`;
    const hist = d.history || [];
    const idx = hist.findIndex((h) => h.ref === d.ref);
    const media = n.type === 'image'
      ? `<img src="${esc(d.url)}" alt="" draggable="false" data-act="open" />`
      : `<video src="${esc(d.url)}" controls preload="metadata" playsinline></video>`;
    const dl = `${d.url}${d.url.includes('?') ? '&' : '?'}download=1`;
    return `${err}<div class="cv-media">${media}</div>
      <div class="cv-row cv-media-bar">
        ${hist.length > 1 ? `<button class="cv-mini" data-act="hist" data-dir="-1" ${idx <= 0 ? 'disabled' : ''}>‹</button>
          <span class="dim small">${t('cv.hist', { i: idx + 1, n: hist.length })}</span>
          <button class="cv-mini" data-act="hist" data-dir="1" ${idx >= hist.length - 1 ? 'disabled' : ''}>›</button>` : ''}
        <a class="cv-mini" href="${esc(dl)}" download title="${esc(t('cv.download'))}" style="margin-left:auto" aria-label="${esc(t('cv.download'))}">${ic('download')}</a>
        ${n.type === 'image' ? `<button class="cv-mini" data-act="open" title="${esc(t('cv.open'))}">⤢</button>` : ''}
      </div>`;
  }

  /** Same rule as the server: missing tags are added at the end, a tag with no input is an error. */
  function tagState(n, ins) {
    const prompt = composePrompt(n);
    const counts = n.type === 'image' ? {} : { image: ins.image.length, video: ins.video.length, audio: ins.audio.length };
    const missing = [];
    const bad = [];
    for (const kind of ['image', 'video', 'audio']) {
      const c = counts[kind] || 0;
      if (n.type === 'image') continue;
      for (const m of prompt.matchAll(new RegExp(`@${kind}(\\d+)`, 'gi'))) {
        const i = Number(m[1]);
        if ((i < 1 || i > c) && !bad.includes(`@${kind}${i}`)) bad.push(`@${kind}${i}`);
      }
      for (let i = 1; i <= c; i++) if (!new RegExp(`@${kind}${i}(?!\\d)`, 'i').test(prompt)) missing.push(`@${kind}${i}`);
    }
    return { missing, bad };
  }

  function refChips(n, ins) {
    const chips = [];
    ins.text.forEach((x) => chips.push(`<span class="cv-chip text" title="${esc(String(x.data.text || '').slice(0, 300))}">${ic('text')}${esc(x.title)}</span>`));
    const kinds = n.type === 'image' ? [['image', '@image']] : [['image', '@image'], ['video', '@video'], ['audio', '@audio']];
    for (const [kind, tag] of kinds) {
      ins[kind].forEach((x, i) => {
        const thumb = kind === 'image' && x.data.url ? `<img src="${esc(x.data.url)}" alt="" />` : TYPES[x.type].icon;
        chips.push(`<button class="cv-chip ${kind} ${x.data.url ? '' : 'empty'}" data-act="tag" data-tag="${tag}${i + 1}" title="${esc(x.title)}">${thumb}<b>${tag}${i + 1}</b></button>`);
      });
    }
    if (!chips.length) return '';
    const ts = tagState(n, ins);
    const auto = ts.missing.length ? `<div class="dim small cv-autotags">${ic('link')}${esc(t('cv.autoTags', { tags: ts.missing.join(', ') }))}</div>` : '';
    return `<div class="cv-inputs"><div class="dim small">${t('cv.inputs')} · ${t('cv.inputsHint')}</div><div class="cv-chips">${chips.join('')}</div>${auto}</div>`;
  }

  function sel(field, options, value) {
    return `<select class="select cv-select" data-field="${field}">${options
      .map(([v, label]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(label)}</option>`)
      .join('')}</select>`;
  }

  /** Problems that block generation (shown in the node, also checked on click). */
  function problems(n) {
    const ins = inputsOf(n);
    const out = [];
    const notReady = [...ins.image, ...ins.video, ...ins.audio].find((x) => !outputRef(x));
    if (notReady) out.push(t('cv.inputNotReady', { n: notReady.title }));
    const bad = tagState(n, ins).bad;
    if (bad.length) out.push(t('cv.badTag', { tag: bad.join(', ') }));
    if (n.type === 'image') {
      const m = findImageModel(n.data.model);
      if (m && ins.image.length > m.maxImages) out.push(t('cv.tooMany', { lim: t('cv.lim.image', { n: m.maxImages }) }));
    } else {
      const m = findVideoModel(n.data.model);
      if (m) {
        const over = [];
        if (ins.image.length > m.maxImages) over.push(t('cv.lim.image', { n: m.maxImages }));
        if (ins.video.length > m.maxVideos) over.push(t('cv.lim.video', { n: m.maxVideos }));
        if (ins.audio.length > m.maxAudios) over.push(t('cv.lim.audio', { n: m.maxAudios }));
        if (over.length) out.push(t('cv.tooMany', { lim: over.join(', ') }));
        if (!m.textToVideo && !ins.image.length) out.push(t('cv.needImage'));
        if (ins.audio.length && !ins.image.length && !ins.video.length) out.push(t('cv.audioNeedsImage'));
        // The model's other limits (all files together, audio with a picture...), as the server checks them.
        const rule = !over.length && checkReferences(m.refRules, [
          ...ins.image.map(() => ({ kind: 'image' })),
          ...ins.video.map(() => ({ kind: 'video' })),
          ...ins.audio.map(() => ({ kind: 'audio' })),
        ]);
        if (rule) out.push(rule);
      }
    }
    return out;
  }

  function genBody(n) {
    const d = n.data;
    const ins = inputsOf(n);
    const busy = ACTIVE.has(d.status) || d.sending;
    const showGen = d.showGen !== false || !d.url;
    let controls = '';
    let price = 0;
    if (n.type === 'image') {
      const m = findImageModel(d.model) || defaultImageModel();
      if (m && d.model !== m.id) d.model = m.id;
      if (m) {
        if (!m.sizes[d.ratio]) d.ratio = m.sizes['16:9'] ? '16:9' : m.ratios[0];
        const tiers = Object.keys(m.sizes[d.ratio]);
        if (!tiers.includes(d.resolution)) d.resolution = tiers.includes('2K') ? '2K' : tiers[0];
        price = imagePrice(m, d.resolution);
        controls = `
          <label class="cv-field"><span>${t('cv.model')}</span>${selGroups('model', byFamily([...S.imageModels].sort((a, b) => familyOf(a).localeCompare(familyOf(b)) || a.priceUzs - b.priceUzs), familyOf).map(([f, ms]) => [f, ms.map((x) => [x.id, `${nameOf(x)}${via(x)} · ${sum(x.priceUzs)}`])]), m.id)}</label>
          <div class="cv-grid2">
            <label class="cv-field"><span>${t('cv.ratio')}</span>${sel('ratio', m.ratios.map((r) => [r, r]), d.ratio)}</label>
            <label class="cv-field"><span>${t('cv.quality')}</span>${sel('resolution', tiers.map((r) => [r, `${r === 'auto' ? t('cv.autoQuality') : r}${m.pricesByRes ? ` · ${sum(imagePrice(m, r))}` : m.ratioSize ? '' : ` · ${m.sizes[d.ratio][r]}`}`]), d.resolution)}</label>
          </div>
          ${m.transparent ? `<label class="cv-check"><input type="checkbox" data-flag="transparent" ${d.transparent ? 'checked' : ''} /> ${t('cv.transparent')}</label>` : ''}`;
      }
    } else {
      const m = findVideoModel(d.model) || ctx.defaultVideoModel();
      if (m && d.model !== m.id) d.model = m.id;
      if (m) {
        if (!m.durations.includes(Number(d.seconds))) d.seconds = m.durations.includes(5) ? 5 : m.durations[0];
        if (!m.ratios.includes(d.ratio)) d.ratio = m.ratios.includes('16:9') ? '16:9' : m.ratios[0];
        // Per-resolution prices (kie.ai): start from the cheapest instead of the best.
        if (!m.resolutions.includes(d.resolution)) d.resolution = (m.pricesByRes ? (m.resolutions.includes('720P') ? '720P' : m.resolutions[0]) : m.resolutions[m.resolutions.length - 1]) || '';
        price = videoPrice(m, Number(d.seconds), d.resolution, ins.video.length > 0);
        const extra = refVideoSeconds(m, ins.video);
        if (extra) price = Math.ceil((price * (Number(d.seconds) + extra)) / Number(d.seconds));
        const lines = videoLines(m);
        const mine = lines.find((L) => L.list.some((x) => x.id === m.id)) || lines[0];
        const bestScore = (L) => Math.max(...L.list.map(score));
        const famOrder = new Map();
        for (const L of [...lines].sort((a, b) => bestScore(b) - bestScore(a))) if (!famOrder.has(L.family)) famOrder.set(L.family, famOrder.size);
        const lineGroups = byFamily(
          [...lines].sort((a, b) => famOrder.get(a.family) - famOrder.get(b.family) || a.line.localeCompare(b.line)),
          (L) => L.family,
        ).map(([f, ls]) => [f, ls.map((L) => {
          const from = Math.min(...L.list.filter((x) => !x.down).map(cheap5).concat(L.list.length ? [] : [0]));
          return [L.line, `${L.line}${Number.isFinite(from) ? ` · ${t('cv.from')} ${sum(from)}` : ''}${L.list.length > 1 ? ` · ${L.list.length}` : ''}`];
        })]);
        const resText = (x) => { const rs = x.variants?.length > 1 ? x.variants.map((v) => v.resolution) : x.resolutions; return (rs.some(resOk) ? rs.filter(resOk) : rs).join('/'); };
        const chanLabel = (x) => `${x.down ? '× ' : ''}${x.lineName ? (x.variants?.length > 1 ? x.familyName || x.id : x.id) : nameOf(x)}${via(x)} · ${resText(x)} · ${sum(cheap5(x))}${x.rating?.score != null ? ` · ★${x.rating.score}` : ''}`;
        controls = `
          <div class="cv-modelpick">
            <label class="cv-field"><span>${t('cv.model')}</span>${selGroups('line', lineGroups, mine?.line)}</label>
            <label class="cv-field"><span>${t('cv.channel')}${mine?.list.length > 1 ? ` · ${mine.list.length}` : ''}</span>${mine?.list.length > 1 ? sel('model', mine.list.map((x) => [x.id, chanLabel(x)]), m.id) : `<div class="cv-static">${esc(chanLabel(m))}</div>`}</label>
          </div>
          ${m.hints?.length ? `<div class="dim small" style="margin:2px 0 6px">${esc(m.hints.join(' · '))}</div>` : ''}
          ${m.down ? `<div class="cv-warn">${ic('ban')}${t('cv.modelDown')}</div>` : m.rating?.score != null && m.rating.score < 60 ? `<div class="cv-warn">${t('cv.lowRating', { n: m.rating.score })}</div>` : ''}
          <div class="cv-tags">${[
            esc(m.resolutions.join('/')),
            m.maxImages ? `${ic('image')}${esc(m.maxImages)}` : '',
            m.maxVideos ? `${ic('video')}${esc(m.maxVideos)}` : '',
            m.maxAudios ? `${ic('music')}${esc(m.maxAudios)}` : '',
            m.sound ? ic('volume') : '',
          ].filter(Boolean).map((x) => `<span class="tag-s">${x}</span>`).join('')}</div>
          <div class="cv-grid3">
            <label class="cv-field"><span>${t('cv.duration')}</span>${sel('seconds', m.durations.map((s) => [s, `${s} ${t('common.sec')}`]), d.seconds)}</label>
            <label class="cv-field"><span>${t('cv.ratio')}</span>${sel('ratio', m.ratios.map((r) => [r, r === 'adaptive' ? 'auto' : r]), d.ratio)}</label>
            ${m.variants?.length > 1
              ? `<label class="cv-field"><span>${t('cv.quality')}</span>${sel('variant', ((vs) => (vs.some((v) => resOk(v.resolution)) ? vs.filter((v) => resOk(v.resolution) || v.id === m.id) : vs))(m.variants.filter((v) => findVideoModel(v.id))).map((v) => [v.id, `${v.resolution} · ${sum(videoPrice(findVideoModel(v.id), Number(d.seconds), v.resolution))}`]), m.id)}</label>`
              : m.resolutions.length > 1 ? `<label class="cv-field"><span>${t('cv.quality')}</span>${sel('resolution', m.resolutions.map((r) => [r, m.pricesByRes ? `${r} · ${sum(videoPrice(m, Number(d.seconds), r))}` : r]), d.resolution)}</label>` : '<span></span>'}
          </div>`;
      }
    }
    const probs = problems(n);
    const label = d.url ? (n.type === 'image' ? t('cv.regenerate') : t('cv.createVideo')) : n.type === 'image' ? t('cv.generate') : t('cv.createVideo');
    return `<div class="cv-node-body">
      ${mediaPreview(n)}
      ${showGen ? `
        ${refChips(n, ins)}
        <textarea class="textarea cv-prompt" data-field="prompt" rows="3" maxlength="${(n.type === 'image' ? findImageModel(d.model) : findVideoModel(d.model))?.promptMax || 5000}" placeholder="${esc(t(n.type === 'image' ? 'cv.imagePh' : 'cv.videoPh'))}">${esc(d.prompt || '')}</textarea>
        <div class="cv-row" style="margin-top:-2px">
          <button class="btn btn-sm btn-ghost" data-act="enhance" data-mode="${n.type}" title="${esc(t('cv.enhanceTitle'))}" ${d.busy ? 'disabled' : ''}>${d.busy ? '<span class="spinner spinner-sm"></span>' : ic('sparkles')}${t('cv.enhance')}</button>
        </div>
        ${controls}
        ${probs.length ? `<div class="cv-warn">${probs.map(esc).join('<br>')}</div>` : ''}
        <button class="btn btn-primary btn-block cv-go" data-act="generate" ${busy || probs.length ? 'disabled' : ''}>
          ${busy ? '<span class="spinner spinner-sm"></span>' : ic('sparkles')} ${label}${price ? ` · ${ctx.PM() ? '≈ ' : ''}${sum(price)}` : ''}
        </button>
        ${d.url ? `<button class="cv-link" data-act="toggleGen">${t('cv.hideGen')}</button>` : ''}`
        : `<button class="btn btn-sm btn-ghost btn-block" data-act="toggleGen">${ic('sparkles')}${t('cv.editAi')}</button>`}
    </div>`;
  }

  // ---------------------------------------------------------------- edges
  function portPos(n, side) {
    const el = nodeEl(n.id);
    const w = el?.offsetWidth || TYPES[n.type].width;
    return side === 'out' ? { x: n.x + w, y: n.y + PORT_Y } : { x: n.x, y: n.y + PORT_Y };
  }

  function curve(a, b) {
    const dx = Math.max(40, Math.abs(b.x - a.x) / 2);
    return `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`;
  }

  function drawEdges() {
    if (S.dead) return;
    edgeLayer.innerHTML = S.edges
      .map((e) => {
        const a = node(e.from);
        const b = node(e.to);
        if (!a || !b) return '';
        const d = curve(portPos(a, 'out'), portPos(b, 'in'));
        return `<g class="cv-edge ${TYPES[a.type].out} ${S.selectedEdge === e.id ? 'selected' : ''}" data-edge="${e.id}">
          <path class="hit" d="${d}"/><path class="line" d="${d}"/></g>`;
      })
      .join('');
  }

  function canConnect(from, to) {
    if (!from || !to || from.id === to.id) return false;
    if (!TYPES[to.type].accepts.includes(TYPES[from.type].out)) {
      toast(t('cv.cantConnect', { a: typeName(from.type), b: typeName(to.type) }), 'error');
      return false;
    }
    if (S.edges.some((e) => e.from === from.id && e.to === to.id)) return false;
    // No loops: `to` must not already feed `from`.
    const seen = new Set();
    const stack = [to.id];
    while (stack.length) {
      const id = stack.pop();
      if (id === from.id) {
        toast(t('cv.loop'), 'error');
        return false;
      }
      if (seen.has(id)) continue;
      seen.add(id);
      for (const e of S.edges) if (e.from === id) stack.push(e.to);
    }
    return true;
  }

  function connect(fromId, toId) {
    const from = node(fromId);
    const to = node(toId);
    if (!canConnect(from, to)) return;
    S.edges.push({ id: `e${uid()}`, from: fromId, to: toId });
    paintNode(to);
    drawEdges();
    changed();
  }

  function deleteEdge(id) {
    const e = S.edges.find((x) => x.id === id);
    S.edges = S.edges.filter((x) => x.id !== id);
    S.selectedEdge = null;
    $('#cvEdgeDel').hidden = true;
    if (e && node(e.to)) paintNode(node(e.to));
    drawEdges();
    changed();
  }

  // ---------------------------------------------------------------- nodes
  function addNode(type, data = {}, at = null, title = null) {
    const p = at || viewCenter();
    const offset = at ? 0 : (S.nodes.length % 6) * 24;
    const n = {
      id: `n${uid()}`,
      type,
      title: title || nextTitle(type),
      x: Math.round(p.x - (at ? 20 : TYPES[type].width / 2) + offset),
      y: Math.round(p.y - (at ? 20 : 120) + offset),
      data: { ...data },
    };
    if (type === 'image' && !n.data.model) Object.assign(n.data, { model: defaultImageModel()?.id, ratio: '16:9', resolution: '2K' });
    if (type === 'video' && !n.data.model) {
      const m = ctx.defaultVideoModel();
      Object.assign(n.data, { model: m?.id, seconds: 5, ratio: '16:9' });
    }
    S.nodes.push(n);
    mountNode(n);
    $('#cvEmpty').hidden = true;
    select(n.id);
    changed();
    return n;
  }

  function removeNode(id) {
    const targets = S.edges.filter((e) => e.from === id).map((e) => e.to);
    S.nodes = S.nodes.filter((n) => n.id !== id);
    S.edges = S.edges.filter((e) => e.from !== id && e.to !== id);
    nodeEl(id)?.remove();
    if (S.selected === id) S.selected = null;
    for (const tid of targets) if (node(tid)) paintNode(node(tid));
    drawEdges();
    $('#cvEmpty').hidden = S.nodes.length > 0;
    changed();
  }

  function duplicate(id) {
    const n = node(id);
    if (!n) return;
    const data = JSON.parse(JSON.stringify(n.data));
    delete data.jobId;
    delete data.status;
    delete data.busy;
    delete data.sending;
    delete data.checking;
    delete data.reviewNote;
    delete data.money;
    delete data.failedAt;
    delete data.retryAt;
    delete data.error;
    addNode(n.type, data, { x: n.x + 40, y: n.y + 40 }, `${n.title} (2)`);
  }

  function select(id) {
    const prev = S.selected;
    S.selected = id;
    S.selectedEdge = null;
    $('#cvEdgeDel').hidden = true;
    if (prev && prev !== id) nodeEl(prev)?.classList.remove('selected');
    const el = id && nodeEl(id);
    if (el) {
      el.classList.add('selected');
      el.style.zIndex = String(++zTop); // bring to front
    }
    drawEdges();
  }

  /** Point a node at a file: picture/video/audio from the library, an upload or a generation. */
  function setMedia(n, item, { fromJob = null } = {}) {
    n.data.ref = item.ref;
    n.data.url = item.url;
    if (item.name) n.data.name = item.name;
    if (n.type !== 'audio') {
      n.data.history = n.data.history || [];
      if (!n.data.history.some((h) => h.ref === item.ref)) n.data.history.push({ ref: item.ref, url: item.url });
      if (n.data.history.length > 30) n.data.history.shift();
    }
    if (fromJob) n.data.showGen = n.data.showGen ?? true;
    else if (!n.data.prompt) n.data.showGen = false;
  }

  function addMediaNode(item, at) {
    const n = addNode(item.kind, {}, at);
    setMedia(n, item);
    paintNode(n);
    for (const e of S.edges) if (e.from === n.id && node(e.to)) paintNode(node(e.to));
    changed();
    return n;
  }

  // ---------------------------------------------------------------- uploads
  async function uploadFile(file) {
    const kind = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : null;
    if (!kind) throw new Error(`${file.name}: format`);
    if (file.size > 30 * 1024 * 1024) throw new Error(`${file.name}: > 30 MB`);
    const { asset } = await api('POST', '/api/assets', file, {
      raw: true,
      headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name.slice(0, 100)), ...(realFolder() ? { 'X-Folder-Id': realFolder() } : {}) },
    });
    S.media.unshift(asset);
    if (S.tab === 'media') renderSide();
    return asset;
  }

  let uploadTarget = null; // node waiting for a file, or a drop point
  async function handleFiles(files, at) {
    const target = uploadTarget && node(uploadTarget) ? node(uploadTarget) : null;
    uploadTarget = null;
    let i = 0;
    for (const file of files) {
      toast(t('cv.uploading', { n: file.name }), 'info', 2000);
      try {
        const asset = await uploadFile(file);
        if (target && i === 0 && target.type === asset.kind) {
          setMedia(target, asset);
          paintNode(target);
          for (const e of S.edges) if (e.from === target.id && node(e.to)) paintNode(node(e.to));
          changed();
        } else {
          const p = at ? { x: at.x + i * 30, y: at.y + i * 30 } : null;
          addMediaNode(asset, p);
        }
        i += 1;
      } catch (err) {
        toast(t('cv.uploadFail', { n: file.name, e: errText(err) }), 'error');
      }
    }
  }

  const fileInput = $('#cvFile');
  on(fileInput, 'change', () => {
    handleFiles([...fileInput.files]);
    fileInput.value = '';
  });

  // ---------------------------------------------------------------- generation
  async function generate(n, confirmOverBudget = false) {
    const prompt = composePrompt(n);
    if (!prompt) return toast(t('cv.needPrompt'), 'error');
    const probs = problems(n);
    if (probs.length) return toast(probs[0], 'error');
    const ins = inputsOf(n);
    n.data.sending = true;
    n.data.error = null;
    paintNode(n);
    try {
      let res;
      if (n.type === 'image') {
        res = await api('POST', '/api/images', {
          model: n.data.model,
          prompt,
          ratio: n.data.ratio,
          resolution: n.data.resolution,
          transparent: Boolean(n.data.transparent && findImageModel(n.data.model)?.transparent),
          images: ins.image.map(outputRef),
          confirmOverBudget,
        });
      } else {
        res = await api('POST', '/api/jobs', {
          model: n.data.model,
          prompt,
          seconds: Number(n.data.seconds),
          ratio: n.data.ratio,
          resolution: n.data.resolution,
          refs: { images: ins.image.map(outputRef), videos: ins.video.map(outputRef), audios: ins.audio.map(outputRef) },
          ...(refVideoSeconds(findVideoModel(n.data.model), ins.video) ? { refVideoSeconds: refVideoSeconds(findVideoModel(n.data.model), ins.video) } : {}),
          confirmOverBudget,
        });
      }
      n.data.jobId = res.job.id;
      n.data.status = res.job.status;
      n.data.progress = res.job.progress || 0;
      n.data.error = res.job.error || null;
      n.data.errorOriginal = res.job.errorOriginal || null;
      n.data.showGen = true;
      ctx.setBalance(res.balance);
      ctx.refreshMe();
      n.data.reviewNote = res.job.reviewNote || null;
      n.data.retryAt = res.job.retryAt || null;
      n.data.money = null;
      if (res.job.status === 'failed') {
        n.data.failedAt = Date.now();
        toast(`${t('cv.fail', { n: n.title })} ${res.job.error || ''}`, 'error', 7000);
      }
      changed();
      schedulePoll();
    } catch (err) {
      if (err.code === 'OVER_BUDGET') {
        n.data.sending = false;
        paintNode(n);
        if (confirm(t('cv.overBudget'))) return generate(n, true);
        return;
      }
      toast(errText(err), 'error', 7000);
      if (err.code === 'MODEL_UNAVAILABLE') ctx.reloadModels().then(() => paintNode(n)).catch(() => {});
    } finally {
      n.data.sending = false;
      if (node(n.id)) paintNode(n);
    }
  }

  function schedulePoll(delay = 3000) {
    clearTimeout(S.pollTimer);
    if (S.dead) return;
    const watched = S.nodes.filter((n) => n.data.jobId && (ACTIVE.has(n.data.status) || n.data.status === 'review'
      || (ctx.PM() && n.data.status === 'failed' && !n.data.money && Date.now() - (n.data.failedAt || 0) < 6 * 3600 * 1000)));
    const ids = watched.map((n) => n.data.jobId);
    if (!ids.length) return;
    // Running jobs every few seconds; reviews and pending refunds are settled by the server, check them slower.
    if (!watched.some((n) => ACTIVE.has(n.data.status))) delay = Math.max(delay, 15000);
    S.pollTimer = setTimeout(async () => {
      try {
        const { jobs } = await api('GET', `/api/jobs?ids=${[...new Set(ids)].join(',')}`);
        let any = false;
        for (const job of jobs) {
          for (const n of S.nodes.filter((x) => x.data.jobId === job.id)) {
            const before = n.data.status;
            const moneyAt = job.money?.at || null;
            if (before === job.status && (n.data.progress || 0) === (job.progress || 0) && (n.data.reviewNote || null) === (job.reviewNote || null)
              && (n.data.money?.at || null) === moneyAt && (n.data.retryAt || null) === (job.retryAt || null)) continue;
            n.data.status = job.status;
            n.data.progress = job.progress || 0;
            n.data.error = job.error || null;
        n.data.errorOriginal = job.errorOriginal || null;
            n.data.errorOriginal = job.errorOriginal || null;
            n.data.reviewNote = job.reviewNote || null;
            n.data.money = job.money || null;
            n.data.retryAt = job.retryAt || null;
            if (job.status === 'completed') {
              const item = job.kind === 'image'
                ? { ref: `a:${job.assetId}`, url: `/api/assets/${job.assetId}/file` }
                : { ref: `j:${job.id}`, url: `/api/jobs/${job.id}/video` };
              if (job.kind === 'image' ? job.assetId : job.hasVideo) {
                setMedia(n, item, { fromJob: job.id });
                if (realFolder()) api('PUT', '/api/media-folders/items', { refs: [item.ref], folderId: realFolder() }).catch(() => {});
              }
              toast(`${t(job.kind === 'image' ? 'cv.done.image' : 'cv.done.video', { n: n.title })}`, 'ok');
              ctx.notifyDone?.(job.id, true, n.title);
              S.media = [];
            } else if (job.status === 'failed' && before !== 'failed') {
              n.data.failedAt = Date.now();
              toast(t('cv.fail', { n: n.title }), 'error');
              ctx.notifyDone?.(job.id, false, n.title);
            }
            paintNode(n);
            for (const e of S.edges) if (e.from === n.id && node(e.to)) paintNode(node(e.to));
            any = true;
          }
        }
        if (any) {
          S.snapshot = serialize(); // job progress is not an undo step
          scheduleSave();
          if (S.tab === 'nodes') renderSide();
          ctx.refreshMe();
          if (S.tab === 'media') loadMedia();
        }
      } catch {
        /* try again later */
      }
      schedulePoll();
    }, delay);
  }

  /** The node a prompt is for: itself, or the picture or video its text goes to. */
  const promptTarget = (n) => (n.type !== 'text' ? n
    : S.edges.filter((e) => e.from === n.id).map((e) => node(e.to)).find((x) => x && (x.type === 'image' || x.type === 'video')));

  async function enhanceContext(n) {
    const to = promptTarget(n);
    if (!to) return {};
    const ins = inputsOf(to);
    const kinds = to.type === 'image' ? ['image'] : ['image', 'video', 'audio'];
    return {
      mode: to.type,
      model: to.data.model, seconds: Number(to.data.seconds) || 0, ratio: to.data.ratio,
      counts: Object.fromEntries(kinds.map((k) => [k, ins[k].length])),
      pictures: await refPictures(kinds.flatMap((k) => ins[k].map((x, i) => ({ tag: `@${k}${i + 1}`, kind: k, src: outputUrl(x) })))),
    };
  }

  async function enhance(n, mode) {
    const field = n.type === 'text' ? 'text' : 'prompt';
    const text = String(n.data[field] || '').trim() || (n.type !== 'text' ? composePrompt(n) : '');
    if (!text) return toast(t('cv.needPrompt'), 'error');
    n.data.busy = true;
    paintNode(n);
    try {
      const context = mode === 'translate' ? {} : await enhanceContext(n);
      const r = await api('POST', '/api/prompt/enhance', { mode, ...context, text });
      n.data[field] = r.text;
      toast(t('cv.enhanced', { m: r.model, c: r.costCny != null ? ` · ¥${r.costCny}` : r.tokens ? ` · ${t('cv.tokens', { n: r.tokens })}` : '' }), 'ok');
      changed();
    } catch (err) {
      toast(errText(err), 'error');
    } finally {
      n.data.busy = false;
      if (node(n.id)) paintNode(n);
      for (const e of S.edges) if (e.from === n.id && node(e.to)) paintNode(node(e.to));
    }
  }

  // ---------------------------------------------------------------- node events (delegated)
  on(nodesEl, 'input', (e) => {
    const f = e.target.dataset.field;
    const el = e.target.closest('[data-node]');
    if (!f || !el) return;
    const n = node(el.dataset.node);
    if (!n || e.target.tagName === 'SELECT') return;
    n.data[f] = e.target.value;
    if (n.type === 'text') {
      const counter = el.querySelector('.cv-row .dim.small');
      if (counter) counter.textContent = e.target.value.length;
    }
    changed({ typing: true });
  });

  on(nodesEl, 'change', (e) => {
    if (e.target.dataset.flag) {
      const n = node(e.target.closest('[data-node]')?.dataset.node);
      if (!n) return;
      n.data[e.target.dataset.flag] = e.target.checked;
      changed();
      return;
    }
    if (e.target.tagName !== 'SELECT') return;
    const n = node(e.target.closest('[data-node]')?.dataset.node);
    if (!n) return;
    // 888API sells each resolution as its own model: the quality list switches the model.
    if (e.target.dataset.field === 'line') {
      const vm = bestOfLine(e.target.value);
      if (vm) {
        n.data.model = vm.id;
        n.data.resolution = vm.resolutions.find(resOk) || vm.resolutions[0];
        if (vm.defaultDuration) n.data.seconds = vm.defaultDuration;
        if (vm.defaultRatio) n.data.ratio = vm.defaultRatio;
      }
      paintNode(n);
      changed();
      return;
    }
    if (e.target.dataset.field === 'variant') {
      n.data.model = e.target.value;
      n.data.resolution = findVideoModel(e.target.value)?.resolutions[0] || n.data.resolution;
      paintNode(n);
      changed();
      return;
    }
    n.data[e.target.dataset.field] = e.target.dataset.field === 'seconds' ? Number(e.target.value) : e.target.value;
    // A new video model starts from its own defaults when 888API states them.
    if (e.target.dataset.field === 'model' && n.type === 'video') {
      const vm = findVideoModel(n.data.model);
      if (vm?.defaultDuration) n.data.seconds = vm.defaultDuration;
      if (vm?.defaultRatio) n.data.ratio = vm.defaultRatio;
    }
    paintNode(n);
    changed();
  });

  // Text nodes feed their targets: refresh the target's chips after typing stops.
  let feedTimer = null;
  on(nodesEl, 'focusout', (e) => {
    const n = node(e.target.closest('[data-node]')?.dataset.node);
    if (!n || n.type !== 'text') return;
    clearTimeout(feedTimer);
    feedTimer = setTimeout(() => {
      for (const ed of S.edges) if (ed.from === n.id && node(ed.to)) paintNode(node(ed.to));
    }, 50);
  });

  on(nodesEl, 'click', async (e) => {
    const act = e.target.closest('[data-act]');
    if (!act) return;
    const n = node(act.closest('[data-node]')?.dataset.node);
    if (!n) return;
    const a = act.dataset.act;
    if (a === 'del') return removeNode(n.id);
    if (a === 'dup') return duplicate(n.id);
    if (a === 'generate') return generate(n);
    if (a === 'check' && n.data.jobId) {
      n.data.checking = true;
      paintNode(n);
      try {
        const { job } = await api('POST', `/api/jobs/${n.data.jobId}/check`);
        n.data.status = job.status;
        n.data.progress = job.progress || 0;
        n.data.error = job.error || null;
        n.data.reviewNote = job.reviewNote || null;
        n.data.money = job.money || null;
        if (job.status === 'failed') n.data.failedAt = Date.now();
        changed();
        schedulePoll(1000);
      } catch (err) {
        toast(errText(err), 'error');
      } finally {
        n.data.checking = false;
        if (node(n.id)) paintNode(n);
      }
      return;
    }
    if (a === 'enhance') return enhance(n, act.dataset.mode);
    if (a === 'toggleGen') {
      n.data.showGen = n.data.showGen === false;
      paintNode(n);
      return changed();
    }
    if (a === 'upload') {
      uploadTarget = n.id;
      fileInput.click();
      return;
    }
    if (a === 'tag') {
      const ta = nodeEl(n.id).querySelector('[data-field="prompt"]');
      if (!ta) return;
      const pos = ta.selectionStart ?? ta.value.length;
      ta.value = `${ta.value.slice(0, pos)}${act.dataset.tag} ${ta.value.slice(pos)}`;
      n.data.prompt = ta.value;
      ta.focus();
      ta.setSelectionRange(pos + act.dataset.tag.length + 1, pos + act.dataset.tag.length + 1);
      return changed();
    }
    if (a === 'hist') {
      const hist = n.data.history || [];
      const i = hist.findIndex((h) => h.ref === n.data.ref) + Number(act.dataset.dir);
      if (!hist[i]) return;
      n.data.ref = hist[i].ref;
      n.data.url = hist[i].url;
      paintNode(n);
      for (const ed of S.edges) if (ed.from === n.id && node(ed.to)) paintNode(node(ed.to));
      return changed();
    }
    if (a === 'open' && n.data.url) {
      openModal(`<div class="cv-lightbox"><img src="${esc(n.data.url)}" alt="" /></div>
        <div class="row" style="margin-top:12px;justify-content:space-between"><b>${esc(n.title)}</b>
        <a class="btn btn-sm btn-primary" href="${esc(n.data.url)}${n.data.url.includes('?') ? '&' : '?'}download=1" download>${t('cv.download')}</a></div>`, { wide: true });
      return;
    }
    if (a === 'toLibrary') {
      const text = String(n.data.text || '').trim();
      if (!text) return toast(t('cv.needPrompt'), 'error');
      try {
        const r = await api('POST', '/api/prompts', { text, title: n.title.startsWith(typeName('text')) ? '' : n.title });
        S.prompts.unshift(r.prompt);
        toast(t('cv.savedPrompt'), 'ok');
        if (S.tab === 'prompts') renderSide();
      } catch (err) {
        toast(errText(err), 'error');
      }
    }
  });

  // ---------------------------------------------------------------- pointer: pan, drag, connect, pinch
  const pointers = new Map();
  let zTop = 1;
  let gesture = null;

  const isInteractive = (el) => el.closest('input, textarea, select, button, a, video, audio, .cv-chip, [data-act]');

  on(view, 'pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 1 && e.pointerType === 'mouse') return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const port = e.target.closest('[data-port="out"]');
    const head = e.target.closest('[data-drag]');
    const nodeDiv = e.target.closest('[data-node]');
    const edgeG = e.target.closest('[data-edge]');

    if (pointers.size === 2 && gesture?.type === 'pan') {
      const [p1, p2] = [...pointers.values()];
      gesture = { type: 'pinch', dist: Math.hypot(p1.x - p2.x, p1.y - p2.y), z: S.view.z };
      return;
    }
    if (port && nodeDiv) {
      e.preventDefault();
      gesture = { type: 'connect', from: nodeDiv.dataset.node };
      view.setPointerCapture(e.pointerId);
      return;
    }
    if (edgeG) {
      S.selectedEdge = edgeG.dataset.edge;
      S.selected && nodeEl(S.selected)?.classList.remove('selected');
      S.selected = null;
      drawEdges();
      const r = view.getBoundingClientRect();
      const btn = $('#cvEdgeDel');
      btn.style.left = `${e.clientX - r.left + 8}px`;
      btn.style.top = `${e.clientY - r.top + 8}px`;
      btn.hidden = false;
      return;
    }
    if (nodeDiv) {
      select(nodeDiv.dataset.node);
      if (head && !isInteractive(e.target)) {
        const n = node(nodeDiv.dataset.node);
        e.preventDefault();
        gesture = { type: 'drag', id: n.id, sx: e.clientX, sy: e.clientY, x: n.x, y: n.y, moved: false };
        view.setPointerCapture(e.pointerId);
      }
      return;
    }
    if (e.target.closest('.cv-edge-del, .cv-empty')) return;
    // Background: pan.
    select(null);
    gesture = { type: 'pan', sx: e.clientX, sy: e.clientY, x: S.view.x, y: S.view.y };
    view.setPointerCapture(e.pointerId);
    view.classList.add('panning');
  });

  on(view, 'pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!gesture) return;
    if (gesture.type === 'pan') {
      S.view.x = gesture.x + e.clientX - gesture.sx;
      S.view.y = gesture.y + e.clientY - gesture.sy;
      applyView();
    } else if (gesture.type === 'pinch' && pointers.size >= 2) {
      const [p1, p2] = [...pointers.values()];
      const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      const r = view.getBoundingClientRect();
      zoomAt((gesture.z * dist) / gesture.dist / S.view.z, (p1.x + p2.x) / 2 - r.left, (p1.y + p2.y) / 2 - r.top);
    } else if (gesture.type === 'drag') {
      const n = node(gesture.id);
      if (!n) return;
      n.x = Math.round(gesture.x + (e.clientX - gesture.sx) / S.view.z);
      n.y = Math.round(gesture.y + (e.clientY - gesture.sy) / S.view.z);
      gesture.moved = true;
      const el = nodeEl(n.id);
      el.style.left = `${n.x}px`;
      el.style.top = `${n.y}px`;
      drawEdges();
    } else if (gesture.type === 'connect') {
      const a = node(gesture.from);
      if (!a) return;
      tempPath.setAttribute('d', curve(portPos(a, 'out'), toWorld(e.clientX, e.clientY)));
      tempPath.setAttribute('class', `cv-edge-temp ${TYPES[a.type].out}`);
      nodesEl.querySelectorAll('.cv-node.drop-ok').forEach((x) => x.classList.remove('drop-ok'));
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-node]');
      const target = over && node(over.dataset.node);
      if (target && target.id !== a.id && TYPES[target.type].accepts.includes(TYPES[a.type].out)) over.classList.add('drop-ok');
    }
  });

  const endPointer = (e) => {
    pointers.delete(e.pointerId);
    if (!gesture) return;
    if (gesture.type === 'pan') {
      view.classList.remove('panning');
      scheduleSave(1500);
    } else if (gesture.type === 'pinch') {
      if (pointers.size < 2) {
        gesture = null;
        scheduleSave(1500);
      }
      return;
    } else if (gesture.type === 'drag') {
      if (gesture.moved) changed();
    } else if (gesture.type === 'connect') {
      tempPath.setAttribute('d', '');
      nodesEl.querySelectorAll('.cv-node.drop-ok').forEach((x) => x.classList.remove('drop-ok'));
      const over = e.type === 'pointerup' ? document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-node]') : null;
      if (over && over.dataset.node !== gesture.from) connect(gesture.from, over.dataset.node);
    }
    gesture = null;
  };
  on(view, 'pointerup', endPointer);
  on(view, 'pointercancel', endPointer);

  on(view, 'wheel', (e) => {
    if (e.target.closest('textarea, select, .cv-scroll')) return;
    e.preventDefault();
    const r = view.getBoundingClientRect();
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top);
    } else {
      S.view.x -= e.deltaX;
      applyView();
      scheduleSave(1500);
    }
  }, { passive: false });

  on($('#cvEdgeDel'), 'click', () => S.selectedEdge && deleteEdge(S.selectedEdge));
  on(view, 'dblclick', (e) => {
    const edgeG = e.target.closest('[data-edge]');
    if (edgeG) return deleteEdge(edgeG.dataset.edge);
    const titleEl = e.target.closest('[data-rename]');
    const n = titleEl && node(titleEl.closest('[data-node]')?.dataset.node);
    if (!n) return;
    const title = window.prompt(t('cv.rename'), n.title);
    if (title && title.trim()) {
      n.title = title.trim().slice(0, 60);
      paintNode(n);
      for (const ed of S.edges) if (ed.from === n.id && node(ed.to)) paintNode(node(ed.to));
      changed();
    }
  });

  // Files dragged from the computer, or media dragged from the sidebar.
  let dragDepth = 0;
  on(view, 'dragenter', (e) => {
    e.preventDefault();
    dragDepth += 1;
    $('#cvDrop').hidden = false;
  });
  on(view, 'dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) $('#cvDrop').hidden = true;
  });
  on(view, 'dragover', (e) => e.preventDefault());
  on(view, 'drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    $('#cvDrop').hidden = true;
    const at = toWorld(e.clientX, e.clientY);
    const item = e.dataTransfer.getData('application/x-vt-media');
    if (item) return addMediaNode(JSON.parse(item), at);
    const text = e.dataTransfer.getData('application/x-vt-prompt');
    if (text) return addNode('text', { text }, at);
    if (e.dataTransfer.files?.length) handleFiles([...e.dataTransfer.files], at);
  });

  // ---------------------------------------------------------------- keyboard
  on(document, 'keydown', (e) => {
    if (!document.getElementById('cv') || !document.querySelector('#modal[hidden]')) return;
    const typing = e.target.closest?.('input, textarea, select, [contenteditable]');
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z' && !typing) {
      e.preventDefault();
      return e.shiftKey ? redo() : undo();
    }
    if (mod && e.key.toLowerCase() === 'y' && !typing) {
      e.preventDefault();
      return redo();
    }
    if (typing) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && (S.selected || S.selectedEdge)) {
      e.preventDefault();
      if (S.selectedEdge) return deleteEdge(S.selectedEdge);
      return removeNode(S.selected);
    }
    if (mod && e.key.toLowerCase() === 'd' && S.selected) {
      e.preventDefault();
      return duplicate(S.selected);
    }
    if (e.key === 'Escape') select(null);
  });

  // ---------------------------------------------------------------- toolbar
  function paintToolbar() {
    const u = root.querySelector('[data-tool="undo"]');
    const r = root.querySelector('[data-tool="redo"]');
    if (u) u.disabled = !S.undo.length;
    if (r) r.disabled = !S.redo.length;
  }

  on(root.querySelector('.cv-toolbar'), 'click', (e) => {
    const add = e.target.closest('[data-add]');
    if (add) {
      if (add.dataset.add === 'audio') {
        uploadTarget = null;
        fileInput.accept = 'audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a';
        fileInput.click();
        setTimeout(() => { fileInput.accept = 'image/png,image/jpeg,image/webp,video/mp4,video/quicktime,audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a'; }, 500);
        return;
      }
      return addNode(add.dataset.add);
    }
    const tool = e.target.closest('[data-tool]')?.dataset.tool;
    if (!tool) return;
    const r = view.getBoundingClientRect();
    if (tool === 'undo') undo();
    if (tool === 'redo') redo();
    if (tool === 'upload') {
      uploadTarget = null;
      fileInput.click();
    }
    if (tool === 'zoomIn') zoomAt(1.2, r.width / 2, r.height / 2);
    if (tool === 'zoomOut') zoomAt(1 / 1.2, r.width / 2, r.height / 2);
    if (tool === 'fit') fit();
  });

  // ---------------------------------------------------------------- sidebar
  /** The open folder when it is a real one (not «all», «this canvas» or «no folder»). */
  const realFolder = () => (S.folder && !['board', 'none'].includes(S.folder) && S.folders.some((f) => f.id === S.folder) ? S.folder : '');
  const folderKey = () => `vt_cv_folder_${S.id || ''}`;
  /** Each canvas remembers its folder: a canvas is a project, its folder holds the project's files. */
  function restoreFolder() {
    S.folder = localStorage.getItem(folderKey()) || '';
  }
  function setFolder(f) {
    S.folder = f;
    if (S.id) {
      if (f) localStorage.setItem(folderKey(), f);
      else localStorage.removeItem(folderKey());
    }
  }
  /** Library refs used on the open canvas (now or earlier in a node's history). */
  function boardRefs() {
    const refs = new Set();
    for (const n of S.nodes) {
      if (n.data?.ref) refs.add(n.data.ref);
      for (const h of n.data?.history || []) if (h.ref) refs.add(h.ref);
    }
    return refs;
  }

  async function loadMedia() {
    try {
      const [{ assets }, { folders }] = await Promise.all([api('GET', '/api/assets'), api('GET', '/api/media-folders')]);
      S.media = assets;
      S.folders = folders;
      if (S.folder && !['board', 'none'].includes(S.folder) && !folders.some((f) => f.id === S.folder)) setFolder('');
      if (S.tab === 'media') renderSide();
    } catch (err) {
      toast(errText(err), 'error');
    }
  }
  async function loadPrompts() {
    try {
      const { prompts } = await api('GET', '/api/prompts');
      S.prompts = prompts;
      if (S.tab === 'prompts') renderSide();
    } catch (err) {
      toast(errText(err), 'error');
    }
  }

  function renderSide() {
    root.querySelectorAll('.cv-tabs [data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === S.tab));
    const body = $('#cvSideBody');
    if (S.tab === 'nodes') {
      const q = S.search.toLowerCase();
      const list = S.nodes.filter((n) => !q || n.title.toLowerCase().includes(q) || String(n.data.text || n.data.prompt || '').toLowerCase().includes(q));
      const focused = document.activeElement?.id === 'cvSearch';
      body.innerHTML = `<input class="input cv-search" id="cvSearch" placeholder="${esc(t('cv.search'))}" value="${esc(S.search)}" />
        <div class="cv-list cv-scroll">${list.length
          ? list.map((n) => `<button class="cv-list-item ${S.selected === n.id ? 'active' : ''}" data-focus="${n.id}">
              <span class="cv-list-icon">${n.type === 'image' && n.data.url ? `<img src="${esc(n.data.url)}" alt="" />` : TYPES[n.type].icon}</span>
              <span class="cv-list-text"><b>${esc(n.title)}</b><small>${esc(String(n.data.text || n.data.prompt || n.data.name || '').slice(0, 70)) || '—'}</small></span>
              ${ACTIVE.has(n.data.status) ? '<span class="spinner spinner-sm"></span>' : ''}
            </button>`).join('')
          : `<div class="dim small cv-pad">${t('cv.noNodes')}</div>`}</div>`;
      if (focused) {
        const s = $('#cvSearch');
        s.focus();
        s.setSelectionRange(s.value.length, s.value.length);
      }
      return;
    }
    if (S.tab === 'media') {
      const kinds = ['', 'image', 'video', 'audio'];
      const refs = S.folder === 'board' ? boardRefs() : null;
      const inFolder = (m) => !S.folder || (S.folder === 'board' ? refs.has(m.ref) : S.folder === 'none' ? !m.folder : m.folder === S.folder);
      const list = S.media.filter((m) => (!S.mediaFilter || m.kind === S.mediaFilter) && inFolder(m));
      const cur = S.folders.find((f) => f.id === S.folder);
      const opt = (v, label) => `<option value="${esc(v)}" ${S.folder === v ? 'selected' : ''}>${esc(label)}</option>`;
      const emptyText = S.folder === 'board' ? t('cv.f.emptyBoard') : cur ? t('cv.f.emptyFolder') : t('cv.media.empty');
      body.innerHTML = `<div class="cv-folder-bar cv-pad-x">
          <select class="select cv-folder-select" data-fselect aria-label="${esc(t('cv.f.folders'))}">
            ${opt('', t('cv.f.all'))}${opt('board', t('cv.f.board'))}${opt('none', t('cv.f.none'))}
            ${S.folders.length ? `<optgroup label="${esc(t('cv.f.folders'))}">${S.folders.map((f) => opt(f.id, `${f.name} · ${f.count}`)).join('')}</optgroup>` : ''}
          </select>
          <button class="btn btn-sm btn-ghost cv-folder-btn" data-fnew title="${esc(t('cv.f.new'))}" aria-label="${esc(t('cv.f.new'))}">${ic('folderPlus')}</button>
          ${cur ? `<button class="btn btn-sm btn-ghost cv-folder-btn" data-frename title="${esc(t('cv.f.rename'))}" aria-label="${esc(t('cv.f.rename'))}">✎</button>
            <button class="btn btn-sm btn-ghost cv-folder-btn" data-fdelete title="${esc(t('cv.f.delete'))}" aria-label="${esc(t('cv.f.delete'))}">${ic('trash')}</button>` : ''}
        </div>
        ${cur ? `<div class="dim small cv-pad-x cv-folder-note">${esc(t('cv.f.uploadInto', { n: cur.name }))}</div>` : ''}
        <div class="chips cv-pad-x cv-media-chips">${kinds.map((k) => `<button class="chip ${S.mediaFilter === k ? 'active' : ''}" data-mfilter="${k}">${t(`cv.media.${k || 'all'}`)}</button>`).join('')}</div>
        <div class="cv-media-actions cv-pad-x">
          <button class="btn btn-sm btn-ghost cv-upload-btn" data-side-upload>${ic('upload')}${t('cv.upload')}</button>
          ${S.folder !== 'board' && list.some((m) => m.ref.startsWith('a:')) ? `<button class="btn btn-sm btn-ghost cv-media-delall" data-mdelall title="${esc(t('cv.media.delAll'))}" aria-label="${esc(t('cv.media.delAll'))}">${ic('trash')}</button>` : ''}
        </div>
        <div class="dim small cv-pad-x">${t('cv.media.hint')}</div>
        <div class="cv-scroll"><div class="cv-media-grid">${list.length
          ? list.map((m) => `<div class="cv-media-item" draggable="true" data-media='${esc(JSON.stringify(m))}' title="${esc(m.name || '')}">
              ${m.kind === 'image' ? `<img src="${esc(m.url)}" alt="" loading="lazy" draggable="false" />`
                : m.kind === 'video' ? `${m.poster ? `<img src="${esc(m.poster)}" alt="" loading="lazy" draggable="false" />` : `<video src="${esc(m.url)}#t=0.5" muted preload="metadata"></video>`}<span class="cv-badge">${ic('video')}</span>`
                  : `<div class="cv-audio-thumb">${ic('music')}<small>${esc((m.name || '').slice(0, 24))}</small></div>`}
              ${m.ref.startsWith('a:') ? `<button class="cv-mini cv-media-del" data-mdel="${esc(m.id)}" title="${esc(t('cv.del'))}">✕</button>` : ''}
              <button class="cv-mini cv-media-move" data-mmove="${esc(m.ref)}" title="${esc(t('cv.f.move'))}" aria-label="${esc(t('cv.f.move'))}">${ic('folder')}</button>
              ${m.folder && S.folder !== m.folder ? `<span class="cv-folder-tag" title="${esc(S.folders.find((f) => f.id === m.folder)?.name || '')}">${ic('folder')}</span>` : ''}
            </div>`).join('')
          : `<div class="dim small cv-pad" style="grid-column:1/-1">${esc(emptyText)}</div>`}</div></div>`;
      return;
    }
    body.innerHTML = `<div class="cv-list cv-scroll">
      <div class="cv-side-title">${t('cv.prompts.mine')}</div>
      ${S.prompts.length
        ? S.prompts.map((p) => `<div class="cv-prompt-item" draggable="true" data-ptext="${esc(p.text)}" data-ptitle="${esc(p.title)}">
            <b>${esc(p.title)}</b><small>${esc(p.text.slice(0, 120))}</small>
            <button class="cv-mini cv-prompt-del" data-pdel="${p.id}" title="${esc(t('cv.del'))}">✕</button></div>`).join('')
        : `<div class="dim small cv-pad">${t('cv.prompts.none')}</div>`}
      <div class="cv-side-title">${t('cv.prompts.templates')} <span class="dim small">· ${t('cv.prompts.hint')}</span></div>
      ${TEMPLATES[lang].map(([title, text]) => `<div class="cv-prompt-item" draggable="true" data-ptext="${esc(text)}" data-ptitle="${esc(title)}"><b>${esc(title)}</b><small>${esc(text)}</small></div>`).join('')}
    </div>`;
  }

  on($('#cvSide'), 'click', async (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) {
      S.tab = tab.dataset.tab;
      localStorage.setItem('vt_cv_tab', S.tab);
      renderSide();
      if (S.tab === 'media' && !S.media.length) loadMedia();
      if (S.tab === 'prompts' && !S.prompts.length) loadPrompts();
      return;
    }
    const focus = e.target.closest('[data-focus]');
    if (focus) {
      focusNode(focus.dataset.focus);
      if (window.innerWidth <= 900) {
        S.sidebar = false;
        $('#cv').classList.add('side-hidden');
      }
      return renderSide();
    }
    if (e.target.closest('[data-fnew]')) {
      // From an item's «move» menu: the new folder gets that item.
      const ref = e.target.closest('#cvMoveMenu')?.dataset.ref || '';
      closeMoveMenu();
      const name = prompt(t('cv.f.newPrompt'));
      if (!name || !name.trim()) return;
      try {
        const { folder } = await api('POST', '/api/media-folders', { name: name.trim() });
        if (ref) {
          await api('PUT', '/api/media-folders/items', { refs: [ref], folderId: folder.id });
          toast(t('cv.f.moved', { n: folder.name }), 'ok', 1800);
          return loadMedia();
        }
        S.folders.push(folder);
        S.folders.sort((a, b) => a.name.localeCompare(b.name));
        setFolder(folder.id);
        renderSide();
      } catch (err) {
        toast(errText(err), 'error');
      }
      return;
    }
    if (e.target.closest('[data-frename]')) {
      const cur = S.folders.find((f) => f.id === S.folder);
      const name = cur && prompt(t('cv.f.rename'), cur.name);
      if (!name || !name.trim()) return;
      try {
        await api('PATCH', `/api/media-folders/${cur.id}`, { name: name.trim() });
        cur.name = name.trim().slice(0, 60);
        renderSide();
      } catch (err) {
        toast(errText(err), 'error');
      }
      return;
    }
    if (e.target.closest('[data-fdelete]')) {
      const cur = S.folders.find((f) => f.id === S.folder);
      if (!cur || !confirm(t('cv.f.deleteConfirm', { n: cur.name }))) return;
      try {
        await api('DELETE', `/api/media-folders/${cur.id}`);
        setFolder('');
      } catch (err) {
        toast(errText(err), 'error');
      }
      return loadMedia();
    }
    const mv = e.target.closest('[data-mmove]');
    if (mv) {
      e.stopPropagation();
      return openMoveMenu(mv, mv.dataset.mmove);
    }
    const mto = e.target.closest('[data-moveto]');
    if (mto) {
      e.stopPropagation();
      const ref = mto.dataset.ref;
      const folderId = mto.dataset.moveto || null;
      closeMoveMenu();
      try {
        await api('PUT', '/api/media-folders/items', { refs: [ref], folderId });
        const name = S.folders.find((f) => f.id === folderId)?.name;
        if (name) toast(t('cv.f.moved', { n: name }), 'ok', 1800);
      } catch (err) {
        toast(errText(err), 'error');
      }
      return loadMedia();
    }
    const mf = e.target.closest('[data-mfilter]');
    if (mf) {
      S.mediaFilter = mf.dataset.mfilter;
      return renderSide();
    }
    if (e.target.closest('[data-side-upload]')) {
      uploadTarget = null;
      return fileInput.click();
    }
    if (e.target.closest('[data-mdelall]')) {
      // «Delete all» deletes what is shown: this kind, in this folder.
      const kind = S.mediaFilter;
      const folder = S.folder === 'board' ? '' : S.folder;
      const inF = (m) => !folder || (folder === 'none' ? !m.folder : m.folder === folder);
      const n = S.media.filter((m) => m.ref.startsWith('a:') && (!kind || m.kind === kind) && inF(m)).length;
      const fname = folder === 'none' ? t('cv.f.none') : S.folders.find((f) => f.id === folder)?.name;
      if (!n || !confirm(t('cv.media.delAllConfirm', { n, k: `${kind ? ` · ${t(`cv.media.${kind}`)}` : ''}${fname ? ` · ${fname}` : ''}` }))) return;
      const qs = new URLSearchParams({ ...(kind ? { kind } : {}), ...(folder ? { folder } : {}) }).toString();
      try {
        const { deleted } = await api('DELETE', `/api/assets${qs ? `?${qs}` : ''}`);
        toast(t('cv.media.delAllDone', { n: deleted }), 'ok');
      } catch (err) {
        toast(errText(err), 'error');
      }
      return loadMedia();
    }
    const mdel = e.target.closest('[data-mdel]');
    if (mdel) {
      e.stopPropagation();
      if (!confirm(t('cv.media.delConfirm'))) return;
      try {
        await api('DELETE', `/api/assets/${mdel.dataset.mdel}`);
        S.media = S.media.filter((m) => m.id !== mdel.dataset.mdel);
        renderSide();
      } catch (err) {
        toast(errText(err), 'error');
      }
      return;
    }
    const media = e.target.closest('[data-media]');
    if (media) return addMediaNode(JSON.parse(media.dataset.media));
    const pdel = e.target.closest('[data-pdel]');
    if (pdel) {
      e.stopPropagation();
      await api('DELETE', `/api/prompts/${pdel.dataset.pdel}`).catch(() => {});
      S.prompts = S.prompts.filter((p) => String(p.id) !== pdel.dataset.pdel);
      return renderSide();
    }
    const p = e.target.closest('[data-ptext]');
    if (p) addNode('text', { text: p.dataset.ptext }, null, p.dataset.ptitle.replace(/^\p{Extended_Pictographic}\s*/u, '').slice(0, 40) || null);
  });

  on($('#cvSide'), 'change', (e) => {
    if (!e.target.matches('[data-fselect]')) return;
    setFolder(e.target.value);
    renderSide();
  });

  // The «move to folder» menu of a library item.
  function closeMoveMenu() {
    $('#cvMoveMenu')?.remove();
  }
  function openMoveMenu(btn, ref) {
    closeMoveMenu();
    const item = S.media.find((m) => m.ref === ref);
    const menu = document.createElement('div');
    menu.id = 'cvMoveMenu';
    menu.className = 'cv-move-menu';
    menu.dataset.ref = ref;
    menu.innerHTML = `<div class="dim small cv-move-title">${esc(t('cv.f.moveTo'))}</div>
      ${S.folders.map((f) => `<button data-moveto="${esc(f.id)}" data-ref="${esc(ref)}" class="${item?.folder === f.id ? 'active' : ''}">${ic('folder')}${esc(f.name)}</button>`).join('')}
      ${item?.folder ? `<button data-moveto="" data-ref="${esc(ref)}">↩ ${esc(t('cv.f.out'))}</button>` : ''}
      <button data-fnew>＋ ${esc(t('cv.f.new'))}</button>`;
    $('#cvSide').appendChild(menu);
    const side = $('#cvSide').getBoundingClientRect();
    const r = btn.getBoundingClientRect();
    menu.style.top = `${Math.min(r.bottom - side.top + 4, side.height - menu.offsetHeight - 8)}px`;
    menu.style.left = `${Math.max(8, Math.min(r.left - side.left, side.width - menu.offsetWidth - 8))}px`;
  }
  on(document, 'pointerdown', (e) => {
    if (!e.target.closest('#cvMoveMenu') && !e.target.closest('[data-mmove]')) closeMoveMenu();
  });

  on($('#cvSide'), 'input', (e) => {
    if (e.target.id !== 'cvSearch') return;
    S.search = e.target.value;
    renderSide();
  });

  on($('#cvSide'), 'dragstart', (e) => {
    const media = e.target.closest('[data-media]');
    if (media) {
      e.dataTransfer.setData('application/x-vt-media', media.dataset.media);
      e.dataTransfer.effectAllowed = 'copy';
      return;
    }
    const p = e.target.closest('[data-ptext]');
    if (p) e.dataTransfer.setData('application/x-vt-prompt', p.dataset.ptext);
  });

  // ---------------------------------------------------------------- start
  (async () => {
    try {
      const [im] = await Promise.all([api('GET', '/api/image-models'), videoModels().length ? null : ctx.reloadModels()]);
      S.imageModels = im.models;
      S.textModel = im.textModel;
      await loadBoards();
      if (S.tab === 'media') loadMedia();
      if (S.tab === 'prompts') loadPrompts();
    } catch (err) {
      toast(errText(err), 'error');
    }
  })();
  renderSide();
  applyView();

  return () => {
    flush();
    S.dead = true;
    clearTimeout(S.pollTimer);
    clearTimeout(S.saveTimer);
    for (const off of listeners) off();
    document.body.classList.remove('canvas-mode');
    root.style.top = '';
    root.style.bottom = '';
  };
}
