// Halaman Profil (tab bawah, ikon orang). Kartu profil bergaya galaksi: banner, avatar + border, efek profil,
// tombol ganti foto / banner, saldo Fragment, dan pintasan ke menu (sosial, stream, tampilan).
// Semua data memakai profil yang sama dengan profil publik (users/{uid}), jadi tidak ada koleksi Firestore baru.
import { maskEmail, rankText, SETTING_IDX, sig } from './model.mjs';

const P = {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  camera: '<path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 5.2A9.7 9.7 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 4M6.5 6.6C3.8 8.4 2 12 2 12s4 7 10 7a9.6 9.6 0 0 0 4-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  chev: '<path d="m9 5 7 7-7 7"/>',
  chat: '<path d="M4 5h16v12H9l-5 4V5z"/><path d="M8 10h8M8 14h5"/>',
  users: '<circle cx="12" cy="8" r="3"/><path d="M6 20v-2a6 6 0 0 1 12 0v2M5 8a3 3 0 0 0 0 6M19 8a3 3 0 0 1 0 6"/>',
  story: '<circle cx="12" cy="12" r="5"/><path d="M12 2a10 10 0 0 1 10 10M12 22A10 10 0 0 1 2 12"/>',
  timeline: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  gem: '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18M9 9l3 12 3-12"/>',
  bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  spark: '<path d="m12 3 1.7 6.3L20 11l-6.3 1.7L12 19l-1.7-6.3L4 11l6.3-1.7zM19 18v4M17 20h4"/>',
  megaphone: '<path d="M3 10.5v3a1 1 0 0 0 1 1h3l8.5 4.5v-14L7 9.5H4a1 1 0 0 0-1 1z"/><path d="M19 9a4.5 4.5 0 0 1 0 6"/>',
  frame: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.5 18.5c1-2.5 3-3.5 5.5-3.5s4.5 1 5.5 3.5"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 1.6-2.1-.4-1.1.3-2.4 1.6-2.4H17a4 4 0 0 0 4-4C21 6.8 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
  type: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="4"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 9"/>',
  bubble: '<path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1.2-4.3A8 8 0 1 1 21 12z"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
};

