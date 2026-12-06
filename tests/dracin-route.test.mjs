import './_env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../app/api/dracin/route.js';

test('route Dracin validates actions and identifiers before fetching', async () => {
  const status = async query => (await GET(new Request('http://localhost/api/dracin?' + query))).status;
  assert.equal(await status('action=other'), 400);
  assert.equal(await status('action=search&q='), 400);
  assert.equal(await status('action=detail&drama_id=abc'), 400);
  assert.equal(await status('action=stream&drama_id=abc&episode=1'), 400);
  assert.equal(await status('action=stream&drama_id=41000119953&episode=0'), 400);
  assert.equal(await status('action=stream&drama_id=41000119953&episode=abc'), 400);
  assert.equal(await status('action=browse&category_id=abc'), 400);
  assert.equal(await status('action=browse&category_id=449&page=0'), 400);
  assert.equal(await status('action=feed&position=a/b'), 400);
});

test('route Dracin maps all six actions to Dramabox on Kyzzz without exposing the key', async () => {
  const original = global.fetch; let seen;
  global.fetch = async url => { seen = new URL(url); return Response.json({ ok: true, status: true, data: [] }); };
  try {
    const call = async query => { const response = await GET(new Request('http://localhost/api/dracin?' + query)); return response.json(); };
    const P = '/api/streaming/dramabox/';
    assert.equal((await call('action=home')).ok, true);
    assert.equal(seen.pathname, P + 'home');
    assert.equal(seen.searchParams.get('apikey'), 'uji-kyzzz');
    assert.equal(seen.searchParams.get('locale'), 'in');
    await call('action=browse&category_id=449&page=2');
    assert.equal(seen.pathname, P + 'browse');
    assert.equal(seen.searchParams.get('category_id'), '449');
    assert.equal(seen.searchParams.get('page'), '2');
    await call('action=feed&position=top-hits');
    assert.equal(seen.pathname, P + 'feed');
    assert.equal(seen.searchParams.get('position'), 'top-hits');
    assert.equal(seen.searchParams.get('page'), '1');
    await call('action=search&q=Sistem');
    assert.equal(seen.pathname, P + 'search');
    assert.equal(seen.searchParams.get('query'), 'Sistem');
    assert.equal(seen.searchParams.get('page'), '1');
    await call('action=detail&drama_id=41000119953');
    assert.equal(seen.pathname, P + 'detail');
    assert.equal(seen.searchParams.get('drama_id'), '41000119953');
    await call('action=stream&drama_id=41000119953&episode=3');
    assert.equal(seen.pathname, P + 'stream');
    assert.equal(seen.searchParams.get('drama_id'), '41000119953');
    assert.equal(seen.searchParams.get('episode'), '3');
  } finally { global.fetch = original; }
});

test('route Dracin does not leak API key on upstream errors', async () => {
  const original = global.fetch; global.fetch = async () => new Response('upstream error', { status: 500 });
  try {
    const response = await GET(new Request('http://localhost/api/dracin?action=home'));
    assert.equal(response.status, 502);
    assert.ok(!(await response.text()).includes('uji-kyzzz'));
  } finally { global.fetch = original; }
});

test('route Dracin meneruskan halaman pencarian dan menolak halaman tidak valid', async () => {
  const original = global.fetch; let seen;
  global.fetch = async url => { seen = new URL(url); return Response.json({ ok: true, status: true, results: [] }); };
  try {
    const call = query => GET(new Request('http://localhost/api/dracin?' + query));
    assert.equal((await call('action=search&q=CEO&page=3')).status, 200);
    assert.equal(seen.searchParams.get('page'), '3');
    await call('action=search&q=CEO');
    assert.equal(seen.searchParams.get('page'), '1');
    assert.equal((await call('action=search&q=CEO&page=0')).status, 400);
    assert.equal((await call('action=search&q=CEO&page=99')).status, 400);
    assert.equal((await call('action=search&q=CEO&page=abc')).status, 400);
  } finally { global.fetch = original; }
});
