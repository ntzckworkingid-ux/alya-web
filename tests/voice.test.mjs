import './_env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isActive, sortMembers, shouldInitiate, isPolite, watchMedia, searchItems, episodeChoices, pickMedia, watchTitle, syncTarget, needsSeek, clockOffset, rms, isSpeaking, fmtTime, readSignal, canJoin, HB_TTL } from '../voice/model.mjs';

const ts = n => ({ toMillis: () => n });

test('anggota aktif ditentukan detak jantung; timestamp Firestore dan angka sama-sama dibaca', () => {
  assert.equal(isActive({ uid: 'a', hb: ts(100_000) }, 100_000 + HB_TTL - 1), true);
  assert.equal(isActive({ uid: 'a', hb: ts(100_000) }, 100_000 + HB_TTL + 1), false);
  assert.equal(isActive({ uid: 'a', hb: 5000 }, 5000 + 10), true);
  assert.equal(isActive({ uid: 'a', hb: null }, 1_800_000_000_000), false);
  assert.equal(isActive(null, 1), false);
});

test('urutan anggota: yang masuk lebih dulu di atas, uid sebagai pemecah seri', () => {
  const l = sortMembers([{ uid: 'c', joinedAt: ts(30) }, { uid: 'b', joinedAt: ts(10) }, { uid: 'a', joinedAt: ts(10) }]);
  assert.deepEqual(l.map(m => m.uid), ['a', 'b', 'c']);
});

test('hanya yang masuk belakangan yang menelepon; tepat satu pihak memulai', () => {
  const old = { uid: 'x', joinedAt: ts(10) }, fresh = { uid: 'y', joinedAt: ts(50) };
  assert.equal(shouldInitiate(fresh, old), true);
  assert.equal(shouldInitiate(old, fresh), false);
  const a = { uid: 'a' }, b = { uid: 'b' };
  assert.notEqual(shouldInitiate(a, b), shouldInitiate(b, a));
  assert.notEqual(isPolite('a', 'b'), isPolite('b', 'a'));
});

test('sumber nobar dari katalog: hanya https, tanpa kredensial, jenis disimpulkan dari url', () => {
  assert.deepEqual(watchMedia('https://cdn.example/film.mp4?token=1'), { ok: true, kind: 'file', url: 'https://cdn.example/film.mp4?token=1' });
  assert.equal(watchMedia('https://cdn.example/live/index.m3u8').kind, 'hls');
  assert.equal(watchMedia('https://cdn.example/stream/playlist?id=3').kind, 'hls');
  assert.equal(watchMedia('https://cdn.example/v/abc123').ok, true); // tanpa ekstensi tetap diterima (server katalog yang menjamin)
  assert.equal(watchMedia('http://cdn.example/film.mp4').ok, false);
  assert.equal(watchMedia('javascript:alert(1)').ok, false);
  assert.equal(watchMedia('https://u:p@cdn.example/a.mp4').ok, false);
  assert.equal(watchMedia('').ok, false);
  assert.equal(watchMedia('https://a.example/' + 'x'.repeat(1001) + '.mp4').ok, false);
});

test('pencarian katalog: hasil dibersihkan, unik, dan episode terurut menurut nomor', () => {
  const items = searchItems({ movie: [{ id_movie: 'a1', title: 'Naruto' }, { id_movie: 'a1', title: 'Naruto (dobel)' }, { id_movie: '', title: 'Rusak' }, { id_movie: 'b2', title: 'Bleach' }] });
  assert.deepEqual(items.map(x => x.id), ['a1', 'b2']);
  assert.deepEqual(searchItems(null), []);
  const eps = episodeChoices({ episode: [{ id_episode: 'e10', number: '10' }, { id_episode: 'e2', number: '2' }, { id_episode: 'e2', number: '2' }, { id_episode: 'bad id!', number: '3' }, { id_episode: 'e1', number: 'Episode 1' }] });
  assert.deepEqual(eps.map(e => e.label), ['Episode 1', 'Episode 2', 'Episode 10']);
  assert.deepEqual(episodeChoices(undefined), []);
});

test('server nobar: pilih berkas langsung / HLS, lewati embed, proxy sendiri jadi https mutlak', () => {
  const data = { all: [
    { name: 'Embed', quality: '720p', type: 'semi', url: 'https://embed.example/player/1' },
    { name: 'FHD', quality: '1080p', type: 'direct', url: 'https://cdn.example/e1-1080.mp4' },
    { name: 'HD', quality: '720p', type: 'direct', url: 'https://cdn.example/e1-720.mp4' }
  ] };
  const m = pickMedia(data, 'https://app.example');
  assert.equal(m.type, 'direct'); assert.match(m.url, /\.mp4$/); assert.equal(m.kind, 'file');
  assert.equal(pickMedia({ all: [{ name: 'E', quality: 'Embed', type: 'semi', url: 'https://embed.example/p' }] }, ''), null);
  assert.equal(pickMedia({ all: [] }, ''), null); assert.equal(pickMedia(null, ''), null);
  const hls = pickMedia({ all: [{ name: 'Live', quality: 'Live', type: 'direct', hls: true, url: 'https://cdn.example/live/master' }] }, '');
  assert.equal(hls.kind, 'hls');
  const proxy = pickMedia({ all: [{ name: 'OK', quality: '480p', type: 'direct', url: '/api/aio/media?u=abc&k=v&s=sig' }] }, 'https://app.example');
  assert.equal(proxy.url, 'https://app.example/api/aio/media?u=abc&k=v&s=sig');
  assert.equal(pickMedia({ all: [{ type: 'direct', url: 'https://cdn.example/' + 'x'.repeat(1001) + '.mp4' }] }, ''), null); // melebihi batas rules
  assert.equal(pickMedia({ all: [{ type: 'direct', url: 'http://cdn.example/a.mp4' }] }, ''), null);
});

