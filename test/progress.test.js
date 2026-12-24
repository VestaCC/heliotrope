import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { Progress } from '../src/app/progress.js';

const STORAGE_KEY = 'heliotrope.v1';
const store = new Map();

beforeEach(() => {
  store.clear();
  globalThis.localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  };
});

test('a new player starts with one open level', () => {
  const progress = new Progress();
  assert.equal(progress.unlockedCount, 1);
  assert.equal(progress.finishedCount, 0);
  assert.equal(progress.nextLevel, 0);
});

test('progress survives a reload', () => {
  const before = new Progress();
  before.recordLevel(0, 2, 12.5);
  before.recordClimb(40, 30);
  before.settings.music = false;
  before.markEndingSeen();
  const after = new Progress();
  assert.deepEqual(after, before);
});

test('saves made by the first version still load', () => {
  const levels = { 0: { pollen: 3, time: 9.5 }, 4: { pollen: 1, time: null } };
  const set = { music: false, sfx: true, shake: false };
  const climb = { best: 90, height: 70, runs: 4 };
  store.set(STORAGE_KEY, JSON.stringify({ levels, open: 6, climb, set, ended: true }));
  const progress = new Progress();
  assert.deepEqual(progress.results[0], { pollen: 3, seconds: 9.5 });
  assert.deepEqual(progress.results[4], { pollen: 1, seconds: null });
  assert.equal(progress.unlockedCount, 6);
  assert.deepEqual(progress.climb, { bestScore: 90, bestHeight: 70, runs: 4 });
  assert.deepEqual(progress.settings, { music: false, effects: true, shake: false });
  assert.ok(progress.hasSeenEnding);
});

test('replaying keeps the best pollen and the best time', () => {
  const progress = new Progress();
  assert.ok(progress.recordLevel(0, 3, 20));
  assert.ok(!progress.recordLevel(0, 1, 30));
  assert.deepEqual(progress.results[0], { pollen: 3, seconds: 20 });
  assert.ok(progress.recordLevel(0, 0, 10));
  assert.deepEqual(progress.results[0], { pollen: 3, seconds: 10 });
});

test('damaged saves never break the game', () => {
  const damaged = [
    '',
    'null',
    '{',
    '[]',
    '5',
    '"text"',
    '{"levels":5}',
    '{"levels":{"99":{},"a":1,"1":null,"2":{"pollen":99,"time":"x"}},"open":-4,"climb":null}',
  ];
  for (const text of damaged) {
    store.set(STORAGE_KEY, text);
    const progress = new Progress();
    assert.equal(progress.results.length, 16);
    assert.ok(progress.unlockedCount >= 1 && progress.unlockedCount <= 16);
    assert.ok(progress.pollenCount <= 3);
    assert.ok(progress.nextLevel >= 0);
  }
});

test('the game works without storage', () => {
  const refuse = () => {
    throw new Error('Storage is blocked');
  };
  globalThis.localStorage = { getItem: refuse, setItem: refuse };
  const progress = new Progress();
  progress.recordLevel(0, 3, 10);
  assert.equal(progress.finishedCount, 1);
});

test('erasing keeps the settings', () => {
  const progress = new Progress();
  progress.recordLevel(0, 3, 10);
  progress.settings.shake = false;
  progress.erase();
  const reloaded = new Progress();
  assert.equal(reloaded.finishedCount, 0);
  assert.equal(reloaded.settings.shake, false);
});
