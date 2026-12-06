import test from 'node:test';
import assert from 'node:assert/strict';
import { greeting, kindOf, remainText, epNumber, dateOf, agoText, interleave } from '../stream-home/model.mjs';

const at = (h, m = 0) => Date.UTC(2026, 11, 4, h - 7, m); // jam WIB

test('sapaan menurut jam WIB', () => {
  assert.equal(greeting(at(5)), 'Selamat Pagi');
  assert.equal(greeting(at(12)), 'Selamat Siang');
  assert.equal(greeting(at(16, 28)), 'Selamat Sore');
  assert.equal(greeting(at(21)), 'Selamat Malam');
  assert.equal(greeting(at(2)), 'Selamat Malam');
});
test('jenis tontonan dari id', () => {
  assert.equal(kindOf('dh-wu-dong'), 'Donghua');
  assert.equal(kindOf('dk-abc'), 'Drakor');
  assert.equal(kindOf('12345'), 'Anime');
});
test('sisa waktu', () => {
  assert.equal(remainText(0, 0), '');
  assert.equal(remainText(1000, 1000), '');
  assert.equal(remainText(100, 100 + 7 * 60), '7 mnt lagi');
  assert.equal(remainText(0, 5400), '1 j 30 mnt lagi');
  assert.equal(remainText(0, 3600 * 2), '2 j lagi');
});
test('nomor episode dari kolom yang berbeda', () => {
  assert.equal(epNumber({ latest_episode: 'Episode 259' }), '259');
  assert.equal(epNumber({ episode: 12 }), '12');
  assert.equal(epNumber({ eps: '37,5' }), '37.5');
  assert.equal(epNumber({ title: 'x' }), '');
  assert.equal(epNumber(null), '');
});
test('waktu rilis dan teks relatif', () => {
  const now = Date.UTC(2026, 11, 4, 9, 0, 0);
  assert.equal(dateOf({ updated_at: new Date(now - 27 * 60e3).toISOString() }), now - 27 * 60e3);
  assert.equal(dateOf({ date: Math.floor((now - 3600e3) / 1000) }), Math.floor((now - 3600e3) / 1000) * 1000);
  assert.equal(dateOf({}), 0);
  assert.equal(agoText(now - 27 * 60e3, now), '27 menit lalu');
  assert.equal(agoText(now - 4 * 3600e3, now), '4 jam lalu');
  assert.equal(agoText(0, now), '');
});
test('interleave menyelang-seling tanpa id ganda', () => {
  const a = [{ id: 'a1' }, { id: 'a2' }, { id: 'a3' }], d = [{ id: 'd1' }, { id: 'a2' }, { id: 'd3' }];
  assert.deepEqual(interleave([a, d], 5).map(x => x.id), ['a1', 'd1', 'a2', 'd3', 'a3']);
  assert.equal(interleave([a, d], 2).length, 2);
  assert.deepEqual(interleave([[], []], 6), []);
});
