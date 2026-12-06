/* Trending minggu ini (Anime). Angka dihitung dari tontonan nyata anggota Alya, bukan angka karangan.
   Data: koleksi Firestore `animeTrend`, satu dokumen per anime per hari: {anime,title,image,day,n,at}, id "<anime>_<yyyy-mm-dd>".
   Penonton = jumlah n selama 7 hari terakhir. Hari ini = n pada hari ini. Skor, genre, sinopsis diambil dari sumber + Jikan. */
const DAY = 864e5;
export const TREND_DAYS = 7;
const ID_RE = /^[a-zA-Z0-9_-]{1,100}$/;

// yyyy-mm-dd menurut zona waktu komunitas (default WIB)
export const dayKey = (ms, tz = 7) => new Date(ms + tz * 36e5).toISOString().slice(0, 10);

// Gabungkan dokumen harian jadi peringkat. Urut: penonton minggu ini, lalu hari ini, lalu judul.
export function rankTrending(rows, today, limit = 20) {
  const map = new Map();
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || !ID_RE.test(String(r.anime)) || !(r.n > 0) || typeof r.day !== 'string') continue;
    const e = map.get(r.anime) || { id: r.anime, title: '', image: '', lastDay: '', week: 0, today: 0 };
    e.week += r.n;
    if (r.day === today) e.today += r.n;
    if (r.day >= e.lastDay && r.title) { e.lastDay = r.day; e.title = String(r.title); e.image = typeof r.image === 'string' ? r.image : ''; }
    map.set(r.anime, e);
  }
  return [...map.values()].filter(e => e.title)
    .sort((a, b) => b.week - a.week || b.today - a.today || a.title.localeCompare(b.title))
    .slice(0, limit);
}

const cleanText = (s, max) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const statusLabel = s => /ONGOING|AIRING|BERJALAN/i.test(s) ? 'Ongoing' : /FINISH|COMPLETE|TAMAT|SELESAI/i.test(s) ? 'Tamat' : '';

