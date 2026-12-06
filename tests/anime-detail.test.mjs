import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanGenres, genreNames, mergeGenres, epThumb, releaseText } from '../lib/anime-model.mjs';

test('cleanGenres membuang null, "null", kosong, dan duplikat', () => {
  assert.deepEqual(cleanGenres([null, 'null', undefined, '', ' Action ', 'action', {name: 'Fantasy'}, {title: 'null'}, 'N/A', '-']), ['Action', 'Fantasy']);
  assert.deepEqual(cleanGenres('Action, Adventure | null / Fantasy'), ['Action', 'Adventure', 'Fantasy']);
  assert.deepEqual(cleanGenres(null), []);
  assert.deepEqual(cleanGenres({name: 'Drama'}), ['Drama']);
});
test('genreNames membaca nama kolom yang berbeda dan melewati kolom kosong', () => {
  assert.deepEqual(genreNames({genres: null, genre: [{name: 'Action'}, {name: 'Comedy'}]}), ['Action', 'Comedy']);
  assert.deepEqual(genreNames({genres: ['null', ''], genre_list: 'Isekai, Fantasy'}), ['Isekai', 'Fantasy']);
  assert.deepEqual(genreNames({}), []);
});
test('mergeGenres menggabung tanpa duplikat', () => {
  assert.deepEqual(mergeGenres(['Action', 'Fantasy'], ['fantasy', 'Adventure']), ['Action', 'Fantasy', 'Adventure']);
});
test('epThumb hanya menerima https', () => {
  assert.equal(epThumb({thumbnail: 'http://x.id/a.jpg'}), 'https://x.id/a.jpg');
  assert.equal(epThumb({image: 'javascript:alert(1)'}), '');
  assert.equal(epThumb({}), '');
});
test('releaseText memformat tanggal Indonesia, jatuh ke tahun', () => {
  assert.equal(releaseText({release_date: '2026-10-09'}), '09 Oktober 2026');
  assert.equal(releaseText({year: 2026}), '2026');
  assert.equal(releaseText({}), '');
});
