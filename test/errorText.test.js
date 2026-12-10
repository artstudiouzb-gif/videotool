import { test } from 'node:test';
import assert from 'node:assert/strict';
import { explainError } from '../src/errorText.js';

test('888API errors in Chinese are put in plain Russian, the original and request id kept', () => {
  let e = explainError('status_code=400, {"code":"video_generation_failed","message":"请求参数不符合要求，请检查后重试 (request id: 202612101104106451951688268d9d67Yk3nQqI)","data":null}');
  assert.match(e.text, /не принял параметры/);
  assert.equal(e.requestId, '202612101104106451951688268d9d67Yk3nQqI');
  assert.match(e.original, /请求参数/);
  e = explainError('生成服务未提供具体失败原因，请先查看任务记录，或提供本站请求号联系支持。');
  assert.match(e.text, /не назвал причину/);
  e = explainError('status_code=429, {"code":"video_generation_failed","message":"请求过于频繁，请稍后重试 (request id: x1)","data":null}');
  assert.match(e.text, /Подождите минуту/);
  e = explainError('status_code=503, {"error":{"code":"model_not_found","message":"No available channel for model X under group vip"}}');
  assert.match(e.text, /нет свободного канала/);
  // Our own Russian message stays; the service's words in brackets are folded away.
  e = explainError('Модель сейчас недоступна в 888API — выберите другую (status_code=503, {"error":{"code":"model_not_found"}})');
  assert.equal(e.text, 'Модель сейчас недоступна в 888API — выберите другую');
  assert.match(e.original, /model_not_found/);
  e = explainError('{"error":{"code":"REFERENCE_UNREADABLE","message":"第 2 份素材读取失败"}}');
  assert.match(e.text, /повреждён/);
  // Unknown Chinese keeps the message, our own Russian passes untouched.
  e = explainError('{"code":"x","message":"未知问题"}');
  assert.match(e.text, /^Сервис вернул ошибку: 未知问题/);
  e = explainError('Описание слишком длинное (макс. 5000 символов)');
  assert.deepEqual(e, { text: 'Описание слишком длинное (макс. 5000 символов)', original: null, requestId: null });
});
