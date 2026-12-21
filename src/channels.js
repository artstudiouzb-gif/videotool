// 888API sells one model through many channels (C3-happywan4-720p-sec, C8-HappyWan-720p, AZ-Happywan…),
// at prices that differ two to four times. A "line" is one model across all its 888API channels: the
// studio can let the app pick the channel ("auto"), and a task that failed on one channel can be sent
// once more to another channel of the same line.

/** Lines by the model name. `not` keeps out other models whose names look alike (Flash, Fast, Mini). */
export const LINES = [
  { key: 'happywan', name: 'HappyWan', re: /happy\s*wan/i, not: /prime/i },
  { key: 'seedance-2.6-flash', name: 'Seedance 2.6 Flash', re: /(seedance|sd)[\s_-]?2\.?6[\s_-]?flash/i },
  { key: 'seedance-2.6', name: 'Seedance 2.6', re: /(seedance|sd)[\s_-]?2\.?6/i, not: /flash|fast|mini|draft/i },
  { key: 'seedance-2.5-flash', name: 'Seedance 2.5 Flash', re: /(seedance|sd)[\s_-]?2\.?5[\s_-]?flash/i },
  { key: 'seedance-2.5', name: 'Seedance 2.5', re: /(seedance|sd)[\s_-]?2\.?5/i, not: /flash|fast|mini|draft/i },
  { key: 'seedance-2.0-fast', name: 'Seedance 2.0 Fast', re: /(seedance|sd)[\s_-]?2\.0.*fast/i, not: /mini/i },
  { key: 'seedance-2.0-mini', name: 'Seedance 2.0 Mini', re: /(seedance|sd)[\s_-]?2\.0.*mini/i },
  { key: 'seedance-2.0', name: 'Seedance 2.0', re: /(seedance|sd)[\s_-]?2\.0/i, not: /fast|mini/i },
  { key: 'wan-3', name: 'Wan 3', re: /(^|[^a-z])wan[\s_.-]?3|^w3-/i, not: /happy/i },
  { key: 'kling-4.5', name: 'Kling 4.5', re: /kling[\s_-]?4\.5/i },
  { key: 'magi-2', name: 'Magi 2', re: /magi[\s_-]?2/i },
  { key: 'minimax-h3', name: 'MiniMax H3', re: /minimax[\s_-]?h3|h3video|^mx-h3$|minimax-h3/i },
];

/** The line of an 888API model, or null. */
export function lineOf(model) {
  if (!model || (model.provider || '888') !== '888') return null;
  const id = String(model.id || '');
  for (const l of LINES) if (l.re.test(id) && !(l.not && l.not.test(id))) return l;
  return null;
}

/** Mark every 888API model that shares its line with another one: `line: { key, name }`. */
export function linkLines(models) {
  const byLine = new Map();
  for (const m of models) {
    const l = lineOf(m);
    if (!l) continue;
    m.lineName = l.name; // a readable name even for a model sold through one channel only
    if (!byLine.has(l.key)) byLine.set(l.key, []);
    byLine.get(l.key).push(m);
  }
  for (const [key, list] of byLine) {
    if (list.length < 2) continue;
    const name = LINES.find((l) => l.key === key).name;
    for (const m of list) m.line = { key, name };
  }
}

/** Errors that another channel will not cure: the text or a file was refused, or there is no money. */
const NOT_RETRYABLE = [
  /审核|敏感|违规|违禁|内容安全|不合规|moderation|content policy|safety|sensitive/i,
  /真人|人脸|\bface\b|real person/i,
  /reference_missing|REFERENCE_(ACCESS_DENIED|UNREADABLE)|素材无法读取|video_reference_unavailable/i,
  /token quota is not enough|余额不足|额度不足|insufficient (balance|quota)/i,
  /copyright|版权|celebrit|名人/i,
];

/** True when sending the same request to another channel may well succeed. */
export function retryableError(message) {
  const s = String(message || '');
  return !NOT_RETRYABLE.some((re) => re.test(s));
}
