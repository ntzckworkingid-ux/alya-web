import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { levelFromMsgs, levelInfo, rankLevels, tierOf } from '../lib/level-board.mjs';

test('levelFromMsgs sama dengan rumus chat.js (levelDiv 6)', () => {
  assert.equal(levelFromMsgs(0, 6), 1);
  assert.equal(levelFromMsgs(5, 6), 1);
  assert.equal(levelFromMsgs(6, 6), 2);
  assert.equal(levelFromMsgs(24, 6), 3);
  assert.equal(levelFromMsgs(54, 6), 4);
});

test('levelInfo: progres menuju level berikutnya', () => {
  const a = levelInfo({ level: 2, msgs: 15, div: 6 });   // 6..24
  assert.equal(a.toNext, 9);
  assert.ok(Math.abs(a.pct - 0.5) < 1e-9);
  assert.equal(levelInfo({ level: 1, msgs: 0, div: 6 }).pct, 0);
  assert.equal(levelInfo({ level: 11111, override: true, msgs: 7, div: 6 }).pct, 1);
  assert.equal(levelInfo({ level: 11111, override: true, msgs: 7, div: 6 }).toNext, 0);
});

test('rankLevels: urut level lalu pesan, buang akun belum aktif', () => {
  const data = { a: { level: 3, msgs: 30 }, b: { level: 3, msgs: 40 }, c: { level: 1, msgs: 0 }, d: { level: 9999, override: true, msgs: 1 }, e: { level: 1, msgs: 2 } };
  const r = rankLevels(Object.keys(data), id => data[id]);
  assert.deepEqual(r.map(x => x.id), ['d', 'b', 'a', 'e']);
  assert.equal(rankLevels(Object.keys(data), id => data[id], 2).length, 2);
});

test('tierOf', () => {
  assert.deepEqual([1, 10, 30, 100, 1000].map(tierOf), ['bronze', 'silver', 'gold', 'diamond', 'legend']);
});

test('leaderboard Stream punya pilihan Level dan chat.js memberi levelInfo', () => {
  const social = readFileSync(new URL('../lib/anime-social.js', import.meta.url), 'utf8');
  assert.match(social, /drawLevel/);
  assert.match(social, /ctx\.levelInfo/);
  assert.match(readFileSync(new URL('../lib/chat.js', import.meta.url), 'utf8'), /levelInfo:uid=>/);
});
