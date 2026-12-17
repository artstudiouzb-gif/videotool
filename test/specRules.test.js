import { test } from 'node:test';
import assert from 'node:assert/strict';
import { referenceRules, checkReferences, noteHints, promptLimit, parseRecommendations } from '../src/specRules.js';

test('reference rules from 888API specs and notes', () => {
  const r = referenceRules({
    max_images: 9,
    notes: '参考图片、视频、音频合计最多 12 件。每段参考音频须为 2–15 秒。音视频合计不超过 30 秒。参考图仅支持 PNG/JPEG。',
    video_reference: { max_count: 3, max_bytes_each: 200000000 },
    audio_reference: { max_count: 3 },
  });
  assert.equal(r.maxItems, 12);
  assert.equal(r.mediaSeconds, 30);
  assert.deepEqual([r.audio.minSeconds, r.audio.maxSeconds], [2, 15]);
  const files = (n, kind, extra = {}) => Array.from({ length: n }, () => ({ kind, ...extra }));
  assert.equal(checkReferences(r, files(9, 'image', { mime: 'image/png' })), null);
  assert.match(checkReferences(r, [...files(9, 'image'), ...files(3, 'video'), ...files(1, 'audio')]), /не больше 12/);
  assert.match(checkReferences(r, files(1, 'image', { mime: 'image/webp' })), /PNG или JPEG/);
  assert.match(checkReferences(r, [{ kind: 'image' }, { kind: 'audio', seconds: 1 }]), /короче 2/);
  assert.match(checkReferences(r, [{ kind: 'image' }, { kind: 'video', seconds: 20 }, { kind: 'audio', seconds: 12 }]), /до 30 с/);
  assert.match(checkReferences(r, [{ kind: 'video', size: 300e6 }]), /больше 190 МБ/);
  assert.equal(checkReferences(r, [{ kind: 'video' }, { kind: 'audio' }]), null, 'unknown length is not held against the file');
});

test('prompt limit, hints and the recommendation notice', () => {
  assert.equal(promptLimit({ max_prompt: 45000 }), 45000);
  assert.equal(promptLimit({ notes: '提示词最多 15000 字符，参考素材合计最多 50 份。' }), 15000);
  assert.equal(promptLimit({}), 5000);
  assert.deepEqual(noteHints({ notes: '不支持真人素材。尾帧须搭配首帧。' }), ['Без реальных людей на референсах', 'Последний кадр — только вместе с первым']);
  const html = '<div data-notice="x">a <code>no</code></div><div data-notice="seedance25-recommendation" data-published-at="2026-12-10T02:35:32+08:00"><ul><li><code>seedance2.0满血-720p</code> · 3.5 元/条</li><li><code>a&amp;b</code></li></ul></div><div data-notice="y"><code>later</code></div>';
  assert.deepEqual(parseRecommendations(html), { names: ['seedance2.0满血-720p', 'a&b'], picks: [], publishedAt: '2026-12-10T02:35:32+08:00' });
  // The picks of the pricing page (888api.xin/pricing?picks=true) win over the names in the text.
  const picks = [
    { name: 'HappyWan-720p', kind: 'video', price: '0.28 元/秒', rate: 100, time: '12 分 37 秒', hours: 18, tag: 'steady' },
    { name: 'wan-3.0-per-second', kind: 'video', price: '0.24 元/秒', rate: 100, time: '8 分', hours: 4, tag: 'recent' },
    { name: 'seedream-5.5-pixel', kind: 'image', price: '0.1 元/张', rate: 93.81, time: '1 分', hours: 16, tag: '' },
    { name: '', tag: 'steady' },
  ];
  const b64 = Buffer.from(JSON.stringify(picks)).toString('base64');
  const r = parseRecommendations(`<div data-notice="seedance25-recommendation" data-published-at="2026-12-17T18:47:03+08:00"><p data-picks="${b64}">…</p><ul><li><code>old-name</code></li></ul></div>`);
  assert.deepEqual(r.names, ['HappyWan-720p', 'wan-3.0-per-second', 'seedream-5.5-pixel']);
  assert.deepEqual(r.picks.map((p) => [p.tag, p.rate, p.hours]), [['steady', 100, 18], ['recent', 100, 4], ['', 93.81, 16]]);
  assert.equal(r.publishedAt, '2026-12-17T18:47:03+08:00');
  // Broken picks: the names in the text still count.
  assert.deepEqual(parseRecommendations('<div data-notice="seedance25-recommendation"><p data-picks="bm90IGpzb24=">x</p><code>old-name</code></div>').names, ['old-name']);
  assert.equal(parseRecommendations('<div data-notice="z"></div>'), null);
});

test('888API spec fields of 2026-12: prompt length, reference note, total bytes, explicit frames', async () => {
  const { firstLastFrames } = await import('../src/specRules.js');
  assert.equal(promptLimit({ max_prompt_length: 22000 }), 22000);
  const note = { reference_note: '参考图最多 9 张、参考音频最多 3 条（需配图，合计 ≤15 秒）；不支持参考视频；提示词最长 10000 字符' };
  assert.equal(promptLimit(note), 10000);
  const r = referenceRules(note);
  assert.equal(r.audio.totalSeconds, 15);
  assert.equal(r.audioNeedsImage, true);
  assert.equal(referenceRules({ reference_note: '参考图最多 30 张、参考视频最多 10 条（合计 ≤15 秒）、参考音频最多 10 条' }).video.totalSeconds, 15);
  const big = referenceRules({ max_total_reference_bytes: 100000000 });
  const MB = 1024 * 1024;
  assert.match(checkReferences(big, [{ kind: 'image', size: 60 * MB }, { kind: 'video', size: 60 * MB }]), /Все файлы вместе больше 95 МБ/);
  assert.equal(checkReferences(big, [{ kind: 'image', size: 10 * MB }]), null);
  assert.equal(firstLastFrames({ explicit_first_last_frames: true }), true);
  assert.equal(firstLastFrames({ generation_modes: ['text_to_video'] }), false);
});
