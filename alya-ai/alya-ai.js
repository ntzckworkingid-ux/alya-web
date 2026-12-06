// Chat AI untuk halaman Stream: "Alya" (Alya Kujou) dan "Sasuke" (Sasuke Uchiha). Tombol bulat membuka layar chat.
// Balasan datang dari /api/alya-ai atau /api/sasuke-ai (kunci APIKEY_KYZZZ hanya ada di server). Riwayat disimpan di perangkat, per akun dan per AI.
// Semua elemen dibuat lewat h() milik aplikasi: teks selalu masuk sebagai node teks (tanpa innerHTML).

export function createAlyaAI({h, icon, sheet, toast, state}) {
  const MAX_SAVED = 40, MAX_SEND = 6, MAX_CHARS = 300;
  // Satu entri per AI. Untuk AI baru: tambah entri di sini, gambar di public/alya-ai/, dan route di app/api/<id>-ai/.
  const CHARS = {
    alya: {
      id: 'alya', name: 'Alya', avatar: '/alya-ai/alya.jpg', sub: 'Alya Kujou', tagline: 'Chat AI · gaya Alya Kujou',
      endpoint: '/api/alya-ai', store: 'alyaAi:', cls: '',
      greeting: '(melirik sebentar) …Kamu lagi. Ada perlu apa? Jangan salah paham, aku cuma kebetulan lewat.'
    },
    sasuke: {
      id: 'sasuke', name: 'Sasuke', avatar: '/alya-ai/sasuke.jpg', sub: 'Sasuke Uchiha', tagline: 'Chat AI · gaya Sasuke Uchiha',
      endpoint: '/api/sasuke-ai', store: 'sasukeAi:', cls: ' al-sasuke',
      greeting: '(melirik tanpa menoleh) …Hn. Kau lagi. Ada perlu apa? Jangan buang waktuku.'
    }
  };
  const uid = () => state?.()?.uid || 'tamu';

  const load = c => {
    try {
      const v = JSON.parse(localStorage.getItem(c.store + uid()) || '[]');
      return Array.isArray(v) ? v.filter(x => x && (x.r === 'u' || x.r === 'a') && typeof x.t === 'string').slice(-MAX_SAVED) : [];
    } catch { return []; }
  };
  const save = (c, list) => { try { localStorage.setItem(c.store + uid(), JSON.stringify(list.slice(-MAX_SAVED))); } catch {} };

  async function ask(c, message, history) {
    const res = await fetch(c.endpoint, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({message, history: history.filter(x => !x.f).slice(-MAX_SEND).map(({r, t}) => ({r, t}))})
    });
    let data = null;
    try { data = await res.json(); } catch {}
    if (!res.ok || !data?.ok || !data.text) throw new Error(data?.error || c.name + ' sedang tidak menjawab');
    return {text: data.text, fallback: !!data.fallback};
  }

  function openChat(c) {
    let list = load(c), busy = false;
    const log = h('div', {class: 'al-log', role: 'log', 'aria-live': 'polite', 'aria-label': 'Percakapan dengan ' + c.name});
    const input = h('textarea', {class: 'al-in', rows: '1', maxlength: String(MAX_CHARS), placeholder: 'Ketik pesan untuk ' + c.name + '…', 'aria-label': 'Pesan untuk ' + c.name, enterkeyhint: 'send', autocomplete: 'off'});
    const sendBtn = h('button', {type: 'submit', class: 'al-send', 'aria-label': 'Kirim'}, icon('send', 20, 2.1));
    const bubble = (r, t, extra = '') => h('div', {class: 'al-row ' + (r === 'u' ? 'me' : 'ai')},
      r === 'u' ? null : h('img', {class: 'al-av', src: c.avatar, alt: '', width: '32', height: '32', decoding: 'async'}),
      h('p', {class: 'al-b' + extra}, t));
    const toEnd = () => { log.scrollTop = log.scrollHeight; };
    const draw = () => { log.replaceChildren(bubble('a', c.greeting), ...list.map(x => bubble(x.r, x.t))); toEnd(); };

    const clear = h('button', {type: 'button', class: 'al-clear', 'aria-label': 'Hapus percakapan', title: 'Hapus percakapan', onclick: () => {
      if (busy || !list.length) return;
      list = []; save(c, list); draw(); toast?.('Percakapan dihapus');
    }}, icon('trash', 18, 2));

    const form = h('form', {class: 'al-form', onsubmit: async e => {
      e.preventDefault();
      const text = input.value.replace(/\s+/g, ' ').trim();
      if (!text || busy) return;
      busy = true; sendBtn.disabled = true; input.value = ''; fit();
      const history = list.slice();
      list.push({r: 'u', t: text}); log.append(bubble('u', text));
      const typing = bubble('a', c.name + ' sedang mengetik…', ' typing'); log.append(typing); toEnd();
      try {
        const {text: answer, fallback} = await ask(c, text, history);
        // Jawaban cadangan (penyedia menolak) ditandai f supaya tidak ikut dikirim lagi sebagai konteks.
        if (fallback) { list[list.length - 1].f = 1; list.push({r: 'a', t: answer, f: 1}); }
        else list.push({r: 'a', t: answer});
        save(c, list);
        typing.replaceWith(bubble('a', answer));
      } catch (err) {
        list.pop(); save(c, list); // pesan yang gagal tidak ikut riwayat; teksnya dikembalikan ke kolom ketik
        typing.replaceWith(bubble('a', err?.message || c.name + ' sedang tidak menjawab', ' err'));
        input.value = text; fit();
      } finally {
        busy = false; sendBtn.disabled = false; toEnd(); input.focus?.();
      }
    }}, input, sendBtn);

    function fit() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight || 44, 120) + 'px'; }
    input.addEventListener('input', fit);
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit?.() || form.dispatchEvent(new Event('submit', {cancelable: true})); }
    });

    const root = h('section', {class: 'al-ai' + c.cls, 'aria-label': 'Chat dengan ' + c.name},
      h('header', {class: 'al-head'},
        h('img', {class: 'al-avl', src: c.avatar, alt: '', width: '46', height: '46', decoding: 'async'}),
        h('div', {class: 'al-who'}, h('strong', {}, c.name), h('small', {}, c.tagline)),
        clear),
      log, form,
      h('p', {class: 'al-note'}, c.name + ' adalah AI berkarakter, bukan orang sungguhan. Riwayat hanya tersimpan di perangkat ini.'));
    sheet(root, true);
    draw();
  }

  // Daftar AI. Tambah AI baru di sini (id, nama, foto, keterangan singkat) dan beri handler open-nya.
  const AIS = ['alya', 'sasuke'].map(id => ({...CHARS[id], open: () => openChat(CHARS[id])}));

  // Bagian "Chat AI" yang dipasang tepat di bawah banner Stream: deretan AI bulat, ketuk untuk mengobrol.
  function section() {
    return h('section', {class: 'anime-section al-sec', 'aria-label': 'Chat AI'},
      h('div', {class: 'aw-sech'}, h('h3', {}, 'Chat AI')),
      h('div', {class: 'al-rail', role: 'list'}, ...AIS.map(a =>
        h('button', {type: 'button', role: 'listitem', class: 'al-item', 'aria-label': 'Chat dengan ' + a.name + ' (AI)', onclick: () => a.open()},
          h('span', {class: 'al-ring' + a.cls}, h('img', {src: a.avatar, alt: '', width: '64', height: '64', loading: 'lazy', decoding: 'async'}), h('i', {class: 'al-dot', 'aria-hidden': 'true'})),
          h('strong', {}, a.name), h('small', {}, a.sub)))));
  }

  return {section, open: () => openChat(CHARS.alya), openSasuke: () => openChat(CHARS.sasuke)};
}
