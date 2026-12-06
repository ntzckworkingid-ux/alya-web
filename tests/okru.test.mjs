import test from 'node:test';
import assert from 'node:assert/strict';
import { okId, parseOkPage, fromMetadata, resolveOk } from '../lib/okru.mjs';

const page = meta => '<html><div data-module="OKVideo" data-options="' + JSON.stringify({ flashvars: { metadata: typeof meta === 'string' ? meta : JSON.stringify(meta) } }).replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"></div></html>';

test('okId hanya menerima tautan video OK.ru', () => {
  assert.equal(okId('https://ok.ru/videoembed/123456789'), '123456789');
  assert.equal(okId('//ok.ru/videoembed/123456789'), '123456789');
  assert.equal(okId('https://www.ok.ru/video/9876543210/'), '9876543210');
  assert.equal(okId('https://ok.ru.evil.com/videoembed/123456789'), '');
  assert.equal(okId('https://rumble.com/embed/v6q7v4r/'), '');
  assert.equal(okId('https://ok.ru/videoembed/abc'), '');
  assert.equal(okId(''), '');
});
test('parseOkPage membaca daftar kualitas dari data-options', () => {
  const r = parseOkPage(page({ movie: { title: 'Judul', duration: '90' }, videos: [{ name: 'sd', url: 'https://a/480?x=1&y=2' }, { name: 'hd', url: 'https://a/720' }, { name: 'ultra', url: 'https://a/2160' }, { name: 'aneh', url: 'https://a/x' }] }));
  assert.deepEqual(r.videos.map(v => v.quality), ['2160p', '720p', '480p']);
  assert.equal(r.videos[2].url, 'https://a/480?x=1&y=2');
  assert.equal(r.title, 'Judul'); assert.equal(r.duration, 90);
});
test('fromMetadata membuang url http, duplikat, dan nama tak dikenal', () => {
  const r = fromMetadata({ videos: [{ name: 'hd', url: 'http://a/720' }, { name: 'low', url: '//a/360' }, { name: 'low', url: 'https://a/360b' }] });
  assert.deepEqual(r.videos, [{ quality: '360p', height: 360, url: 'https://a/360' }]);
  assert.equal(fromMetadata({ error: 'NOT_FOUND', videos: [] }).error, 'NOT_FOUND');
  assert.equal(fromMetadata(null).videos.length, 0);
});
test('halaman tanpa player atau JSON rusak tidak melempar', () => {
  assert.equal(parseOkPage('<html>Video tidak ditemukan</html>').videos.length, 0);
  assert.equal(parseOkPage('<div data-options="{rusak"></div>').videos.length, 0);
  assert.equal(parseOkPage(page('bukan json')).videos.length, 0);
});
test('resolveOk: coba halaman berikutnya, ambil metadataUrl, cache', async () => {
  let calls = [];
  const f = async u => {
    calls.push(String(u));
    if (u === 'https://ok.ru/videoembed/1111111') return { ok: false, status: 500, text: async () => '' };
    if (u === 'https://ok.ru/video/1111111') return { ok: true, text: async () => '<div data-options="' + JSON.stringify({ flashvars: { metadataUrl: '//ok.ru/dk?cmd=meta&mid=1' } }).replace(/"/g, '&quot;') + '"></div>' };
    if (String(u).startsWith('https://ok.ru/dk?')) return { ok: true, text: async () => JSON.stringify({ videos: [{ name: 'hd', url: 'https://a/720' }] }) };
    throw new Error('tak terduga ' + u);
  };
  const r = await resolveOk('1111111', f);
  assert.deepEqual(r.videos.map(v => v.quality), ['720p']);
  const n = calls.length; await resolveOk('1111111', f); assert.equal(calls.length, n, 'hasil dicache');
  const bad = await resolveOk('2222222', async () => { throw new Error('offline'); });
  assert.equal(bad.videos.length, 0);
});
