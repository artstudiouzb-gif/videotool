// The description against the chosen settings: what is a conflict and what is not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promptConflicts, conflictsHtml } from '../public/promptCheck.js';

const set = { ratio: '16:9', ratios: ['16:9', '9:16', '1:1', '4:3'], seconds: 5, durations: [5, 10, 15], resolution: '720P', resolutions: ['720P', '1080P'] };
const fixes = (text, over = {}) => promptConflicts(text, { ...set, ...over }).map((c) => `${c.kind}=${c.fix}`).join();

test('another frame format in the text is a conflict, however it is written', () => {
  for (const t of ['видео 9:16', '9*16', 'формат 9х16', '9x16 video', '9 × 16', '9 на 16', '9/16', '9-16', '1080x1920', 'вертикальное видео, город', 'Вертикальный кадр', 'vertical video', 'vertikal video', 'формат вертикальный']) {
    assert.equal(fixes(t), 'ratio=9:16', t);
  }
  assert.equal(fixes('16*9, рассвет', { ratio: '9:16' }), 'ratio=16:9');
  assert.equal(fixes('горизонтальный ролик', { ratio: '9:16' }), 'ratio=16:9');
  assert.equal(fixes('квадратное фото'), 'ratio=1:1');
  assert.equal(fixes('формат 21:9'), 'ratio=null', 'the model has no such format');
});

test('no false alarm', () => {
  for (const t of ['видео 16:9', '16:9 и потом 9:16', 'в 12:09:16 звонит будильник', 'ковёр 3 на 4 метра', 'вид в 3/4', '2-3 человека идут', 'портретный свет', 'вертикальная стена', 'landscape with mountains', 'горизонтальное движение камеры', 'камера 3 секунды стоит', '0-3 сек: крупный план', '8K, ultra detailed', 'идёт 4 к столу']) {
    assert.equal(fixes(t), '', t);
  }
  assert.equal(fixes('9:16', { ratio: 'adaptive' }), '', 'the model chooses the format itself');
});

test('length and quality', () => {
  for (const t of ['видео на 10 секунд', '10-секундный ролик', 'Длительность: 10 сек', '10 second video', '10 soniyali video']) assert.equal(fixes(t), 'seconds=10', t);
  assert.equal(fixes('ролик на 5 сек'), '');
  assert.equal(fixes('качество 1080p'), 'resolution=1080P');
  assert.equal(promptConflicts('1080р', set)[0].ask, false, 'quality is only a note, not a question');
});

test('the text of the user never gets into the page', () => {
  assert.doesNotMatch(conflictsHtml(promptConflicts('<img src=x> 9:16', set), 'ru'), /<img/);
});
