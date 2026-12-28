// The AI behind «Улучшить»: a chat model of 888API (its key is there already) or the owner's own key
// of OpenAI, Anthropic or Google. Own keys are paid at that service, by tokens.
import { config } from './config.js';
import { getSetting, setSetting } from './db.js';
import { mask } from './keys.js';
import * as api from './api888.js';
import { textModel, textModels, textCostCny } from './pricing.js';

export class TextAiError extends Error {
  constructor(message, { status = 0, network = false, rejected = false } = {}) {
    super(message);
    this.status = status;
    this.network = network;
    this.rejected = rejected; // the service turned the key down
  }
}

// The lists hold models of every sort: only those that chat and look at pictures are offered.
export const OWN = {
  openai: {
    name: 'OpenAI (ChatGPT)', site: 'https://platform.openai.com/api-keys',
    usable: (id) => /^(gpt-|chatgpt-|o\d)/.test(id) && !/image|audio|realtime|transcribe|tts|search|instruct|codex|embedding|-pro\b|^gpt-3|^gpt-4(-|$)/.test(id),
  },
  anthropic: { name: 'Anthropic (Claude)', site: 'https://platform.claude.com/settings/keys', usable: (id) => /^claude-/.test(id) },
  google: {
    name: 'Google (Gemini)', site: 'https://aistudio.google.com/apikey',
    usable: (id) => /^gemini-/.test(id) && !/image|tts|audio|live|embedding|omni|robotics|computer|research/.test(id),
  },
};
export const isOwn = (p) => Object.hasOwn(OWN, String(p));

const keyOf = (p) => String(getSetting(`key_ai_${p}`, '') || '');

