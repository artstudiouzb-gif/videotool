// Errors of 888API (and the other services) put in plain Russian. 888API answers mostly in Chinese,
// sometimes wrapped in JSON with a code; the original text and the request id are kept for support.

import { UNCONFIRMED } from './stuck.js';

const CJK = /[㐀-鿿]/;

// Most specific first. `code` matches the error code, `re` the text (code or message).
const RULES = [
  { code: /^REFERENCE_MISSING$|video_reference_missing/i, text: 'В описании есть метка файла (@image1, @video1…), а самого файла в запросе нет. Добавьте файл или уберите метку.' },
  { code: /^REFERENCE_ACCESS_DENIED$/i, text: 'Сервис не смог открыть файл-референс по ссылке. Загрузите файл заново.' },
  { code: /^REFERENCE_UNREADABLE$/i, text: 'Файл-референс повреждён или не того типа. Загрузите его заново (картинки PNG/JPEG, видео MP4).' },
  { code: /^REFERENCE_RELAY_(BUSY|UNAVAILABLE)$/i, text: 'Сервис не успел принять файлы-референсы (временная перегрузка). Задача не отправлена, денег не взяли — повторите через пару минут.' },
  { code: /asset_upload_unreachable/i, text: 'Сервис не смог проверить файлы-референсы. Задача не отправлена — повторите позже.' },
  { code: /video_reference_unavailable/i, re: /素材无法读取/, text: 'Сервис не смог прочитать файл-референс. Загрузите его заново или замените.' },
  { code: /access_denied_error/i, text: 'Сервис отказал в доступе к этой модели. Это на стороне 888API: выберите другую модель или напишите в поддержку с номером запроса.' },
  { code: /model_not_found/i, re: /No available channel|无可用渠道|没有可用/i, text: 'Модель сейчас недоступна у 888API (нет свободного канала). Выберите другую.' },
  { re: /token quota is not enough|余额不足|额度不足|insufficient (balance|quota)/i, text: 'На балансе сервиса не хватает денег. Пополните его.' },
  { re: /请求过于频繁|too many requests|rate limit/i, text: 'Слишком много запросов подряд. Подождите минуту и повторите.' },
  { re: /prompt must contain|提示词.{0,8}(过长|超过|最多)/i, text: 'Описание слишком длинное для этой модели. Сократите его.' },
  { re: UNCONFIRMED, text: 'Сервис не подтвердил, что генерация началась. Не отправляйте это видео повторно: сначала уточните в поддержке по номеру задачи, иначе можно заплатить дважды.' },
  { re: /审核|敏感|违规|违禁|内容安全|不合规|moderation|content policy|safety/i, text: 'Описание или референс не прошли модерацию сервиса. Измените текст или картинку.' },
  { re: /真人|人脸|\bface\b/i, text: 'Модель не принимает реальных людей на референсах. Возьмите другую модель (с меткой «люди») или другой референс.' },
  { re: /请求参数不符合要求|参数(错误|无效|不合法)|invalid (param|argument|request)/i, text: 'Сервис не принял параметры запроса и не уточнил, какой именно. Попробуйте другую длительность, формат кадра или другой референс; если повторится — другую модель.' },
  { re: /生成服务未提供具体失败原因/, text: 'Генерация не удалась, а сервис не назвал причину. Можно повторить или выбрать другую модель.' },
  { re: /维护|暂停(提供|接收|接受)|下架/, text: 'Модель на обслуживании у 888API. Выберите другую.' },
  { re: /超时|timed? ?out/i, text: 'Сервис не уложился по времени. Повторите или выберите другую модель.' },
  { re: /繁忙|负载|拥挤|overload|busy/i, text: 'Сервис сейчас перегружен. Повторите через пару минут.' },
  { re: /生成失败|任务失败|video_generation_failed/i, text: 'Генерация не удалась. Можно повторить или выбрать другую модель.' },
];

/** Pull the code, message and request id out of "status_code=400, {json}" and similar texts. */
function parse(raw) {
  let code = '';
  let message = raw;
  const json = /\{[\s\S]*\}/.exec(raw)?.[0];
  if (json) {
    try {
      const o = JSON.parse(json);
      const e = o.error && typeof o.error === 'object' ? o.error : o;
      code = String(e.code || e.type || '');
      if (e.message) message = String(e.message);
    } catch {
      // not JSON after all
    }
  }
  const requestId = /request id:\s*([\w-]+)/i.exec(raw)?.[1] || null;
  return { code, message, requestId };
}

/**
 * { text, original, requestId }: text is what the user reads; original is the service's own words
 * (only when they differ). Our own Russian messages pass through untouched.
 */
export function explainError(raw) {
  if (!raw) return { text: raw, original: null, requestId: null };
  const s = String(raw);
  const { code, message, requestId } = parse(s);
  // Our own message (Russian), often with the service's words in brackets at the end: keep ours,
  // fold the service's words away when they are Chinese or JSON.
  const ours = /^[^({]*[А-Яа-яЁё]/.exec(s);
  if (ours) {
    const cut = s.search(/\s*[({][^()]*[㐀-鿿{]/);
    if (cut > 0 && (CJK.test(s.slice(cut)) || s.slice(cut).includes('{'))) return { text: s.slice(0, cut).trim(), original: s, requestId };
    return { text: s, original: null, requestId };
  }
  for (const r of RULES) {
    if ((r.code && code && r.code.test(code)) || (r.code && r.code.test(s)) || (r.re && r.re.test(s))) {
      return { text: r.text, original: s, requestId };
    }
  }
  // Nothing known: no Chinese and no JSON means it is readable already.
  if (!CJK.test(s) && s === message) return { text: s, original: null, requestId };
  return { text: `Сервис вернул ошибку: ${message.replace(/\s*\(request id:[^)]*\)/i, '')}`, original: s, requestId };
}
