import test from 'node:test';
import assert from 'node:assert/strict';
import { rankTrending, dayKey, TREND_DAYS } from '../anime-trending/trending.js';

test('dayKey follows the community timezone', () => {
  assert.equal(dayKey(Date.UTC(2026, 10, 24, 20, 0), 7), '2026-11-25'); // 03:00 WIB
  assert.equal(dayKey(Date.UTC(2026, 10, 24, 20, 0), 0), '2026-11-24');
  assert.equal(TREND_DAYS, 7);
});
test('rankTrending sums days, counts today separately and sorts by week then today', () => {
  const rows = [
    { anime: 'a1', title: 'Black Clover', image: 'https://x/a.jpg', day: '2026-11-23', n: 5 },
    { anime: 'a1', title: 'Black Clover', image: 'https://x/a.jpg', day: '2026-11-25', n: 3 },
    { anime: 'b2', title: 'Sora wa Akai Kawa no Hotori', image: '', day: '2026-11-25', n: 8 },
    { anime: 'c3', title: 'Zeta', image: '', day: '2026-11-25', n: 8 },
  ];
  const r = rankTrending(rows, '2026-11-25');
  assert.deepEqual(r.map(x => [x.id, x.week, x.today]), [['b2', 8, 8], ['c3', 8, 8], ['a1', 8, 3]]);
  assert.equal(r[0].id, 'b2'); // sama-sama 8 per minggu, hari ini lebih banyak menang; lalu judul
  assert.equal(r[1].id, 'c3');
  assert.equal(r[2].id, 'a1');
});
test('rankTrending ignores broken rows and respects the limit', () => {
  const rows = [
    null, { anime: 'bad id!', title: 'x', day: '2026-11-25', n: 3 }, { anime: 'ok1', title: 'OK', day: '2026-11-25', n: 0 },
    { anime: 'ok2', title: '', day: '2026-11-25', n: 4 }, { anime: 'ok3', title: 'Tiga', day: '2026-11-25', n: 2 },
    { anime: 'ok4', title: 'Empat', day: '2026-11-24', n: 1 },
  ];
  const r = rankTrending(rows, '2026-11-25', 1);
  assert.equal(r.length, 1); assert.equal(r[0].id, 'ok3'); assert.equal(r[0].today, 2);
});
test('rankTrending uses the newest title and image', () => {
  const r = rankTrending([
    { anime: 'a', title: 'Lama', image: 'https://x/1', day: '2026-11-20', n: 1 },
    { anime: 'a', title: 'Baru', image: 'https://x/2', day: '2026-11-24', n: 1 },
  ], '2026-11-25');
  assert.equal(r[0].title, 'Baru'); assert.equal(r[0].image, 'https://x/2'); assert.equal(r[0].week, 2);
});
