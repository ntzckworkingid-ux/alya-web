/* Emoji gaya Apple/iPhone di semua perangkat.
   - iPhone, iPad, dan Mac sudah memakai Apple Color Emoji bawaan, jadi tidak diubah.
   - Android, Windows, dan Linux: emoji di teks diganti gambar Apple (paket emoji-datasource-apple lewat jsDelivr).
   - Kalau gambar gagal dimuat, emoji kembali ke bawaan perangkat. Kolom ketik tidak diubah (browser tidak bisa menampilkan gambar di input).
   Untuk hosting sendiri, taruh file PNG di public/emoji/ (nama file seperti 1f600.png) lalu ganti EMOJI_BASE. */
const EMOJI_BASE = "https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/";

const EMOJI_RE = /(?:\p{Regional_Indicator}{2}|[#*0-9]️?⃣|\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?(?:‍\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?)*)/gu;
const QUICK = /[©®‼-㊙‍️\ud83c-\ud83e]/;
const SKIP = new Set(["INPUT", "TEXTAREA", "SCRIPT", "STYLE", "NOSCRIPT", "SELECT", "OPTION", "CODE", "PRE"]);

const isApple = () => {
  const ua = navigator.userAgent || "";
  return /iPhone|iPad|iPod|Macintosh|Mac OS X/.test(ua);
};

const hex = (s, keepFE0F) => Array.from(s).map(c => c.codePointAt(0)).filter(c => keepFE0F || c !== 0xFE0F).map(c => c.toString(16)).join("-");

function makeImg(ch) {
  const img = document.createElement("img");
  img.className = "emo"; img.alt = ch; img.draggable = false; img.decoding = "async"; img.loading = "lazy";
  let step = 0;
  img.onerror = () => {
    if (step++ === 0 && ch.includes("️")) { img.src = EMOJI_BASE + hex(ch, false) + ".png"; return }
    img.replaceWith(document.createTextNode(ch));
  };
  img.src = EMOJI_BASE + hex(ch, true) + ".png";
  return img;
}

function convertText(node) {
  const text = node.data;
  if (!QUICK.test(text)) return;
  EMOJI_RE.lastIndex = 0;
  let last = 0, m, frag = null;
  while ((m = EMOJI_RE.exec(text))) {
    const ch = m[0];
    /* simbol teks biasa (©, ™, angka) hanya dianggap emoji bila berpresentasi emoji */
    if (!/️|⃣|‍|\p{Emoji_Presentation}|\p{Regional_Indicator}/u.test(ch)) continue;
    frag = frag || document.createDocumentFragment();
    if (m.index > last) frag.append(text.slice(last, m.index));
    frag.append(makeImg(ch));
    last = m.index + ch.length;
  }
  if (!frag) return;
  if (last < text.length) frag.append(text.slice(last));
  node.replaceWith(frag);
}

function skipped(el) {
  for (let e = el; e; e = e.parentElement) if (SKIP.has(e.tagName) || e.isContentEditable || e.classList?.contains("no-emo")) return true;
  return false;
}

function scan(root) {
  if (root.nodeType === 3) { if (!skipped(root.parentElement)) convertText(root); return }
  if (root.nodeType !== 1 || skipped(root)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => QUICK.test(n.data) && !skipped(n.parentElement) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
  });
  const list = []; while (w.nextNode()) list.push(w.currentNode);
  list.forEach(convertText);
}

export default function appleEmoji() {
  if (typeof window === "undefined" || window.__appleEmoji || isApple()) return;
  window.__appleEmoji = true;
  let queue = new Set(), raf = 0;
  const flush = () => { raf = 0; const q = queue; queue = new Set(); q.forEach(n => { if (n.isConnected) scan(n) }) };
  const push = n => { queue.add(n); if (!raf) raf = requestAnimationFrame(flush) };
  new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === "characterData") push(m.target);
      else m.addedNodes.forEach(n => push(n));
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  scan(document.body);
}
