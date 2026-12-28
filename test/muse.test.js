// Muse Video 2 and channels 888API asks to hold off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-muse-'));
const { heldModels, parseNotices } = await import('../src/notices.js');
const { systemPrompt } = await import('../src/promptGuide.js');
const { groupOf } = await import('../src/groups.js');
const { lineOf } = await import('../src/channels.js');

const at = (d) => Date.UTC(2026, 11, d) / 1000;
const n = (d, title, body) => ({ id: `${d}`, publishedAt: at(d), title, body });
const hold = n(25, '两款 720p 视频模型调价', 'MF-B-Seedance2.6Flash 从 2.45 元/条调整为 2.90 元/条，MF-B-MuseVideo2 从 1.35 元/条调整为 1.80 元/条。\n调价前已受理的任务按原价结算。MF-B-MuseVideo2 近期提交异常，请暂缓提交。');

test('a channel 888API asks to hold off, until it is back', () => {
  assert.deepEqual([...heldModels([hold], at(28)).keys()], ['mf-b-musevideo2'], 'only the named one');
  assert.equal(heldModels([n(27, '恢复上架', 'MF-B-MuseVideo2 1.80 元/条'), hold], at(28)).size, 0, 'back on sale');
  assert.equal(heldModels([n(27, '恢复上架', 'QS-Seedance2.5 4.30 元/条'), hold], at(28)).size, 1, 'another one is back');
  assert.equal(heldModels([n(20, '恢复上架', 'MF-B-MuseVideo2'), hold], at(28)).size, 1, 'an older notice does not lift it');
  assert.equal(heldModels([hold], at(25) + 15 * 86400).size, 0, 'two weeks later');
  const html = '<div data-notice="x"><p>发布于 2026-12-25 14:57</p><strong>【调价】</strong><p>A1-x 1 元。MF-B-MuseVideo2 近期提交异常，请暂缓提交。</p></div>';
  assert.equal(heldModels(parseNotices(html), at(28)).size, 1);
});

test('Muse Video 2: one line, a best length, its own prompt rules', () => {
  for (const id of ['MF-B-MuseVideo2', 'QF-MuseVideo2', 'QH-MuseVideo2']) {
    assert.equal(lineOf({ id }).key, 'muse-video-2');
    assert.deepEqual(groupOf({ id }), { key: 'muse-video-2', name: 'Muse Video 2.0', best: 10, family: 'Muse' });
  }
  const p = systemPrompt({ mode: 'video', model: { id: 'QH-MuseVideo2' }, seconds: 10, counts: { image: 0, video: 0, audio: 0 } });
  assert.match(p, /Hard cut to/);
  assert.match(p, /"No speech\."/);
  assert.match(p, /\[0-4s\]/);
  assert.match(p, /Name from @image1/);
  assert.doesNotMatch(systemPrompt({ mode: 'video', model: { id: 'kling-4.0' }, seconds: 10, counts: {} }), /"No speech\."/);
});
