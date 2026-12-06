import './_env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../missions/model.mjs';
import { emptyWallet, dayNumber } from '../fragments/model.mjs';

const NOW = Date.UTC(2026, 11, 3, 5, 0, 0);        // 3 Des 2026 12.00 WIB
const DAY = dayNumber(NOW);
const wallet = (o = {}) => ({ ...emptyWallet(), ...o });

test('hadiah: 3 + 5 + 5 + bonus 10 = 23 per hari', () => {
  assert.deepEqual(M.MISSIONS.map(m => m.reward), [3, 5, 5]);
  assert.equal(M.BONUS.reward, 10);
  assert.equal(M.DAILY_TOTAL, 23);
});

test('syarat: login, nonton 15 menit, komik 3 chapter (hanya hari ini)', () => {
  assert.equal(M.met(wallet(), 'a', NOW), false);
  assert.equal(M.met(wallet({ dr: DAY }), 'a', NOW), true);
  assert.equal(M.met(wallet({ dr: DAY - 1 }), 'a', NOW), false);
  assert.equal(M.met(wallet({ dn: DAY, dw: 2 }), 'b', NOW), false);
  assert.equal(M.met(wallet({ dn: DAY, dw: 3 }), 'b', NOW), true);
  assert.equal(M.met(wallet({ dn: DAY - 1, dw: 60 }), 'b', NOW), false);   // hitungan kemarin tidak berlaku
  assert.equal(M.met(wallet({ dn: DAY, dc: 4 }), 'c', NOW), false);
  assert.equal(M.met(wallet({ dn: DAY, dc: 6 }), 'c', NOW), true);
});

test('kemajuan tampil dalam menit dan chapter, dipotong di target', () => {
  assert.deepEqual(M.progress(wallet({ dn: DAY, dw: 2 }), 'b', NOW), { have: 10, goal: 15 });
  assert.deepEqual(M.progress(wallet({ dn: DAY, dw: 40 }), 'b', NOW), { have: 15, goal: 15 });
  assert.deepEqual(M.progress(wallet({ dn: DAY, dc: 5 }), 'c', NOW), { have: 2, goal: 3 });
  assert.deepEqual(M.progress(wallet({ dn: DAY - 1, dc: 30 }), 'c', NOW), { have: 0, goal: 3 });
});

test('klaim: hanya saat siap, sekali per hari, saldo dan earned naik sama besar', () => {
  const w = wallet({ bal: 10, earned: 12, spent: 2, dr: DAY });
  const r = M.claim(w, M.emptyState(), 'a', NOW);
  assert.equal(r.reward, 3);
  assert.equal(r.wallet.bal, 13); assert.equal(r.wallet.earned, 15); assert.equal(r.wallet.spent, 2);
  assert.equal(r.state.a, DAY);
  assert.equal(M.claim(r.wallet, r.state, 'a', NOW), null);                       // tidak bisa dua kali
  assert.equal(M.claim(w, M.emptyState(), 'b', NOW), null);                       // syarat nonton belum
  assert.equal(M.claim(w, M.emptyState(), 'x', NOW), null);
  assert.ok(M.claim(r.wallet, r.state, 'a', NOW + 86400000) === null);            // besok syarat login baru belum terpenuhi
});

test('bonus hanya siap setelah tiga misi diklaim hari ini', () => {
  let w = wallet({ dr: DAY, dn: DAY, dw: 3, dc: 6 }), s = M.emptyState();
  assert.equal(M.statusOf(w, s, 'z', NOW), 'open');
  for (const id of ['a', 'b']) { const r = M.claim(w, s, id, NOW); w = r.wallet; s = r.state; }
  assert.equal(M.statusOf(w, s, 'z', NOW), 'open');
  const c = M.claim(w, s, 'c', NOW); w = c.wallet; s = c.state;
  assert.equal(M.statusOf(w, s, 'z', NOW), 'ready');
  const z = M.claim(w, s, 'z', NOW);
  assert.equal(z.reward, 10);
  assert.equal(z.wallet.earned, 23);
  assert.equal(M.summary(z.wallet, z.state, NOW).done, 4);
  assert.equal(M.summary(z.wallet, z.state, NOW).earned, 23);
});

test('hari berganti: status klaim kemarin tidak dihitung', () => {
  const s = { a: DAY - 1, b: DAY - 1, c: DAY - 1, z: DAY - 1 };
  assert.equal(M.isClaimed(s, 'a', NOW), false);
  assert.equal(M.statusOf(wallet(), s, 'z', NOW), 'open');
});

test('readState membersihkan data rusak', () => {
  assert.deepEqual(M.readState(null), { a: 0, b: 0, c: 0, z: 0 });
  assert.deepEqual(M.readState({ a: 'x', b: -1, c: 1.5, z: 20261203 }), { a: 0, b: 0, c: 0, z: 20261203 });
});

test('reset harian: 12.00 WIB -> 12 jam lagi', () => {
  assert.equal(M.msToReset(NOW), 12 * 3600000);
  assert.equal(M.resetText(12 * 3600000), '12 jam 00 menit');
  assert.equal(M.resetText(5 * 60000), '5 menit');
});

// ---- rules vs model ----
for (const file of ['firestore.txt', 'firestore.rules']) {
  test(file + ': blok misi harian mencerminkan model', () => {
    const t = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    assert.match(t, /fgSpend\(\) \|\| fgWatch\(\) \|\| fgComic\(\) \|\| fgDaily\(\) \|\| fgMission\(u\)/);
    assert.match(t, /d == 3 && o\.get\('dr', 0\) == t/);                      // login 3
    assert.match(t, new RegExp('d == 5 && o\\.dn == t && o\\.dw >= ' + M.WATCH_NEED));   // nonton 5
    assert.match(t, new RegExp('d == 5 && o\\.dn == t && o\\.dc >= ' + M.COMIC_NEED));   // komik 5
    assert.match(t, /d == 10 && msOld\(u, 'a'\) == t && msOld\(u, 'b'\) == t && msOld\(u, 'c'\) == t/); // bonus 10
    assert.match(t, /match \/missionState\/\{u\}/);
  });
}
test('firestore.txt dan firestore.rules sama isinya', () => {
  const a = readFileSync(new URL('../firestore.txt', import.meta.url), 'utf8').trim();
  const b = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8').trim();
  assert.equal(a, b);
});
