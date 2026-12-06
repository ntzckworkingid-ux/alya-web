import test from 'node:test';
import assert from 'node:assert/strict';
import { tasteGenres, interleave, bestSeed } from '../anime-foryou/foryou.js';

test('tasteGenres weights recents above favorites and breaks ties by first seen', () => {
  const top = tasteGenres([
    { genres: ['Romance', 'Drama'], w: 2 },
    { genres: ['Action', 'Drama'], w: 1 },
    { genres: ['Action'], w: 1 },
  ]);
  assert.deepEqual(top, ['Drama', 'Romance']); // Drama 3, Romance 2, Action 2 (Romance muncul lebih dulu)
});
test('tasteGenres ignores junk and duplicates inside one seed', () => {
  assert.deepEqual(tasteGenres([{ genres: ['A', 'A', '', null, 5], w: 1 }, null, {}]), ['A']);
  assert.deepEqual(tasteGenres(null), []);
});
test('interleave alternates lists, drops owned and duplicate ids, respects the limit', () => {
  const a = [{ id: '1' }, { id: '2' }, { id: '3' }], b = [{ id: '2' }, { id: '9' }, { id: '8' }];
  const r = interleave([a, b], new Set(['1']), 4);
  assert.deepEqual(r.map(x => x.id), ['2', '9', '3', '8']);
  assert.deepEqual(r.map(x => x.via), [0, 1, 0, 1]);
});
test('interleave still fills when one list is empty', () => {
  assert.deepEqual(interleave([[], [{ id: 'x' }, { id: 'y' }]], new Set(), 5).map(x => x.id), ['x', 'y']);
});
test('bestSeed needs at least two shared genres and prefers the earlier seed on ties', () => {
  const seeds = [{ title: 'A', genres: ['Romance', 'Drama'] }, { title: 'B', genres: ['Romance', 'Drama', 'Fantasy'] }, { title: 'C', genres: ['Action'] }];
  assert.equal(bestSeed(['Romance', 'Drama', 'Fantasy'], seeds).title, 'B');
  assert.equal(bestSeed(['Romance', 'Drama'], seeds).title, 'A');
  assert.equal(bestSeed(['Romance'], seeds), null);
});