test('judul nobar otomatis dari anime + episode, maks. 80 karakter', () => {
  assert.equal(watchTitle('Naruto', 'Episode 5'), 'Naruto · Episode 5');
  assert.equal(watchTitle('x'.repeat(100), 'Episode 5').length, 80);
});

test('sinkron nobar: posisi berjalan saat diputar, diam saat jeda, dan koreksi selisih', () => {
  assert.equal(syncTarget({ url: 'u', playing: true, pos: 10, at: ts(1000) }, 4000), 13);
  assert.equal(syncTarget({ url: 'u', playing: false, pos: 10, at: ts(1000) }, 9000), 10);
  assert.equal(syncTarget({ url: '', playing: true, pos: 1 }, 5), null);
  assert.equal(syncTarget({ url: 'u', playing: true, pos: 5, at: ts(9000) }, 8000), 5); // jam mundur tidak membuat posisi negatif
  assert.equal(needsSeek(10, 11, 1.4), false);
  assert.equal(needsSeek(10, 12, 1.4), true);
  assert.equal(needsSeek(10, null), false);
  assert.equal(clockOffset(5000, 4000), 1000);
  assert.equal(clockOffset(0, 4000), 0);
});

test('deteksi bicara dari amplitudo', () => {
  const quiet = new Uint8Array(256).fill(128), loud = Uint8Array.from({ length: 256 }, (_, i) => (i % 2 ? 200 : 56));
  assert.equal(isSpeaking(rms(quiet)), false);
  assert.equal(isSpeaking(rms(loud)), true);
  assert.equal(rms(new Uint8Array(0)), 0);
});

test('format waktu', () => {
  assert.equal(fmtTime(65), '1:05'); assert.equal(fmtTime(3725), '1:02:05'); assert.equal(fmtTime(-3), '0:00');
});

test('sinyal: hanya untuk kita, bertipe dikenal, JSON valid, bukan dari diri sendiri', () => {
  const ok = { from: 'a', to: 'me', type: 'desc', data: JSON.stringify({ type: 'offer', sdp: 'x' }) };
  assert.equal(readSignal(ok, 'me').from, 'a');
  assert.equal(readSignal({ ...ok, to: 'lain' }, 'me'), null);
  assert.equal(readSignal({ ...ok, from: 'me' }, 'me'), null);
  assert.equal(readSignal({ ...ok, type: 'x' }, 'me'), null);
  assert.equal(readSignal({ ...ok, data: '{rusak' }, 'me'), null);
  assert.equal(readSignal({ ...ok, data: JSON.stringify({ type: 'rollback' }) }, 'me'), null);
  assert.equal(readSignal({ from: 'a', to: 'me', type: 'ice', data: JSON.stringify({ candidate: 'c' }) }, 'me').type, 'ice');
});

test('batas saluran', () => {
  const full = Array.from({ length: 6 }, (_, i) => ({ uid: 'u' + i }));
  assert.equal(canJoin(full, 'baru', 6), false);
  assert.equal(canJoin(full, 'u3', 6), true);
  assert.equal(canJoin(full.slice(0, 5), 'baru', 6), true);
});

test('konfigurasi: izin mikrofon dibuka, rules voice ada, ICE server dan saluran terdefinisi', () => {
  assert.match(readFileSync(new URL('../next.config.js', import.meta.url), 'utf8'), /microphone=\(self\)/);
  const rules = readFileSync(new URL('../firestore.txt', import.meta.url), 'utf8');
  for (const part of ['match /voice/{room}', 'match /members/{u}', 'match /signals/{s}', 'match /watch/{d}']) assert.ok(rules.includes(part), part);
  assert.ok(rules.replace(/[ \t]*==[ \t]*/g, '==').includes("resource.data.to==request.auth.uid"));
  assert.equal((rules.match(/\{/g) || []).length, (rules.match(/\}/g) || []).length, 'kurung kurawal rules seimbang');
  const setting = readFileSync(new URL('../lib/setting.js', import.meta.url), 'utf8');
  assert.ok(/voice:\{/.test(setting) && /stun:stun\.l\.google\.com/.test(setting) && /id:"lounge"/.test(setting));
});
