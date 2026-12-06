// Banner besar + rail Top 10 untuk Stream (Anime, Drakor) dan Dracin. Gaya: stream-hero.css.
// Gambar poster larut ke latar halaman (bukan lapisan gelap), teks memakai warna tema, penanda halaman berupa
// garis progres ala Status. Semua elemen dibuat lewat h() milik aplikasi (tanpa innerHTML).

export function createStreamHero({h, icon}) {
  const reduced = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  /* slide: {title, kind, chips: [teks], score, genres: [teks], synopsis}
     opsi: art(slide) -> elemen gambar, onOpen(slide), actionLabel, label, bleed (px, jarak ke tepi layar), seconds */
  function hero(slides, {art, onOpen, actionLabel = 'Tonton', label = 'Sorotan', bleed = 20, seconds = 6.5} = {}) {
    const list = slides.filter(s => s && s.title).slice(0, 6);
    if (!list.length) return null;
    let index = 0, startX = null;
    const bars = h('div', {class: 'sh-bars', role: 'tablist', 'aria-label': 'Pilih sorotan'});
    const stage = h('div', {class: 'sh-stage'});
    const root = h('section', {class: 'sh', style: '--sh-bleed:' + bleed + 'px;--sh-dur:' + seconds + 's', 'aria-roledescription': 'carousel', 'aria-label': label}, stage, bars);

    const copyOf = s => h('div', {class: 'sh-copy'},
      h('div', {class: 'sh-chips'},
        s.kind ? h('span', {class: 'sh-chip kind'}, s.kind) : null,
        s.score ? h('span', {class: 'sh-chip score'}, icon('star', 12, 2.4), String(s.score)) : null,
        ...(s.chips || []).filter(Boolean).slice(0, 3).map(c => h('span', {class: 'sh-chip'}, c))),
      h('h2', {}, s.title),
      s.genres?.length ? h('p', {class: 'sh-gen'}, s.genres.slice(0, 3).join(', ')) : null,
      s.synopsis ? h('p', {class: 'sh-syn'}, s.synopsis) : null,
      h('div', {class: 'sh-cta'}, h('button', {type: 'button', class: 'sh-btn', onclick: () => onOpen?.(s)}, icon('play', 18), actionLabel)));

    const copies = list.map(copyOf);
    const slideEls = list.map((s, i) => {
      const image = art(s);
      image?.querySelectorAll?.('img').forEach(img => { img.loading = 'eager'; });
      if (image?.tagName === 'IMG') image.loading = 'eager';
      return h('article', {class: 'sh-slide' + (i === 0 ? ' on' : ''), 'aria-hidden': String(i !== 0), 'aria-label': s.title},
        h('div', {class: 'sh-art', 'aria-hidden': 'true'}, image), copies[i]);
    });
    stage.append(...slideEls,
      h('button', {type: 'button', class: 'sh-nav prev', 'aria-label': 'Sorotan sebelumnya', onclick: () => go(index - 1)}),
      h('button', {type: 'button', class: 'sh-nav next', 'aria-label': 'Sorotan berikutnya', onclick: () => go(index + 1)}));

    const barEls = list.map((s, i) => h('button', {type: 'button', role: 'tab', class: 'sh-bar', 'aria-label': 'Sorotan ' + (i + 1) + ': ' + s.title, 'aria-selected': 'false', onclick: () => go(i)}, h('i', {})));
    bars.append(...barEls);

    let timer = null;
    function go(i) {
      index = (i + list.length) % list.length;
      slideEls.forEach((el, k) => { el.classList.toggle('on', k === index); el.setAttribute('aria-hidden', String(k !== index)); });
      barEls.forEach((b, k) => {
        b.classList.remove('on', 'done'); b.setAttribute('aria-selected', String(k === index));
        if (k < index) b.classList.add('done');
      });
      barEls[index].classList.add('on');
      clearTimeout(timer);
      if (list.length > 1 && !root.classList.contains('still')) timer = setTimeout(() => { if (root.isConnected) go(index + 1); }, 6500);
    }
    root.addEventListener('touchstart', e => { startX = e.touches[0].clientX; root.dataset.hold = '1'; }, {passive: true});
    root.addEventListener('touchend', e => {
      if (startX != null) { const dx = e.changedTouches[0].clientX - startX; if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1)); startX = null; }
      delete root.dataset.hold;
    }, {passive: true});
    root.addEventListener('touchcancel', () => { startX = null; delete root.dataset.hold; }, {passive: true});
    if (list.length < 2 || reduced()) root.classList.add('still');
    go(0);
    // Isi keterangan yang datang belakangan (mis. skor dan sinopsis dari Jikan) tanpa menggeser sorotan.
    root.patch = (i, extra) => {
      if (!list[i] || !extra) return;
      Object.assign(list[i], extra);
      const next = copyOf(list[i]);
      copies[i].replaceWith(next); copies[i] = next;
    };
    return root;
  }

  /* Rail peringkat: nomor besar berkerangka di balik poster. Hanya dipakai untuk daftar yang memang berurutan. */
  function topRail(title, nodes, {count = 10} = {}) {
    const items = nodes.filter(Boolean).slice(0, count);
    if (!items.length) return null;
    return h('section', {class: 'anime-section sh-topsec'},
      h('div', {class: 'aw-sech'}, h('h3', {}, title)),
      h('div', {class: 'sh-top', role: 'list'}, ...items.map((node, i) =>
        h('div', {class: 'sh-top-li', role: 'listitem'}, h('b', {class: 'sh-num', 'aria-hidden': 'true'}, String(i + 1)), node))));
  }

  return {hero, topRail};
}
