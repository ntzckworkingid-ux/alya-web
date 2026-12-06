/* Perintah bot di kolom ketik: .menu, .dl <link>, .amfind (daftar di setting.js, bot.aio.commands) (daftar di setting.js, bot.aio.commands)
   Seperti bot WhatsApp: perintahmu muncul sebagai pesan biasa, lalu bot membalas di grup dan semua anggota bisa melihatnya.
   Balasan disimpan sebagai pesan bot {ev:"aio", aio:{...}} di koleksi messages (rules: firestore.txt, aioOk).
   Kalau rules belum dipublish, hasil tetap tampil untuk pengetik saja. */

import { checkKhodam } from "../games/model.mjs";

export function createBotCmd({ C, h, ico, toast, viewer, fill, change, say, post, me, nameOf, canDel, del }) {
  const B = () => C.bot || {};
  const A = () => B().aio || {};
  const pre = () => B().prefix || ".";
  const cmds = () => (A().commands || []);
  const items = [];          // hanya yang lokal: memuat, galat, petunjuk, atau hasil yang gagal dibagikan
  const cache = new Map();   // id pesan -> elemen
  let seq = 0, last = 0;
  const FALL = { cmd: ["dl"], mark: "AIO", name: "Downloader", hue: 270, hint: "" };
  const byWord = w => cmds().find(c => c.cmd.includes(w));
  /* hanya tautan proxy bertanda tangan milik situs sendiri yang boleh dipakai sebagai media/tautan (sama dengan pxOk di firestore.txt) */
  const PX = /^\/api\/aio\/media\?u=[A-Za-z0-9_-]+&k=([vail])&s=[A-Za-z0-9_-]+$/;
  const okPx = (u, kinds) => { const m = PX.exec(u || ""); return !!m && (!kinds || kinds.includes(m[1])) };
  const apiOf = c => (c && c.api) || "/api/aio";
  const reqUrl = (c, url, q) => apiOf(c) + "?" + (url ? "url=" + encodeURIComponent(url) : "q=" + encodeURIComponent(q));
  const URL_RE = /https?:\/\/[^\s<>"']+/i;
  const hm = d => d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }).replace(":", ".");
  const markEl = (c, big) => h("span", { class: "bm-mark" + (big ? " big" : ""), style: `--h:${c.hue || 270}` }, c.mark || (c.name || "?").slice(0, 2).toUpperCase());

  /* ---------- masuk dari kolom ketik ---------- */
  function run(text) {
    if (B().enabled === false || A().enabled === false) return false;
    const p = pre(); if (!text.startsWith(p)) return false;
    const [w0, ...rest] = text.slice(p.length).trim().split(/\s+/);
    const w = (w0 || "").toLowerCase(), arg = rest.join(" ");
    if (w === "menu" || w === "help" || w === "start") {
      if (cool()) return true;
      say(text); share({ aio: { k: "menu", cmd: "menu" }, text: "menu" }, () => push({ kind: "menu", c: FALL }));
      return true;
    }
    if (w === "khodam" || w === "cekkhodam") {
      const target = arg.trim() || me() || "Kamu";
      const r = checkKhodam(target);
      if (r) {
        say(`🔮 Cek Khodam ${r.target}: ${r.khodam} [${r.rarity.label} · Elemen ${r.elem} · Aura ${r.power}] — "${r.desc}"`);
      }
      return true;
    }
    const c = byWord(w); if (!c) return false;
    const m = URL_RE.exec(arg);
    const q = !m && c.search ? arg.trim().slice(0, 120) : "";
    if (!m && !q) {
      push({ kind: "hint", c, text: c.search ? "Tempel link atau ketik kata kunci setelah perintah, contoh:" : "Tempel linknya setelah perintah, contoh:", ex: p + c.cmd[0] + (c.search ? " kata kunci  atau  https://tiktok.com/..." : " https://...") });
      return true;
    }
    if (cool()) return true;
    say(text);
    const it = push({ kind: "job", c, url: m ? m[0].replace(/[),.;]+$/, "") : "", q, status: "load" });
    fetchJob(it); return true;
  }
  function cool() {
    const now = Date.now(), wait = 5000 - (now - last);
    if (wait > 0) { toast("Tunggu " + Math.ceil(wait / 1000) + " detik lagi"); return true }
    last = now; return false;
  }
  function push(o) {
    const it = { id: "bot-" + (++seq), d: new Date(), by: me(), ...o }; items.push(it);
    if (items.length > 20) items.shift();
    change(); return it;
  }
  const drop = it => { const i = items.indexOf(it); if (i >= 0) items.splice(i, 1); change() };

  /* kirim sebagai pesan bot ke grup; kalau ditolak (rules lama), jatuh ke tampilan lokal */
  async function share(msg, local) {
    try { await post(msg) } catch (e) {
      console.warn("Bot tidak bisa membagikan balasan (publish firestore.txt terbaru):", e && e.message);
      toast("Rules belum diperbarui: balasan bot hanya terlihat olehmu"); local();
    }
  }
  /* balasan teks .amfind (daftar preset Alight Motion) */
  function amText(r, q) {
    const L = "─────────────────", it = r.items || [];
    const head = q && !r.video ? ["Query  : " + q] : ["Video  : " + (r.video || "-"), ...(r.author ? ["Author : @" + String(r.author).replace(/^@/, "")] : [])];
    const out = ["[ AM PRESET FOUND ]", L, ...head, "Preset : " + it.length + " tersedia", L, ""];
    it.forEach((x, i) => {
      const tag = x.tag ? x.tag.toUpperCase() : x.size;
      out.push((i + 1) + ". " + (tag ? "[" + tag + "] " : "") + (x.title || "Preset"));
      if (x.link) out.push("   " + x.link);
      if (x.size && x.tag) out.push("   Size: " + x.size);
      if (x.ratio) out.push("   Ratio: " + x.ratio);
      if (x.by) out.push("   By: @" + x.by);
      out.push("");
    });
    return out.join("\n").trimEnd();
  }
  async function getRes(c, url, q) {
    const r = await fetch(reqUrl(c, url, q), { cache: "no-store" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.ok) throw new Error(d.error || "Gagal mengambil media (HTTP " + r.status + ")");
    if (d.type === "am") d.text = amText(d, q);
    return d;
  }
  async function fetchJob(it) {
    it.status = "load"; it.node = null; change();
    try { it.res = await getRes(it.c, it.url, it.q); it.status = "ok"; it.node = null }
    catch (e) { it.err = e.message || "Gagal mengambil media"; it.status = "err"; it.node = null; change(); return }
    const doc = toDoc(it.res, it.c.cmd[0], it.url, it.q);
    try { await post({ aio: doc, text: (it.res.title || it.q || it.c.name).slice(0, 200) }); drop(it) }
    catch (e) { console.warn("Bot tidak bisa membagikan hasil:", e && e.message); toast("Rules belum diperbarui: hasil hanya terlihat olehmu"); change() }
  }

  /* Link CDN dari penyedia kedaluwarsa (jam-hari). Kalau media gagal dimuat, ambil ulang dari link/kata kunci asal, sekali saja per kartu,
     lalu ganti kartunya di tempat. Hasil segar hanya disimpan di perangkat ini (tidak menulis ulang pesan di Firestore). */
  function renew(ctx) {
    if (!ctx.src && !ctx.q) return Promise.resolve(null);
    if (ctx.renewP) return ctx.renewP;
    ctx.renewP = getRes(ctx.c, ctx.src, ctx.q).then(d => { ctx.res = d; ctx.fresh = true; return d }, () => null);
    return ctx.renewP;
  }
  /* dipanggil dari onerror gambar/video; mengganti kartu lama dengan kartu baru */
  function onBroken(ctx, getEl) {
    if (ctx.dead || ctx.renewP) return;
    renew(ctx).then(d => {
      const old = getEl(); ctx.dead = true;
      if (!d) { if (old && old.querySelector && !old.querySelector(".bwarn")) { const b = old.querySelector(".bbub"); if (b) b.insertBefore(h("p", { class: "bwarn" }, "Media tidak bisa dimuat (link sudah kedaluwarsa). Kirim ulang perintahnya."), b.querySelector(".bft")) } return }
      const nx = jobCard({ ...ctx, node: null, res: d, status: "ok", dead: false });
      if (ctx.m) cache.set(ctx.m.id, nx);
      ctx.node = nx; if (ctx.itemRef) ctx.itemRef.node = nx;
      if (old && old.replaceWith) old.replaceWith(nx);
    });
  }

  /* ---------- bentuk simpanan <-> bentuk tampil ---------- */
  const clean1 = (v, n) => String(v || "").replace(/[\t\r\n]+/g, " ").replace(/https?:\/\/\S*/gi, "").replace(/\/{2,}/g, "/").trim().slice(0, n);
  function toDoc(r, cmd, src, q) {
    if (r.type === "am") {
      let t = r.text || "", its = (r.items || []).slice();
      while (t.length > 5900 && its.length > 1) { its.pop(); t = amText({ ...r, items: its }, q) }
      const d = { k: "am", cmd: String(cmd).slice(0, 12), txt: t.slice(0, 6000), title: "Preset Alight Motion" };
      if (src && src.length <= 600) d.src = src;
      if (q) d.q = String(q).slice(0, 120);
      return d;
    }
    const d = { k: r.type === "video" ? "video" : r.type === "images" ? "images" : r.type === "list" ? "find" : "audio", cmd: String(cmd).slice(0, 12) };
    if (r.title) d.title = r.title.slice(0, 200);
    if (r.author) d.author = r.author.slice(0, 80);
    if (src && src.length <= 600) d.src = src;           /* untuk menyegarkan link yang kedaluwarsa */
    if (q) d.q = String(q).slice(0, 120);
    if (r.thumb && r.thumb.length < 2900) d.thumb = r.thumb;
    if (r.videos && r.videos[0] && r.videos[0].url.length < 2900) d.vid = r.videos[0].url;
    if (r.audios && r.audios[0] && r.audios[0].url.length < 2900) d.aud = r.audios[0].url;
    if (r.images && r.images.length) { let s = [], n = 0; for (const i of r.images) { n += i.url.length + 1; if (n > 38000) break; s.push(i.url) } d.imgs = s.join("\n") }
    if (r.type === "list") {
      const rows = []; let n = 0;
      for (const x of (r.items || [])) {
        const f = [clean1(x.title, 120), clean1(x.sub, 120), okPx(x.thumb, "i") ? x.thumb : "", okPx(x.aud, "a") ? x.aud : "", okPx(x.vid, "v") ? x.vid : "", okPx(x.link, "l") ? x.link : ""];
        const line = f.join("\t"); n += line.length + 1; if (n > 55000 || !f[0]) break; rows.push(line);
      }
      d.rows = rows.join("\n"); d.title = clean1(r.title, 200) || q || "Hasil";
    }
    return d;
  }
  function fromDoc(a) {
    if (a.k === "am") return { type: "am", text: String(a.txt || "").slice(0, 6000), title: a.title || "", author: "", thumb: "", videos: [], audios: [], images: [], items: [] };
    const out = { type: a.k === "find" ? "list" : a.k, title: a.title || "", author: a.author || "", thumb: okPx(a.thumb, "i") ? a.thumb : "",
      videos: okPx(a.vid, "v") ? [{ url: a.vid, label: "" }] : [], audios: okPx(a.aud, "a") ? [{ url: a.aud, label: "" }] : [],
      images: a.imgs ? String(a.imgs).split("\n").filter(u => okPx(u, "i")).map(url => ({ url })) : [], items: [] };
    if (a.k === "find") out.items = String(a.rows || "").split("\n").filter(Boolean).slice(0, 10).map(l => { const [title, sub, thumb, aud, vid, link] = l.split("\t"); return { title: title || "", sub: sub || "", thumb: okPx(thumb, "i") ? thumb : "", aud: okPx(aud, "a") ? aud : "", vid: okPx(vid, "v") ? vid : "", link: okPx(link, "l") ? link : "" } });
    return out;
  }

  /* ---------- saran saat mengetik "." ---------- */
  function suggest(v) {
    const p = pre(); if (!v.startsWith(p) || /\s/.test(v)) return [];
    const q = v.slice(p.length).toLowerCase();
    if (q && ["menu", "help", "start", "khodam", "cekkhodam", ...cmds().flatMap(c => c.cmd)].includes(q)) return []; /* perintah sudah lengkap: Enter langsung mengirim */
    const all = [
      { cmd: ["menu"], mark: "?", name: "Daftar perintah", hue: 280, hint: "Lihat semua menu" },
      { cmd: ["khodam", "cekkhodam"], mark: "KH", name: "Cek Khodam", hue: 38, hint: "Cek khodam pendamping dari nama" },
      ...cmds(),
    ];
    return all.map(c => ({ c, w: c.cmd.find(x => x.startsWith(q)) })).filter(x => x.w).slice(0, 6)
      .map(({ c, w }) => ({ word: w, el: h("span", { class: "bsg" }, markEl(c), h("b", {}, p + w), h("em", {}, c.name)) }));
  }

  /* ---------- simpan (lewat proxy satu asal: unduhan langsung, tanpa CORS) ---------- */
  const extOf = (kind, u) => kind === "video" ? "mp4" : kind === "audio" ? "mp3" : "jpg";
  const dlHref = (u, name) => u + (u.includes("?") ? "&" : "?") + "dl=" + encodeURIComponent(name);
  function saveFile(u, name) { const a = h("a", { href: dlHref(u, name), download: name, rel: "noopener" }); document.body.append(a); a.click(); a.remove() }
  const nm = (id, cmd, kind, i) => `alya-${cmd}-${String(id).replace(/\W/g, "").slice(-6)}${i != null ? "-" + (i + 1) : ""}.${extOf(kind)}`;

  /* Unduh: cek dulu link masih hidup (HEAD ke proxy). Kalau kedaluwarsa, ambil ulang dari link asal sekali, lalu unduh yang baru. */
  const alive = async u => { try { return (await fetch(u, { method: "HEAD", cache: "no-store" })).ok } catch { return true } };
  async function download(ctx, get, name) {
    let u = get(ctx.res);
    if (!u || !(await alive(u))) {
      const d = await renew(ctx), nu = d && get(d);
      if (!nu) return toast("Link sudah kedaluwarsa. Kirim ulang perintahnya.");
      u = nu;
    }
    saveFile(u, name); toast("Mengunduh…");
  }

  /* ---------- kartu (balon masuk ala WhatsApp, avatar bot di kiri) ---------- */
  function shell(ctx, kind, inner, opt = {}) {
    const c = ctx.c;
    const quote = ctx.by ? h("div", { class: "bq" }, h("b", {}, ctx.by), h("span", {}, opt.quote || "")) : null;
    const del1 = ctx.m && canDel(ctx.m) ? h("button", { type: "button", class: "bdel", "aria-label": "Hapus balasan bot", onclick: () => del(ctx.m) }, ico("trash", 14, 2)) : null;
    return h("div", { class: "bcmd " + kind + (ctx.local ? " local" : "") },
      h("img", { class: "bav", src: B().icon || "/icons/icon-192.png", alt: "", width: 34, height: 34 }),
      h("div", { class: "bbub" },
        h("div", { class: "bn" }, h("b", {}, B().name || "Bot"), h("i", {}, "BOT"), opt.chip === false ? null : h("span", { class: "bchip", style: `--h:${c.hue || 270}` }, c.name)),
        quote, inner,
        h("div", { class: "bft" }, ctx.local ? h("span", { class: "blocal" }, ico("eye", 12, 2.2), "Hanya kamu") : null, del1, h("time", {}, hm(ctx.d)))));
  }
  const acts = list => h("div", { class: "bqa" }, list);
  const qa = (label, icon, fn, dis) => h("button", { type: "button", class: "bq-b", onclick: fn, disabled: dis }, icon ? ico(icon, 15, 2.2) : null, label);

  function menuCard(ctx) {
    const p = pre(), th = B().menuThumb;
    const hero = h("div", { class: "bm-hero" + (th ? " has" : ""), style: th ? `background-image:linear-gradient(transparent 30%,rgba(20,10,30,.74)),url("${String(th).replace(/["\\()\s]/g, encodeURIComponent)}")` : "" },
      h("img", { src: B().icon || "/icons/icon-192.png", alt: "", width: 44, height: 44 }), h("div", {}, h("b", {}, B().name || "Bot"), h("span", {}, "Unduh video, foto, atau audio")));
    const rows = cmds().map(c => h("li", {}, h("button", { type: "button", onclick: () => fill(p + c.cmd[0] + " ") }, markEl(c),
      h("span", { class: "bm-c" }, h("b", {}, p + c.cmd[0], h("i", {}, c.cmd[0] === "dl" ? " link apa saja" : c.search ? " link / kata kunci" : " link")), h("small", {}, c.hint), c.cmd.length > 1 ? h("code", {}, c.cmd.slice(1).map(x => p + x).join("  ")) : null))));
    return shell(ctx, "bmenu", [hero, h("ol", { class: "bm-list" }, rows), h("p", { class: "bm-how" }, h("b", {}, "Cara pakai"), " ketuk perintah, tempel link, kirim. Bot membalas tombol unduh untuk video, foto, atau audio.")], { quote: p + "menu", chip: false });
  }

  function hintCard(ctx) {
    return shell(ctx, "bhint", [h("p", { class: "bx" }, ctx.text), h("button", { type: "button", class: "bcode", onclick: () => fill(pre() + ctx.c.cmd[0] + " ") }, ctx.ex)], { quote: pre() + ctx.c.cmd[0] });
  }

  /* satu-satunya pemutar audio pratinjau: memutar yang baru menghentikan yang lama */
  let au = null, auBtn = null;
  function playAudio(ctx, url, btn) {
    if (au && auBtn === btn) { if (au.paused) au.play().catch(() => {}); else au.pause(); return }
    if (au) { au.pause(); if (auBtn) auBtn.classList.remove("on") }
    au = new Audio(url); auBtn = btn; btn.classList.add("on");
    au.addEventListener("play", () => btn.classList.add("on")); au.addEventListener("pause", () => btn.classList.remove("on")); au.addEventListener("ended", () => btn.classList.remove("on"));
    au.addEventListener("error", () => { btn.classList.remove("on"); toast("Audio tidak bisa diputar"); onBroken(ctx, () => ctx.node || btn.closest(".bcmd")) });
    au.play().catch(() => {});
  }

  function listCard(ctx) {
    const r = ctx.res, self = () => ctx.node || cur;
    let cur = null;
    const rows = r.items.map((x, i) => {
      const act = [];
      if (x.aud) { const b = h("button", { type: "button", class: "bfb", "aria-label": "Putar cuplikan" }, ico("play", 16, 2.2)); b.onclick = () => playAudio(ctx, x.aud, b); act.push(b) }
      if (x.aud) act.push(h("button", { type: "button", class: "bfb", "aria-label": "Simpan audio", onclick: () => { saveFile(x.aud, nm(ctx.id, ctx.c.cmd[0], "audio", r.items.length > 1 ? i : null)); toast("Menyimpan audio") } }, ico("download", 16, 2.2)));
      if (x.link) act.push(h("a", { class: "bfb txt", href: x.link, target: "_blank", rel: "noopener noreferrer", "aria-label": "Buka tautan" }, "Buka"));
      const th = x.thumb ? h("img", { class: "bfth", src: x.thumb, alt: "", loading: "lazy", width: 46, height: 46, onerror: () => onBroken(ctx, self) }) : h("span", { class: "bfth ph" }, String(i + 1));
      return h("li", { class: "bfi" }, th, h("span", { class: "bfc" }, h("b", {}, x.title), x.sub ? h("small", {}, x.sub) : null), act.length ? h("span", { class: "bfa" }, act) : null);
    });
    cur = shell(ctx, "ok bfind", [h("ol", { class: "bfl" }, rows)], { quote: ctx.q || ctx.src || r.items.length + " hasil" });
    return cur;
  }

  /* balasan teks preset: tautan http(s) dibuat bisa diketuk (hanya http/https) */
  function amCard(ctx) {
    const t = ctx.res.text || "", parts = t.split(/(https?:\/\/[^\s<>"']+)/g);
    const body = h("pre", { class: "bam" }, parts.map((x, i) => i % 2 ? h("a", { href: x, target: "_blank", rel: "noopener noreferrer nofollow" }, x) : x));
    const copy = qa("Salin semua", null, async () => { try { await navigator.clipboard.writeText(t); toast("Tersalin") } catch { toast("Tidak bisa menyalin") } });
    return shell(ctx, "ok bamc", [body, acts([copy])], { quote: ctx.q || ctx.src || "preset", chip: true });
  }

  function jobCard(ctx) {
    const c = ctx.c, r = ctx.res;
    if (ctx.status === "load") return shell(ctx, "bload", [h("div", { class: "bsk" }, h("i"), h("i"), h("i")), h("p", { class: "bsub" }, ctx.q ? "Mencari…" : "Mengambil media…")], { quote: ctx.url || ctx.q });
    if (ctx.status === "err") return shell(ctx, "err", [h("p", { class: "bx" }, ctx.err), acts([qa("Coba lagi", null, () => fetchJob(ctx))])], { quote: ctx.url || ctx.q });
    if (r.type === "list") return listCard(ctx);
    if (r.type === "am") return amCard(ctx);

    let card = null; const self = () => ctx.node || card;
    const broken = () => onBroken(ctx, self);
    const meta = h("div", { class: "bmeta" }, r.author ? h("span", { class: "bau" }, "@" + r.author.replace(/^@/, "")) : null, r.title ? h("span", { class: "bt" }, r.title) : null);
    /* tidak ada pemutar / galeri: hanya sampul kecil (kalau ada) + tombol unduh */
    const media = r.thumb ? h("div", { class: "bvid flat" }, h("img", { src: r.thumb, alt: "", loading: "lazy", onerror: broken })) : null;
    const list = [];
    const v = r.videos[0], n = r.images.length;
    if (v) list.push(qa("Unduh video" + (v.label ? " " + v.label : ""), "download", () => download(ctx, x => x.videos[0] && x.videos[0].url, nm(ctx.id, c.cmd[0], "video"))));
    if (n) {
      list.push(qa(n > 1 ? "Unduh semua (" + n + " foto)" : "Unduh foto", "download", async e => {
        const b = e.currentTarget; if (b.disabled) return; b.disabled = true; toast("Mengunduh " + n + " foto");
        for (let i = 0; i < n; i++) { await download(ctx, x => x.images[i] && x.images[i].url, nm(ctx.id, c.cmd[0], "image", n > 1 ? i : null)); if (i < n - 1) await new Promise(z => setTimeout(z, 450)) }
        b.disabled = false;
      }));
      if (n > 1) r.images.slice(0, 20).forEach((_, i) => list.push(h("button", { type: "button", class: "bq-b", "aria-label": "Unduh foto " + (i + 1), onclick: () => download(ctx, x => x.images[i] && x.images[i].url, nm(ctx.id, c.cmd[0], "image", i)) }, "Foto " + (i + 1))));
    }
    if (r.audios[0]) list.push(qa("Unduh audio", "download", () => download(ctx, x => x.audios[0] && x.audios[0].url, nm(ctx.id, c.cmd[0], "audio"))));
    const q2 = r.type === "images" ? n + " foto" : r.type === "video" ? "video" : "audio";
    card = shell(ctx, "ok", [media, meta, list.length ? acts(list) : null], { quote: ctx.fresh ? q2 + " · diperbarui" : q2 });
    return card;
  }

  /* pesan bot dari Firestore (dilihat semua orang) */
  function msgEl(m, d) {
    let e = cache.get(m.id); if (e) return e;
    const a = m.aio || {}, c = byWord(a.cmd) || FALL, ctx = { id: m.id, m, d, c, by: nameOf(m.uid), src: a.src || "", q: a.q || "" };
    e = a.k === "menu" ? menuCard(ctx) : jobCard({ ...ctx, status: "ok", res: fromDoc(a) });
    ctx.node = e;
    cache.set(m.id, e); if (cache.size > 80) cache.delete(cache.keys().next().value);
    return e;
  }
  /* kartu lokal (memuat / galat / petunjuk) */
  function el(it) {
    if (!it.node) { const ctx = { ...it, local: it.status !== "load", src: it.url || "", itemRef: it }; it.node = it.kind === "menu" ? menuCard(ctx) : it.kind === "hint" ? hintCard(ctx) : jobCard(ctx); ctx.node = it.node }
    return it.node;
  }
  return { run, suggest, items, el, msgEl };
}
