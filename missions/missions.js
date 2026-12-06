// Misi harian (V34): kartu di tab Stream, di bawah banner Gacha. Hadiah berupa Fragment.
// Logika murni ada di model.mjs. File ini hanya DOM + transaksi Firestore (dompet + missionState dalam satu transaksi).
// Aturan Firestore: firestore.txt blok "Misi harian" (fgMission + missionState).
import { readWallet } from '../fragments/model.mjs';
import { MISSIONS, BONUS, readState, claim, summary, msToReset, resetText, DAILY_TOTAL } from './model.mjs';

export function createMissions(ctx) {
  const { h, db, ts, state, toast, fragments } = ctx;
  const me = () => state().uid;
  let st = readState(null), started = false, busy = '';
  const subs = new Set();
  const emit = () => subs.forEach(fn => { try { fn(); } catch { /* satu kartu rusak tidak boleh menghentikan yang lain */ } });
  const sub = fn => { subs.add(fn); return () => subs.delete(fn); };
  const refs = uid => ({ w: db.collection('fragments').doc(uid), s: db.collection('missionState').doc(uid) });

  function start() {
    if (started || !me()) return; started = true;
    db.collection('missionState').doc(me()).onSnapshot(s => { st = readState(s.exists ? s.data() : null); emit(); }, () => {});
    fragments.sub(emit);
  }

  async function doClaim(id) {
    if (busy || !me()) return;
    busy = id; emit();
    try {
      const { w: wRef, s: sRef } = refs(me());
      const out = await db.runTransaction(async t => {
        const [ws, ss] = await Promise.all([t.get(wRef), t.get(sRef)]);
        if (!ws.exists) return null;
        const r = claim(readWallet(ws.data()), readState(ss.exists ? ss.data() : null), id, Date.now());
        if (!r) return null;
        t.set(wRef, { ...r.wallet, at: ts() });
        t.set(sRef, { ...r.state, at: ts() });
        return r;
      });
      toast(out ? '+' + out.reward + ' Fragment dari misi harian' : 'Misi belum bisa diklaim');
    } catch (e) { toast('Klaim gagal: ' + (e && e.message ? e.message : e)); }
    finally { busy = ''; emit(); }
  }

  const gem = () => h('i', { class: 'fr-gem', 'aria-hidden': 'true' });

  function card() {
    start();
    const reset = h('small', { class: 'ms-reset' }, '');
    const list = h('ul', { class: 'ms-list' });
    const foot = h('p', { class: 'ms-foot' }, '');
    const root = h('section', { class: 'ms', 'aria-label': 'Misi harian' },
      h('div', { class: 'ms-top' }, h('h3', {}, 'Misi Harian'), reset), list, foot);

    const row = r => {
      const bonus = r.id === 'z', pct = r.goal ? Math.min(100, Math.round(r.have / r.goal * 100)) : 0;
      const act = r.status === 'claimed' ? h('span', { class: 'ms-done' }, 'Selesai')
        : r.status === 'ready' ? h('button', { type: 'button', class: 'ms-claim', disabled: !!busy, onclick: () => doClaim(r.id) }, 'Klaim', gem(), '+' + r.reward)
        : h('span', { class: 'ms-rw' }, gem(), '+' + r.reward);
      const meter = r.status === 'claimed' ? null : h('span', { class: 'ms-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(r.goal), 'aria-valuenow': String(r.have) },
        h('i', { style: 'width:' + pct + '%' }));
      const prog = r.status === 'claimed' ? r.hint : bonus ? r.have + ' dari ' + r.goal + ' misi diklaim' : r.goal > 1 ? r.have + ' / ' + r.goal + ' ' + r.unit : r.hint;
      return h('li', { class: 'ms-row ' + r.status + (bonus ? ' bonus' : '') },
        h('span', { class: 'ms-ico', 'aria-hidden': 'true' }, r.status === 'claimed' ? '✓' : bonus ? '★' : '♥'),
        h('span', { class: 'ms-txt' }, h('b', {}, r.title), h('small', {}, prog), meter),
        act);
    };

    const paint = () => {
      const now = Date.now(), sm = summary(readWallet(fragmentsWallet()), st, now);
      reset.textContent = 'Reset ' + resetText(msToReset(now)) + ' lagi';
      list.replaceChildren(...sm.rows.map(row));
      foot.textContent = sm.done === sm.total ? 'Semua misi hari ini selesai. Sampai jumpa besok!' : 'Terkumpul ' + sm.earned + ' dari ' + DAILY_TOTAL + ' Fragment hari ini.';
    };
    paint();
    const off = sub(() => { if (!root.isConnected) return off(); paint(); });
    let seen = false;
    const tick = setInterval(() => { if (root.isConnected) { seen = true; paint(); } else if (seen) clearInterval(tick); }, 30000);
    return root;
  }

  const fragmentsWallet = () => (typeof fragments.wallet === 'function' ? fragments.wallet() : null);
  return { start, card, claim: doClaim, MISSIONS, BONUS };
}