export function createTrending({ h, db, fv, ts, tz = 7, icon, poster, api, metadata, open, sheet, fmt }) {
  const COL = 'animeTrend';
  let cache = null;
  const details = new Map();

  async function load() {
    if (cache && Date.now() - cache.at < 60000) return cache.list;
    const from = dayKey(Date.now() - (TREND_DAYS - 1) * DAY, tz);
    const snap = await db.collection(COL).where('day', '>=', from).limit(600).get();
    const rows = []; snap.forEach(d => rows.push(d.data()));
    const list = rankTrending(rows, dayKey(Date.now(), tz), 20);
    cache = { at: Date.now(), list };
    return list;
  }

  // Dicatat sekali per anime per hari per perangkat (dipanggil setelah 30 detik menonton).
  function count(a) {
    if (!fv || !ts || !a || !ID_RE.test(String(a.id)) || !a.title) return;
    const day = dayKey(Date.now(), tz), key = 'alya-trend:' + a.id + ':' + day;
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { /* tetap dicatat */ }
    const image = typeof a.image === 'string' && a.image.length <= 2048 && /^https:\/\//.test(a.image) ? a.image : '';
    db.collection(COL).doc(a.id + '_' + day)
      .set({ anime: a.id, title: String(a.title).slice(0, 200), image, day, n: fv.increment(1), at: ts() }, { merge: true })
      .then(() => { cache = null; })
      .catch(() => { try { localStorage.removeItem(key); } catch { /* abaikan */ } });
  }

  const detail = id => {
    if (!details.has(id)) details.set(id, api('detail', { id }).catch(() => null));
    return details.get(id);
  };

  async function fill(it, el, meta, syn, score) {
    const parts = [];
    try {
      const raw = await detail(it.id), d = Array.isArray(raw) ? raw[0] : raw, m = d?.movie || d?.detail || d || {};
      const st = statusLabel(String(m.status || ''));
      if (st) parts.push(st);
      const text = cleanText(m.synopsis || m.description || m.sinopsis, 260);
      if (el.isConnected) { syn.textContent = text; syn.hidden = !text; meta.textContent = parts.join(' · '); }
    } catch { /* kartu tetap tampil tanpa sinopsis */ }
    try {
      const j = await metadata(it.title);
      if (!el.isConnected) return;
      const gen = (j?.genres || []).slice(0, 2);
      meta.textContent = [...parts, ...gen].join(' · ');
      if (j?.score) score.textContent = '★ ' + j.score;
    } catch { /* skor tidak tersedia */ }
  }

  const stat = (label, value, cls = '') => h('div', { class: 'tr-st' + (cls ? ' ' + cls : '') }, h('dt', {}, label), h('dd', {}, value));

  function card(it, i) {
    const a = { id: it.id, title: it.title, image: it.image };
    const meta = h('p', { class: 'tr-meta' }), syn = h('p', { class: 'tr-syn', hidden: true }), score = h('span', {}, '–');
    const rank = i + 1;
    const el = h('article', { class: 'tr-card' },
      h('button', { type: 'button', class: 'tr-open', 'aria-label': 'Buka ' + it.title, onclick: () => open(it.id) }),
      h('span', { class: 'tr-poster' }, poster(a), h('b', { class: 'tr-rank r' + (rank <= 3 ? rank : 'n') }, String(rank))),
      h('div', { class: 'tr-body' },
        h('strong', { class: 'tr-title' }, it.title), meta, syn,
        h('div', { class: 'tr-big' + (rank >= 10 ? ' long' : ''), 'aria-label': 'Trending nomor ' + rank }, 'TRENDING #' + rank),
        h('dl', { class: 'tr-stats' }, stat('Penonton', fmt(it.week)), stat('Hari ini', it.today ? '+' + fmt(it.today) : '0', it.today ? 'up' : ''), stat('Skor', score))));
    fill(it, el, meta, syn, score);
    return el;
  }

  function row(it, i) {
    const a = { id: it.id, title: it.title, image: it.image };
    return h('li', {}, h('button', { type: 'button', class: 'tr-row', onclick: () => open(it.id) },
      h('b', { class: 'tr-rn' }, String(i + 1)), poster(a),
      h('span', { class: 'tr-rt' }, h('strong', {}, it.title), h('small', {}, fmt(it.week) + ' penonton' + (it.today ? ' · +' + fmt(it.today) + ' hari ini' : '')))));
  }

  async function all() {
    const root = h('div', { class: 'anime-view tr-all-view' }, h('h2', {}, 'Trending minggu ini'), h('p', { class: 'hint' }, 'Paling banyak ditonton anggota Alya selama 7 hari terakhir.'));
    sheet(root, true);
    try {
      const list = await load();
      root.append(list.length ? h('ol', { class: 'tr-list' }, ...list.map(row)) : h('p', { class: 'hint' }, 'Belum ada yang menonton minggu ini.'));
    } catch { root.append(h('p', { class: 'hint', role: 'alert' }, 'Tren belum bisa dimuat.')); }
  }

  function section() {
    const rail = h('div', { class: 'tr-rail' }, h('div', { class: 'tr-skel', 'aria-hidden': 'true' }));
    const allBtn = h('button', { type: 'button', class: 'tr-all', onclick: all }, icon('flame', 30, 1.8), h('span', {}, 'Lihat semua ›'));
    allBtn.hidden = true;
    const root = h('section', { class: 'anime-section tr-sec', 'aria-label': 'Trending minggu ini' },
      h('p', { class: 'tr-kicker' }, 'Paling banyak ditonton · 7 hari terakhir'),
      h('div', { class: 'tr-head' }, h('div', {}, h('h3', {}, 'Trending minggu ini'), h('i', { class: 'tr-bar', 'aria-hidden': 'true' })), allBtn),
      rail);
    load().then(list => {
      if (!root.isConnected && !list.length) return;
      if (!list.length) { rail.replaceChildren(h('p', { class: 'tr-empty' }, 'Belum ada tontonan minggu ini. Tonton anime lebih dari 30 detik, nanti yang paling banyak ditonton muncul di sini.')); return; }
      allBtn.hidden = false;
      rail.replaceChildren(...list.slice(0, 10).map(card));
    }).catch(() => rail.replaceChildren(h('p', { class: 'tr-empty' }, 'Tren belum bisa dimuat. Pastikan aturan Firestore animeTrend sudah dipublish.')));
    return root;
  }

  return { section, count };
}
