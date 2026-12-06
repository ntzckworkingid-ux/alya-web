// Beranda Stream bergaya referensi: kepala sapaan, carousel (Top Penonton + event), Chat Global,
// Lanjutkan Nonton, dan Episode Terbaru. Gaya: stream-home.css. Semua elemen dibuat lewat h() (tanpa innerHTML).
import { greeting, kindOf, remainText, epNumber, agoText, interleave } from './model.mjs';

export function createStreamHome({h, icon, home = {}, tz = 7}) {
  const connected = el => el.isConnected;

  /* ---------- kepala: foto, sapaan, nama, empat tombol ---------- */
  function header({onSearch}) {
    const u = home.user?.() || {};
    const name = u.name || 'Kamu';
    const iconBtn = (ic, label, fn, dot) => h('button', {type: 'button', class: 'sx-ib', 'aria-label': label, onclick: fn}, icon(ic, 24, 1.9), dot ? h('i', {class: 'sx-dot', 'aria-hidden': 'true'}) : null);
    const bell = iconBtn('bell', 'Info dan update', () => home.info?.(), !!home.infoUnread?.());
    const hi = h('small', {}, greeting(Date.now(), tz));
    const root = h('header', {class: 'sx-head'},
      h('button', {type: 'button', class: 'sx-me', 'aria-label': 'Buka profil', onclick: () => home.profile?.()}, home.avatar ? home.avatar(u.uid, name, 52) : null),
      h('div', {class: 'sx-hi'}, hi, h('strong', {}, name, u.verified ? h('span', {class: 'sx-ok', 'aria-label': 'Terverifikasi'}, icon('check', 11, 3.6)) : null)),
      h('div', {class: 'sx-acts', role: 'group', 'aria-label': 'Pintasan'},
        iconBtn('users', 'Anggota komunitas', () => home.people?.()),
        iconBtn('send', 'Pesan', () => home.inbox?.()),
        bell,
        iconBtn('search', 'Cari tontonan', onSearch)));
    // Sapaan dan titik info ikut berganti bila halaman dibiarkan terbuka.
    const t = setInterval(() => {
      if (!connected(root)) return clearInterval(t);
      hi.textContent = greeting(Date.now(), tz);
      const d = bell.querySelector('.sx-dot'), want = !!home.infoUnread?.();
      if (want && !d) bell.append(h('i', {class: 'sx-dot', 'aria-hidden': 'true'})); else if (!want && d) d.remove();
    }, 30000);
    return root;
  }

  /* ---------- carousel geser dengan penanda titik ---------- */
  function carousel(slides) {
    const list = slides.filter(Boolean);
    if (!list.length) return null;
    const track = h('div', {class: 'sx-track', role: 'group', 'aria-roledescription': 'carousel', 'aria-label': 'Sorotan'},
      ...list.map((el, i) => h('div', {class: 'sx-slide', role: 'group', 'aria-roledescription': 'slide', 'aria-label': (i + 1) + ' dari ' + list.length}, el)));
    const dots = h('div', {class: 'sx-dots', role: 'tablist', 'aria-label': 'Pilih slide'},
      ...list.map((_, i) => h('button', {type: 'button', role: 'tab', class: 'sx-d' + (i ? '' : ' on'), 'aria-label': 'Slide ' + (i + 1), 'aria-selected': String(!i),
        onclick: () => track.scrollTo({left: track.children[i].offsetLeft - track.offsetLeft, behavior: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'})})));
    let raf = 0;
    track.addEventListener('scroll', () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const step = track.scrollWidth / list.length, i = Math.max(0, Math.min(list.length - 1, Math.round(track.scrollLeft / step)));
        [...dots.children].forEach((d, k) => { d.classList.toggle('on', k === i); d.setAttribute('aria-selected', String(k === i)); });
      });
    }, {passive: true});
    const root = h('section', {class: 'sx-car'}, track, dots);
    const sync = () => {
      dots.hidden = track.children.length < 2;
      dots.replaceChildren(...[...track.children].map((_, i) => h('button', {type: 'button', role: 'tab', class: 'sx-d' + (i ? '' : ' on'), 'aria-label': 'Slide ' + (i + 1), 'aria-selected': String(!i),
        onclick: () => track.scrollTo({left: track.children[i].offsetLeft - track.offsetLeft, behavior: 'smooth'})})));
      [...track.children].forEach((c, i) => c.setAttribute('aria-label', (i + 1) + ' dari ' + track.children.length));
    };
    /* Tambah slide belakangan (data update datang dari jaringan). `index` = posisi sisip; kosong = paling akhir. */
    root.add = (el, index = track.children.length) => {
      if (!el) return;
      const slide = h('div', {class: 'sx-slide', role: 'group', 'aria-roledescription': 'slide'}, el);
      track.insertBefore(slide, track.children[index] || null);
      sync();
    };
    sync();
    return root;
  }

  /* ---------- slide anime / donghua update ---------- */
  function updateSlide(e, {poster, onOpen}) {
    const kind = kindOf(e.id), a = {id: e.id, title: e.title, image: e.image};
    // Latar: poster yang sama diburamkan dan digelapkan. Depan: poster tajam berbingkai di kanan, teks di kiri.
    return h('button', {type: 'button', class: 'sx-ub', 'aria-label': 'Tonton ' + e.title + (e.ep ? ' episode ' + e.ep : ''), onclick: () => onOpen(e)},
      h('span', {class: 'sx-ub-bg', 'aria-hidden': 'true'}, poster({...a})),
      h('span', {class: 'sx-ub-shade', 'aria-hidden': 'true'}),
      h('span', {class: 'sx-ub-info'},
        h('span', {class: 'sx-kind k-' + kind.toLowerCase()}, kind + ' Update'),
        h('strong', {}, e.title),
        h('span', {class: 'sx-ub-meta'}, e.ep ? h('b', {}, 'Episode ' + e.ep) : null, e.when ? h('small', {}, e.when) : null),
        h('span', {class: 'sx-ub-btn'}, icon('play', 16), 'Tonton')),
      h('span', {class: 'sx-ub-card', 'aria-hidden': 'true'}, poster({...a}), h('span', {class: 'sx-upd'}, 'Baru')));
  }

  /* ---------- Chat Global: pesan terbaru, ketuk untuk membuka ---------- */
  function chatBar() {
    const av = h('span', {class: 'sx-cb-av'}), nm = h('strong', {}), tx = h('span', {class: 'sx-cb-tx'});
    let key = '';
    const paint = () => {
      const m = home.lastChat?.() || null, k = m ? m.uid + '|' + m.text : '';
      if (k === key) return; key = k;
      if (!m) { av.replaceChildren(); nm.replaceChildren('Belum ada pesan'); tx.textContent = 'Mulai ngobrol di Chat Global'; return; }
      av.replaceChildren(home.avatar ? home.avatar(m.uid, m.name, 36) : '');
      nm.replaceChildren(h('span', {class: 'sx-cb-nm'}, home.tag ? home.tag(m.uid, m.name) : m.name), m.verified ? h('span', {class: 'sx-ok', 'aria-label': 'Terverifikasi'}, icon('check', 11, 3.6)) : null);
      tx.textContent = m.text;
    };
    const root = h('div', {class: 'sx-cb'},
      h('span', {class: 'sx-cb-lab'}, icon('chatg', 17, 2), 'Chat Global'),
      h('button', {type: 'button', class: 'sx-cb-main', 'aria-label': 'Buka Chat Global', onclick: () => home.openChat?.()}, av, h('span', {class: 'sx-cb-body'}, nm, tx), icon('chevr', 20, 2.6)));
    paint();
    let seen = false;
    const t = setInterval(() => { if (connected(root)) { seen = true; paint(); } else if (seen) clearInterval(t); }, 2000);
    return root;
  }

  /* ---------- Lanjutkan Nonton: kartu lebar dengan sisa waktu ---------- */
  function resumeCard(p, {poster, numText, onOpen}) {
    const a = {id: p.anime, title: p.title, image: p.image}, left = remainText(p.pos, p.dur), kind = kindOf(p.anime);
    const ratio = p.dur ? Math.max(0, Math.min(1, p.pos / p.dur)) : 0;
    return h('button', {type: 'button', class: 'sx-rc', 'aria-label': 'Lanjutkan ' + p.title + ' episode ' + numText(p.ep), onclick: () => onOpen(p)},
      h('span', {class: 'sx-rc-art'}, poster(a)),
      h('span', {class: 'sx-rc-shade', 'aria-hidden': 'true'}),
      h('span', {class: 'sx-kind k-' + kind.toLowerCase()}, kind),
      left ? h('span', {class: 'sx-left'}, left) : null,
      h('span', {class: 'sx-rc-play', 'aria-hidden': 'true'}, icon('play', 20)),
      h('span', {class: 'sx-rc-tx'}, h('small', {}, 'Episode ' + numText(p.ep)), h('strong', {}, p.title)),
      p.dur ? h('span', {class: 'sx-rc-bar', 'aria-hidden': 'true'}, h('i', {style: 'width:' + Math.round(ratio * 100) + '%'})) : null);
  }
  function resume(items, deps, {onHistory}) {
    if (!items.length) return null;
    return h('section', {class: 'sx-sec sx-resume'},
      h('div', {class: 'sx-sh'}, h('span', {class: 'sx-sh-ic', 'aria-hidden': 'true'}, icon('play', 14)), h('h3', {}, 'Lanjutkan Nonton'),
        h('button', {type: 'button', class: 'sx-more', onclick: onHistory}, 'Lihat History', icon('chevr', 16, 2.6))),
      h('div', {class: 'sx-rrow'}, ...items.map(p => resumeCard(p, deps))));
  }

  /* ---------- Episode Terbaru: kartu poster 3 kolom dengan skor dan lencana ---------- */
  function latest(entries, {poster, open, onAll, metadata, enrich}) {
    const cards = entries.map(e => {
      const a = {id: e.id, title: e.title, image: e.image}, score = h('span', {class: 'sx-score', hidden: true}, icon('star', 12, 2.4), h('b', {}));
      const art = poster(a);
      const root = h('button', {type: 'button', class: 'sx-ec', onclick: () => open(e.id)},
        h('span', {class: 'sx-ec-art'}, art, score, h('span', {class: 'sx-upd'}, 'Sudah Update!')),
        h('span', {class: 'sx-ec-meta'}, e.ep ? h('b', {}, 'Ep ' + e.ep) : null, e.when ? h('span', {}, e.when) : null),
        h('strong', {class: 'sx-ec-t'}, e.title));
      enrich?.(a, root, art, h('span', {hidden: true}), undefined, {lite: true});
      metadata?.(e.title).then(m => {
        const v = m?.score ? parseFloat(m.score) : 0;
        if (v > 0 && root.isConnected) { score.querySelector('b').textContent = v.toFixed(1).replace(/\.0$/, ''); score.hidden = false; }
      }).catch(() => {});
      return root;
    });
    return h('section', {class: 'sx-sec sx-latest'},
      h('div', {class: 'sx-sh'}, h('span', {class: 'sx-sh-ic warn', 'aria-hidden': 'true'}, '!'), h('h3', {}, 'Episode Terbaru'),
        h('button', {type: 'button', class: 'sx-more', onclick: onAll}, 'Lihat Semua', icon('chevr', 16, 2.6))),
      h('div', {class: 'sx-grid3'}, ...cards));
  }

  return {header, carousel, updateSlide, chatBar, resume, resumeCard, latest, epNumber, agoText, interleave};
}
