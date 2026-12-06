import test from 'node:test';
import assert from 'node:assert/strict';
import { makePlaylist, addTracks, removeTrack, moveTrack, rename, parsePlaylist, toDoc, mergePlaylists, mosaic, durText, queueInsert, queueRemove, newId, validPlId, cleanName, TRACKS_MAX } from '../music/playlist.mjs';

const T = n => ({ id: 'yt_' + String(n).padStart(11, 'a'), title: 'Lagu ' + n, artist: 'A', dur: 100, image: 'https://x/' + n });
const base = () => makePlaylist({ name: '  Santai   Malam ', tracks: [T(1), T(2)] }, { id: 'pabc123456', now: 1 });

test('makePlaylist merapikan nama dan membuang duplikat/rusak', () => {
  const p = makePlaylist({ name: '   ', tracks: [T(1), T(1), { id: 'x' }, null] });
  assert.equal(p.name, 'Playlist Baru'); assert.equal(p.tracks.length, 1); assert.ok(validPlId(p.id));
  assert.equal(base().name, 'Santai Malam');
});
test('newId valid dan unik', () => { const s = new Set(Array.from({ length: 200 }, () => newId())); assert.equal(s.size, 200); });
test('addTracks: duplikat dilewati, batas maksimum, tidak mengubah objek asli', () => {
  const p = base(), r = addTracks(p, [T(2), T(3)], 9);
  assert.equal(r.added, 1); assert.equal(r.dup, 1); assert.equal(p.tracks.length, 2); assert.equal(r.pl.tracks.length, 3); assert.equal(r.pl.updatedAt, 9);
  assert.equal(addTracks(p, [T(1)]).pl, p);
  const big = makePlaylist({ name: 'b', tracks: Array.from({ length: TRACKS_MAX }, (_, i) => T(i)) });
  const f = addTracks(big, [T(9999)]); assert.equal(f.added, 0); assert.equal(f.full, 1);
});
test('removeTrack dan moveTrack', () => {
  let p = addTracks(base(), [T(3)]).pl;
  assert.deepEqual(moveTrack(p, 2, 0).tracks.map(t => t.title), ['Lagu 3', 'Lagu 1', 'Lagu 2']);
  assert.equal(moveTrack(p, 0, 9), p); assert.equal(moveTrack(p, 1, 1), p);
  assert.deepEqual(removeTrack(p, T(2).id).tracks.length, 2); assert.equal(removeTrack(p, 'nope'), p);
});
test('rename mempertahankan nama lama jika kosong', () => { assert.equal(rename(base(), '  ', 'd').name, 'Santai Malam'); assert.equal(rename(base(), 'Baru', 'x').name, 'Baru'); });
test('parsePlaylist menolak id buruk dan menerima timestamp Firestore', () => {
  assert.equal(parsePlaylist({ id: '../x', name: 'a' }), null); assert.equal(parsePlaylist(null), null);
  const p = parsePlaylist({ name: 'N', tracks: [T(1)], createdAt: { toMillis: () => 5 }, updatedAt: 7 }, 'pdoc123456'); assert.equal(p.id, 'pdoc123456'); assert.equal(p.createdAt, 5);
});
test('toDoc hanya memuat kunci yang diizinkan rules', () => {
  assert.deepEqual(Object.keys(toDoc({ ...base(), _local: true })).sort(), ['createdAt', 'desc', 'id', 'name', 'tracks', 'updatedAt']);
});
test('mergePlaylists: server menang, lokal belum tersinkron dipertahankan, lokal tersinkron yang hilang = terhapus', () => {
  const r = { ...base(), id: 'premote1234', name: 'R' }, l1 = { ...base(), id: 'plocalnew12', _local: true, updatedAt: 5 }, l2 = { ...base(), id: 'pdeleted123' };
  assert.deepEqual(mergePlaylists([r], [l1, l2]).map(p => p.id).sort(), ['plocalnew12', 'premote1234']);
});
test('mosaic: 4 sampul berbeda, 1, atau kosong', () => {
  assert.equal(mosaic(makePlaylist({ name: 'a', tracks: [T(1), T(2), T(3), T(4), T(5)] })).length, 4);
  assert.equal(mosaic(makePlaylist({ name: 'a', tracks: [T(1), T(2)] })).length, 1); assert.deepEqual(mosaic({ tracks: [] }), []);
});
test('durText', () => { assert.equal(durText(30), '1 mnt'); assert.equal(durText(2700), '45 mnt'); assert.equal(durText(3900), '1 jam 5 mnt'); });
test('antrean: putar berikutnya, terakhir, dan hapus menjaga lagu aktif', () => {
  const q = [T(1), T(2), T(3)];
  assert.deepEqual(queueInsert(q, 0, [T(9)], true).map(t => t.title), ['Lagu 1', 'Lagu 9', 'Lagu 2', 'Lagu 3']);
  assert.deepEqual(queueInsert(q, 0, [T(9)], false).map(t => t.title), ['Lagu 1', 'Lagu 2', 'Lagu 3', 'Lagu 9']);
  assert.equal(queueRemove(q, 1, 0).index, 0); assert.equal(queueRemove(q, 1, 2).index, 1); assert.equal(queueRemove(q, 1, 1).queue.length, 3);
});
