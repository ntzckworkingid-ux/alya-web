import test from 'node:test';
import assert from 'node:assert/strict';
import { hueOf, coverUrls, chunk, readCache, HUES } from '../anime-genres/model.mjs';
import { FALLBACK_GENRES, genreId } from '../lib/jikan.mjs';

const ok = n => `https://cdn.myanimelist.net/images/anime/1/${n}.webp`;

test('rona kartu berputar dan stabil per genre', () => {
  assert.equal(hueOf('Action', FALLBACK_GENRES), HUES[0]);
  assert.equal(hueOf('Adventure', FALLBACK_GENRES), HUES[1]);
  assert.equal(hueOf(FALLBACK_GENRES[HUES.length], FALLBACK_GENRES), HUES[0]);
  assert.equal(hueOf('Tidak ada', FALLBACK_GENRES), HUES[0]);
});
test('semua genre di halaman punya id Jikan', () => {
  for (const g of FALLBACK_GENRES) assert.ok(genreId(g) > 0, g);
});
test('poster: hanya https, tanpa duplikat, maksimal 5', () => {
  const list = [ok(1), ok(1), 'http://cdn.myanimelist.net/images/anime/1/x.jpg', 'bukan url', 5, null, ok(2), ok(3), ok(4), ok(5), ok(6)];
  assert.deepEqual(coverUrls(list), [ok(1), ok(2), ok(3), ok(4), ok(5)]);
  assert.deepEqual(coverUrls('bukan array'), []);
});
test('chunk membagi daftar', () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(chunk([], 6), []);
});
test('cadangan lokal: kedaluwarsa 24 jam dan disaring', () => {
  const now = 1e12;
  const raw = JSON.stringify({ at: now - 1000, covers: { Action: [ok(1), 'http://x.test/a.jpg'], Kosong: [] } });
  assert.deepEqual(readCache(raw, now), { Action: [ok(1)] });
  assert.deepEqual(readCache(JSON.stringify({ at: now - 9e8, covers: { Action: [ok(1)] } }), now), {});
  assert.deepEqual(readCache('rusak{', now), {});
  assert.deepEqual(readCache(null, now), {});
});
