import './_env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { bookItem, coverProxyUrl, needsCoverProxy } from '../dracin/model.mjs';
import { GET as dracinImgGet } from '../app/api/dracin/img/route.js';
import { clientIp, guard, readJson, safeHttpsUrl, signHmac, verifyHmac } from '../lib/server/guard.mjs';

test('dracin model normalizes thumb_url, upgrades http cover, and detects HEIC proxy need', () => {
  const item = bookItem({
    drama_id: '7627845216648563765',
    title: 'Kontrak Cinta Berbahaya',
    thumb_url: 'https://p16-novel-sign-sg.ibyteimg.com/novel-images/abc~tplv-noop.heic'
  });
  assert.ok(item);
  assert.equal(needsCoverProxy(item.cover), true);
  assert.ok(coverProxyUrl(item.cover).startsWith('/api/dracin/img?u='));
  const httpItem = bookItem({
    drama_id: '7627845216648563766',
    title: 'Dia Ketagihan',
    cover_image: 'http://cdn.example.com/poster.jpg'
  });
  assert.equal(httpItem.cover, 'https://cdn.example.com/poster.jpg');
});

test('dracin image proxy blocks SSRF private/loopback URLs and serves valid images', async () => {
  assert.equal((await dracinImgGet(new Request('http://localhost/api/dracin/img?u=http://127.0.0.1/x.png'))).status, 400);
  assert.equal((await dracinImgGet(new Request('http://localhost/api/dracin/img?u=https://169.254.169.254/latest/meta-data'))).status, 400);
  assert.equal((await dracinImgGet(new Request('http://localhost/api/dracin/img?u=https://10.0.0.1/a.jpg'))).status, 400);
  assert.equal((await dracinImgGet(new Request('http://localhost/api/dracin/img?u=https://cdn.example.com/a.jpg', { headers: { 'sec-fetch-site': 'cross-site' } }))).status, 403);

  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const original = global.fetch;
  let calledUrl = '';
  global.fetch = async url => {
    calledUrl = String(url);
    return new Response(pngBytes, { status: 200, headers: { 'Content-Type': 'image/png' } });
  };
  try {
    const res = await dracinImgGet(new Request('http://localhost/api/dracin/img?u=' + encodeURIComponent('https://p16-novel-sign-sg.ibyteimg.com/cover.heic')));
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/png');
    assert.ok(calledUrl.startsWith('https://wsrv.nl/'));
  } finally {
    global.fetch = original;
  }
});

test('server guard validates URLs, HMAC, IP headers, origin, and JSON body size', async () => {
  assert.equal(safeHttpsUrl('https://127.0.0.1/test'), null);
  assert.equal(safeHttpsUrl('https://192.168.1.1/test'), null);
  assert.equal(safeHttpsUrl('https://169.254.169.254/test'), null);
  assert.equal(safeHttpsUrl('http://example.com/test'), null);
  assert.ok(safeHttpsUrl('https://cdn.example.com/poster.webp'));

  const secret = 'test-secret-key-with-sufficient-length-12345';
  const sig = signHmac('hello-payload', secret);
  assert.equal(verifyHmac('hello-payload', sig, secret), true);
  assert.equal(verifyHmac('tampered-payload', sig, secret), false);

  assert.equal(clientIp(new Request('http://localhost/api/ip', { headers: { 'x-vercel-forwarded-for': '203.0.113.5, 10.0.0.1' } })), '203.0.113.5');
  assert.equal(clientIp(new Request('http://localhost/api/ip', { headers: { 'x-forwarded-for': 'not-an-ip' } })), 'anon');

  const blocked = await guard(new Request('http://localhost/api/ip', { headers: { origin: 'https://evil.example' } }));
  assert.equal(blocked.status, 403);

  const big = await readJson(new Request('http://localhost/api/founder', { method: 'POST', body: JSON.stringify({ code: 'a'.repeat(5000) }) }), 1024);
  assert.equal(big.status, 413);
});
