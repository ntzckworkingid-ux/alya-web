// Favorit profil: tampil di profil, diisi lewat tombol Favorit di halaman detail (dracin, komik, dst).
// Data: users/{uid}/showcase/{s1..s5} -> { kind, id, title, image, savedAt }. Aturannya ada di firestore.txt.
// Slot kosong pertama dipakai saat menambah; yang tampil pertama jadi banner besar.
import { SLOTS, MAX, kindLabel, ordered, imageSrc, layout, cleanItem, sameItem } from './model.mjs';

export function createShowcase({ h, db, ts, state, toast, openAnime, goTab }) {
  const col = uid => db.collection('users').doc(uid).collection('showcase');
  const mine = () => state()?.uid;

  async function load(uid) {
    const snap = await col(uid).get();
    return ordered(snap.docs.map(d => ({ slot: d.id, data: d.data() })));
  }

  const pic = it => {
    const src = imageSrc(it);
    return src ? h('img', { src, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' }) : h('span', { class: 'sc-ph' }, (it.title || '?').slice(0, 1).toUpperCase());
  };
  const open = it => {
    if (it.kind === 'anime' || it.kind === 'donghua') return openAnime(it.id);
    if (it.kind === 'dracin') return goTab('dracin');
    if (it.kind === 'komik') return goTab('komik');
  };
  const tappable = it => it.kind !== 'lain';

  // ---------- tampilan di profil (hanya membaca; tersembunyi kalau belum ada favorit) ----------
  function bannerCard(it) {
    return h(tappable(it) ? 'button' : 'div', { type: tappable(it) ? 'button' : null, class: 'sc-banner', onclick: tappable(it) ? () => open(it) : null },
      pic(it), h('i', { class: 'sc-scrim' }), h('span', { class: 'sc-kind' }, kindLabel(it.kind)),
      h('span', { class: 'sc-bt' }, h('small', {}, 'FAVORIT UTAMA'), h('b', {}, it.title)));
  }
  function posterCard(it) {
    return h(tappable(it) ? 'button' : 'div', { type: tappable(it) ? 'button' : null, class: 'sc-card', onclick: tappable(it) ? () => open(it) : null },
      h('span', { class: 'sc-poster' }, pic(it), h('span', { class: 'sc-kind sm' }, kindLabel(it.kind))), h('b', {}, it.title));
  }

  function profile(uid) {
    const sec = h('section', { class: 'sc', hidden: true });
    load(uid).then(items => {
      if (!items.length) { sec.hidden = true; return; }
      const { banner, rest } = layout(items);
      sec.hidden = false;
      sec.replaceChildren(h('div', { class: 'sc-head' }, h('h3', {}, 'Favorit')), bannerCard(banner), rest.length ? h('div', { class: 'sc-grid' }, rest.map(posterCard)) : null);
    }).catch(() => { sec.hidden = true; });
    return sec;
  }

  // ---------- tombol Favorit untuk halaman detail ----------
  // raw: { kind, id, title, image }. Menyimpan ke slot kosong pertama, menekan lagi menghapus.
  function favButton(raw, cls = '') {
    let it = cleanItem(raw) || cleanItem({ ...raw, image: '' });
    const btn = h('button', { type: 'button', class: 'sc-fav ' + cls, disabled: true, 'aria-pressed': 'false' });
    const me = mine();
    if (!it || !me) { btn.hidden = true; return btn; }
    let slot = null;
    const paint = () => {
      btn.replaceChildren(h('span', { class: 'sc-fav-i', 'aria-hidden': 'true' }, slot ? '♥' : '♡'), h('span', {}, 'Favorit'));
      btn.classList.toggle('on', !!slot); btn.setAttribute('aria-pressed', String(!!slot));
    };
    const read = async () => {
      const snap = await col(me).get();
      const rows = snap.docs.map(d => ({ slot: d.id, data: d.data() }));
      const hit = rows.find(r => SLOTS.includes(r.slot) && sameItem(cleanItem(r.data), it));
      return { rows, hit };
    };
    read().then(({ hit }) => { slot = hit ? hit.slot : null; paint(); btn.disabled = false; })
      .catch(() => { slot = null; paint(); btn.disabled = false; });
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        const { rows, hit } = await read();
        if (hit) { await col(me).doc(hit.slot).delete(); slot = null; toast('Dihapus dari favorit profil'); }
        else {
          const free = SLOTS.find(s => !rows.some(r => r.slot === s));
          if (!free) { toast('Favorit profil penuh (maks. ' + MAX + '). Hapus salah satu dulu.'); return; }
          await col(me).doc(free).set({ ...it, savedAt: ts() }); slot = free; toast('Ditambahkan ke favorit profil');
        }
      } catch (e) { toast('Favorit gagal disimpan: ' + (e.message || e)); }
      finally { paint(); btn.disabled = false; }
    };
    paint();
    return btn;
  }

  return { profile, favButton };
}