async function request(p, path, { key, body, timeoutMs = 120000 }) {
  const { name } = OWN[p];
  const headers = p === 'anthropic' ? { 'x-api-key': key, 'anthropic-version': '2023-06-01' } : { Authorization: `Bearer ${key}` };
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  let text;
  try {
    res = await fetch(config.textAiBase[p] + path, { method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
    text = await res.text();
  } catch (err) {
    throw new TextAiError(err.name === 'TimeoutError' ? `${name}: долго нет ответа, попробуйте ещё раз` : `Нет связи с ${name} (${err.cause?.code || err.message})`, { network: true });
  }
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  if (res.ok && data) return data;
  // Google may wrap its error in a list.
  const error = (Array.isArray(data) ? data[0] : data)?.error;
  const why = String(error?.message || (typeof error === 'string' ? error : '') || `HTTP ${res.status}`).slice(0, 250);
  // Google answers 400 to a wrong key.
  const rejected = res.status === 401 || (p === 'google' && res.status === 400 && /api key/i.test(why));
  const money = res.status === 402 || /credit balance|insufficient_quota|exceeded your current quota/i.test(`${why} ${error?.code || ''}`);
  throw new TextAiError(
    rejected ? `${name} не принял ключ`
      : money ? `${name}: на счёте нет денег или исчерпан лимит`
        : res.status === 429 ? `${name}: слишком много запросов, подождите минуту`
          : `${name}: ${why}`,
    { status: money ? 402 : res.status, rejected },
  );
}

/** Models this key may use, the newest first where the service tells the date. */
export async function ownModels(p, key = keyOf(p)) {
  const r = await request(p, p === 'anthropic' ? '/v1/models?limit=100' : '/models', { key, timeoutMs: 20000 });
  const when = (m) => (m.created_at ? Date.parse(m.created_at) / 1000 : Number(m.created) || 0);
  return (Array.isArray(r.data) ? r.data : [])
    .map((m) => ({ id: String(m.id).replace(/^models\//, ''), name: m.display_name || undefined, at: when(m) }))
    .filter((m) => OWN[p].usable(m.id))
    .sort((a, b) => b.at - a.at || a.id.localeCompare(b.id))
    .map(({ id, name }) => ({ id, name }));
}

/** What is chosen in Settings: { provider, model }; model '' at 888API = picked automatically. */
export function chosen() {
  const s = getSetting('text_ai', null);
  if (s && isOwn(s.provider) && s.model && keyOf(s.provider)) return { provider: s.provider, model: String(s.model) };
  return { provider: '888', model: s?.provider === '888' ? String(s.model || '') : '' };
}

/** The model «Улучшить» will use now, or null when there is none. */
export function current() {
  const c = chosen();
  if (c.provider !== '888') return { ...c, via: OWN[c.provider].name };
  const m = config.apiKey ? textModel(c.model) : null;
  return m ? { provider: '888', model: m.id, via: '888API', price: m } : null;
}

export function publicState() {
  const c = chosen();
  return {
    provider: c.provider,
    model: c.model,
    now: current()?.model || null,
    models888: config.apiKey ? textModels().map((m) => ({ id: m.id, inputPerM: m.inputPerM, outputPerM: m.outputPerM })) : [],
    own: Object.entries(OWN).map(([id, o]) => ({ id, name: o.name, site: o.site, set: Boolean(keyOf(id)), masked: mask(keyOf(id)) })),
  };
}

export function choose(provider, model) {
  setSetting('text_ai', { provider, model });
}

export const hasKey = (p) => Boolean(keyOf(p));

export function saveKey(p, key) {
  setSetting(`key_ai_${p}`, key || '');
  if (!key && getSetting('text_ai', null)?.provider === p) setSetting('text_ai', null);
}

const dataUrl = (u) => /^data:([\w/+.-]+);base64,(.*)$/s.exec(u);

/**
 * One request. messages: [{ role: 'user'|'assistant', content: text or [{type:'text'}|{type:'image_url'}] }].
 * Returns { text, usage: { prompt_tokens, completion_tokens }, requestId }.
 */
export async function chat(ai, { system, messages, temperature }) {
  if (ai.provider === 'anthropic') {
    const content = (c) => (typeof c === 'string' ? c : c.map((x) => {
      if (x.type === 'text') return x;
      const [, type, data] = dataUrl(x.image_url.url);
      return { type: 'image', source: { type: 'base64', media_type: type, data } };
    }));
    // No temperature: the current Claude models refuse it. Room for the thinking they do first.
    const r = await request('anthropic', '/v1/messages', {
      key: keyOf('anthropic'),
      body: { model: ai.model, max_tokens: 16000, system, messages: messages.map((m) => ({ role: m.role, content: content(m.content) })) },
    });
    if (r.stop_reason === 'refusal') throw new TextAiError(`${OWN.anthropic.name} отказался писать этот промпт. Измените текст или выберите другой ИИ`, { status: 422 });
    return {
      text: (r.content || []).filter((b) => b.type === 'text').map((b) => b.text).join(''),
      usage: { prompt_tokens: r.usage?.input_tokens || 0, completion_tokens: r.usage?.output_tokens || 0 },
    };
  }
  const all = [{ role: 'system', content: system }, ...messages];
  if (ai.provider === '888') {
    const { data: r, requestId } = await api.chatCompletion({ model: ai.model, messages: all, max_tokens: 4000, temperature });
    return { text: String(r?.choices?.[0]?.message?.content || ''), usage: r?.usage || {}, requestId };
  }
  // OpenAI, and Google through its OpenAI-like address. Thinking models refuse a temperature.
  const r = await request(ai.provider, '/chat/completions', {
    key: keyOf(ai.provider),
    body: { model: ai.model, messages: all, ...(ai.provider === 'openai' ? { max_completion_tokens: 8000 } : {}) },
  });
  return { text: String(r?.choices?.[0]?.message?.content || ''), usage: r?.usage || {} };
}

/** Yuan taken from 888API for this use; null when the owner's own key paid. */
export const costOf = (ai, usage) => (ai.provider === '888' ? textCostCny(ai.price, usage) : null);