const pi = (n, s = 20, w = 1.9) => {
  const t = document.createElement('template');
  t.innerHTML = `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
  return t.content.firstChild;
};

export function createProfilePage(ctx) {
  const { h, state } = ctx;
  let host = null, lastSig = '', emailShown = false;

  const me = () => state().uid;
  const card = (icon, tone, title, sub, fn) =>
    h('button', { type: 'button', class: 'pp-card', onclick: fn },
      h('span', { class: 'pp-ic pp-t-' + tone }, pi(icon, 22)),
      h('b', {}, title), h('small', {}, sub));
  const section = (title, ...cards) => h('section', { class: 'pp-sec' }, h('h3', {}, title), h('div', { class: 'pp-grid' }, ...cards.filter(Boolean)));
  const pill = (icon, text, fn, label) => h('button', { type: 'button', class: 'pp-pill', 'aria-label': label || text, onclick: fn }, icon ? pi(icon, 19) : null, text ? h('span', {}, text) : null);

  function dataSig() {
    const S = state(), uid = S.uid, u = S.users[uid] || {};
    let rank = -1; try { rank = ctx.rank(uid); } catch {}
    return sig([u, rank, S.stats && S.stats[uid] && S.stats[uid].all, S.cfg && S.cfg.banner]);
  }

  function build() {
    const S = state(), uid = S.uid, u = S.users[uid] || {};
    const cover = ctx.surl(u.banner), grad = ctx.gradient() || ['#8d73f2', '#ff8fc2'];
    let rank = -1; try { rank = ctx.rank(uid); } catch {}
    const st = S.stats && S.stats[uid];

    const coverEl = h('div', { class: 'pp-cover' + (cover ? ' has-img' : ''), style: cover ? `background-image:url("${cover}")` : `background:linear-gradient(120deg,${grad[0]},${grad[1]})` },
      h('div', { class: 'pp-top' },
        pill('user', 'Lihat Profile', () => ctx.openProfile()),
        h('span', { class: 'pp-top-r' }, pill('pencil', 'Edit', () => ctx.openSettings(SETTING_IDX.profil)), pill('gear', '', () => ctx.openSettings(), 'Pengaturan'))),
      h('div', { class: 'pp-cover-act' },
        pill('camera', cover ? 'Ganti banner' : 'Upload banner', () => ctx.uploadBanner()),
        cover ? pill('x', '', () => ctx.removeBanner(), 'Hapus banner') : null));

    const av = h('div', { class: 'pp-av' }, ctx.avatar(uid, u.name, 104, false, true),
      h('button', { type: 'button', class: 'pp-av-cam', 'aria-label': 'Ganti foto profil', onclick: () => ctx.uploadPhoto() }, pi('camera', 18)));

    const rk = h('div', { class: 'pp-rank' }, ctx.levelBadge(uid), h('small', {}, rankText(rank)));

    const em = ctx.email();
    let mail = null;
    if (em) {
      const txt = h('span', {}, emailShown ? em : maskEmail(em));
      const eye = h('button', { type: 'button', class: 'pp-eye', 'aria-label': emailShown ? 'Sembunyikan email' : 'Tampilkan email', 'aria-pressed': String(emailShown) }, pi(emailShown ? 'eyeoff' : 'eye', 22));
      eye.onclick = () => {
        emailShown = !emailShown; txt.textContent = emailShown ? em : maskEmail(em);
        eye.replaceChildren(pi(emailShown ? 'eyeoff' : 'eye', 22)); eye.setAttribute('aria-pressed', String(emailShown));
        eye.setAttribute('aria-label', emailShown ? 'Sembunyikan email' : 'Tampilkan email');
      };
      mail = h('div', { class: 'pp-mail' }, txt, eye);
    }

    const hero = h('div', { class: 'pp-hero' }, coverEl, av, rk,
      h('h2', { class: 'pp-name' }, ctx.displayTag(u.name || 'Anggota', { ...u, uid })),
      h('div', { class: 'pp-chips' }, ctx.unEl(u, 'pp-un', true), ctx.badge(u.role || 'member')),
      u.bio ? h('p', { class: 'pp-bio' }, u.bio) : null,
      mail,
      h('div', { class: 'pp-stats' },
        h('div', {}, h('b', {}, rank >= 0 ? '#' + (rank + 1) : '-'), h('small', {}, 'Peringkat')),
        h('div', {}, h('b', {}, ctx.fmt(st ? st.all || 0 : 0)), h('small', {}, 'Pesan'))),
      ctx.fxOverlay(u));

    const bal = h('b', {}, 'X' + ctx.fmt(ctx.balance()));
    const frag = h('div', { class: 'pp-frag' }, h('span', { class: 'pp-frag-ic' }, pi('gem', 34, 1.6)),
      h('div', { class: 'pp-frag-t' }, h('strong', {}, 'Fragment ', bal), h('small', {}, 'Dari nonton dan baca komik, tukar di Shop')),
      h('button', { type: 'button', class: 'pp-frag-btn', onclick: () => ctx.openShop() }, 'Shop'));
    if (ctx.subBalance) { const off = ctx.subBalance(() => { if (!frag.isConnected) return off && off(); bal.textContent = 'X' + ctx.fmt(ctx.balance()); }); }

    const tampilan = [
      card('type', 'a', 'Personalisasi', 'Animasi, font, dan warna nama', () => ctx.openSettings(SETTING_IDX.nametag)),
      ctx.hasFrames() ? card('frame', 'b', 'Border Avatar', 'Bingkai dan efek animasi', () => ctx.openSettings(SETTING_IDX.border)) : null,
      card('spark', 'c', 'Efek Profil', 'Efek ala Discord di profilmu', () => ctx.openSettings(SETTING_IDX.efek)),
      card('image', 'd', 'Banner Profil', 'Foto sampul akun', () => ctx.openSettings(SETTING_IDX.banner)),
      card('palette', 'e', 'Warna Latar', 'Warna polos atau gradasi', () => ctx.openSettings(SETTING_IDX.latar)),
      card('bubble', 'f', 'Bubble Chat', 'Warna dan latar pesan', () => ctx.openSettings(SETTING_IDX.bubble)),
      card('moon', 'g', 'Tema Aplikasi', 'Gelap, terang, mode hemat', () => ctx.openSettings(SETTING_IDX.tampilan)),
    ];

    return h('div', { class: 'pp' }, hero, frag,
      section('SOSIAL',
        card('chat', 'a', 'Pesan', 'Obrolan pribadi dengan anggota', () => ctx.goTab('chat')),
        card('users', 'b', 'Komunitas', 'Anggota dan yang sedang online', () => ctx.goTab('community')),
        card('story', 'c', 'Status', 'Cerita anggota, hilang 24 jam', () => ctx.goTab('status')),
        card('timeline', 'd', 'Timeline', 'Postingan komunitas', () => ctx.goTab('timeline'))),
      section('STREAM',
        card('spark', 'c', 'Profil Stream', 'Bio, border, dan efek yang dipasang', () => ctx.openStream()),
        card('bag', 'a', 'Shop', 'Beli border dan efek profil', () => ctx.openShop()),
        card('megaphone', 'e', 'Info & Update', 'Update fitur dan maintenance', () => ctx.openInfo())),
      section('TAMPILAN', ...tampilan),
      h('div', { class: 'pp-foot' },
        h('button', { type: 'button', class: 'pp-wide', onclick: () => ctx.openSettings() }, pi('gear', 19), 'Semua pengaturan'),
        h('button', { type: 'button', class: 'pp-wide pp-out', onclick: () => ctx.logout() }, pi('out', 19), 'Keluar')));
  }

  // Dipanggil waPage('profile'): menaruh halaman ke dalam wadah konten.
  function mount(content) {
    host = content; lastSig = dataSig();
    content.append(build());
  }
  // Dipanggil saat data users berubah: gambar ulang hanya kalau data profil sendiri berubah.
  function refresh() {
    if (!host || !host.isConnected) return;
    const now = dataSig(); if (now === lastSig) return; lastSig = now;
    const sc = host.closest('.wa-panel'), top = sc ? sc.scrollTop : 0;
    host.replaceChildren(build());
    if (sc) sc.scrollTop = top;
  }
  return { mount, refresh, build };
}
