/* Logika Alya Community (Firebase + DOM). Dipanggil sekali dari components/Chat.js setelah markup tampil. */
import firebase from "firebase/compat/app";
import "firebase/compat/auth";
import "firebase/compat/firestore";
import "firebase/compat/app-check";
import SETTING from "./setting";
import { createShowcase } from "../profile-showcase/showcase.js";
import { createProfilePage } from "../profile-page/profile-page.js";
import { levelInfo as levelInfoOf } from "./level-board.mjs";
import { createKomik } from "../komik/js/komik.js";
import { createDracin } from "../dracin/dracin.js";
import { createVoice } from "../voice/voice.js";
import { createMusic } from "../music/music.js";
import { createFragments } from "../fragments/fragments.js";
import { createGacha } from "../gacha/gacha.js";
import { createGames } from "../games/games.js";
import { createDonation } from "../donation/donation.js";
import { createAnime } from "./anime";
import { createAnimeSocial } from "./anime-social";
import { createBotCmd } from "./bot-cmd.mjs";
import { AI_ID, AI_NAME, AI_ROLE, AI_TAGS, hasAlyaTag, stripAlyaTag } from "./alya-community.mjs";
import { IMG_FX, imgFx, fxOpacity } from "../profile-fx/registry.mjs";
import { CUSTOM_ID_RE, customEntry, newCustomId, clampScale, SCALE_MIN, SCALE_MAX } from "../fragments/model.mjs";

let started = false;
export default function start() {
  if (started) return;
  started = true;
  /* ---------- util ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const h = (t, a = {}, ...k) => {
    const e = document.createElement(t);
    for (const [x, v] of Object.entries(a)) {
      if (v === false || v == null) continue;
      if (x === "class") e.className = v;
      else if (x.startsWith("on")) e[x] = v;
      else if (x === "style") e.style.cssText = v;
      else e.setAttribute(x, v === true ? "" : v);
    }
    k.flat(9).forEach(c => { if (c != null && c !== false) e.append(c) });
    return e;
  };
  const IC = {
    sparkles: '<path d="m12 3 1.7 6.3L20 11l-6.3 1.7L12 19l-1.7-6.3L4 11l6.3-1.7zM19 18v4M17 20h4"/>',
    reply: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v3"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/>',
    pin: '<path d="M9 4h6l-1 6 3 3v2H7v-2l3-3z"/><path d="M12 15v6"/>',
    megaphone: '<path d="M3 10.5v3a1 1 0 0 0 1 1h3l8.5 4.5v-14L7 9.5H4a1 1 0 0 0-1 1z"/><path d="M19 9a4.5 4.5 0 0 1 0 6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
    bell: '<path d="M6 9a6 6 0 1 1 12 0c0 6 2 7.5 2 7.5H4S6 15 6 9zM10 20a2 2 0 0 0 4 0"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="4"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 9"/>',
    face: '<circle cx="12" cy="12" r="9"/><path d="M8 14c1 2 7 2 8 0M9 9.5h.01M15 9.5h.01"/>',
    userplus: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5 6.5-5s5.7 1.5 6.5 5M19 8v6M16 11h6"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
    bubble: '<path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1.2-4.3A8 8 0 1 1 21 12z"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H4v1.5A3.5 3.5 0 0 0 7.5 11M16 6h4v1.5a3.5 3.5 0 0 1-3.5 3.5M12 13v4M8.5 20h7M10 17h4"/>',
    download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    play: '<path d="M8 5.5v13l11-6.5z"/>',
    'thumb-up': '<path d="M7 10v11H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3z"/><path d="M7 10l5-7a2 2 0 0 1 3 2v4h5a2 2 0 0 1 2 2l-1 8a2 2 0 0 1-2 2H7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    book: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
    film: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4-2.5z"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21.2l7.7-7.7 1.1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    send: '<path d="M21 3 10 14M21 3l-7 18-4-8-8-4z"/>',
  };
  const ico = (n, s = 18, w = 2) => {
    const t = document.createElement("template");
    t.innerHTML = `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
    return t.content.firstChild;
  };
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- fatal errors ---------- */
  function fatal(t) {
    if ($(".fatal")) return;
    $("#boot")?.remove();
    const hint = /permission|insufficient/i.test(t) ? " Biasanya rules Firestore belum dipublish atau database Firestore belum dibuat." : "";
    const d = h("div", { class: "fatal" }, h("div", { class: "lc lq" }, h("h1", {}, "Ups, ada masalah"), h("p", { class: "sub" }, t + hint), h("button", { class: "btn pri", onclick: () => location.reload() }, "Muat ulang")));
    document.body.append(d);
  }
  const appUp = () => !$("#app").hidden;
  addEventListener("error", e => { if (!appUp()) fatal(e.message || "Terjadi kesalahan") });
  addEventListener("unhandledrejection", e => { if (!appUp()) fatal((e.reason && e.reason.message) || String(e.reason)) });
  const C = SETTING, BAN = C.banners, FONTS = C.fonts, DEF = C.defaultRoles, ICONS = C.roleIcons || {}, RESERVED = C.reservedUsernames || [], FR = C.frames || [], FX = (C.frameFx || []).map(x => x[0]);
  if (!C.firebase.apiKey || !C.firebase.projectId) throw new Error("Konfigurasi Firebase kosong: isi NEXT_PUBLIC_FIREBASE_* di .env.local atau env Vercel (lihat .env.example)");
  if (!firebase.apps.length) firebase.initializeApp(C.firebase);
  /* App Check (reCAPTCHA v3): token dilampirkan otomatis ke Firestore/Auth. Aktif kalau NEXT_PUBLIC_APPCHECK_SITE_KEY diisi (lihat SECURITY.md).
     Di mode dev, SDK mencetak debug token di console; daftarkan di Firebase Console > App Check > Apps > Manage debug tokens. */
  if (C.appCheckKey) {
    if (process.env.NODE_ENV !== "production") self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    try { firebase.appCheck().activate(C.appCheckKey, true) } catch (e) { console.warn("App Check gagal aktif", e) }
    /* Semua fetch same-origin ke /api/* membawa token App Check; server (lib/server/guard.mjs) memverifikasinya. */
    if (!window.__acFetch) {
      window.__acFetch = true; const f0 = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        try {
          const u = new URL(typeof input === "string" ? input : input.url, location.href);
          if (u.origin === location.origin && u.pathname.startsWith("/api/")) {
            const t = (await firebase.appCheck().getToken()).token;
            const hd = new Headers((init && init.headers) || (typeof input !== "string" ? input.headers : undefined)); hd.set("X-Firebase-AppCheck", t);
            init = { ...(init || {}), headers: hd };
          }
        } catch (_) {}
        return f0(input, init);
      };
    }
  }
  const auth = firebase.auth(), db = firebase.firestore(), ts = firebase.firestore.FieldValue.serverTimestamp;
  let botCmd = null;
  const S = { uid: null, claims: {}, stories: [], sBy: {}, users: {}, roles: {}, mine: {}, stats: {}, cfg: {}, bans: {}, msgs: [], pins: [], pi: 0, reply: null, unread: 0, ready: false, stick: true, live: null, ver: 0 };
  /* Komentar, like, progres, dan leaderboard nonton memakai tampilan orang yang sama dengan chat (avatar, border, nametag, role, level).
     Semua dibungkus fungsi supaya aman dari urutan deklarasi di file ini. */
  const socialContext = {h, db, fv:firebase.firestore.FieldValue, state:()=>S, users:()=>S.users, ts, tzOffset:C.tzOffset,
    avatar:(...a)=>avatar(...a), badge:(...a)=>badge(...a), displayTag:(...a)=>displayTag(...a), levelBadge:(...a)=>levelBadge(...a), unEl:(...a)=>unEl(...a), iconsEl:(...a)=>iconsEl(...a),
    plateCls:u=>plateCls(u), plateStyle:u=>plateStyle(u), plateHost:u=>plateHost(u), plateEl:u=>plateEl(u),
    rich:t=>rich(t), profile:id=>profile(id), toast, ask:(...a)=>ask(...a), sheet, canDelete:()=>can("delete"), surl:u=>surl(u),
    onWatchSecond:()=>fragments.watchSecond(), fragTopSync:()=>fragments.backfillTop(),
    levelInfo:uid=>levelInfoOf({ level:userLevel(uid), override:Number.isInteger(S.users[uid]?.levelOverride), msgs:S.stats[uid]?.all || 0, div:C.levelDiv })};
  const animeSocial = createAnimeSocial(socialContext);
  const dracinSocial = createAnimeSocial({...socialContext, episodeCollection:"dracinEps", progressCollection:"dracinProgress"});
  const komik = createKomik({h, state:()=>S, toast, favButton:(...a)=>showcase.favButton(...a), onChapterDone:()=>fragments.chapterDone()});
  const voice = createVoice({h, state:()=>S, toast, avatar:(...a)=>avatar(...a), isFounder:()=>isF(), openVoice:()=>waPage("calls")});
  const dracin = createDracin({h, state:()=>S, social:dracinSocial, toast, sheet, favButton:(...a)=>showcase.favButton(...a)});
  const music = createMusic({h, db, ts, state:()=>S, toast, sheet});
  const games = createGames({h, db, ts, state:()=>S, toast, sendChat:o=>send(o)});
  const donation = createDonation({h, db, ts, auth, state:()=>S, toast, isFounder:()=>isF()});
  const anime = createAnime({h, db, fv:firebase.firestore.FieldValue, ts, tzOffset:C.tzOffset, state:()=>S, sheet, closeSheet, toast, social:animeSocial, send:o=>send(o), gachaBanner:()=>gacha.banner(), openChat:()=>{
    waPage("chat"); waInsideChat=true; waInbox.hidden=true;
    $("#app").classList.remove("wa-inbox-open"); $("#app").classList.add("wa-chat-focused"); waBack.hidden=false; toBottom(true);
  },
  /* beranda Stream bergaya referensi: kepala sapaan, pintasan, dan pratinjau Chat Global (folder stream-home/) */
  home:{
    user:()=>{ const u=S.users[S.uid]||{}; return { uid:S.uid, name:u.name||"Kamu", verified:!!(u.role && u.role!=="member") } },
    avatar:(uid,name,sz)=>avatar(uid,name,sz,false,true),
    tag:(uid,name)=>{ const u=S.users[uid]||{}; return displayTag(u.name||name||"Anggota",{...u,uid}) },
    profile:()=>waPage("profile"), people:()=>waPage("community"), inbox:()=>waPage("chat"), info:()=>infoOpen(), infoUnread:()=>infoUnread(),
    openChat:()=>{ waPage("chat"); waInsideChat=true; waInbox.hidden=true; $("#app").classList.remove("wa-inbox-open"); $("#app").classList.add("wa-chat-focused"); waBack.hidden=false; toBottom(true) },
    lastChat:()=>{
      for(let i=S.msgs.length-1;i>=0;i--){
        const m=S.msgs[i]; if(!m||m.deleted||m.type==="bot") continue;
        const t=m.type==="sticker"?"Stiker":m.type==="img"?"Foto":m.type==="video"?"Video":(m.text||""); if(!String(t).trim()) continue;
        const u=S.users[m.uid]||{};
        return { uid:m.uid, name:u.name||m.name||"Anggota", text:String(t).replace(/\s+/g," ").trim().slice(0,120), verified:!!(u.role && u.role!=="member") };
      }
      return null;
    }
  }});
  /* favorit profil (maks. 5: anime, donghua, dracin, komik, lainnya; yang pertama jadi banner besar) */
  const showcase = createShowcase({h, db, ts, state:()=>S, toast, imgFor:(...a)=>imgFor(...a),
    openAnime:id=>{ closeSheet(); anime.open(id); }, goTab:k=>{ closeSheet(); waPage(k); }});
  /* fragment + shop + profil stream (terpisah dari profil publik). Harga diatur founder di Panel Founder -> Shop. */
  const fragments = createFragments({h, db, ts, state:()=>S, users:()=>S.users, toast, sheet, closeSheet:()=>closeSheet(), ask:(...a)=>ask(...a),
    frames:FR, fx:IMG_FX, get plates(){ return PLATES }, isFounder:()=>isF(),
    plateOn:id=>((S.users[S.uid]||{}).nameplate||"")===id, setPlate:id=>setPlate(id),
    avatarFramed:(uid, name, sz, frame)=>withFrame(avatarBase(uid, name, sz, false), sz, frame, []),
    fxOverlay:u=>fxOverlay(u),
    tag:uid=>{ const u = S.users[uid] || {}; return displayTag(u.name || "Anggota", { ...u, uid }); }});
  /* gacha kartu anime (event tahun baru): banner di Stream setelah banner Fragment. Kartu ditambah founder di Panel Founder -> Kartu. */
  const gacha = createGacha({h, db, ts, fv:firebase.firestore.FieldValue, state:()=>S, toast, sheet, closeSheet:()=>closeSheet(), ask:(...a)=>ask(...a), fragments,
    isFounder:()=>isF(), surl:u=>surl(u), pickImage:f=>cardImage(f), openAdmin:()=>panel("g")});
  /* halaman Profil (tab bawah, ikon orang): kartu profil, upload foto + banner, pintasan menu. Semua fungsi dipanggil malas karena didefinisikan di bawah. */
  const profilePage = createProfilePage({h, state:()=>S,
    avatar:(...a)=>avatar(...a), displayTag:(...a)=>displayTag(...a), unEl:(...a)=>unEl(...a), badge:(...a)=>badge(...a), levelBadge:(...a)=>levelBadge(...a),
    surl:u=>surl(u), fmt:n=>fmt(n), fxOverlay:u=>fxOverlay(u),
    email:()=>(auth.currentUser && auth.currentUser.email) || "",
    rank:uid=>lbRank("all").findIndex(x=>x.id===uid),
    gradient:()=>BAN[S.cfg.banner || 0], hasFrames:()=>FR.length > 0,
    uploadPhoto:()=>uploadPhoto(), uploadBanner:()=>uploadBanner(),
    removeBanner:()=>myUpd({ banner: firebase.firestore.FieldValue.delete() }).then(()=>toast("Banner dihapus")).catch(x=>toast("Gagal: " + x.message)),
    openProfile:()=>profile(S.uid), openSettings:i=>settings(i), goTab:k=>waPage(k),
    openStream:()=>fragments.openProfile(S.uid, "profil"), openShop:()=>fragments.openProfile(S.uid, "shop"),
    balance:()=>fragments.balance(), subBalance:cb=>fragments.sub(cb), openInfo:()=>infoOpen(), logout:()=>logout()});
  const seen = new Set();
  let stSeen = {}; try { stSeen = JSON.parse(localStorage.getItem("stSeen") || "{}") || {} } catch {}
  const key = ip => ip.replace(/[.:]/g, "_");
  /* founder utama = config/community.founderUid atau custom claim founder:true; founder kedua = founderUids */
  const fIds = () => [S.cfg.founderUid, ...(Array.isArray(S.cfg.founderUids) ? S.cfg.founderUids : [])].filter(Boolean);
  const isF = () => !!S.uid && (S.claims?.founder === true || fIds().includes(S.uid));
  const getIp = async () => { try { const ip = (await (await fetch(C.ipLookup, { cache: "no-store" })).json()).ip; return typeof ip === "string" && /^[\da-f:.]{3,45}$/i.test(ip) ? ip : "" } catch { return "" } };
  /* IP disimpan terpisah di users/{uid}/private/info (hanya pemilik, founder, dan staf banip yang bisa baca) */
  const ipDoc = id => db.doc("users/" + id + "/private/info");

  /* ---------- theme, wallpaper ---------- */
  for (const [k, v] of Object.entries(C.theme)) document.documentElement.style.setProperty("--" + k, v);
  (function doodles() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240" fill="none" stroke="#000" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M40 56c-13-8-19-16-19-24a10 10 0 0 1 19-4 10 10 0 0 1 19 4c0 8-6 16-19 24z" transform="rotate(-14 40 40)"/>
  <path d="M156 16c2 10 6 14 16 18-10 4-14 8-16 18-2-10-6-14-16-18 10-4 14-8 16-18z"/>
  <path d="M170 156a12 12 0 0 1 2-23 16 16 0 0 1 30-3 13 13 0 0 1 8 26z"/>
  <circle cx="62" cy="150" r="4"/><circle cx="62" cy="136" r="7"/><circle cx="75" cy="146" r="7"/><circle cx="70" cy="161" r="7"/><circle cx="54" cy="161" r="7"/><circle cx="49" cy="146" r="7"/>
  <path d="M112 196a14 14 0 1 1 6 11l-9 3 2-8a14 14 0 0 1 1-6z" transform="translate(10 -6)"/>
  <path d="m205 52 3.5 7.5 8 1-6 5.5 1.7 8-7.2-4-7.2 4 1.7-8-6-5.5 8-1z"/>
  <path d="M104 92c4-6 10-6 14 0s10 6 14 0"/>
  <path d="M18 218h28M32 204v28" stroke-width="2"/>
  <circle cx="108" cy="30" r="2.4" fill="#000"/><circle cx="12" cy="110" r="2.4" fill="#000"/><circle cx="214" cy="204" r="2.4" fill="#000"/><circle cx="138" cy="150" r="2.4" fill="#000"/><circle cx="228" cy="96" r="2.4" fill="#000"/>
  </svg>`;
    document.documentElement.style.setProperty("--doodle-img", `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  })();
  /* Tema aplikasi gaya WhatsApp: "" = bawaan (pastel), "white" = putih polos, "black" = hitam polos */
  const THEMES = [["", "Bawaan"], ["white", "Putih polos"], ["black", "Hitam polos"]];
  const getTheme = () => { const t = localStorage.getItem("theme"); return t === "white" || t === "black" ? t : "" };
  function applyTheme() {
    const t = getTheme(), d = t === "black" || (t === "" && localStorage.getItem("dark") === "1");
    document.body.classList.toggle("dark", d);
    document.body.classList.toggle("theme-white", t === "white");
    document.body.classList.toggle("theme-black", t === "black");
    const tc = $('meta[name="theme-color"]'); if (tc) tc.content = t === "black" ? "#000000" : t === "white" ? "#ffffff" : d ? "#1f1431" : "#ffe0ee";
  }
  function themeRow() {
    const wrap = h("div", { class: "theme-pick", role: "radiogroup", "aria-label": "Tema aplikasi" });
    const draw = () => wrap.replaceChildren(...THEMES.map(([k, n]) => h("button", { type: "button", role: "radio", "aria-checked": String(getTheme() === k), class: "theme-opt t-" + (k || "def") + (getTheme() === k ? " on" : ""),
      onclick: () => { localStorage.setItem("theme", k); applyTheme(); draw() } }, h("span", { class: "theme-sw" }), h("b", {}, n))));
    draw(); return wrap;
  }
  applyTheme();
  const safeUiCss = raw => typeof raw === "string"
    ? raw.slice(0, 4000).replace(/<\/?style[^>]*>/gi, "").replace(/<\/?script[^>]*>/gi, "").replace(/@import[^;\n]*;?/gi, "").replace(/url\s*\([^)]*\)/gi, "none").replace(/expression\s*\([^)]*\)/gi, "none").replace(/javascript\s*:/gi, "").replace(/-moz-binding\s*:[^;\n]*/gi, "").replace(/behavior\s*:[^;\n]*/gi, "")
    : "";
  { const st = document.getElementById("ui-css"), uc = safeUiCss(localStorage.getItem("uiCss") || ""); if (!st && uc.trim()) { const e = document.createElement("style"); e.id = "ui-css"; e.textContent = uc; document.head.append(e) } }
  try { if (localStorage.getItem("dc") === null) localStorage.setItem("dc", "1") } catch {}
  try { if (localStorage.getItem("lite") === null) localStorage.setItem("lite", document.body.classList.contains("lite") ? "1" : "0") } catch {}

  /* ---------- liquid glass refraction (Chromium only, others keep plain blur) ---------- */
  const LITE = document.body.classList.contains("lite");
  /* semua dekorasi beranimasi (bubble efek, border, pita role, nickname, level) dijeda saat di luar layar */
  (() => {
    const list = document.getElementById("list"); if (!list || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("fx-off", !e.isIntersecting)), { rootMargin: "120px 0px" });
    const seen = new WeakSet(), add = n => { if (!seen.has(n)) { seen.add(n); io.observe(n) } };
    const SEL = ".bfx,.avw,.rb,.display-tag,.level-legendary", scan = r => { if (r.matches && r.matches(SEL)) add(r); if (r.querySelectorAll) r.querySelectorAll(SEL).forEach(add) };
    scan(list); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && scan(n)))).observe(list, { childList: true, subtree: true });
  })();
  const CAN_LENS = !LITE && /Chrome\//.test(navigator.userAgent) && !/CriOS|FxiOS|Firefox/.test(navigator.userAgent) && !matchMedia("(prefers-reduced-transparency: reduce)").matches;
  let lensN = 0;
  function lens(el, scale = 26, blur = 9) {
    if (!CAN_LENS || !el) return;
    const NS = "http://www.w3.org/2000/svg", id = "lg" + lensN++;
    const f = document.createElementNS(NS, "filter");
    f.setAttribute("id", id); f.setAttribute("color-interpolation-filters", "sRGB");
    f.setAttribute("x", "0"); f.setAttribute("y", "0"); f.setAttribute("width", "100%"); f.setAttribute("height", "100%");
    const img = document.createElementNS(NS, "feImage"); img.setAttribute("result", "map"); img.setAttribute("preserveAspectRatio", "none"); img.setAttribute("x", "0"); img.setAttribute("y", "0");
    const bl = document.createElementNS(NS, "feGaussianBlur"); bl.setAttribute("in", "SourceGraphic"); bl.setAttribute("stdDeviation", blur); bl.setAttribute("result", "base");
    const dm = document.createElementNS(NS, "feDisplacementMap");
    dm.setAttribute("in", "base"); dm.setAttribute("in2", "map"); dm.setAttribute("scale", scale); dm.setAttribute("xChannelSelector", "R"); dm.setAttribute("yChannelSelector", "B"); dm.setAttribute("result", "d");
    /* displaced layer sits on a plain blurred copy, so edge samples that fall outside never show crisp content */
    const mg = document.createElementNS(NS, "feMerge");
    for (const n of ["base", "d"]) { const m = document.createElementNS(NS, "feMergeNode"); m.setAttribute("in", n); mg.append(m) }
    f.append(bl, img, dm, mg); $("#defs defs").append(f);
    const set = () => {
      const w = el.offsetWidth, hh = el.offsetHeight; if (!w || !hh) return;
      const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || hh / 2, b = Math.min(w, hh) * .13;
      const map = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hh}"><defs><linearGradient id="r" x1="100%" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#0000"/><stop offset="1" stop-color="red"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="0" y2="100%"><stop offset="0" stop-color="#0000"/><stop offset="1" stop-color="blue"/></linearGradient></defs><rect width="${w}" height="${hh}" fill="black"/><rect width="${w}" height="${hh}" rx="${r}" fill="url(#r)"/><rect width="${w}" height="${hh}" rx="${r}" fill="url(#b)" style="mix-blend-mode:difference"/><rect x="${b}" y="${b}" width="${w - 2 * b}" height="${hh - 2 * b}" rx="${r}" fill="hsl(0 0% 50% / .93)" style="filter:blur(${Math.min(w, hh) * .17}px)"/></svg>`;
      img.setAttribute("href", "data:image/svg+xml;charset=utf-8," + encodeURIComponent(map));
      img.setAttribute("width", w); img.setAttribute("height", hh);
    };
    new ResizeObserver(set).observe(el); set();
    el.style.webkitBackdropFilter = el.style.backdropFilter = `url(#${id}) saturate(1.9)`;
  }

  /* ---------- people: color, avatar, role ribbon ---------- */
  const hue = s => { let n = 0; for (const c of s || "?") n = (n * 31 + c.charCodeAt(0)) % 360; return n };
  function lum(hex) {
    const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || ""); if (!m) return .5;
    const [r, g, b] = [1, 2, 3].map(i => parseInt(m[i], 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126 * r + .7152 * g + .0722 * b;
  }
  function ribbon(r, rid = "") {
    const rk = String(rid || "").replace(/[^a-z0-9_-]/gi, "").toLowerCase();
    const L = (lum(r.a) + lum(r.b)) / 2, light = (L + .05) / .08 > 1.05 / (L + .05), A = hex(r.a) || "#ff8fc2", B = hex(r.b) || "#b79cff";
    const bo = r.bm === "c" ? hex(r.bcol) || "#fff" : r.bm === "g" ? `linear-gradient(100deg,${B},${A})` : "rgba(255,255,255,.65)";
    const e = h("span", { class: "rb" + (rk ? " rb-" + rk : "") + (r.glitch ? " g" : ""), style: `--a:${A};--b:${B};--bo:${bo};--bw:${r.bw === 3 ? 3 : 1.5}px;--tx:${light ? "#3d2b52" : "#fff"};--tsh:${light ? "none" : "0 1px 1px rgba(0,0,0,.28)"};font-family:'${r.font}',sans-serif` },
      r.icon ? h("img", { class: "ri", src: r.icon, alt: "", width: 16, height: 16, draggable: "false" }) : null,
      h("span", { class: "rt", "data-t": r.name }, r.name));
    return r.glow ? h("span", { class: "rbw" + (rk ? " rbw-" + rk : ""), style: `filter:drop-shadow(0 0 5px ${r.bm === "c" ? hex(r.bcol) || A : A})` }, e) : h("span", { class: "rbw" + (rk ? " rbw-" + rk : "") }, e);
  }
  const badge = id => {
    const r = S.roles[id] || DEF[id] || { name: id, a: "#b79cff", b: "#ff8fc2", font: "Fredoka" };
    return ribbon({ ...r, icon: ICONS[id] || r.icon }, id);
  };
  /* Ikon lencana di samping username: diberikan founder lewat tab Anggota (users/{uid}.icons) */
  const USER_ICONS = {
    verified: { src: "/icons/badges/verified.png", label: "Terverifikasi" },
    crown: { src: "/icons/badges/crown.png", label: "Mahkota" },
    mascot: { src: "/icons/badges/mascot.png", label: "Maskot" },
    github: { src: "/icons/badges/github.png", label: "GitHub" }
  };
  const iconIds = u => Array.isArray(u && u.icons) ? [...new Set(u.icons)].filter(id => Object.hasOwn(USER_ICONS, id)).slice(0, 4) : [];
  const iconsEl = (u, cls = "") => {
    const ids = iconIds(u);
    return ids.length ? h("span", { class: "uic " + cls }, ...ids.map(id => h("img", { class: "uic-" + id, src: USER_ICONS[id].src, alt: USER_ICONS[id].label, title: USER_ICONS[id].label, width: 18, height: 18, draggable: "false" }))) : null;
  };
  /* Nameplate: strip gambar di belakang nama (daftar komunitas dan leaderboard saja, TIDAK di chat). Bawaan + buatan founder (customItems kind "plate"). Banner hanya tampil di profil. */
  const PLATES = [{ id: "purple-eye", name: "Mata Ungu", src: "/nameplates/purple-eye.png", builtin: true }];
  const plateOf = u => { const p = u && typeof u.nameplate === "string" ? PLATES.find(x => x.id === u.nameplate) : null; return p ? (p.builtin ? p.src : surl(p.src) || "") : "" };
  const plateStyle = u => { const s = plateOf(u); return s ? `--np:url("${s}")` : "" };
  const plateCls = u => plateOf(u) ? " np" : "";
  /* Untuk baris yang ::before/::after-nya sudah dipakai (podium, level, tajir, komentar, daftar Anggota, story, timeline): strip nameplate sebagai elemen <i> di dalam "host". */
  const plateHost = u => plateOf(u) ? " np-host" : "";
  const plateEl = u => { const s = plateOf(u); return s ? h("i", { class: "np-bg", "aria-hidden": "true", style: `--np:url("${s}")` }) : null };
  /* pasang/lepas nameplate milikku (dipakai Edit profil dan Shop) */
  const setPlate = id => myUpd({ nameplate: id || firebase.firestore.FieldValue.delete() }).then(() => { const me = S.users[S.uid]; if (me) { if (id) me.nameplate = id; else delete me.nameplate } renderMsgs(); toast(id ? "Nameplate dipasang" : "Nameplate dilepas"); return true }).catch(e => { toast("Nameplate gagal: " + e.message); return false });
  /* Custom nama: hanya font, warna, glow, dan animasi. Semua nilai dari Firestore divalidasi sebelum dipakai di style/class. */
  const NAME_ANIMS = [["none","Tanpa animasi"],["flow","Gradient mengalir"],["rainbow","Pelangi"],["shimmer","Kilau berjalan"],["neon","Neon berdenyut"],["wave","Gelombang huruf"],["bounce","Huruf melompat"],["glitch","Glitch RGB"],["fire","Api menyala"],["sparkle","Bintang berkelip"]];
  const ANIM_IDS = NAME_ANIMS.map(x => x[0]);
  const tagHex = (x, fallback) => /^#[0-9a-f]{6}$/i.test(x || "") ? x : fallback;
  const tagFonts = ["Fredoka","Nunito", ...FONTS];
  function displayTag(name, u = {}, extra = "") {
    const v = u.nameTag || {};
    const font = tagFonts.includes(v.font) ? v.font : "Fredoka";
    const c1 = tagHex(v.color1, "#ff6fb0"), c2 = tagHex(v.color2, "#6fb0ff");
    const anim = ANIM_IDS.includes(v.anim) ? v.anim : (v.gradient === true ? "flow" : "none");
    const style = `--tag-c1:${c1};--tag-c2:${c2};font-family:'${font.replace(/'/g, "")}',sans-serif`;
    const rk = String(u.role || "member").replace(/[^a-z0-9_-]/gi, "").toLowerCase();
    const auto = anim === "none" && !v.glow && !v.color1 && !v.color2;
    const text = String(name || "Anggota");
    const letters = anim === "wave" || anim === "bounce";
    return h("span", { class: "display-tag tag-none" + (anim !== "none" ? " tag-a-" + anim : "") + (v.glow ? " tag-glow" : "") + " role-" + rk + (auto ? " tag-auto" : "") + " " + extra, style },
      h("span", { class: "tag-text", "data-text": text, "aria-label": letters ? text : null },
        letters ? [...text].map((ch, i) => h("span", { class: "tl", "aria-hidden": "true", style: `--i:${i}` }, ch === " " ? "\u00a0" : ch)) : text));
  }
  /* Nameplate bawaan gratis. Buatan founder terkunci: beli dengan Fragment (sekali), lalu pasang. Founder: semua terbuka. */
  function plateSec() {
    const box = h("div", { class: "np-pick" });
    const isFree = p => !!p.builtin;
    const open = p => isFree(p) || fragments.unlocked("plate", p.id);
    const pick = async id => { if (await setPlate(id)) paint() };
    const choose = async p => {
      if (open(p)) return pick(p.id);
      if (!fragments.forSale("plate", p.id)) return toast("Nameplate ini sedang tidak dijual");
      if (await fragments.buyItem("plate", p.id, true)) { await pick(p.id) }
    };
    function paint() {
      const cur = (S.users[S.uid] || {}).nameplate || "";
      box.replaceChildren(h("button", { type: "button", class: "np-it none" + (!cur ? " on" : ""), onclick: () => pick("") }, "Tanpa nameplate"),
        ...PLATES.map(p => { const src = p.builtin ? p.src : surl(p.src); const lk = isFree(p) ? null : lockTag("plate", p.id);
          return h("button", { type: "button", class: "np-it" + (cur === p.id ? " on" : "") + (lk ? " locked" : ""), "aria-label": p.name + (lk ? " (terkunci)" : ""), onclick: () => choose(p) }, h("span", { class: "np-th", style: src ? `background-image:url("${src}")` : "" }, lk), h("span", { class: "np-nm" }, p.name)) }));
    }
    paint();
    const off = fragments.sub(() => { if (!box.isConnected) return off(); paint() });
    return [h("p", { class: "hint" }, "Nameplate tampil di belakang namamu di daftar komunitas, leaderboard, komentar, dan timeline (tidak di chat). Banner hanya tampil di profil. Nameplate bergembok dibeli dengan Fragment (sekali beli), bisa juga lewat Shop."), box];
  }
  function nameTagSec(nm) {
    const self = S.users[S.uid] || {};
    const v = self.nameTag || {};
    let anim = ANIM_IDS.includes(v.anim) ? v.anim : (v.gradient === true ? "flow" : "none");
    const font = h("select", { "aria-label": "Font nama" }, ...[...new Set(tagFonts)].map(x => h("option", { value:x, selected:x===(v.font||"Fredoka") }, x)));
    const c1 = h("input", { type:"color", value:tagHex(v.color1,"#ff6fb0"), "aria-label":"Warna pertama" });
    const c2 = h("input", { type:"color", value:tagHex(v.color2,"#6fb0ff"), "aria-label":"Warna kedua" });
    const glow = h("input", { type:"checkbox", checked:v.glow===true });
    const preview = h("div", { class:"tag-preview" });
    const grid = h("div", { class:"tag-anim-grid" });
    const data = () => ({ font:font.value, color1:c1.value, color2:c2.value, anim, glow:glow.checked });
    const sample = () => nm.value.trim() || "Nama Tampil";
    const draw = () => {
      preview.replaceChildren(displayTag(sample(), { uid:S.uid, role:self.role, nameTag:data() }));
      grid.replaceChildren(...NAME_ANIMS.map(([id, label]) => h("button", { type:"button", class:"tag-anim-opt" + (id === anim ? " on" : ""), "aria-pressed":String(id === anim), onclick:() => { anim = id; draw(); } },
        displayTag("Alya", { uid:S.uid, role:self.role, nameTag:{ ...data(), anim:id } }), h("span", { class:"tag-anim-nm" }, label))));
    };
    for (const el of [font,c1,c2,glow,nm]) el.addEventListener("input", draw);
    draw();
    return [h("p", { class:"hint" }, "Pilih animasi, font, dan warna nama. Animasi tampil di profil, chat, dan leaderboard."),
      grid, h("label", {}, "Font nama", font),
      h("div", { class:"tag-controls" }, h("label", {}, "Warna 1", c1), h("label", {}, "Warna 2", c2)),
      h("label", { class:"tag-check" }, glow, " Glow nama"),
      preview,
      h("button", { class:"btn pri wide", onclick:() => myUpd({ nameTag:data() }).then(() => toast("Nama disimpan")).catch(e => toast("Nama gagal disimpan: " + e.message)) }, "Simpan nama"),
      h("button", { class:"btn wide", onclick:() => myUpd({ nameTag:firebase.firestore.FieldValue.delete() }).then(() => { anim = "none"; toast("Kembali ke warna bawaan role"); }).catch(e => toast("Gagal reset: " + e.message)) }, "Pakai warna bawaan role")];
  }
  /* username gaya Instagram / TikTok: unik, huruf kecil, tampil dengan @ */
  const unClean = s => String(s || "").trim().replace(/^@+/, "").toLowerCase();
  const unErr = s => !s ? "" : s.length < 3 || s.length > 20 ? "Username 3-20 karakter" : !/^[a-z0-9._]+$/.test(s) ? "Username hanya boleh huruf, angka, titik, dan garis bawah" : /^\.|\.$/.test(s) ? "Username tidak boleh diawali atau diakhiri titik" : /\.\./.test(s) ? "Username tidak boleh memuat dua titik berurutan" : "";
  const unEl = (u, cls = "un", show = false) => show && u && u.username ? h("span", { class: cls + " un-ic" }, "@" + u.username, iconsEl(u)) : iconsEl(u);
  function avatarBase(uid, name, sz, click) {
    const n = hue(uid), u = S.users[uid];
    const sty = click ? storyState(uid) : "";
    const rr = u && u.role && u.role !== "member" ? " ring-" + String(u.role).replace(/[^a-z0-9_-]/gi, "").toLowerCase() : "";
    return h("div", { class: "av" + rr + (sty ? " st-" + sty : ""), style: `width:${sz}px;height:${sz}px;font-size:${sz * .44}px;background:linear-gradient(135deg,hsl(${n} 85% 74%),hsl(${(n + 50) % 360} 80% 68%))`, onclick: click ? () => (sty ? storyOpen(uid) : profile(uid)) : null },
      u && surl(u.photo) ? h("img", { src: surl(u.photo), alt: "", referrerpolicy: "no-referrer", decoding: "async" }) : (name || "?")[0].toUpperCase());
  }
  /* border avatar: gambar bingkai di atas avatar + efek animasi. id dan efek disaring dari daftar di setting.js */
  function withFrame(a, sz, id, fxs) {
    const fr = sz >= 38 && (id && typeof id === "object" ? id : FR.find(f => f.id === id)); if (!fr) return a;
    const fx = (Array.isArray(fxs) ? fxs : []).filter(x => FX.includes(x)), w = Math.round(sz * (fr.scale || 1.5));
    return h("span", { class: "avw" + (" " + fr.id) + fx.map(x => " fx-" + x).join(""), style: `width:${sz}px;height:${sz}px` }, a,
      h("span", { class: "frw", style: `width:${w}px;height:${w}px` }, h("img", { class: "fri", src: fr.still && matchMedia("(prefers-reduced-motion: reduce)").matches ? fr.still : fr.img, alt: "", draggable: "false", decoding: "async" })));
  }
  function avatar(uid, name, sz = 40, click = true, frame = false) {
    const a = avatarBase(uid, name, sz, click), u = S.users[uid];
    return frame && u ? withFrame(a, sz, u.frame, u.frameFx) : a;
  }

  /* ---------- time ---------- */
  const dayKey = d => d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate();
  const dayLabel = d => dayKey(d) === dayKey(new Date()) ? "Hari ini" : dayKey(d) === dayKey(new Date(Date.now() - 864e5)) ? "Kemarin" : d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  const hm = d => d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }).replace(":", ".");
  const when = m => m.t && m.t.toDate ? m.t.toDate() : new Date();

  /* ---------- rich text: links + @mentions ---------- */
  let mRe = null, mMap = {};
  const ALL_TAGS = ["all", "semua"];
  function buildMention() {
    mMap = {};
    Object.entries(S.users).forEach(([id, u]) => { if (u.name) mMap[u.name.toLowerCase()] = id });
    Object.entries(S.users).forEach(([id, u]) => { if (u.username) mMap[u.username.toLowerCase()] = id }); /* username menang atas nama */
    ALL_TAGS.forEach(t => { mMap[t] = "all" }); /* @all / @semua selalu berarti semua anggota */
    AI_TAGS.forEach(t => { if (!mMap[t]) mMap[t] = AI_ID }); /* @alya / @alya ai = Alya AI, kecuali nama itu dipakai anggota sungguhan */
    const names = Object.keys(mMap).sort((a, b) => b.length - a.length).map(esc);
    mRe = names.length ? new RegExp("@(" + names.join("|") + ")(?![\\p{L}\\p{N}_])", "giu") : null;
  }
  /* tag ungu: @user bisa diklik (buka profil), @all tidak melakukan apa-apa */
  function tagEl(txt, id) {
    if (id === "all") return h("span", { class: "mn mn-all" }, txt);
    if (id === AI_ID) return h("span", { class: "mn mn-ai" }, txt);
    return h("span", { class: "mn mn-u", role: "button", tabindex: 0, onclick: e => { e.stopPropagation(); profile(id) }, onkeydown: e => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); profile(id) } } }, txt);
  }
  const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;
  function rich(text) {
    const out = [];
    text.split(URL_RE).forEach((p, i) => {
      if (i % 2) return out.push(h("a", { href: p, target: "_blank", rel: "noopener noreferrer" }, p));
      if (!mRe) return out.push(p);
      let last = 0;
      for (const m of p.matchAll(mRe)) {
        if (m.index > last) out.push(p.slice(last, m.index));
        out.push(tagEl(m[0], mMap[m[1].toLowerCase()])); last = m.index + m[0].length;
      }
      if (last < p.length) out.push(p.slice(last));
    });
    return out;
  }

  /* ---------- overlays: sheet, confirm, toast ---------- */
  let sheetEl = null;
  function closeSheet(now, skipFx) {
    const ov = sheetEl; if (!ov) return;
    /* efek profil Black Hole: outro dulu (fade + menyusut), baru sheet ditutup */
    ov.querySelectorAll(".anime-view").forEach(el=>el._animeCleanup?.()); sheetEl = null; S.live = S.lm = null;
    if (now) return ov.remove();
    ov.remove();
  }
  let waFullNext = false;
  function sheet(content, full = false) {
    full = full || waFullNext; waFullNext = false;
    closeSheet(true);
    const s = h("div", { class: "sheet lq" + (full ? " wa-fullscreen-sheet" : ""), role: "dialog", "aria-modal": "true" }, h("button", { class: "ib x", "aria-label": "Tutup", onclick: () => closeSheet() }, ico("x", 18, 2.4)), content);
    const ov = h("div", { class: "ov" + (full ? " wa-fullscreen-overlay" : ""), onclick: e => { if (e.target === ov) closeSheet() } }, s);
    document.body.append(ov); sheetEl = ov; return s;
  }
  function ask(title, ok = "Ya") {
    return new Promise(res => {
      const done = v => { ov.classList.add("out"); d.classList.add("out"); setTimeout(() => ov.remove(), 260); res(v) };
      const d = h("div", { class: "dlg lq", role: "alertdialog" }, h("h3", {}, title), h("div", { class: "dr" }, h("button", { class: "btn", onclick: () => done(false) }, "Batal"), h("button", { class: "btn pri", onclick: () => done(true) }, ok)));
      const ov = h("div", { class: "ov dov", onclick: e => { if (e.target === ov) done(false) } }, d);
      document.body.append(ov);
    });
  }
  function toast(t) {
    const e = h("div", { class: "toast lq", role: "status" }, t); document.body.append(e);
    setTimeout(() => { e.classList.add("out"); setTimeout(() => e.remove(), 300) }, 2200);
  }

  /* ---------- periode, level, sanitasi, upload ---------- */
  const pad = n => String(n).padStart(2, "0");
  function keys() {
    const t = new Date(Date.now() + C.tzOffset * 36e5), y = t.getUTCFullYear(), mo = t.getUTCMonth(), d = t.getUTCDate(), mon = new Date(Date.UTC(y, mo, d - (t.getUTCDay() + 6) % 7));
    return { dk: `${y}-${pad(mo + 1)}-${pad(d)}`, wk: `${mon.getUTCFullYear()}-${pad(mon.getUTCMonth() + 1)}-${pad(mon.getUTCDate())}`, mk: `${y}-${pad(mo + 1)}` };
  }
  const cnt = (s, p) => { const k = keys(); return !s ? 0 : p === "all" ? s.all || 0 : p === "d" ? (s.dk === k.dk ? s.d : 0) : p === "w" ? (s.wk === k.wk ? s.w : 0) : (s.mk === k.mk ? s.m : 0) };
  const lvl = n => Math.floor(Math.sqrt((n || 0) / C.levelDiv)) + 1;
  // Override tersimpan di dokumen user; hanya Founder/Owner boleh mengubah lewat rules.
  const userLevel = uid => {
    const v = S.users[uid]?.levelOverride;
    return Number.isInteger(v) && v >= 1 && v <= 99999 ? v : lvl(S.stats[uid]?.all || 0);
  };
  const levelBadge = (uid, compact = false) => {
    const level = userLevel(uid), custom = S.users[uid]?.levelStyle || {};
    const premium = level >= 1000;
    const font = premium && tagFonts.includes(custom.font) ? custom.font : 'Fredoka';
    const a = premium ? tagHex(custom.color1, '#ffd36e') : '#ffffff';
    const b = premium ? tagHex(custom.color2, '#ff66c4') : '#ffffff';
    return h('span', { class: 'level-number' + (premium ? ' level-legendary' : ''),
      style: `--level-a:${a};--level-b:${b};font-family:'${font}',sans-serif` }, (compact ? 'Lv. ' : 'Lv. ') + level);
  };
  const fmt = n => n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "").replace(".", ",") + "rb" : String(n);
  const bump = () => db.runTransaction(async t => {
    const r = db.doc("stats/" + S.uid), s = await t.get(r), o = s.data(), k = keys();
    t.set(r, { all: (o ? o.all : 0) + 1, d: o && o.dk === k.dk ? o.d + 1 : 1, dk: k.dk, w: o && o.wk === k.wk ? o.w + 1 : 1, wk: k.wk, m: o && o.mk === k.mk ? o.m + 1 : 1, mk: k.mk });
  }).catch(() => {});
  /* data milik user lain masuk ke CSS, jadi wajib disaring */
  const hex = c => /^#[\da-f]{6}$/i.test(c || "") ? c : null;
  /* ---------- hosting file: upload terautentikasi lewat server (/api/media/upload) ---------- */
  const SB = C.upload || {}, hasUp = SB.serverUpload !== false;
  const SB_URL = SB.url ? SB.url.replace(/\/+$/, "") : "";
  const SB_BASE = SB_URL && SB.bucket ? SB_URL + "/storage/v1/object/public/" + SB.bucket + "/" : "";
  const isPrivMedia = u => typeof u === "string" && u.length < 1200 && /^\/api\/media\/file\?p=[A-Za-z0-9._/%-]+&exp=\d{9,12}&s=[A-Za-z0-9_-]{32,128}$/.test(u) && !u.includes("..");
  const isSb = u => !!SB_BASE && typeof u === "string" && u.length < 600 && u.startsWith(SB_BASE) && /^[\w.\-\/]+$/.test(u.slice(SB_BASE.length)) && !u.includes("..");
  const isCld = u => /^https:\/\/res\.cloudinary\.com\/.+\/upload\//.test(u || ""); /* data lama dari Cloudinary tetap tampil */
  const isCl = u => isPrivMedia(u) || isSb(u) || isCld(u);
  /* hanya data:image kecil atau file dari hosting terverifikasi kita (/api/media/file, Supabase/Cloudinary lama). URL https bebas ditolak. */
  const surl = u => typeof u === "string" && u.length < 400000 && (isCl(u) || /^data:image\/(png|jpe?g|webp|gif);base64,[\w+/=]+$/.test(u)) ? u.replace(/["'()\\\s]/g, encodeURIComponent) : null;
  /* bubble efek (animasi CSS): lubang hitam, api, air. Nilai dari Firestore disaring lewat daftar ini */
  const BFX = { bh: "Lubang Hitam", fl: "Api", wt: "Air" };
  const bubFx = b => b && b.m === "x" && Object.hasOwn(BFX, b.fx) ? " bfx bfx-" + b.fx : "";
  function bubStyle(b) {
    if (!b) return "";
    if (b.m === "x") return Object.hasOwn(BFX, b.fx) ? "--bt:#fff" : "";
    const a = hex(b.a), c = hex(b.b) || a;
    if (b.m === "i") { const u = surl(b.img); if (!u) return ""; const d = Math.min(.7, Math.max(0, +b.dim || 0)); return `--bg:linear-gradient(rgba(0,0,0,${d}),rgba(0,0,0,${d})),url("${u}") center/cover;--bt:${b.tc === "d" ? "#2b1f3a" : "#fff"}` }
    if (!a) return "";
    return `--bg:${b.m === "g" ? `linear-gradient(${(+b.ang || 135) % 360}deg,${a},${c})` : a};--bt:${(lum(a) + lum(c)) / 2 > .42 ? "#2b1f3a" : "#fff"}`;
  }
  function prog(label, p) {
    const u = $("#upl"); u.hidden = !label; if (!label) return;
    u.firstChild.textContent = label + " " + Math.round(p * 100) + "%"; u.lastChild.firstChild.style.width = p * 100 + "%";
  }
  const MIME_EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "video/3gpp": "3gp" };
  /* File besar (> ~3,5 MB) langsung ke Supabase lewat signed URL: body request ke fungsi Vercel dibatasi ~4,5 MB (HTTP 413) */
  const DIRECT_MIN = 3.5 * 1048576;
  async function upDirect(file, label, idToken, appCheckToken) {
    const H = { "Content-Type": "application/json", Authorization: "Bearer " + idToken };
    if (appCheckToken) H["X-Firebase-AppCheck"] = appCheckToken;
    const call = async body => {
      const r = await fetch("/api/media/direct", { method: "POST", headers: H, body: JSON.stringify(body) });
      let j = {}; try { j = await r.json() } catch {}
      if (!r.ok || !j.ok) { const e = new Error(j.error || j.message || "upload gagal (" + r.status + ")"); e.status = r.status; throw e }
      return j;
    };
    prog(label, 0);
    try {
      const init = await call({ action: "init", mime: file.type, size: file.size });
      await new Promise((ok, no) => {
        const fd = new FormData(); fd.append("cacheControl", "3600"); fd.append("", file);
        const x = new XMLHttpRequest();
        x.open("PUT", init.uploadUrl);
        x.setRequestHeader("x-upsert", "false");
        if (init.apikey) x.setRequestHeader("apikey", init.apikey); /* key sb_publishable bukan JWT: jangan dikirim sebagai Bearer */
        x.upload.onprogress = e => e.lengthComputable && prog(label, e.loaded / e.total * .95);
        x.onload = () => x.status >= 200 && x.status < 300 ? ok() : no(Object.assign(new Error("penyimpanan menolak file (" + x.status + ")"), { status: x.status }));
        x.onerror = () => no(new Error("koneksi putus"));
        x.send(fd);
      });
      const done = await call({ action: "done", path: init.path });
      return { url: done.url, path: done.path || init.path };
    } finally { prog() }
  }
  async function up(file, label, kind = "media") {
    const ext = MIME_EXT[file.type];
    if (!ext) throw new Error("format file tidak didukung");
    const user = auth.currentUser;
    if (!user) throw new Error("Wajib login untuk mengunggah media");
    const idToken = await user.getIdToken();
    let appCheckToken = "";
    if (C.appCheckKey) { try { appCheckToken = (await firebase.appCheck().getToken()).token; } catch {} }
    if (file.size > DIRECT_MIN) return upDirect(file, label, idToken, appCheckToken);
    return new Promise((ok, no) => {
      const fd = new FormData();
      fd.append("file", file, file.name || ("upload." + ext));
      fd.append("kind", kind);
      const x = new XMLHttpRequest();
      x.open("POST", "/api/media/upload");
      x.setRequestHeader("Authorization", "Bearer " + idToken);
      if (appCheckToken) x.setRequestHeader("X-Firebase-AppCheck", appCheckToken);
      x.upload.onprogress = e => e.lengthComputable && prog(label, e.loaded / e.total);
      x.onload = () => {
        prog();
        let j = {}; try { j = JSON.parse(x.responseText || "{}"); } catch {}
        if (x.status >= 200 && x.status < 300 && j.ok && j.url) return ok({ url: j.url, path: j.path || "" });
        const err = new Error(j.error || j.message || "upload gagal (" + x.status + ")");
        err.status = x.status;
        no(err);
      };
      x.onerror = () => { prog(); no(new Error("koneksi putus")) };
      prog(label, 0);
      x.send(fd);
    });
  }
  /* ukuran video dibaca dari metadata di browser (Supabase tidak mengembalikan lebar/tinggi) */
  const vdim = f => new Promise(ok => {
    const v = document.createElement("video"), u = URL.createObjectURL(f); let d = false;
    const done = () => { if (d) return; d = true; URL.revokeObjectURL(u); ok({ w: v.videoWidth || 1280, h: v.videoHeight || 720 }) };
    v.preload = "metadata"; v.muted = true; v.onloadedmetadata = done; v.onerror = done; setTimeout(done, 4000); v.src = u;
  });
  const thumb = (u, w) => isCld(u) ? u.replace("/upload/", `/upload/w_${w},c_limit,q_auto/`) : u;
  const poster = u => isCld(u) ? u.replace("/upload/", "/upload/so_0,w_640,c_limit,q_auto/").replace(/\.[a-z0-9]+$/i, ".jpg") : "";
  const dlUrl = u => isCld(u) ? u.replace("/upload/", "/upload/fl_attachment/") : isSb(u) ? u + "?download=" + encodeURIComponent(u.split("/").pop()) : u;
  /* baca gambar: Image dulu, kalau gagal coba createImageBitmap (sebagian file Android/WebP/AVIF) */
  const loadImg = f => new Promise((ok, no) => {
    const im = new Image(), u = URL.createObjectURL(f);
    im.onload = () => { URL.revokeObjectURL(u); ok(im) };
    im.onerror = () => { URL.revokeObjectURL(u); (window.createImageBitmap ? createImageBitmap(f) : Promise.reject()).then(ok, () => no(new Error("file bukan gambar yang bisa dibaca (HEIC/format lain?). Coba JPG atau PNG"))) };
    im.src = u;
  });
  async function toBlob(f, max, q) {
    const im = await loadImg(f), r = Math.min(1, max / Math.max(im.width, im.height)), w = Math.round(im.width * r), ht = Math.round(im.height * r), c = document.createElement("canvas");
    c.width = w; c.height = ht; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, ht); x.drawImage(im, 0, 0, w, ht);
    return { blob: await new Promise(r => c.toBlob(r, "image/jpeg", q)), w, h: ht };
  }
  /* foto, banner, gambar bubble: ke server upload terautentikasi kalau siap, kalau storage belum dikonfigurasi fallback ke base64 kecil (non-GIF). */
  async function imgFor(f, o) {
    const gif = f.type === "image/gif";
    if (hasUp) {
      if (gif) { if (f.size > C.gifMax * 1048576) throw new Error("GIF maksimal " + C.gifMax + " MB"); const [r, im] = await Promise.all([up(f, "GIF"), loadImg(f)]); return { img: r.url, w: im.width, h: im.height } }
      try {
        const b = await toBlob(f, o.max, o.q), r = await up(b.blob, "Foto");
        return { img: r.url, w: b.w, h: b.h };
      } catch (e) {
        if (e && e.status === 503) return shrink(f, o.dmax, o.dq, "image/jpeg");
        throw e;
      }
    }
    if (gif) {
      if (f.size > 280000) throw new Error("GIF di atas 280 KB butuh hosting server (SUPABASE_SERVICE_ROLE_KEY)");
      const im = await loadImg(f), img = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error("GIF gagal dibaca")); r.readAsDataURL(f) });
      return { img, w: im.width, h: im.height };
    }
    return shrink(f, o.dmax, o.dq, "image/jpeg");
  }
  const can = a => isF() || ((S.roles[(S.users[S.uid] || {}).role] || {}).perms || []).includes(a);

  /* ---------- username: klaim, ganti, hapus (koleksi usernames menjamin unik) ---------- */
  async function setUsername(uid, want) {
    const old = (S.users[uid] || {}).username || "", nu = unClean(want);
    if (nu === old) return;
    let own = false;
    if (nu) {
      const e = unErr(nu) || (RESERVED.includes(nu) && !isF() ? "Username tidak tersedia" : "");
      if (e) throw new Error(e);
      const d = await db.doc("usernames/" + nu).get();
      if (d.exists && d.data().uid !== uid) throw new Error("Username @" + nu + " sudah dipakai");
      own = d.exists;
    }
    const b = db.batch();
    if (nu && !own) b.set(db.doc("usernames/" + nu), { uid });
    if (old) b.delete(db.doc("usernames/" + old));
    b.update(db.doc("users/" + uid), { username: nu || firebase.firestore.FieldValue.delete() });
    try { await b.commit() } catch (x) { throw new Error(nu && /permission|insufficient/i.test(x.message) ? "Username @" + nu + " tidak bisa dipakai, mungkin baru saja diambil orang lain" : x.message) }
  }

  /* ---------- profile, settings ---------- */
  const statBox = (b, s) => h("div", {}, h("b", {}, b), h("small", {}, s));
  /* ---------- warna latar profil (polos / gradasi) + upload foto dan banner langsung dari profil ---------- */
  const HEX6 = /^#[\da-f]{6}$/i;
  const pfBgOk = o => !!o && typeof o === "object" && HEX6.test(o.a || "") && (o.m !== "g" || HEX6.test(o.b || ""));
  const bgLum = c => { const n = parseInt(c.slice(1), 16), f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4) }; return .2126 * f(n >> 16 & 255) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255) };
  /* style untuk wadah .pf: background + warna teks yang terbaca (terang atau gelap otomatis) */
  function pfBgStyle(o) {
    if (!pfBgOk(o)) return "";
    const g = o.m === "g", a = o.a, b = g ? o.b : o.a, ang = Math.min(360, Math.max(0, Math.round(+o.ang || 160)));
    const dark = (bgLum(a) + bgLum(b)) / 2 < .4, ink = dark ? "#ffffff" : "#1b1326", soft = dark ? "rgba(255,255,255,.72)" : "rgba(27,19,38,.62)";
    /* kartu/chip/tombol di atas latar profil memakai warna transparan yang cocok dengan teksnya; tema polos (hitam/putih) punya --chip solid sehingga teks tak terbaca */
    const chip = dark ? "rgba(0,0,0,.34)" : "rgba(255,255,255,.62)", line = dark ? "rgba(255,255,255,.2)" : "rgba(27,19,38,.16)";
    return `background:${g ? `linear-gradient(${ang}deg,${a},${b})` : a};--sheet:${a};--ink:${ink};--soft:${soft};--chip:${chip};--line:${line};--in:${chip};--bar:${chip};--glass-pop:${chip};--bg:${chip};color:${ink}`;
  }
  function pickFile(accept, onfile) {
    const f = h("input", { type: "file", accept, hidden: true, onchange: async e => { const x = e.target.files[0]; f.remove(); if (x) await onfile(x) } });
    document.body.append(f); f.click();
  }
  /* Pemotong foto profil: geser untuk memosisikan, geser slider untuk zoom, hasil persegi 512x512 (lingkaran = area yang tampil sebagai avatar).
     GIF animasi: dipotong jadi gambar diam, atau pakai GIF asli tanpa dipotong. Mengembalikan File, atau null kalau dibatalkan. */
  function cropPhoto(file) {
    return new Promise(async done => {
      let im; try { im = await loadImg(file) } catch { return done(file) } /* format aneh: biarkan alur lama yang menangani */
      const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, gif = file.type === "image/gif";
      const BOX = Math.max(200, Math.min(320, (document.documentElement.clientWidth||window.innerWidth) - 56, (document.documentElement.clientHeight||window.innerHeight) - 300));
      const cv = h("canvas", { class: "crp-cv", width: BOX, height: BOX, "aria-label": "Area potong foto" }), cx = cv.getContext("2d");
      const base = BOX / Math.min(W, H); let z = 1, x0 = (BOX - W * base) / 2, y0 = (BOX - H * base) / 2;
      const fit = () => { const k = base * z, w = W * k, ht = H * k; x0 = Math.min(0, Math.max(BOX - w, x0)); y0 = Math.min(0, Math.max(BOX - ht, y0)) };
      const paint = () => { fit(); const k = base * z; cx.fillStyle = "#fff"; cx.fillRect(0, 0, BOX, BOX); cx.drawImage(im, x0, y0, W * k, H * k) };
      let drag = null;
      cv.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, a: x0, b: y0 }; cv.setPointerCapture(e.pointerId) });
      cv.addEventListener("pointermove", e => { if (!drag) return; x0 = drag.a + e.clientX - drag.x; y0 = drag.b + e.clientY - drag.y; paint() });
      const end = () => { drag = null }; cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
      const setZ = nz => { const k0 = base * z, cxi = (BOX / 2 - x0) / k0, cyi = (BOX / 2 - y0) / k0; z = nz; const k = base * z; x0 = BOX / 2 - cxi * k; y0 = BOX / 2 - cyi * k; paint() };
      cv.addEventListener("wheel", e => { e.preventDefault(); const n = Math.min(4, Math.max(1, z * (e.deltaY < 0 ? 1.08 : 1 / 1.08))); zr.value = n; setZ(n) }, { passive: false });
      const zr = h("input", { type: "range", min: 1, max: 4, step: .01, value: 1, "aria-label": "Zoom", oninput: e => setZ(+e.target.value) });
      const close = r => { document.removeEventListener("keydown", onKey); ov.remove(); done(r) };
      const onKey = e => { if (e.key === "Escape") close(null) };
      const use = () => {
        const k = base * z, out = document.createElement("canvas"); out.width = out.height = 512; const c2 = out.getContext("2d");
        c2.fillStyle = "#fff"; c2.fillRect(0, 0, 512, 512); c2.drawImage(im, -x0 / k, -y0 / k, BOX / k, BOX / k, 0, 0, 512, 512);
        out.toBlob(b => b ? close(new File([b], "foto.jpg", { type: "image/jpeg" })) : (toast("Gagal memotong foto"), close(null)), "image/jpeg", .9);
      };
      const ov = h("div", { class: "crp", role: "dialog", "aria-modal": "true", "aria-label": "Potong foto profil" },
        h("div", { class: "crp-box" }, h("h3", {}, "Potong foto profil"),
          h("p", { class: "hint" }, "Geser gambar dan atur zoom. Bagian dalam lingkaran yang akan tampil."),
          h("div", { class: "crp-stage", style: `width:${BOX}px;height:${BOX}px` }, cv, h("span", { class: "crp-ring", "aria-hidden": "true" })),
          h("label", { class: "crp-z" }, "Zoom", zr),
          gif ? h("p", { class: "hint" }, "GIF yang dipotong menjadi gambar diam. Mau tetap beranimasi? Pakai GIF asli (tanpa potong).") : null,
          h("div", { class: "crp-act" }, h("button", { type: "button", class: "btn", onclick: () => close(null) }, "Batal"),
            gif ? h("button", { type: "button", class: "btn", onclick: () => close(file) }, "Pakai GIF asli") : null,
            h("button", { type: "button", class: "btn pri", onclick: use }, "Potong & pakai"))));
      document.addEventListener("keydown", onKey); document.body.append(ov); paint();
    });
  }
  const uploadPhoto = () => pickFile("image/png,image/jpeg,image/gif,image/webp", async x => {
    const c = await cropPhoto(x); if (!c) return;
    try { toast("Mengunggah foto..."); const r = await imgFor(c, { max: 512, q: .85, dmax: 256, dq: .85 }); await myUpd({ photo: r.img }); toast("Foto diganti") } catch (y) { toast("Foto gagal: " + y.message) }
  });
  const uploadBanner = () => pickFile("image/png,image/jpeg,image/gif,image/webp", async x => {
    try { toast("Mengunggah banner..."); const r = await imgFor(x, { max: 1280, q: .82, dmax: 640, dq: .6 }); await myUpd({ banner: r.img }); toast("Banner diganti") } catch (y) { toast("Banner gagal: " + y.message) }
  });
  function openBgPicker() {
    const u = S.users[S.uid] || {};
    let v = { m: "s", a: "#ffc2dc", b: "#b69cff", ang: 160, ...(pfBgOk(u.pfBg) ? u.pfBg : {}) };
    const pv = h("div", { class: "pf bgp-pv" }, h("div", { class: "bgp-pvt" }, h("b", {}, u.name || "Anggota"), h("small", {}, "Pratinjau latar profil")));
    const ca = h("input", { type: "color", "aria-label": "Warna utama", oninput: e => { v.a = e.target.value; draw() } });
    const cb = h("input", { type: "color", "aria-label": "Warna kedua", oninput: e => { v.b = e.target.value; draw() } });
    const rg = h("input", { type: "range", min: 0, max: 360, step: 5, "aria-label": "Arah gradasi", oninput: e => { v.ang = +e.target.value; draw() } });
    const mS = h("button", { type: "button", class: "btn", onclick: () => { v.m = "s"; draw() } }, "Warna polos");
    const mG = h("button", { type: "button", class: "btn", onclick: () => { v.m = "g"; draw() } }, "Gradasi");
    const rowB = h("label", {}, "Warna kedua", cb), rowAng = h("label", {}, "Arah gradasi", rg);
    const draw = () => { pv.style.cssText = pfBgStyle(v); mS.classList.toggle("on", v.m === "s"); mG.classList.toggle("on", v.m === "g"); rowB.hidden = rowAng.hidden = v.m !== "g"; ca.value = v.a; cb.value = v.b; rg.value = v.ang };
    const chips = h("div", { class: "bgp-chips" },
      ...BP.map(([n, c]) => h("button", { type: "button", class: "bgp-chip", title: n, "aria-label": n, style: `background:${c}`, onclick: () => { v.m = "s"; v.a = c; draw() } })),
      ...GP.map(([c1, c2]) => h("button", { type: "button", class: "bgp-chip", title: "Gradasi", "aria-label": "Gradasi", style: `background:linear-gradient(135deg,${c1},${c2})`, onclick: () => { v.m = "g"; v.a = c1; v.b = c2; draw() } })));
    const save = h("button", { type: "button", class: "btn pri", onclick: async () => {
      const o = v.m === "g" ? { m: "g", a: v.a.toLowerCase(), b: v.b.toLowerCase(), ang: v.ang } : { m: "s", a: v.a.toLowerCase() };
      try { await myUpd({ pfBg: o }); toast("Warna latar disimpan"); profile(S.uid) } catch (x) { toast("Gagal menyimpan: " + x.message) }
    } }, "Simpan");
    const reset = h("button", { type: "button", class: "btn", onclick: async () => {
      try { await myUpd({ pfBg: firebase.firestore.FieldValue.delete() }); toast("Latar dikembalikan ke bawaan"); profile(S.uid) } catch (x) { toast("Gagal: " + x.message) }
    } }, "Pakai bawaan");
    draw(); waFullNext = true;
    sheet(h("div", { class: "profile-settings-page" },
      h("div", { class: "profile-settings-heading" },
        h("button", { class: "profile-settings-back", "aria-label": "Kembali ke profil", onclick: () => profile(S.uid) }, ico("arrow-left", 22)),
        h("div", {}, h("h2", { class: "t" }, "Warna latar profil"), h("p", { class: "hint" }, "Pilih warna polos atau gradasi untuk halaman profilmu"))),
      pv, h("section", { class: "sec" }, h("div", { class: "dr2" }, mS, mG),
        h("label", {}, "Warna utama", ca), rowB, rowAng, h("h3", {}, "Pilihan cepat"), chips,
        h("div", { class: "dr2" }, save, reset))));
  }
  /* ---------- kustom tampilan aplikasi: tombol, aksen, bentuk, ukuran, latar (disimpan di perangkat ini) ---------- */
  const UI_DEF = { a: "#ff8fc2", b: "#b79cff", grad: true, btn: "", shape: "pill", fs: 15, nav: "", bgOn: false, b1: "#ffe3ef", b2: "#ebdfff" };
  const UI_SHAPE = { sq: [10, "10px"], soft: [18, "18px"], pill: [999, "999px"] };
  const uiLoad = () => { try { const o = JSON.parse(localStorage.getItem("uiCustom") || "null"); return o && typeof o === "object" ? { ...UI_DEF, ...o } : { ...UI_DEF } } catch { return { ...UI_DEF } } };
  const uiInk = c => bgLum(c) > .5 ? "#2a1b3a" : "#ffffff";
  function uiCss(o) {
    const ok = c => HEX6.test(c || "") ? c : "", a = ok(o.a) || UI_DEF.a, b = ok(o.b) || UI_DEF.b, sh = UI_SHAPE[o.shape] || UI_SHAPE.pill;
    const fs = Math.min(19, Math.max(13, Math.round(+o.fs) || 15)), pri = o.grad ? `linear-gradient(180deg,${a},${b})` : a, priInk = uiInk(o.grad ? a : a);
    let c = `body,body.dark{--pink:${a}!important;--lil:${b}!important}`;
    c += `.btn.pri,.sendb:not(:disabled){background:${pri}!important;color:${priInk}!important;text-shadow:none!important}`;
    c += `.btn,.ib{border-radius:${o.shape === "pill" ? "999px" : sh[1]}!important}.ib{border-radius:${o.shape === "pill" ? "50%" : sh[1]}!important}`;
    c += `.btn:not(.sm):not(.pri){font-size:${fs}px}.btn.pri:not(.sm){font-size:${fs}px}`;
    if (ok(o.btn)) c += `.btn:not(.pri):not(.on):not(.danger):not(.red),.ib:not(.flat){background:${o.btn}!important;color:${uiInk(o.btn)}!important}`;
    if (ok(o.nav)) c += `.wa-nav-item.active .wa-nav-pill{background:${o.nav}!important}`;
    if (o.bgOn && ok(o.b1) && ok(o.b2)) c += `body,body.dark{--bg1:${o.b1}!important;--bg2:${o.b2}!important;--bg3:${o.b2}!important}`;
    return c;
  }
  function uiApply(o) {
    let st = document.getElementById("ui-css"); if (!st) { st = document.createElement("style"); st.id = "ui-css"; document.head.append(st) }
    const css = o ? uiCss(o) : ""; st.textContent = css;
    try { if (o) { localStorage.setItem("uiCustom", JSON.stringify(o)); localStorage.setItem("uiCss", css) } else { localStorage.removeItem("uiCustom"); localStorage.removeItem("uiCss") } } catch {}
  }
  function openUiCustom() {
    let v = uiLoad();
    const save = () => { uiApply(v); paint() };
    const seg = (label, opts, get, set) => h("div", {}, h("small", { class: "hint" }, label), h("div", { class: "dr2" }, ...opts.map(([k, t]) => { const b = h("button", { type: "button", class: "btn sm" + (get() === k ? " on" : ""), onclick: () => { set(k); save() } }, t); return b })));
    const col = (label, get, set, clearable) => h("label", {}, label, h("input", { type: "color", value: HEX6.test(get() || "") ? get() : "#ffffff", oninput: e => { set(e.target.value); uiApply(v) } }),
      clearable ? h("button", { type: "button", class: "btn sm", onclick: () => { set(""); save() } }, "Pakai bawaan") : null);
    const box = h("div", {});
    function paint() {
      box.replaceChildren(
        h("section", { class: "sec uipv" }, h("h3", {}, "Pratinjau"),
          h("div", { class: "dr2" }, h("button", { type: "button", class: "btn pri" }, "Tombol utama"), h("button", { type: "button", class: "btn" }, "Tombol biasa"), h("button", { type: "button", class: "ib", "aria-label": "Contoh" }, ico("palette", 18)), toggle("uiDemo", "Contoh saklar", () => {}))),
        h("section", { class: "sec" }, h("h3", {}, "Warna aksen dan tombol utama"),
          col("Warna utama", () => v.a, x => v.a = x), col("Warna kedua", () => v.b, x => v.b = x),
          seg("Gaya tombol utama", [[true, "Gradasi"], [false, "Polos"]], () => v.grad, x => v.grad = x),
          h("small", { class: "hint" }, "Pilihan cepat"),
          h("div", { class: "bgp-chips" }, ...GP.map(([c1, c2]) => h("button", { type: "button", class: "bgp-chip", "aria-label": "Gradasi", style: `background:linear-gradient(135deg,${c1},${c2})`, onclick: () => { v.a = c1; v.b = c2; v.grad = true; save() } })))),
        h("section", { class: "sec" }, h("h3", {}, "Tombol biasa dan bentuk"),
          col("Warna tombol biasa", () => v.btn, x => v.btn = x, true),
          seg("Bentuk tombol", [["sq", "Kotak"], ["soft", "Halus"], ["pill", "Pil"]], () => v.shape, x => v.shape = x),
          seg("Ukuran teks tombol", [[14, "Kecil"], [15, "Normal"], [17, "Besar"]], () => v.fs, x => v.fs = x),
          col("Warna menu bawah (aktif)", () => v.nav, x => v.nav = x, true)),
        h("section", { class: "sec" }, h("h3", {}, "Latar aplikasi"),
          seg("Latar", [[false, "Bawaan"], [true, "Warna sendiri"]], () => v.bgOn, x => v.bgOn = x),
          v.bgOn ? [col("Warna atas", () => v.b1, x => v.b1 = x), col("Warna bawah", () => v.b2, x => v.b2 = x)] : null),
        h("section", { class: "sec" }, h("button", { type: "button", class: "btn danger wide", onclick: () => { v = { ...UI_DEF }; uiApply(null); paint(); toast("Tampilan dikembalikan ke bawaan") } }, "Kembalikan semua ke bawaan"),
          h("p", { class: "hint" }, "Pengaturan ini tersimpan di perangkat ini saja.")));
    }
    paint(); waFullNext = true;
    sheet(h("div", { class: "profile-settings-page" },
      h("div", { class: "profile-settings-heading" },
        h("button", { class: "profile-settings-back", "aria-label": "Kembali ke pengaturan", onclick: settings }, ico("arrow-left", 22)),
        h("div", {}, h("h2", { class: "t" }, "Tampilan aplikasi"), h("p", { class: "hint" }, "Ubah warna, bentuk, dan ukuran tombol sesukamu"))), box));
  }
  /* Efek profil bergambar (overlay 450x880): ikut lebar kartu profil, tampil di profil penuh dan pratinjau. Hanya "kurangi gerak" dari sistem yang memakai frame diam (mode hemat tetap beranimasi). */
  let fxDraft = null;
  /* Animasi dengan URL sama dibagi posisi putarnya oleh browser, jadi membuka profil lagi akan lanjut dari tengah.
     Solusi: unduh sekali (blob), lalu tiap tampil beri URL blob baru supaya selalu mulai dari frame pertama. */
  const fxReady = new Map(), fxLoading = new Set(), fxLive = [];
  const fxPrefetch = f => { if (fxReady.has(f.id) || fxLoading.has(f.id)) return; fxLoading.add(f.id); fetch(f.src).then(r => r.ok ? r.blob() : null).then(b => { if (b) fxReady.set(f.id, b) }).catch(() => {}).finally(() => fxLoading.delete(f.id)) };
  function fxOverlay(u, forceId) {
    const id = forceId !== undefined && forceId !== null ? forceId : u.profileEffect, f = imgFx(id);
    if (!f) return null;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let src = still ? f.still : f.src;
    if (!still) {
      for (let k = fxLive.length - 1; k >= 0; k--) if (!fxLive[k][1].isConnected) { URL.revokeObjectURL(fxLive[k][0]); fxLive.splice(k, 1) }
      const b = fxReady.get(f.id);
      if (b) src = URL.createObjectURL(b); else fxPrefetch(f);
    }
    const img = h("img", { src, alt: "", draggable: "false", decoding: "async" });
    if (src.startsWith("blob:")) fxLive.push([src, img]);
    return h("div", { class: "pfx-img", "aria-hidden": "true", style: `opacity:${fxOpacity(u.profileEffectOpacity)}` }, img);
  }
  function profileBody(uid) {
    const u = S.users[uid] || {}, b = BAN[S.cfg.banner || 0], st = S.stats[uid], bn = surl(u.banner), me = uid === S.uid;
    const j = u.joined && u.joined.toDate ? u.joined.toDate().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "-";
    const rk = lbRank("all").findIndex(x => x.id === uid), seen = (S.presence || {})[uid], online = seen && Date.now() - seen < 120000;
    const inPrivate = privateView && privateView.dataset.with === uid;
    const stat = (label, val) => h("div", { class: "pfs" }, h("b", {}, val), h("small", {}, label));
    /* Ikon tetap tampil di samping username asli. */
    const un = unEl(u, "un2 pfd-un", true);
    if (un && u.username && un.addEventListener) { un.style.cursor = "pointer"; un.title = "Ketuk untuk menyalin username"; un.addEventListener("click", () => { try { navigator.clipboard.writeText("@" + u.username).then(() => toast("Username disalin")) } catch { toast("Gagal menyalin") } }) }
    /* Tata letak gaya Discord: banner, avatar menimpa banner di kiri, nama + username rata kiri, deretan tombol, lalu kartu Bio dan statistik. Efek profil tetap menimpa seluruh kartu. */
    const main = me ? h("button", { class: "btn pri pf-main pfd-main", onclick: settings }, ico("user", 17), "Edit profil")
      : inPrivate ? null : h("button", { class: "btn pri pf-main pfd-main", onclick: () => { closeSheet(); openPrivate(uid) } }, ico("send", 17), "Kirim pesan");
    const streamBtn = h("button", { type: "button", class: "btn pfd-ib", "aria-label": "Profil Stream", title: "Profil Stream", onclick: () => fragments.openProfile(uid) }, ico("sparkles", 18));
    const shopBtn = me ? h("button", { type: "button", class: "btn pfd-ib", "aria-label": "Beli border & efek", title: "Beli border & efek", onclick: () => fragments.openProfile(S.uid, "shop") }, ico("image", 18)) : null;
    const sec = (label, ...kids) => h("div", { class: "pfd-sec" }, h("small", { class: "pfd-lb" }, label), ...kids);
    return h("div", { class: "pf alya-profile-full pf-clean pfd", style: pfBgStyle(u.pfBg) },
      h("div", { class: "pf-b", style: bn ? `background:url("${bn}") center/cover` : `background:linear-gradient(120deg,${b[0]},${b[1]})` }),
      h("div", { class: "pf-a" }, avatar(uid, u.name, 96, false, true),
        me ? h("button", { type: "button", class: "pf-edit pf-edit-a", "aria-label": "Ganti foto profil", onclick: uploadPhoto }, ico("image", 16)) : null),
      h("div", { class: "pfd-head" },
        h("h2", { class: "profile-tag-heading" }, displayTag(u.name || "Anggota", { ...u, uid })),
        h("div", { class: "pfd-line" }, un, u.username ? h("span", { class: "pfd-dot", "aria-hidden": "true" }, "\u2022") : null, badge(u.role || "member")),
        h("div", { class: "pf-chips" }, h("span", { class: "pf-on" + (online ? " on" : "") }, h("i"), online ? "Online" : "Offline"))),
      h("div", { class: "pfd-btns" }, main, streamBtn, shopBtn),
      h("div", { class: "pf-stats" }, stat("Peringkat", rk >= 0 ? "#" + (rk + 1) : "-"), stat("Pesan", fmt(st ? st.all || 0 : 0)), h("div", { class: "pfs" }, levelBadge(uid), h("small", {}, "Level"))),
      sec("Bio", h("p", { class: "bio pf-bio" + (u.bio ? "" : " empty") }, u.bio || "Belum ada bio")),
      sec("Bergabung sejak", h("p", { class: "pf-join" }, j)),
      showcase.profile(uid), anime.profile(uid), music.profile(uid), fxOverlay(u));
  }
  /* Profil ikut berubah langsung saat datanya berubah (efek, border, nametag, banner, bio, foto), tanpa menutup lalu membuka lagi. */
  const profileSig = uid => { try { return JSON.stringify(S.users[uid] || {}) } catch { return String(Math.random()) } };
  function profile(uid) {
    sheet(profileBody(uid), false);
    sheetEl?.querySelector(".sheet")?.classList.add("alya-profile-sheet", "alya-profile-half");
    if (!sheetEl) return;
    sheetEl.dataset.pf = uid;
    const ov = sheetEl; let sig = profileSig(uid);
    S.live = () => {
      if (sheetEl !== ov) return;
      const now = profileSig(uid); if (now === sig) return; sig = now;
      const box = ov.querySelector(".sheet"), old = box && box.querySelector(".alya-profile-full"); if (!old) return;
      const top = box.scrollTop; old.replaceWith(profileBody(uid)); box.scrollTop = top;
    };
  }
  /* Pratinjau profil (banner, avatar + border, nametag, efek) di atas halaman pengaturan. Ikut berubah langsung saat pilihan diganti. */
  function profilePreview(uid) {
    const u = S.users[uid] || {}, b = BAN[S.cfg.banner || 0], bn = surl(u.banner);
    const fxo = fxOverlay(u, uid === S.uid ? fxDraft : null);
    return h("div", { class: "pf pf-live" + (fxo ? " has-fx" : ""), style: pfBgStyle(u.pfBg) },
      h("div", { class: "pf-b", style: bn ? `background:url("${bn}") center/cover` : `background:linear-gradient(120deg,${b[0]},${b[1]})` }),
      h("div", { class: "pf-a" }, avatar(uid, u.name, 72, false, true)),
      h("h2", { class: "profile-tag-heading" }, displayTag(u.name || "Anggota", { ...u, uid })), unEl(u, "un2", true),
      fxo);
  }
  function livePreview(uid) {
    const box = h("div", { class: "pf-live-wrap" }, profilePreview(uid));
    const ov = sheetEl; let sig = profileSig(uid);
    S.live = () => { if (sheetEl !== ov) return; const now = profileSig(uid); if (now === sig) return; sig = now; box.replaceChildren(profilePreview(uid)) };
    return box;
  }
  function toggle(k, label, onchange) {
    const on = localStorage.getItem(k) === "1";
    const b = h("button", { class: "tg" + (on ? " on" : ""), role: "switch", "aria-checked": String(on), "aria-label": label, onclick: async e => {
      e.stopPropagation();
      const nv = localStorage.getItem(k) !== "1";
      if (k === "notif" && nv && (!("Notification" in window) || await Notification.requestPermission() !== "granted")) return toast("Izin notifikasi ditolak browser");
      localStorage.setItem(k, nv ? "1" : "0"); b.classList.toggle("on", nv); b.setAttribute("aria-checked", String(nv)); onchange && onchange(nv); if (k === "notif") pushSync(nv);
    } }, h("i"));
    return b;
  }
  const myUpd = o => db.doc("users/" + S.uid).update(o);
  function bannerSec() {
    const u = S.users[S.uid] || {}, pv = h("div", { class: "bnp", style: surl(u.banner) ? `background:url("${surl(u.banner)}") center/cover` : "" }, h("span", {}, "Belum ada banner"));
    const f = h("input", { type: "file", accept: "image/png,image/jpeg,image/gif,image/webp", hidden: true, onchange: async e => {
      const x = e.target.files[0]; e.target.value = ""; if (!x) return;
      try { const r = await imgFor(x, { max: 1280, q: .82, dmax: 640, dq: .6 }); await myUpd({ banner: r.img }); pv.style.background = `url("${surl(r.img)}") center/cover`; toast("Banner diganti") } catch (y) { toast("Banner gagal: " + y.message) }
    } });
    return [pv, f, h("div", { class: "dr2" }, h("button", { class: "btn", onclick: () => f.click() }, "Pilih banner"), h("button", { class: "btn", onclick: () => myUpd({ banner: firebase.firestore.FieldValue.delete() }).then(() => { pv.style.background = ""; toast("Banner dihapus") }) }, "Hapus")),
      h("p", { class: "hint" }, hasUp ? "JPG, PNG, atau GIF." : "JPG atau PNG. GIF aktif setelah hosting diisi di setting.js.")];
  }
  const BP = [["Putih", "#ffffff"], ["Hitam", "#17121f"], ["Pink", "#ffc2dc"], ["Lilac", "#d9c9ff"], ["Langit", "#bfe6ff"], ["Mint", "#c4f2e0"], ["Peach", "#ffd7b8"]];
  const GP = [["#ff9ecb", "#b69cff"], ["#8fd3ff", "#b8f2e6"], ["#ffc98f", "#ff7d9c"], ["#2b2250", "#6b3fa0"], ["#111111", "#4a4a4a"], ["#f9d423", "#ff4e50"]];
  function bubbleSec() {
    const u = S.users[S.uid] || {}; let b = { m: "s", a: "#ffffff", b: "#b69cff", ang: 135, dim: .25, tc: "l", ...(u.bubble || {}) };
    const pv = h("div", { class: "bpv" }), ctl = h("div", {});
    const draw = () => pv.replaceChildren(h("div", { class: "bub cu own" + bubFx(b), style: bubStyle(b) }, h("div", { class: "txt" }, "Pesan kamu tampil seperti ini"), h("div", { class: "meta" }, h("time", {}, "09.21"))));
    const col = (k, l) => h("label", {}, l, h("input", { type: "color", value: hex(b[k]) || "#ffffff", oninput: e => { b[k] = e.target.value; draw() } }));
    const swatches = (list, fn) => h("div", { class: "sws" }, list.map(c => h("button", { type: "button", class: "swc", "aria-label": c[0], style: `background:${fn(c)}`, onclick: () => { Object.assign(b, c.length === 2 && c[0][0] === "#" ? { a: c[0], b: c[1] } : { a: c[1] }); build() } })));
    const st = h("p", { class: "hint" }, b.img ? "Gambar sudah dipilih" : "Belum ada gambar");
    const f = h("input", { type: "file", accept: "image/png,image/jpeg,image/gif,image/webp", hidden: true, onchange: async e => {
      const x = e.target.files[0]; e.target.value = ""; if (!x) return;
      try { const r = await imgFor(x, { max: 900, q: .8, dmax: 480, dq: .6 }); b.img = r.img; st.textContent = "Gambar sudah dipilih"; draw() } catch (y) { toast("Gambar gagal: " + y.message) }
    } });
    const build = () => {
      ctl.replaceChildren(...[h("div", { class: "tabs" }, [["s", "Warna"], ["g", "Gradasi"], ["i", "Gambar"]].map(([k, n]) => h("button", { type: "button", class: "btn sm" + (b.m === k ? " on" : ""), onclick: () => { b.m = k; if (k === "x" && !Object.hasOwn(BFX, b.fx)) b.fx = "bh"; build() } }, n))),
        b.m === "x" ? [h("p", { class: "hint" }, "Bubble beranimasi. Pesan teks kamu tampil dengan efek ini."), h("div", { class: "bfx-pick" }, Object.entries(BFX).map(([k, n]) => h("button", { type: "button", class: "bfx-opt" + (b.fx === k ? " on" : ""), "aria-pressed": String(b.fx === k), onclick: () => { b.fx = k; build() } }, h("span", { class: "bub cu bfx bfx-" + k, style: "--bt:#fff" }, h("span", { class: "bfx-t" }, n)))))] : null,
        b.m === "s" ? [swatches(BP, c => c[1]), col("a", "Warna bebas")] : null,
        b.m === "g" ? [swatches(GP, c => `linear-gradient(135deg,${c[0]},${c[1]})`), h("div", { class: "cr" }, col("a", "Warna 1"), col("b", "Warna 2")), h("label", {}, "Arah", h("input", { type: "range", min: 0, max: 360, value: b.ang, oninput: e => { b.ang = +e.target.value; draw() } }))] : null,
        b.m === "i" ? [f, h("button", { type: "button", class: "btn pri wide", onclick: () => f.click() }, ico("image", 18), "Pilih gambar"), st, h("label", {}, "Gelapkan gambar", h("input", { type: "range", min: 0, max: 70, value: b.dim * 100, oninput: e => { b.dim = e.target.value / 100; draw() } })),
          h("div", { class: "tabs" }, [["l", "Teks terang"], ["d", "Teks gelap"]].map(([k, n]) => h("button", { type: "button", class: "btn sm" + (b.tc === k ? " on" : ""), onclick: () => { b.tc = k; build(); draw() } }, n)))] : null].flat(9).filter(Boolean));
      draw();
    };
    build();
    return [pv, ctl, h("div", { class: "dr2" },
      h("button", { class: "btn pri", onclick: () => { if (b.m === "i" && !b.img) return toast("Pilih gambar dulu"); myUpd({ bubble: b }).then(() => toast("Bubble disimpan")) } }, "Simpan bubble"),
      h("button", { class: "btn", onclick: () => myUpd({ bubble: firebase.firestore.FieldValue.delete() }).then(() => { b = { m: "s", a: "#ffffff", b: "#b69cff", ang: 135, dim: .25, tc: "l" }; build(); toast("Kembali ke bawaan") }) }, "Reset"))];
  }
  /* Kunci border/efek: member harus membeli dulu (tombol Beli langsung di sini atau di Shop). Founder: semua terbuka. */
  const lockTag = (kind, id) => {
    if (fragments.unlocked(kind, id)) return null;
    return h("span", { class: "lk-tag", title: "Terkunci" }, h("i", { class: "lk-ico", "aria-hidden": "true" }), fragments.forSale(kind, id) ? (fragments.price(kind, id) === 0 ? "FREE" : fragments.fmt(fragments.price(kind, id))) : "Tidak dijual");
  };
  /* batang beli di bawah pilihan: muncul saat item terkunci sedang dipilih */
  function buyBar(kind, id, label, after) {
    const bar = h("div", { class: "lk-bar", role: "status" });
    if (!id || fragments.unlocked(kind, id)) { bar.hidden = true; return bar; }
    const sale = fragments.forSale(kind, id), price = fragments.price(kind, id), can = fragments.canAfford(kind, id);
    bar.append(h("i", { class: "lk-ico big", "aria-hidden": "true" }),
      h("span", { class: "lk-msg" }, h("b", {}, label + " terkunci"), h("small", {}, sale ? (price === 0 ? "Gratis! Ambil sekarang, dipakai selamanya." : "Beli sekali, dipakai selamanya. Harga " + fragments.fmt(price) + " fragment.") + (can ? "" : " Fragment kamu belum cukup.") : "Barang ini sedang tidak dijual.")),
      sale ? h("button", { type: "button", class: "btn sm pri", onclick: async () => { if (await fragments.buyItem(kind, id)) after() } }, price === 0 ? "Ambil Gratis" : "Beli " + fragments.fmt(price)) : null);
    return bar;
  }
  function frameSec() {
    const u = S.users[S.uid] || {};
    const saved = FR.some(f => f.id === u.frame) ? u.frame : "";
    let cur = saved, fx = (Array.isArray(u.frameFx) ? u.frameFx : []).filter(x => FX.includes(x));
    const pv = h("div", { class: "frpv" }), grid = h("div", { class: "frg" }), efx = h("div", { class: "tabs" }), barBox = h("div", {});
    const saveBtn = h("button", { class: "btn pri wide", style: "margin-top:10px", onclick: () => {
      if (cur && cur !== saved && !fragments.unlocked("frame", cur)) return toast("Border ini terkunci. Beli dulu lewat tombol Beli.");
      myUpd({ frame: cur || firebase.firestore.FieldValue.delete(), frameFx: cur && fx.length ? fx : firebase.firestore.FieldValue.delete() }).then(() => toast("Border disimpan")).catch(x => toast("Border gagal: " + x.message));
    } }, "Simpan border");
    const draw = () => {
      pv.replaceChildren(withFrame(avatarBase(S.uid, u.name, 84, false), 84, cur, fx));
      grid.replaceChildren(...[["", "Tanpa"], ...FR.map(f => [f.id, f.name])].map(([id, n]) => {
        const lk = id && id !== saved ? lockTag("frame", id) : null;
        return h("button", { type: "button", class: "frb" + (id === cur ? " on" : "") + (lk ? " locked" : ""), onclick: () => { cur = id; draw() } },
          id ? h("img", { src: FR.find(f => f.id === id).img, alt: "" }) : h("span", { class: "none" }, "\u2205"), n, lk);
      }));
      efx.replaceChildren(...(C.frameFx || []).map(([k, n]) => h("button", { type: "button", class: "btn sm" + (fx.includes(k) ? " on" : ""), onclick: () => { fx = fx.includes(k) ? fx.filter(x => x !== k) : [...fx, k]; draw() } }, n)));
      const need = cur && cur !== saved && !fragments.unlocked("frame", cur);
      barBox.replaceChildren(buyBar("frame", need ? cur : "", (FR.find(f => f.id === cur) || {}).name || "Border", draw));
      saveBtn.disabled = !!need;
    };
    draw();
    const off = fragments.sub(() => { if (!pv.isConnected) return off(); draw() });
    return [pv, grid, barBox, h("label", {}, "Efek animasi border (pilih satu atau lebih)"), efx, saveBtn,
      h("p", { class: "hint" }, fragments.isFounder() ? "Founder: semua border terbuka." : "Border bergembok dibuka dengan Fragment. Beli di sini atau di Shop (Profil Stream).")];
  }
  /* Efek profil bergambar: poster + judul + deskripsi seperti menu efek Discord. Efek terkunci bisa dipratinjau lalu dibeli langsung dari sini. */
  function fxSec() {
    const u = S.users[S.uid] || {};
    let saved = imgFx(u.profileEffect) ? u.profileEffect : "", cur = saved; fxDraft = null;
    const info = h("div", { class: "pfxp-cur", "aria-live": "polite" }), grid = h("div", { class: "pfxp-grid", role: "radiogroup", "aria-label": "Efek profil" }), barBox = h("div", {});
    const isLocked = id => !!id && id !== saved && !fragments.unlocked("fx", id);
    const save = h("button", { type: "button", class: "btn pri", onclick: async () => {
      if (isLocked(cur)) return toast("Efek ini terkunci. Beli dulu lewat tombol Beli.");
      try {
        /* Rules mewajibkan efek (selain founder) ada di inventory server. Cek dulu supaya pesan galatnya jelas, bukan "Missing or insufficient permissions". */
        if (cur && !isF()) {
          let have = false;
          try { have = (await db.doc("users/" + S.uid + "/inventory/fx_" + cur).get()).exists } catch {}
          if (!have) return toast("Efek ini belum ada di inventory kamu. Beli atau ambil dulu lewat tombol Beli.");
        }
        await myUpd({ profileEffect: cur || firebase.firestore.FieldValue.delete() });
        saved = cur; fxDraft = null; toast(cur ? "Efek profil disimpan" : "Efek profil dihapus"); draw();
      } catch (x) {
        if (x && x.code === "permission-denied") {
          /* Bantu cari penyebab: tampilkan isi dokumen yang biasanya membuat rules menolak, di konsol dan di pesan. */
          const me = S.users[S.uid] || {}, hints = [];
          const okImg = s => !s || /^data:image\/(png|jpeg|webp|gif);base64,/.test(s) || /^\/api\/media\/file\?/.test(s) || /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\//.test(s) || /^https:\/\/res\.cloudinary\.com\//.test(s);
          if (!okImg(me.banner)) hints.push("banner");
          if (!okImg(me.photo)) hints.push("foto");
          console.warn("Efek profil ditolak. Dokumen user:", { ...me, banner: String(me.banner || "").slice(0, 120), photo: String(me.photo || "").slice(0, 120) });
          toast("Efek profil ditolak server" + (hints.length ? " (cek: " + hints.join(", ") + ")" : "") + ". Publish ulang firestore.rules lalu coba lagi.");
        } else toast("Efek profil gagal: " + (x && x.message))
      }
    } }, "Simpan efek");
    const reset = h("button", { type: "button", class: "btn", onclick: () => pick(saved) }, "Batalkan");
    const pv = () => { const w = sheetEl && sheetEl.querySelector(".pf-live-wrap"); if (w) w.replaceChildren(profilePreview(S.uid)) };
    const pick = id => { cur = id; fxDraft = id; pv(); draw() };
    const draw = () => {
      const f = imgFx(cur), same = cur === saved;
      info.replaceChildren(h("b", {}, f ? f.name : "Tanpa efek"), h("span", {}, f ? f.desc : "Pilih efek di bawah. Efek tampil di atas profilmu dan terlihat oleh semua orang."));
      grid.replaceChildren(...[null, ...IMG_FX].map(x => {
        const lk = x && x.id !== saved ? lockTag("fx", x.id) : null;
        return h("button", { type: "button", role: "radio", "aria-checked": String(x ? cur === x.id : !cur), class: "pfxp-it" + ((x ? cur === x.id : !cur) ? " on" : "") + (lk ? " locked" : ""), onclick: () => pick(x ? x.id : "") },
          x ? h("span", { class: "pfxp-th" }, h("img", { src: x.poster, alt: "", loading: "lazy", decoding: "async" }), lk) : h("span", { class: "pfxp-th none" }, "\u2205"),
          h("span", {}, x ? x.name : "Tanpa efek"));
      }));
      barBox.replaceChildren(buyBar("fx", isLocked(cur) ? cur : "", f ? f.name : "Efek", draw));
      save.disabled = same || isLocked(cur); reset.disabled = same;
    };
    draw();
    const off = fragments.sub(() => { if (!grid.isConnected) return off(); draw() });
    return [info, grid, barBox, h("div", { class: "pfxp-act" }, reset, save),
      h("p", { class: "hint" }, (fragments.isFounder() ? "Founder: semua efek terbuka. " : "Efek bergembok dibuka dengan Fragment. ") + "Jika HP kamu mengaktifkan \"kurangi gerak\", efek tampil diam.")];
  }
  function settings(only) {
    closeMenus(); waFullNext = true;
    const u = S.users[S.uid] || {};
    const nm = h("input", { value: u.name || "", maxlength: 20, "aria-label": "Nama tampilan" });
    const bio = h("input", { value: u.bio || "", maxlength: 120, placeholder: "Tulis bio singkat", "aria-label": "Bio" });
    const un = h("input", { value: u.username || "", maxlength: 20, placeholder: "username", autocapitalize: "none", autocomplete: "off", spellcheck: "false", "aria-label": "Username",
      oninput: e => { e.target.value = e.target.value.replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9._]/g, "") } });
    const f = h("span", { hidden: true });
    const sec = (t, ...k) => h("section", { class: "sec" }, h("h3", {}, t), k);
    const row = (l, c) => h("div", { class: "row" }, h("span", { class: "nm" }, l), c);
    const settingsContent = h("div", {}, h("h2", { class: "t" }, "Pengaturan"),
      sec("Profil", h("div", { class: "ph" }, avatar(S.uid, u.name, 60, false), f, h("button", { class: "btn", onclick: uploadPhoto }, "Ganti foto")),
        h("label", {}, "Nama tampilan", nm),
        h("label", {}, "Username", h("div", { class: "unw" }, h("span", {}, "@"), un)),
        h("p", { class: "hint" }, "3-20 karakter: huruf kecil, angka, titik, garis bawah. Bisa dipakai untuk mention."),
        h("label", {}, "Bio", bio),
        h("button", { class: "btn pri", onclick: async () => {
          const n = nm.value.trim(); if (!n) return;
          try { await myUpd({ name: n, bio: bio.value.trim() }); await auth.currentUser.updateProfile({ displayName: n }) } catch (x) { return toast("Profil gagal disimpan: " + x.message) }
          try { await setUsername(S.uid, un.value); toast("Profil disimpan") } catch (x) { toast("Profil disimpan, username gagal: " + x.message) }
        } }, "Simpan profil")),
      sec("Custom nama & animasi", nameTagSec(nm)),
      sec("Nameplate", plateSec()),
      FR.length ? sec("Border avatar", frameSec()) : null,
      sec("Efek profil", fxSec()),
      sec("Banner profil", bannerSec()),
      sec("Warna latar profil", h("p", { class: "hint" }, "Latar halaman profil: warna polos atau gradasi."), h("button", { class: "btn pri", onclick: openBgPicker }, ico("palette", 17), "Atur warna latar")),
      sec("Bubble chat", bubbleSec()),
      sec("Tampilan", h("label", {}, "Tema aplikasi"), themeRow(), row("Mode gelap (tema bawaan)", toggle("dark", "Mode gelap", applyTheme)), row("Gaya chat ala Discord (tanpa bubble)", toggle("dc", "Gaya chat Discord", v => document.body.classList.toggle("dc", v))), row("Mode hemat (tanpa blur, kaca, dan glow nama)", toggle("lite", "Mode hemat", v => { document.body.classList.toggle("lite", v); toast(v ? "Mode hemat aktif" : "Mode hemat mati. Muat ulang halaman untuk efek kaca dan glow penuh") })), row("Tampilan aplikasi (tombol, warna, bentuk)", h("button", { class: "btn sm", onclick: openUiCustom }, "Atur"))),
      sec("Notifikasi", row("Pengumuman founder dan pesan baru", toggle("notif", "Notifikasi pengumuman dan pesan baru"))),
      staffAny() ? sec(isF() ? "Founder" : "Moderasi", h("button", { class: "btn", onclick: () => panel() }, isF() ? "Buka panel founder" : "Buka panel moderasi")) : null,
      sec("Akun", h("button", { class: "btn danger", onclick: logout }, "Keluar")));
    const sections = [...settingsContent.children].filter(el => el.classList && el.classList.contains("sec"));
    const categories = [
      ["user-round", "Profil", "Foto, nama, username dan bio"],
      ["type", "Nama & animasi", "Animasi, font, dan warna nama"],
      ["circle-user-round", "Border avatar", "Bingkai dan efek animasi"],
      ["sparkles", "Efek profil", "Menu efek ala Discord dan intensitas"],
      ["image", "Banner profil", "Foto sampul akun"],
      ["message-circle", "Bubble chat", "Warna dan latar pesan"],
      ["palette", "Tampilan", "Tema gelap, mode hemat, dan tampilan aplikasi"],
      ["bell", "Notifikasi", "Pengingat pesan baru"],
      ["shield", isF() ? "Founder" : "Moderasi", "Pengelolaan komunitas"],
      ["log-out", "Akun", "Keluar dari akun"],
      ["palette", "Warna latar profil", "Warna polos atau gradasi"],
      ["crown", "Nameplate", "Plat nama di belakang namamu, bisa dibeli di sini"]
    ];
    const available = sections.map(secEl => {
      const heading = secEl.querySelector("h3")?.textContent || "";
      const idx = heading === "Custom nama & animasi" ? 1 : heading === "Border avatar" ? 2 : heading === "Efek profil" ? 3 : heading === "Banner profil" ? 4 : heading === "Bubble chat" ? 5 : heading === "Tampilan" ? 6 : heading === "Notifikasi" ? 7 : heading === "Founder" || heading === "Moderasi" ? 8 : heading === "Akun" ? 9 : heading === "Warna latar profil" ? 10 : heading === "Nameplate" ? 11 : 0;
      return { secEl, idx };
    });
    const openCategory = ({secEl,idx}) => {
      const info = categories[idx];
      waFullNext = true;
      const page = h("div", {class:"profile-settings-page"},
        h("div", {class:"profile-settings-heading"},
          h("button", {class:"profile-settings-back", "aria-label":"Kembali ke pengaturan", onclick:settings}, ico("arrow-left",22)),
          h("div", {}, h("h2", {class:"t"}, info[1]), h("p", {class:"hint"}, info[2]))), secEl);
      sheet(page);
      if (idx <= 4 || idx === 11) { page.querySelector(".profile-settings-heading").after(livePreview(S.uid)); }
    };
    /* settings(indeks) membuka kategori itu langsung (dipakai kartu di halaman Profil). Event klik bukan angka, jadi tetap membuka daftar. */
    if (typeof only === "number") { const hit = available.find(x => x.idx === only); if (hit) return openCategory(hit); }
    waFullNext = true;
    sheet(h("div", {class:"profile-settings-home"},
      h("div", {class:"profile-settings-intro"}, h("button", {class:"profile-settings-back", "aria-label":"Kembali ke profil", onclick:()=>profile(S.uid)}, ico("arrow-left",22)), h("h2", {class:"t"}, "Pengaturan profil"), h("p", {class:"hint"}, "Pilih bagian yang ingin kamu atur.")),
      h("div", {class:"profile-settings-menu"}, ...available.map(entry => {
        const info = categories[entry.idx];
        return h("button", {type:"button", class:"profile-settings-item", onclick:()=>openCategory(entry)},
          h("span", {class:"profile-settings-icon"}, ico(info[0],21)),
          h("span", {class:"profile-settings-item-copy"}, h("strong",{},info[1]),h("small",{},info[2])),
          ico("chevron-right",19));
      }))));
  }
  async function logout() { if (await ask("Yakin mau keluar?", "Keluar")) { await pushDrop(); auth.signOut().then(() => location.reload()) } }

  /* ---------- panel founder / moderasi ---------- */
  function roleForm(init) {
    let r = { name: "", a: "#ff6fb1", b: "#8a6bff", font: FONTS[0], glitch: false, bm: "w", bw: 1.5, bcol: "#ffffff", glow: false, perms: [], ...(init || {}) };
    const prev = h("div", { class: "prev" }), draw = () => prev.replaceChildren(ribbon({ ...r, name: r.name || "Preview" }));
    const col = (k, l) => h("label", {}, l, h("input", { type: "color", value: hex(r[k]) || "#ffffff", oninput: e => { r[k] = e.target.value; draw() } }));
    const sw = (get, set, l) => { const b = h("button", { type: "button", class: "tg" + (get() ? " on" : ""), role: "switch", "aria-checked": String(!!get()), "aria-label": l, onclick: () => { set(!get()); b.classList.toggle("on", !!get()); b.setAttribute("aria-checked", String(!!get())); draw() } }, h("i")); return h("div", { class: "row" }, h("span", { class: "nm" }, l), b) };
    const fonts = h("div", { class: "fg" }, FONTS.map(f => h("button", { type: "button", class: "fb" + (r.font === f ? " on" : ""), style: `font-family:'${f}'`, onclick: e => { r.font = f; fonts.querySelectorAll(".fb").forEach(x => x.classList.toggle("on", x === e.currentTarget)); draw() } }, f)));
    const bm = h("div", { class: "tabs" }, [["w", "Putih"], ["c", "Warna"], ["g", "Gradasi"]].map(([k, n]) => h("button", { type: "button", class: "btn sm" + (r.bm === k ? " on" : ""), onclick: e => { r.bm = k; bm.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === e.currentTarget)); draw() } }, n)));
    draw();
    return h("div", {},
      h("label", {}, "Nama role", h("input", { placeholder: "Nama role", maxlength: 16, value: r.name, oninput: e => { r.name = e.target.value; draw() } })),
      prev, h("div", { class: "cr" }, col("a", "Warna 1"), col("b", "Warna 2")),
      h("label", {}, "Font (" + FONTS.length + " pilihan)"), fonts, sw(() => r.glitch, v => r.glitch = v, "Efek glitch"),
      h("label", {}, "Border"), bm, col("bcol", "Warna border (mode Warna)"), sw(() => r.bw === 3, v => r.bw = v ? 3 : 1.5, "Border tebal"), sw(() => r.glow, v => r.glow = v, "Cahaya di sekeliling"),
      h("label", {}, "Hak akses"), C.permList.map(([k, l]) => sw(() => r.perms.includes(k), v => { r.perms = r.perms.filter(x => x !== k); if (v) r.perms.push(k) }, l)),
      h("button", { class: "btn pri wide", style: "margin-top:12px", onclick: () => {
        const n = r.name.trim(), id = r.id || n.toLowerCase().replace(/\W+/g, "-"); if (!id || !n) return toast("Isi nama role");
        db.doc("roles/" + id).set({ name: n, a: r.a, b: r.b, font: r.font, glitch: !!r.glitch, bm: r.bm, bw: r.bw, bcol: r.bcol, glow: !!r.glow, perms: r.perms }).then(() => { toast("Role disimpan"); panel("r") });
      } }, r.id ? "Simpan perubahan" : "Buat role"));
  }
  function rolePick(id) {
    const u = S.users[id] || {}, F = isF();
    sheet(h("div", {}, h("h2", { class: "t" }, "Ganti role " + (u.name || "")),
      Object.entries(S.roles).filter(([k]) => F || k !== "founder").map(([k]) => h("button", { class: "mi", onclick: async () => { await db.doc("users/" + id).update({ role: k }); toast("Role diganti"); panel("a") } }, badge(k), k === u.role ? h("small", { class: "hint" }, "sekarang") : null))));
  }
  const put = (el, ...k) => el.append(...k.flat(9).filter(x => x != null && x !== false));
  const KEEP = ["founder", "member"];
  async function delRole(id) {
    const n = Object.entries(S.users).filter(([, u]) => u.role === id);
    if (!await ask("Hapus role " + S.roles[id].name + "?" + (n.length ? " " + n.length + " anggota jadi Member." : ""), "Hapus")) return;
    const b = db.batch(); n.forEach(([k]) => b.update(db.doc("users/" + k), { role: "member" })); b.delete(db.doc("roles/" + id)); await b.commit(); panel("r");
  }
  const canSetLevel = () => isF() || S.users[S.uid]?.role === 'owner';
  function levelEditor(id) {
    if (!canSetLevel()) return;
    const u = S.users[id] || {}, current = userLevel(id), style = u.levelStyle || {};
    const number = h('input', {type:'number', min:'1', max:'99999', step:'1', value:String(current)});
    const fonts = h('select', {}, ...[...new Set(tagFonts)].map(font => h('option',{value:font,selected:font===(style.font||'Fredoka')},font)));
    const a = h('input',{type:'color',value:tagHex(style.color1,'#ffd36e')});
    const b = h('input',{type:'color',value:tagHex(style.color2,'#ff66c4')});
    const preview = h('div',{class:'prev'});
    const draw = () => {
      const n = Number(number.value), eligible = Number.isInteger(n) && n >= 1000;
      preview.replaceChildren(h('span',{class:'level-number'+(eligible?' level-legendary':''),style:`--level-a:${a.value};--level-b:${b.value};font-family:'${fonts.value}',sans-serif`},'Lv. '+(n||1)));
    };
    for (const el of [number,fonts,a,b]) el.addEventListener('input',draw);
    draw();
    sheet(h('div',{},h('h2',{class:'t'},'Atur level — '+(u.name||'Anggota')),
      h('label',{},'Level (1–99999)',number),h('p',{class:'hint'},'Font dan gradasi khusus level 1000+. Level di bawah 1000 tampil standar.'),
      h('label',{},'Font angka level',fonts),h('div',{class:'cr'},h('label',{},'Warna 1',a),h('label',{},'Warna 2',b)),preview,
      h('button',{class:'btn pri wide',onclick:async()=>{
        const n=Number(number.value);
        if(!Number.isInteger(n)||n<1||n>99999)return toast('Level harus 1–99999');
        try { await db.doc('users/'+id).update({levelOverride:n,levelStyle:{font:fonts.value,color1:a.value,color2:b.value}});toast('Level berhasil disimpan');panel('a'); }
        catch(e){toast('Gagal menyimpan level: '+e.message)}
      }},'Simpan level')));
  }
  function iconEditor(id) {
    const u = S.users[id] || {}, chosen = new Set(iconIds(u));
    const grid = h("div", { class: "ic-pick" }), preview = h("div", { class: "ic-prev" });
    const prev = () => preview.replaceChildren(displayTag(u.name || "Anggota", { ...u, uid: id, icons: [...chosen] }));
    const paint = () => grid.replaceChildren(...Object.entries(USER_ICONS).map(([k, v]) => h("button", { type: "button", class: "ic-opt" + (chosen.has(k) ? " on" : ""), "aria-pressed": String(chosen.has(k)), onclick: () => { chosen.has(k) ? chosen.delete(k) : chosen.add(k); paint(); prev(); } },
      h("img", { class: "uic-" + k, src: v.src, alt: "", width: 34, height: 34, draggable: "false" }), h("span", {}, v.label))));
    paint(); prev();
    sheet(h("div", {}, h("h2", { class: "t" }, "Atur ikon — " + (u.name || "Anggota")),
      h("p", { class: "hint" }, "Ikon tampil di samping username di timeline, chat global, chat pribadi, dan daftar anggota. Pilih sampai 4."), grid, preview,
      h("button", { class: "btn pri wide", onclick: async () => {
        try { await db.doc("users/" + id).update({ icons: chosen.size ? [...chosen] : firebase.firestore.FieldValue.delete() }); toast("Ikon berhasil disimpan"); panel("a"); }
        catch (e) { toast("Gagal menyimpan ikon: " + e.message) }
      } }, "Simpan ikon")));
  }
  const staffAny = () => isF() || canSetLevel() || ["block", "setrole", "banip"].some(can);
  /* ---------- Panel Founder -> Item: tambah border GIF (ukuran bisa diatur) dan efek profil GIF ---------- */
  const ITEM_MAX_MB = 8; /* sama dengan MAX_IMAGE_BYTES di lib/server/media.mjs */
  const FILE_ACCEPT = "image/gif,image/png,image/webp,image/apng,.gif,.png,.apng,.webp";
  const EXT_MIME = { gif: "image/gif", png: "image/png", apng: "image/png", webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg" };
  /* Samakan MIME: .apng / image/apng -> image/png; MIME kosong (umum di Android file manager) ditebak dari ekstensi. Isi file tidak diubah. */
  function fixMime(f) {
    const ext = ((f.name || "").split(".").pop() || "").toLowerCase();
    let t = f.type;
    if (t === "image/apng" || t === "image/vnd.mozilla.apng") t = "image/png";
    else if (!t || t === "application/octet-stream") t = EXT_MIME[ext] || t;
    return t === f.type ? f : new File([f], f.name || "item." + (ext || "png"), { type: t });
  }
  /* GIF selalu dianggap animasi; APNG (chunk acTL sebelum IDAT) dan WebP animasi (flag VP8X) dibaca dari header */
  async function isAnim(f) {
    if (f.type === "image/gif") return true;
    const b = new Uint8Array(await f.slice(0, 65536).arrayBuffer());
    if (f.type === "image/webp") return b[12] === 0x56 && b[13] === 0x50 && b[14] === 0x38 && b[15] === 0x58 && (b[20] & 2) === 2;
    if (f.type === "image/png") {
      const dv = new DataView(b.buffer);
      for (let p = 8; p + 8 <= b.length;) {
        const ty = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
        if (ty === "acTL") return true;
        if (ty === "IDAT") return false;
        p += 12 + dv.getUint32(p);
      }
    }
    return false;
  }
  /* Khusus Panel Founder: gambar animasi (GIF/APNG/WebP animasi) diunggah apa adanya supaya animasinya utuh; gambar diam tetap lewat imgFor (dikecilkan) */
  async function founderImg(f, o) {
    f = fixMime(f);
    if (/^image\/(gif|png|webp)$/.test(f.type) && await isAnim(f)) return { img: await itemFile(f) };
    return imgFor(f, o);
  }
  async function itemFile(f) {
    /* file diunggah langsung apa adanya (tanpa canvas) */
    f = fixMime(f);
    if (!/^image\/(gif|png|webp)$/.test(f.type)) throw new Error("pakai GIF, PNG/APNG, atau WebP (latar transparan)");
    if (f.size > ITEM_MAX_MB * 1048576) throw new Error("file " + (f.size / 1048576).toFixed(1) + " MB, maksimal " + ITEM_MAX_MB + " MB");
    if (hasUp) return (await up(f, "Item")).url;
    if (f.size > 280000) throw new Error("file di atas 280 KB butuh hosting (isi upload di setting.js)");
    return await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error("file gagal dibaca")); r.readAsDataURL(f) });
  }
  /* gambar karakter kartu gacha: lewat hosting bila ada, kalau tidak dikecilkan jadi data kecil (imgFor) */
  async function cardImage(f) {
    f = fixMime(f);
    if (!/^image\/(gif|png|jpe?g|webp)$/.test(f.type)) throw new Error("pakai PNG/APNG, JPG, WebP, atau GIF");
    return (await founderImg(f, { max: 720, q: .82, dmax: 480, dq: .74 })).img;
  }
  function itemsAdmin() {
    let kind = "frame", src = "", still = "", scale = 1.5, name = "", desc = "";
    const me0 = S.users[S.uid] || {};
    const prev = h("div", { class: "ci-prev" }), kindTabs = h("div", { class: "tabs" }), info = h("p", { class: "hint" });
    const rngRow = h("label", {}, "");
    const rng = h("input", { type: "range", min: Math.round(SCALE_MIN * 100), max: Math.round(SCALE_MAX * 100), value: 150, "aria-label": "Ukuran border", oninput: e => { scale = clampScale(e.target.value / 100); draw() } });
    const nameIn = h("input", { maxlength: 24, placeholder: "Nama item", "aria-label": "Nama item", oninput: e => { name = e.target.value } });
    const descIn = h("input", { maxlength: 120, placeholder: "Deskripsi efek (opsional)", "aria-label": "Deskripsi", oninput: e => { desc = e.target.value } });
    const picker = (label, set) => { const f = h("input", { type: "file", accept: FILE_ACCEPT, hidden: true, onchange: async e => { const x = e.target.files[0]; e.target.value = ""; if (!x) return; try { toast("Mengunggah..."); set(await itemFile(x)); draw(); toast("File siap") } catch (y) { toast("Gagal: " + y.message) } } }); return [f, h("button", { type: "button", class: "btn wide", onclick: () => f.click() }, label)] };
    const [mainIn, mainBtn] = picker("Pilih GIF / PNG / APNG / WebP", v => { src = v });
    const [stillIn, stillBtn] = picker("Versi diam (opsional, untuk mode kurangi gerak)", v => { still = v });
    const draw = () => {
      kindTabs.replaceChildren(...[["frame", "Border avatar"], ["fx", "Efek profil"], ["plate", "Nameplate"]].map(([k, n]) => h("button", { type: "button", class: "btn sm" + (kind === k ? " on" : ""), onclick: () => { kind = k; draw() } }, n)));
      const ok = surl(src);
      if (!ok) prev.replaceChildren(h("span", { class: "hint" }, "Belum ada gambar"));
      else if (kind === "plate") prev.replaceChildren(h("div", { class: "lbr cm-row np", style: `--np:url("${ok}")`, role: "img", "aria-label": "Pratinjau nameplate" }, avatarBase(S.uid, me0.name, 46, false), h("div", { class: "lc2" }, h("span", { class: "cm-name" }, h("span", { class: "nm" }, name || me0.name || "Nama")))));
      else if (kind === "frame") prev.replaceChildren(withFrame(avatarBase(S.uid, me0.name, 84, false), 84, { id: "preview", name, img: ok, scale }, []));
      else prev.replaceChildren(h("div", { class: "pf pf-live has-fx ci-pfx" }, h("div", { class: "pfx-img" }, h("img", { src: ok, alt: "" }))));
      rngRow.replaceChildren("Ukuran border: " + scale.toFixed(2) + "x lebar avatar", rng); rngRow.hidden = kind !== "frame"; descIn.hidden = kind !== "fx"; stillBtn.hidden = kind === "plate";
      info.textContent = kind === "plate" ? "Nameplate: gambar lebar (disarankan sekitar 450x84, rasio 5:1) yang tampil di belakang nama di komunitas, leaderboard, komentar, dan timeline (tidak di chat). Semua member bisa memilihnya di Edit profil." : kind === "frame" ? "Border: gambar transparan dengan lubang bulat di tengah. Geser ukuran sampai pas dengan foto avatar." : "Efek profil: overlay transparan rasio 450x880 yang tampil di atas kartu profil.";
    };
    const add = h("button", { type: "button", class: "btn pri wide", onclick: async () => {
      const n = name.trim(); if (!n) return toast("Isi nama item"); if (!surl(src)) return toast("Pilih file dulu");
      const doc = { kind, name: n, src, at: ts() }; if (kind !== "plate" && surl(still)) doc.still = still; if (kind === "frame") doc.scale = scale; else if (kind === "fx" && desc.trim()) doc.desc = desc.trim();
      try { await db.doc("customItems/" + newCustomId()).set(doc); toast("Item ditambahkan. Atur harganya di tab Shop."); panel("i") } catch (x) { toast("Gagal menyimpan: " + x.message) }
    } }, "Tambah item");
    draw();
    const rows = Object.entries(S.customDocs || {}).sort((a, b) => (b[1].at && b[1].at.toMillis ? b[1].at.toMillis() : 0) - (a[1].at && a[1].at.toMillis ? a[1].at.toMillis() : 0)).map(([id, v]) => {
      const thumb = surl(v.src); let sc = clampScale(v.scale ?? 1.5);
      const lab = h("small", { class: "hint" }, v.kind === "frame" ? "Ukuran " + sc.toFixed(2) + "x" : v.kind === "plate" ? "Nameplate" : "Efek profil");
      const r = v.kind === "frame" ? h("input", { type: "range", min: Math.round(SCALE_MIN * 100), max: Math.round(SCALE_MAX * 100), value: Math.round(sc * 100), "aria-label": "Ukuran " + v.name, oninput: e => { sc = clampScale(e.target.value / 100); lab.textContent = "Ukuran " + sc.toFixed(2) + "x" } }) : null;
      return h("div", { class: "ci-row" },
        h("span", { class: "fr-pth" }, thumb ? h("img", { src: thumb, alt: "", loading: "lazy" }) : null),
        h("span", { class: "nm" }, v.name, lab), r,
        r ? h("button", { type: "button", class: "btn sm", onclick: () => db.doc("customItems/" + id).update({ scale: sc }).then(() => toast("Ukuran disimpan")).catch(x => toast("Gagal: " + x.message)) }, "Simpan") : null,
        h("button", { type: "button", class: "btn sm", onclick: async () => { if (await ask("Hapus " + v.name + "? Anggota yang sudah membelinya kehilangan item ini.", "Hapus")) db.doc("customItems/" + id).delete().then(() => { toast("Item dihapus"); panel("i") }).catch(x => toast("Gagal: " + x.message)) } }, "Hapus"));
    });
    return h("div", { class: "ci" }, h("p", { class: "hint" }, "Border dan efek buatan founder muncul di Pengaturan dan Shop (terkunci untuk member, beli dengan Fragment). Nameplate bebas dipilih semua member di Edit profil."),
      kindTabs, prev, info, mainIn, mainBtn, stillIn, stillBtn, h("label", {}, "Nama", nameIn), rngRow, descIn, add,
      h("h3", { class: "lbs" }, "Item kustom (" + rows.length + ")"), rows.length ? rows : h("p", { class: "hint" }, "Belum ada item kustom."));
  }
  function panel(tab, edit) {
    closeMenus(); const F = isF(); if (!staffAny()) return;
    const T = F ? [["k", "Komunitas"], ["r", "Role"], ["a", "Anggota"], ["b", "Blokir"], ["c", "Broadcast"], ["s", "Shop"], ["i", "Item"], ["g", "Kartu"]] : [["a", "Anggota"], ["b", "Blokir"]], body = h("div", {}); tab = tab || T[0][0];
    if (tab === "k" && F) {
      const nm = h("input", { value: S.cfg.name || C.appName }), bd = h("input", { value: S.cfg.badge || "" }); let sel = S.cfg.banner || 0;
      let groupPhoto = S.cfg.groupPhoto || "";
      const photoPreview = h("div", { class: "wa-group-photo-preview" });
      const paintPhoto = () => photoPreview.replaceChildren(groupPhoto && surl(groupPhoto) ? h("img", { src: surl(groupPhoto), alt: "Foto profil grup" }) : h("span", {}, "👥"));
      paintPhoto();
      const photoInput = h("input", { type: "file", accept: FILE_ACCEPT + ",image/jpeg,.jpg,.jpeg", style: "display:none", onchange: async e => {
        const file = e.target.files?.[0]; if (!file) return;
        try { const result = await founderImg(file, { max: 640, q: .8 }); groupPhoto = result.img; paintPhoto(); toast("Foto siap disimpan"); }
        catch (err) { toast("Gagal memproses foto: " + err.message); }
      } });
      const borderOptions = ["none", "mint", "emerald", "gold", "violet", "ocean"];
      let groupBorder = borderOptions.includes(S.cfg.groupBorder) ? S.cfg.groupBorder : "none";
      const borderPicker = h("div", { class: "wa-group-border-picker" }, ...borderOptions.map(value => h("button", { type: "button", class: "wa-border-choice" + (groupBorder === value ? " chosen" : ""), onclick: () => { groupBorder = value; borderPicker.querySelectorAll("button").forEach(b => b.classList.toggle("chosen", b.dataset.border === value)); } , "data-border": value }, h("span", { class: "wa-border-dot wa-border-" + value }), value === "none" ? "Tanpa border" : value)));

      /* banner grup custom + border (hanya founder: tab ini cuma ada untuk founder, dan rules menolak selain founder) */
      let groupBanner = S.cfg.groupBanner || "", groupBannerBorder = GBN_BORDERS.includes(S.cfg.groupBannerBorder) ? S.cfg.groupBannerBorder : "none";
      const gbPrev = h("div", { class: "gbn-prev" });
      const paintGb = () => { gbPrev.className = "gbn-prev gbn gbn-" + groupBannerBorder; gbPrev.replaceChildren(groupBanner && surl(groupBanner) ? h("img", { class: "gbn-img", src: surl(groupBanner), alt: "Banner grup" }) : h("span", { class: "gbn-empty" }, "Belum ada banner grup")) };
      paintGb();
      const gbInput = h("input", { type: "file", accept: FILE_ACCEPT + ",image/jpeg,.jpg,.jpeg", style: "display:none", onchange: async e => {
        const file = e.target.files?.[0]; if (!file) return;
        try { toast("Memproses banner..."); const r = await founderImg(file, { max: 1280, q: .82, dmax: 640, dq: .6 }); groupBanner = r.img; paintGb(); toast("Banner siap disimpan") }
        catch (err) { toast("Gagal memproses banner: " + err.message) }
        e.target.value = "";
      } });
      const gbPick = h("div", { class: "wa-group-border-picker" }, ...GBN_BORDERS.map(v => h("button", { type: "button", class: "wa-border-choice" + (groupBannerBorder === v ? " chosen" : ""), "data-gb": v, onclick: () => { groupBannerBorder = v; gbPick.querySelectorAll("button").forEach(b => b.classList.toggle("chosen", b.dataset.gb === v)); paintGb() } }, h("span", { class: "gbn-dot gbn-" + v }), v === "none" ? "Tanpa border" : v)));
      const sw = BAN.map((c, i) => h("button", { type: "button", class: "swc" + (i === sel ? " on" : ""), "aria-label": "Banner " + (i + 1), style: `background:linear-gradient(110deg,${c[0]},${c[1]})`, onclick: () => { sel = i; sw.forEach((x, j) => x.classList.toggle("on", j === i)) } }));
      put(body, h("label", {}, "Nama komunitas", nm), h("label", {}, "Badge komunitas", bd), h("label", {}, "Foto profil grup", photoPreview, photoInput, h("button", { class: "btn sm", onclick: () => photoInput.click() }, "Ganti foto"), h("button", { class: "btn sm", onclick: () => { groupPhoto = ""; paintPhoto(); } }, "Hapus foto")), h("label", {}, "Border grup"), borderPicker, h("label", {}, "Banner grup (GIF, PNG, JPG, WebP)"), gbPrev, gbInput, h("div", { class: "dr2" }, h("button", { class: "btn sm", onclick: () => gbInput.click() }, "Pilih banner"), h("button", { class: "btn sm", onclick: () => { groupBanner = ""; paintGb() } }, "Hapus banner")), h("label", {}, "Border banner"), gbPick, h("label", {}, "Warna banner"), h("div", { class: "sws" }, sw),
        h("button", { class: "btn pri", onclick: () => { if (!isF()) return; const DEL = firebase.firestore.FieldValue.delete(); db.doc("config/community").set({ name: nm.value, badge: bd.value, banner: sel, groupPhoto, groupBorder, groupBanner: groupBanner || DEL, groupBannerBorder: groupBanner ? groupBannerBorder : DEL }, { merge: true }).then(() => closeSheet()).catch(x => toast("Gagal menyimpan: " + x.message)) } }, "Simpan"));
    }
    if (tab === "s" && F) put(body, fragments.adminShop());
    if (tab === "i" && F) put(body, itemsAdmin());
    if (tab === "g" && F) put(body, gacha.adminCards());
    if (tab === "c" && F) {
      put(body, bcForm(() => panel("c")), h("h3", { class: "lbs" }, "Terkirim"),
        (S.bcs || []).length ? S.bcs.map(b => h("div", { class: "row" }, h("span", { class: "nm" }, kindName(b.kind) + " · " + b.title), h("button", { class: "btn sm", onclick: async () => { if (await ask("Hapus broadcast ini?", "Hapus")) db.doc("broadcasts/" + b.id).delete().then(() => panel("c")).catch(x => toast(x.message)) } }, "Hapus")))
          : h("p", { class: "hint" }, "Belum ada broadcast."));
    }
    if (tab === "r" && F) put(body, roleForm(edit && S.roles[edit] ? { ...S.roles[edit], id: edit } : null), h("h3", { class: "lbs" }, "Daftar role"),
      Object.keys(S.roles).map(id => h("div", { class: "row" }, h("span", { class: "nm" }, badge(id)), h("button", { class: "btn sm", onclick: () => panel("r", id) }, "Edit"),
        KEEP.includes(id) ? null : h("button", { class: "btn sm", onclick: () => delRole(id) }, "Hapus"))));
    if (tab === "a") put(body, Object.entries(S.users).filter(([id]) => F || canSetLevel() || id !== S.uid).map(([id, u]) => {
      const fo = u.role === "founder" || fIds().includes(id), prot = fo || (!F && ((S.roles[u.role] || {}).perms || []).includes("block"));
      return h("div", { class: "row" }, h("span", { class: "nm" }, u.name + (id === S.uid ? " (kamu)" : ""), iconsEl(u)), badge(u.role || "member"),
        can("setrole") && (F || !fo) ? h("button", { class: "btn sm", onclick: () => rolePick(id) }, "Ganti role") : null,
        S.cfg.founderUid === S.uid && id !== S.uid && id !== S.cfg.founderUid
          ? ((S.cfg.founderUids || []).includes(id)
            ? h("button", { class: "btn sm", onclick: async () => { if (!await ask("Cabut founder dari " + u.name + "?", "Cabut")) return; const b = db.batch(); b.update(db.doc("users/" + id), { role: "member" }); b.set(db.doc("config/community"), { founderUids: firebase.firestore.FieldValue.arrayRemove(id) }, { merge: true }); b.commit().then(() => toast("Founder dicabut")).catch(x => toast("Gagal: " + x.message)) } }, "Cabut founder")
            : fIds().length < 2 ? h("button", { class: "btn sm", onclick: async () => { if (!await ask("Jadikan " + u.name + " founder? Dia akan punya akses penuh seperti kamu.", "Jadikan")) return; const b = db.batch(); b.update(db.doc("users/" + id), { role: "founder" }); b.set(db.doc("config/community"), { founderUids: firebase.firestore.FieldValue.arrayUnion(id) }, { merge: true }); b.commit().then(() => toast("Founder ditambahkan")).catch(x => toast("Gagal: " + x.message)) } }, "Jadikan founder") : null)
          : null,
        canSetLevel() && (F || !fo) ? h("button", {class:"btn sm",onclick:()=>levelEditor(id)}, "Atur level") : null,
        F ? h("button", { class: "btn sm", onclick: () => iconEditor(id) }, "Atur ikon") : null,
        F ? h("button", { class: "btn sm", onclick: () => fragments.grant(id, u.name) }, "Fragment") : null,
        can("block") && !prot ? h("button", { class: "btn sm", onclick: () => db.doc("users/" + id).update({ banned: true }).then(() => botSay("goodbye", u.name || "Seorang anggota", id)).catch(x => toast("Gagal: " + x.message)) }, "Blokir") : null,
        can("banip") && !prot ? h("button", { class: "btn sm", onclick: async () => {
          try {
            const p = await ipDoc(id).get(), ip = p.exists && p.data().ip;
            if (!ip) return toast("IP user ini belum tercatat");
            await db.doc("bans/" + key(ip)).set({ ip, name: u.name }); toast("IP diblokir");
          } catch (x) { toast("Gagal blokir IP: " + x.message) }
        } }, "Blokir IP") : null);
    }));
    if (tab === "b") {
      const bu = can("block") ? Object.entries(S.users).filter(([, u]) => u.banned) : [], bi = can("banip") ? Object.entries(S.bans) : [];
      put(body, bu.map(([id, u]) => h("div", { class: "row" }, h("span", { class: "nm" }, u.name), h("button", { class: "btn sm", onclick: () => db.doc("users/" + id).update({ banned: false }) }, "Buka"))),
        bi.map(([id, b]) => h("div", { class: "row" }, h("span", { class: "nm" }, "IP " + b.ip + " (" + (b.name || "-") + ")"), h("button", { class: "btn sm", onclick: () => db.doc("bans/" + id).delete() }, "Buka"))),
        !bu.length && !bi.length ? h("p", { class: "hint" }, "Belum ada yang diblokir.") : null);
    }
    sheet(h("div", {}, h("div", { class: "tabs" }, T.map(([k, n]) => h("button", { class: "btn sm" + (k === tab ? " on" : ""), onclick: () => panel(k) }, n))), body));
    S.live = ["a", "b"].includes(tab) ? () => panel(tab) : null;
  }

  /* ---------- header, account menu, drawer ---------- */
  let popEl = null, drawerEl = null, scrimEl = null, attEl = null, rxEl = null;
  function closeMenus() {
    closeRx();
    for (const el of [popEl, drawerEl, scrimEl, attEl]) if (el) { el.classList.add("out"); el.style.animation = (el === drawerEl ? "slide-out .28s ease-in" : "fade-out .22s") + " both"; setTimeout(() => el.remove(), 290) }
    popEl = drawerEl = scrimEl = attEl = null; $("#me").setAttribute("aria-expanded", "false");
  }
  function openScrim() { scrimEl = h("div", { class: "scrim", onclick: closeMenus }); $("#app").append(scrimEl); scrimEl.style.zIndex = 25 }
  function accountMenu() {
    if (popEl) return closeMenus();
    closeMenus(); const u = S.users[S.uid] || {}, em = auth.currentUser && auth.currentUser.email;
    const item = (i, t, fn, cls = "", extra) => h("button", { class: "mi " + cls, role: "menuitem", onclick: fn }, ico(i, 22, 1.9), t, extra);
    const nt = toggle("notif", "Notifikasi"); nt.tabIndex = -1;
    popEl = h("div", { class: "pop lq", role: "menu" },
      h("div", { class: "who-card" }, avatar(S.uid, u.name, 46, false), h("div", {}, h("b", {}, u.name || "Saya"), iconsEl(u), h("span", {}, em || ""))),
      item("user", "Profil", () => { closeMenus(); profile(S.uid) }),
      item("gear", "Pengaturan", settings),
      h("div", { class: "mi", role: "menuitemcheckbox", tabindex: 0, onclick: () => nt.click(), onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); nt.click() } } }, ico("bell", 22, 1.9), "Notifikasi", nt),
      h("div", { class: "sep" }),
      item("out", "Keluar", () => { closeMenus(); logout() }, "red"));
    $("#app").append(popEl); lens(popEl, 18, 14); $("#me").setAttribute("aria-expanded", "true");
  }
  function drawer() {
    if (drawerEl) return closeMenus();
    closeMenus(); openScrim();
    const b = BAN[S.cfg.banner || 0], users = Object.entries(S.users).sort((x, y) => (x[1].name || "").localeCompare(y[1].name || ""));
    drawerEl = h("aside", { class: "drawer lq", "aria-label": "Menu komunitas" },
      h("div", { class: "dcard", style: `background:linear-gradient(130deg,${b[0]},${b[1]})` }, h("h2", {}, S.cfg.name || C.appName), h("p", {}, (S.cfg.badge ? S.cfg.badge + " · " : "") + users.length + " anggota")),
      statusStrip(),
      h("div", { class: "dh" }, "Anggota"),
      h("div", { class: "mlist" }, users.map(([id, u]) => h("button", { class: "mrow2" + plateHost(u), onclick: () => { closeMenus(); profile(id) } }, plateEl(u), avatar(id, u.name, 38, false), h("div", { class: "col" }, h("span", { class: "nm" }, u.name + (id === S.uid ? " (kamu)" : "")), unEl(u), badge(u.role || "member"))))),
      h("button", { class: "btn", onclick: infoOpen }, ico("megaphone", 18), "Info & Update"), h("button", { class: "btn", onclick: lbOpen }, ico("trophy", 18), "Leaderboard"), staffAny() ? h("button", { class: "btn", onclick: () => panel() }, ico("crown", 18), isF() ? "Panel founder" : "Panel moderasi") : null);
    $("#app").append(drawerEl); lens(drawerEl, 16, 14);
  }
  function renderHead() {
    $("#cname").textContent = S.cfg.name || C.appName;
    const n = Object.keys(S.users).length;
    const online=Object.values(S.presence||{}).filter(t=>Date.now()-t<120000).length;
    S.subBase = (S.cfg.badge ? S.cfg.badge + " · " : "") + (n ? n + " anggota" : "") + (online ? " · "+online+" online" : ""); paintSub();
    const me = S.users[S.uid]; if (me) $("#me").replaceChildren(avatar(S.uid, me.name, 40, false));
  }
  $("#lbb").replaceChildren(ico("trophy", 22, 1.9)); $("#lbb").onclick = lbOpen; $("#menu").onclick = drawer; $("#me").onclick = accountMenu;
  document.addEventListener("pointerdown", e => {
    if (popEl && !popEl.contains(e.target) && !$("#me").contains(e.target) && !e.target.closest(".wa-inbox-more")) closeMenus();
    if (attEl && !attEl.contains(e.target) && !$("#att").contains(e.target)) closeMenus();
    if (rxEl && !rxEl.contains(e.target) && !e.target.closest(".rxb")) closeRx();
    if (selId && !e.target.closest("#selbar,.rxp")) exitSel();
  });
  addEventListener("keydown", e => { if (e.key === "Escape") { if (selId) exitSel(); else if (vwEl) closeViewer(); else if (cmEl) closeCm(); else if (sheetEl) closeSheet(); else if (lbEl) lbClose(); else closeMenus() } });

  /* ---------- messages ---------- */
  let typSub = null;
  const list = $("#list");
  const nearBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 140;
  const toBottom = smooth => list.scrollTo({ top: list.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  function setUnread(n) { S.unread = n; $("#unread").textContent = n || ""; }
  function msgBody(m) {
    if (m.anime) return anime.recommendation(m.anime);
    if (m.type === "sticker") return h("button", { class: "media stk-w", "aria-label": "Stiker", onclick: () => stkSheet(m) }, h("img", { class: "stk", src: m.img, width: m.w, height: m.h, alt: "Stiker", loading: "lazy" }));
    if (m.type === "img" || m.type === "video") {
      const v = m.type === "video";
      return h("button", { class: "media pic", style: m.w && m.h ? `aspect-ratio:${m.w}/${m.h}` : "", "aria-label": v ? "Putar video" : "Buka foto", onclick: () => viewer(m) },
        v && !poster(m.vid) ? h("video", { src: m.vid + "#t=0.1", preload: "metadata", muted: true, playsinline: true, tabindex: -1, "aria-hidden": "true" }) : h("img", { src: v ? poster(m.vid) : thumb(m.img, 640), alt: "", loading: "lazy", decoding: "async" }), v ? h("span", { class: "vplay" }, ico("play", 26, 2)) : null, !v && /\.gif(\?|$)|^data:image\/gif/i.test(m.img || "") ? h("span", { class: "gifb" }, "GIF") : null);
    }
    return h("div", { class: "txt" }, rich(m.text || ""));
  }
  /* ---------- reaksi pesan (disimpan di messages/{id}.reactions.{uid}) ---------- */
  /* satu akun = satu reaksi (kunci reactions.{uid}); memilih yang lain mengganti, memilih yang sama menghapus. Urutan sama seperti WhatsApp. */
  const RX = ["\u{1F44D}", "\u2764\uFE0F", "\u{1F602}", "\u{1F62E}", "\u{1F622}", "\u{1F64F}"];
  const liveMsg = m => S.msgs.find(x => x.id === m.id) || m;
  function closeRx() { if (rxEl) { rxEl.remove(); rxEl = null } }
  function react(m, emo) {
    const cur = liveMsg(m), v = (cur.reactions || {})[S.uid] === emo ? firebase.firestore.FieldValue.delete() : emo;
    db.doc("messages/" + m.id).update({ ["reactions." + S.uid]: v }).catch(x => toast("Reaksi gagal: " + x.message));
  }
  /* pemilih emoji lengkap: grid dari emoji bawaan perangkat + kolom untuk mengetik/menempel emoji dari keyboard HP */
  const EMO_SETS = [
    ["Wajah", [[0x1F600, 0x1F64F], [0x1F910, 0x1F92F], [0x1F970, 0x1F97A], [0x1F9D0, 0x1F9D0]]],
    ["Tangan", [[0x1F44A, 0x1F450], [0x1F64C, 0x1F64C], [0x1F64F, 0x1F64F], [0x1F918, 0x1F91F], [0x1F932, 0x1F932], [0x1F90C, 0x1F90F], [0x1F4AA, 0x1F4AA]]],
    ["Hati dan simbol", [[0x1F493, 0x1F49F], [0x1F90D, 0x1F90E], [0x1F9E1, 0x1F9E1], [0x1F525, 0x1F525], [0x2728, 0x2728], [0x1F4AF, 0x1F4AF], [0x1F4A5, 0x1F4A5], [0x1F389, 0x1F38A], [0x1F451, 0x1F451]]],
    ["Hewan", [[0x1F400, 0x1F43E], [0x1F980, 0x1F9AE]]],
    ["Makanan", [[0x1F345, 0x1F37F]]],
    ["Aktivitas", [[0x1F380, 0x1F3CF], [0x26BD, 0x26BE]]]
  ];
  const emoOK = e => typeof e === "string" && e.length > 0 && e.length <= 16 && /^\p{Extended_Pictographic}/u.test(e);
  const firstEmoji = t => { const seg = typeof Intl !== "undefined" && Intl.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(t)].map(x => x.segment) : Array.from(t); return seg.find(emoOK) || "" };
  function emojiPicker(m) {
    const pick = e => {
      if (!emoOK(e)) return toast("Itu bukan emoji");
      try { const r = JSON.parse(localStorage.getItem("rxRecent") || "[]").filter(x => x !== e); r.unshift(e); localStorage.setItem("rxRecent", JSON.stringify(r.slice(0, 16))) } catch {}
      closeSheet(); react(m, e);
    };
    const btn = e => h("button", { type: "button", class: "emb", onclick: () => pick(e) }, e);
    let recent = []; try { recent = JSON.parse(localStorage.getItem("rxRecent") || "[]").filter(emoOK) } catch {}
    const inp = h("input", { class: "emi", placeholder: "Ketik emoji dari keyboard HP…", autocomplete: "off", "aria-label": "Ketik emoji" });
    inp.oninput = () => { const e = firstEmoji(inp.value); if (e) pick(e); else if (inp.value.length > 2) inp.value = "" };
    const sec = (t, l) => l.length ? [h("h4", { class: "emt" }, t), h("div", { class: "emg" }, l.map(btn))] : [];
    const groups = EMO_SETS.map(([t, rs]) => { const l = []; for (const [a, b] of rs) for (let c = a; c <= b; c++) { const ch = String.fromCodePoint(c); if (/\p{Emoji_Presentation}/u.test(ch)) l.push(ch) } if (t === "Hati dan simbol") l.unshift("\u2764\uFE0F"); return [t, l] });
    sheet(h("div", { class: "emp" }, h("h2", { class: "t" }, "Pilih reaksi"), inp, sec("Terakhir dipakai", recent), groups.map(([t, l]) => sec(t, l))));
  }
  function rxPick(m, btn, force) {
    if (rxEl && !force) return closeRx(); closeMenus();
    const mine = (liveMsg(m).reactions || {})[S.uid];
    const opts = mine && !RX.includes(mine) ? [...RX, mine] : RX;
    rxEl = h("div", { class: "rxp lq", role: "menu" }, opts.map(e => h("button", { type: "button", class: "rxe" + (e === mine ? " on" : ""), "aria-label": "Reaksi " + e, onclick: () => { closeRx(); exitSel(); react(m, e) } }, e)),
      h("button", { type: "button", class: "rxe plus", "aria-label": "Pilih emoji lain", onclick: () => { closeRx(); exitSel(); emojiPicker(m) } }, ico("plus", 20, 2.4)));
    document.body.append(rxEl);
    const r = btn.getBoundingClientRect(), w = rxEl.offsetWidth, hh = rxEl.offsetHeight;
    rxEl.style.left = Math.max(8, Math.min((document.documentElement.clientWidth||window.innerWidth) - w - 8, r.left + r.width / 2 - w / 2)) + "px";
    const ty = r.top - hh - 8 < 80 ? r.bottom + 8 : r.top - hh - 8;
    rxEl.style.top = Math.max(80, Math.min(ty, (document.documentElement.clientHeight||window.innerHeight) - hh - 90)) + "px";
  }
  function rxGroups(m) {
    const g = {};
    for (const [uid, e] of Object.entries(m.reactions || {})) if (typeof e === "string" && e && e.length <= 16) (g[e] = g[e] || []).push(uid);
    return g;
  }
  /* satu pil kecil seperti WhatsApp: maksimal 3 emoji + jumlah total. Ketuk untuk melihat siapa yang bereaksi. */
  function rxBar(m) {
    const g = rxGroups(m), es = Object.keys(g).sort((a, b) => g[b].length - g[a].length); if (!es.length) return null;
    const total = es.reduce((n, e) => n + g[e].length, 0), mine = es.some(e => g[e].includes(S.uid));
    return h("div", { class: "rx" }, h("button", { type: "button", class: "rxc" + (mine ? " on" : ""), "aria-label": total + " reaksi", onclick: ev => { ev.stopPropagation(); rxSheet(m) } },
      es.slice(0, 3).map(e => h("span", { class: "rxe1" }, e)), total > 1 ? h("b", {}, String(total)) : null));
  }
  function rxSheet(m, tab) {
    const g = rxGroups(liveMsg(m)), es = Object.keys(g).sort((a, b) => g[b].length - g[a].length), total = es.reduce((n, e) => n + g[e].length, 0);
    if (!total) return;
    tab = tab && g[tab] ? tab : "all";
    const rows = [];
    for (const e of (tab === "all" ? es : [tab])) for (const uid of g[e]) rows.push([uid, e]);
    rows.sort((a, b) => (a[0] === S.uid ? -1 : 0) - (b[0] === S.uid ? -1 : 0));
    const tabs = h("div", { class: "rxs-t" }, [["all", "Semua " + total]].concat(es.map(e => [e, e + " " + g[e].length])).map(([k, t]) => h("button", { type: "button", class: k === tab ? "on" : "", onclick: () => rxSheet(m, k) }, t)));
    const list2 = h("div", { class: "rxs-l" }, rows.map(([uid, e]) => {
      const u = S.users[uid] || {}, me = uid === S.uid;
      return h(me ? "button" : "div", { class: "rxs-r" + (me ? " me" : ""), ...(me ? { type: "button", onclick: () => { closeSheet(); react(m, e) } } : {}) },
        avatar(uid, u.name || "?", 40, false), h("span", { class: "n" }, me ? "Kamu" : (u.name || "?"), me ? h("small", {}, "Ketuk untuk menghapus") : null), h("i", {}, e));
    }));
    sheet(h("div", {}, h("h2", { class: "t" }, total + " reaksi"), tabs, list2));
  }
  /* ---------- foto/video sekali lihat ---------- */
  const opening = new Set();
  /* penanda lokal "sudah dibuka" supaya foto sekali lihat tidak bisa dibuka lagi walau jaringan putus */
  const onceKey = () => "alya_once_" + S.uid;
  const seenOnce = new Set(); let seenLoaded = "";
  function loadSeen() { if (seenLoaded === S.uid) return; seenLoaded = S.uid; try { JSON.parse(localStorage.getItem(onceKey()) || "[]").forEach(x => seenOnce.add(x)) } catch {} }
  function markSeen(id) { seenOnce.add(id); try { localStorage.setItem(onceKey(), JSON.stringify([...seenOnce].slice(-500))) } catch {} }
  function onceBody(m, own) {
    loadSeen();
    const v = m.type === "video", lab = v ? "Video" : "Foto", vw = m.viewed || {};
    if (own) { const n = Object.keys(vw).filter(k => k !== m.uid).length; return h("div", { class: "onc own" }, ico("eye", 20, 2), h("span", {}, lab + " sekali lihat"), h("small", {}, n ? "Dilihat " + n + " orang" : "Belum dilihat")) }
    if (vw[S.uid] || seenOnce.has(m.id)) return h("div", { class: "onc done" }, ico("eye", 20, 2), h("span", {}, lab + " sudah dibuka"));
    return h("button", { type: "button", class: "onc go", onclick: () => openOnce(m) }, ico("eye", 20, 2), h("span", {}, lab + " \u2022 sekali lihat"), h("small", {}, "Ketuk untuk membuka"));
  }
  /* buka dulu, catat sesudahnya: kalau pencatatan ke Firestore gagal, foto tetap bisa dilihat dan alasannya ditampilkan */
  async function openOnce(m) {
    loadSeen();
    const cur = liveMsg(m); if ((cur.viewed || {})[S.uid] || seenOnce.has(m.id) || opening.has(m.id)) return;
    opening.add(m.id); markSeen(m.id); viewer(cur, true); renderMsgs();
    try { await db.doc("messages/" + m.id).update({ ["viewed." + S.uid]: true }) }
    catch (x) { toast("Penanda dilihat gagal disimpan: " + x.message + ". Publish ulang rules dari firestore.txt.") }
    finally { opening.delete(m.id) }
  }
  function msgEl(m, d, own, grp, fresh) {
    const u = S.users[m.uid] || {}, name = u.name || m.name || "?", del2 = can("delete") || (C.deleteOwn && own), txt = !m.type || m.type === "text", bs = txt ? bubStyle(u.bubble) : "", once = !txt && !!m.once && (m.type === "img" || m.type === "video"), cap = !txt && !once && (m.type === "img" || m.type === "video") && !!m.text, bs2 = cap ? bubStyle(u.bubble) : "";
    const meta = h("div", { class: "meta" }, h("time", {}, hm(d)),
      h("button", { class: "cb rxb", "aria-label": "Beri reaksi", onclick: e => { e.stopPropagation(); rxPick(m, e.currentTarget) } }, ico("face", 13, 2.2)),
      h("button", { class: "cb", "aria-label": "Balas", onclick: () => setReply(m) }, ico("reply", 13, 2.4)));
    const q = m.reply ? h("div", { class: "quote", onclick: () => jump(m.reply.id) }, h("b", {}, m.reply.name || "Pesan"), h("span", { class: "qt" }, m.reply.text || "")) : null;
    return h("div", { id: "m-" + m.id, "data-id": m.id, class: "msg" + (own ? " own" : "") + (grp ? " grp" : "") + (fresh ? " new" : "") },
      h("span", { class: "swi" }, ico("reply", 18)),
      grp ? h("span", { class: "avsp" }, h("time", { class: "gt" }, hm(d))) : avatar(m.uid, name, 40, true, true),
      h("div", { class: "mc" },
        grp ? null : h("div", { class: "who", onclick: () => profile(m.uid) }, displayTag(name, {...u, uid:m.uid}), badge(u.role || "member"), h("time", { class: "wt" }, hm(d))),
        txt ? h("div", { class: "bub" + (bs ? " cu" : "") + bubFx(u.bubble), style: bs }, q, msgBody(m), meta)
          : once ? h("div", { class: "bub" }, q, onceBody(m, own), meta)
          : cap ? h("div", { class: "bub capb" + (bs2 ? " cu" : "") + (bs2 ? bubFx(u.bubble) : ""), style: bs2 }, q, msgBody(m), h("div", { class: "txt" }, rich(m.text)), meta)
          : [q, msgBody(m), meta],
        rxBar(m)));
  }
  /* ---------- Alya AI di chat grup ---------- */
  const AIC = () => (C.bot && C.bot.alyaAi) || {};
  const aiOn = () => AIC().enabled !== false && !(C.bot && C.bot.enabled === false);
  const aiPhoto = () => AIC().photo || "/alya-ai/alya.jpg";
  function aiAvatar(sz) { return h("div", { class: "av ai-av", style: `width:${sz}px;height:${sz}px` }, h("img", { src: aiPhoto(), alt: "", decoding: "async", draggable: "false" })) }
  function aiMsgEl(m, d, fresh) {
    const meta = h("div", { class: "meta" }, h("time", {}, hm(d)),
      h("button", { class: "cb rxb", "aria-label": "Beri reaksi", onclick: e => { e.stopPropagation(); rxPick(m, e.currentTarget) } }, ico("face", 13, 2.2)),
      h("button", { class: "cb", "aria-label": "Balas Alya", onclick: () => setReply(m) }, ico("reply", 13, 2.4)));
    const q = m.reply ? h("div", { class: "quote", onclick: () => jump(m.reply.id) }, h("b", {}, m.reply.name || "Pesan"), h("span", { class: "qt" }, m.reply.text || "")) : null;
    return h("div", { id: "m-" + m.id, "data-id": m.id, class: "msg ai-msg" + (fresh ? " new" : "") },
      h("span", { class: "swi" }, ico("reply", 18)),
      aiAvatar(40),
      h("div", { class: "mc" },
        h("div", { class: "who" }, h("span", { class: "ai-name" }, AI_NAME), badge(AI_ROLE), h("time", { class: "wt" }, hm(d))),
        h("div", { class: "bub ai-bub" }, q, h("div", { class: "txt" }, rich(String(m.text || "").slice(0, 700))), meta),
        rxBar(m)));
  }
  let aiBusy = false, aiLast = 0, aiHist = [];
  /* buka Global Chat dengan kolom ketik berisi "@alya " (dari daftar Komunitas) */
  function aiOpenChat() {
    waPage("chat"); waInsideChat = true; saveInboxState({ seenAt: Date.now() }); waInbox.hidden = true; $("#app").classList.remove("wa-inbox-open"); $("#app").classList.add("wa-chat-focused"); $("#wa-back").hidden = false; setUnread(0); toBottom(true);
    mi.value = "@alya "; updateSend(); mi.focus();
  }
  /* @alya polos tidak memanggil AI kalau ada anggota sungguhan dengan nama/username "alya" */
  const aiPlain = () => !Object.values(S.users).some(u => [u.name, u.username].some(x => String(x || "").toLowerCase() === "alya"));
  const aiWants = (text, rp) => aiOn() && (hasAlyaTag(text, aiPlain()) || (!!rp && (S.msgs.find(x => x.id === rp.id) || {}).type === "ai"));
  async function aiAsk(text, askId) {
    if (aiBusy) return toast("Alya masih menjawab yang tadi");
    const wait = (AIC().cooldown || 5000) - (Date.now() - aiLast);
    if (wait > 0) return toast("Alya perlu jeda " + Math.ceil(wait / 1000) + " detik");
    aiBusy = true; aiLast = Date.now();
    const msg = (stripAlyaTag(text, aiPlain()) || "halo").slice(0, 300), myName = (S.users[S.uid] || {}).name || "";
    const tick = () => { S.typ[AI_ID] = { name: AI_NAME, at: Date.now() }; drawTyping() };
    tick(); const iv = setInterval(tick, 2500);
    try {
      const res = await fetch("/api/alya-ai", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, mode: "community", from: myName, history: aiHist.filter(x => !x.f).slice(-8).map(({ r, t }) => ({ r, t })) }) });
      let data = null; try { data = await res.json() } catch {}
      if (!res.ok || !data || !data.ok || !data.text) throw new Error((data && data.error) || "Alya sedang tidak menjawab");
      aiHist.push({ r: "u", t: msg }, { r: "a", t: data.text, f: !!data.fallback }); aiHist = aiHist.slice(-16);
      S.stick = true;
      await db.collection("messages").add({ uid: S.uid, name: AI_NAME, type: "ai", ev: "ai", text: String(data.text).slice(0, 700),
        ...(askId ? { reply: { id: askId, name: myName, text: msg.slice(0, 80) } } : {}), t: ts() });
    } catch (e) { toast(e && e.message ? e.message : "Alya sedang tidak menjawab") }
    finally { clearInterval(iv); aiBusy = false; delete S.typ[AI_ID]; drawTyping() }
  }
  /* indikator mengetik: bubble tiga titik bergelombang (gaya iMessage) di akhir daftar + teks "sedang mengetik" di header */
  const typRow = h("div", { class: "typrow", hidden: true, "aria-hidden": "true" });
  S.typ = {};
  const typFresh = () => { const n = Date.now(); return Object.entries(S.typ).filter(([, x]) => n - x.at < 5500) };
  function typingText() {
    const l = typFresh().map(([u, x]) => (S.users[u] || {}).name || x.name || "Seseorang");
    return !l.length ? "" : l.length === 1 ? l[0] + " sedang mengetik…" : l.length === 2 ? l[0] + " dan " + l[1] + " sedang mengetik…" : l.length + " orang sedang mengetik…";
  }
  function paintSub() { const e = $("#csub"), t = typingText(); e.textContent = t || S.subBase || ""; e.classList.toggle("typing", !!t); paintInbox() }
  function drawTyping() {
    const l = typFresh(); paintSub();
    if (!l.length) { typRow.hidden = true; typRow.replaceChildren(); return }
    const stick = nearBottom(), was = !typRow.hidden, [u, x] = l[0], nm = (S.users[u] || {}).name || x.name || "?";
    if (!was || typRow.dataset.u !== u) { typRow.dataset.u = u; typRow.replaceChildren(u === AI_ID ? aiAvatar(32) : avatar(u, nm, 32, false), h("div", { class: "typb" }, h("i"), h("i"), h("i"))) }
    typRow.hidden = false;
    if (!was && stick) toBottom(true);
  }
  setInterval(() => { if (Object.keys(S.typ).length) { for (const k in S.typ) if (Date.now() - S.typ[k].at > 5500) delete S.typ[k]; drawTyping() } }, 1000);
  /* ---------- banner grup custom (GIF/PNG/JPG/WebP + border, hanya founder yang mengatur) ---------- */
  const GBN_BORDERS = ["none", "gold", "mint", "violet", "ocean", "rgb", "candy"];
  function makeGroupBanner() {
    const src = surl(S.cfg.groupBanner); if (!src) return null;
    const bd = GBN_BORDERS.includes(S.cfg.groupBannerBorder) ? S.cfg.groupBannerBorder : "none";
    const n = Object.keys(S.users).length;
    return h("div", { class: "gbn gbn-" + bd },
      h("img", { class: "gbn-img", src, alt: "", decoding: "async", draggable: "false" }),
      h("div", { class: "gbn-info" }, h("b", {}, S.cfg.name || C.appName), h("span", {}, (S.cfg.badge ? S.cfg.badge + " · " : "") + (n ? n + " anggota" : ""))));
  }
  /* di daftar chat dipakai satu elemen yang sama (kunci = gambar + border), supaya GIF tidak mulai ulang tiap pesan masuk */
  let gbnEl = null, gbnKey = "";
  function chatBanner() {
    const k = (S.cfg.groupBanner || "") + "|" + (S.cfg.groupBannerBorder || "") + "|" + (S.cfg.name || "") + "|" + (S.cfg.badge || "") + "|" + Object.keys(S.users).length;
    if (k !== gbnKey) { gbnKey = k; gbnEl = makeGroupBanner() }
    return gbnEl;
  }
  let raf = 0;
  const mcache = new Map(); // id pesan -> elemen, dipakai ulang selama pengirim/role/pengaturan tidak berubah
  function renderMsgs() { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { drawMsgs(); markSel() }) }
  function drawMsgs() {
    const near = nearBottom(), frag = []; let dg = null, pk = "", pm = null, fresh = 0;
    if (!S.loaded) return;
    hidLoad(); const vis = hid.size ? S.msgs.filter(m => !hid.has(m.id)) : S.msgs;
    const local = botCmd ? botCmd.items : [];
    if (!vis.length && !local.length) {
      list.replaceChildren(...[chatBanner(), h("div", { class: "empty" }, ico("bubble", 44, 1.6), h("b", { style: "font-family:Fredoka" }, "Belum ada pesan"), h("span", {}, "Mulai ngobrol duluan, yuk."))].filter(Boolean));
      S.ready = true; return;
    }
    const rows = local.length ? [...vis, ...local.map(x => ({ id: x.id, _bot: x, t: { toDate: () => x.d } }))].sort((a, b) => when(a) - when(b)) : vis;
    for (const m of rows) {
      if (m._bot) { const d = when(m), k = dayKey(d); if (k !== pk) { dg = h("section", { class: "dg" }, h("div", { class: "day" }, dayLabel(d))); frag.push(dg); pk = k } dg.append(botCmd.el(m._bot)); pm = null; continue }
      const d = when(m), k = dayKey(d), isNew = S.ready && !seen.has(m.id); seen.add(m.id);
      if (k !== pk) { dg = h("section", { class: "dg" }, h("div", { class: "day" }, dayLabel(d))); frag.push(dg); pk = k; pm = null }
      if (m.type === "bot" && m.ev === "aio") { dg.append(botCmd.msgEl(m, d)); pm = null; continue }
      if (m.type === "ai") { const ck = "ai" + S.ver + (m.reactions ? JSON.stringify(m.reactions) : ""); let el = mcache.get(m.id); if (!(el && el._k === ck && !isNew)) { el = aiMsgEl(m, d, isNew); el._k = ck; mcache.set(m.id, el) } dg.append(el); pm = null; continue }
      if (m.type === "bot") {
        const b = C.bot || {};
        const tid = m.target || (m.ev === "welcome" ? m.uid : ""), nm = (S.users[tid] || {}).name || m.nm || "Anggota", wl = m.ev === "welcome";
        const bg = wl ? b.welcomeBg : b.goodbyeBg, card = b.card !== false && tid && (m.ev === "welcome" || m.ev === "goodbye");
        dg.append(h("div", { class: "botm " + (m.ev || "") + (card ? " withcard" : "") + (isNew ? " new" : "") },
          card ? h("div", { class: "bcard", style: bg ? `background-image:linear-gradient(rgba(0,0,0,.28),rgba(0,0,0,.5)),url("${String(bg).replace(/["\\]/g, "")}")` : "" },
            h("div", { class: "bc-av" }, avatar(tid, nm, 84, false)), h("b", { class: "bc-t" }, (wl ? b.welcomeTitle : b.goodbyeTitle) || (wl ? "WELCOME" : "GOODBYE")), h("span", { class: "bc-n" }, nm)) : null,
          h("div", { class: "bline" }, card ? null : h("img", { class: "bav", src: b.icon || "/icons/icon-192.png", alt: "", width: 38, height: 38 }),
            h("div", { class: "bbd" }, h("div", { class: "bn" }, card ? h("img", { class: "bav sm", src: b.icon || "/icons/icon-192.png", alt: "", width: 22, height: 22 }) : null, h("b", {}, b.name || "Bot"), h("i", {}, "BOT"), h("time", {}, hm(d))), h("div", { class: "bx" }, String(m.text || "").slice(0, 200)))))); pm = null; continue;
      }
      if (m.type === "sys") { dg.append(h("div", { class: "sys" + (isNew ? " new" : "") }, ico("userplus", 15), m.text)); pm = null; continue }
      const own = m.uid === S.uid, grp = !!pm && pm.uid === m.uid && !m.reply && d - pm.d < 3e5;
      if (isNew && !own) fresh++;
      const ck = (grp ? "g" : "n") + S.ver + (m.reactions ? JSON.stringify(m.reactions) : "") + (m.viewed ? JSON.stringify(m.viewed) : "") + (seenOnce.has(m.id) ? "s" : ""); let el = mcache.get(m.id);
      if (el && el._k === ck && !isNew) el.classList.remove("new");
      else { el = msgEl(m, d, own, grp, isNew); el._k = ck; mcache.set(m.id, el) }
      dg.append(el); pm = { uid: m.uid, d };
    }
    list.replaceChildren(...[chatBanner(), ...frag, typRow].filter(Boolean));
    if (mcache.size > S.msgs.length + 20) { const ids = new Set(S.msgs.map(x => x.id)); for (const k of mcache.keys()) if (!ids.has(k)) mcache.delete(k) }
    if (!S.ready) { S.ready = true; toBottom(false); }
    else if (S.stick || near) { toBottom(true); setUnread(0); }
    else if (fresh) setUnread(S.unread + fresh);
    S.stick = false; syncDown();
  }
  function syncDown() { $("#down").classList.toggle("show", list.scrollHeight - list.scrollTop - list.clientHeight > 260) }
  let scRaf = 0;
  list.addEventListener("scroll", () => {
    if (scRaf) return;
    scRaf = requestAnimationFrame(() => { scRaf = 0; closeRx(); syncDown(); if (nearBottom()) setUnread(0) });
  }, { passive: true });
  $("#down").onclick = () => { toBottom(true); setUnread(0) };
  function jump(id) {
    const e = $("#m-" + id); if (!e) return toast("Pesan asli sudah tidak ada");
    e.scrollIntoView({ block: "center" });
  }
  /* hapus gaya WhatsApp: "untuk semua orang" (pemilik pesan atau staf) atau "untuk saya" (hanya disembunyikan di akun ini) */
  const hid = new Set(); let hidUid = null;
  function hidLoad() {
    if (hidUid === S.uid) return; hidUid = S.uid; hid.clear();
    try { JSON.parse(localStorage.getItem("hid:" + S.uid) || "[]").forEach(x => hid.add(x)) } catch {}
  }
  function hidSave() { try { localStorage.setItem("hid:" + S.uid, JSON.stringify([...hid].slice(-500))) } catch {} }
  function choose(title, opts) {
    return new Promise(res => {
      const done = v => { ov.classList.add("out"); d.classList.add("out"); setTimeout(() => ov.remove(), 260); res(v) };
      const d = h("div", { class: "dlg lq choose", role: "alertdialog" }, h("h3", {}, title),
        h("div", { class: "dc" }, opts.map(o => h("button", { type: "button", class: "btn" + (o.cls ? " " + o.cls : ""), onclick: () => done(o.v) }, o.t)),
          h("button", { type: "button", class: "btn", onclick: () => done(null) }, "Batal")));
      const ov = h("div", { class: "ov dov", onclick: e => { if (e.target === ov) done(null) } }, d);
      document.body.append(ov);
    });
  }
  async function del(id) {
    const m = S.msgs.find(q => q.id === id); if (!m) return;
    const all = can("delete") || (C.deleteOwn && m.uid === S.uid);
    const pick = await choose("Hapus pesan ini?", [...(all ? [{ v: "all", t: "Hapus untuk semua orang", cls: "red" }] : []), { v: "me", t: "Hapus untuk saya" }]);
    if (pick === "all") {
      db.doc("messages/" + id).delete().catch(x => toast("Gagal hapus: " + x.message));
      if (S.pins.some(p => p.id === id)) db.doc("pins/" + id).delete().catch(() => {});
    } else if (pick === "me") {
      hidLoad(); hid.add(id); hidSave(); renderMsgs(); toast("Pesan dihapus untuk kamu");
    }
  }

  /* ---------- tekan lama (seperti WhatsApp): bilah reaksi + bilah aksi (balas, salin, sematkan, hapus) ---------- */
  let selId = null, lp = null, lpPos = null, lpFired = false;
  const selbar = h("div", { id: "selbar", class: "lq", hidden: true }), pinbar = h("button", { id: "pinbar", type: "button", class: "lq", hidden: true });
  $("#app").append(selbar, pinbar);
  const preview = m => m.once ? "Sekali lihat" : m.type === "img" ? (m.text || "Foto").slice(0, 100) : m.type === "video" ? (m.text || "Video").slice(0, 100) : m.type === "sticker" ? "Stiker" : (m.text || "").slice(0, 100);
  function copyText(t) {
    const ok = () => toast("Pesan disalin");
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(ok, () => toast("Gagal menyalin"));
    const a = h("textarea", { value: t, style: "position:fixed;opacity:0" }); document.body.append(a); a.select(); try { document.execCommand("copy"); ok() } catch { toast("Gagal menyalin") } a.remove();
  }
  function markSel() { document.querySelectorAll("#list .msg.sel").forEach(e => { if (e.dataset.id !== selId) e.classList.remove("sel") }); if (selId) { const e = $("#m-" + selId); if (e) e.classList.add("sel") } }
  function exitSel() { if (!selId) return; selId = null; selbar.hidden = true; $("#app").classList.remove("selmode"); closeRx(); markSel() }
  function selectMsg(m) {
    m = liveMsg(m); if (selId === m.id) return;
    closeMenus(); selId = m.id; navigator.vibrate && navigator.vibrate(12);
    const own = m.uid === S.uid, pinned = S.pins.some(p => p.id === m.id), del2 = can("delete") || (C.deleteOwn && own);
    const b = (i, label, fn, cls) => h("button", { type: "button", class: "ib" + (cls ? " " + cls : ""), "aria-label": label, onclick: fn }, ico(i, 21, 2));
    selbar.replaceChildren(b("x", "Batal", exitSel), h("b", { class: "selc" }, "1"), h("span", { class: "sp" }),
      b("reply", "Balas", () => { exitSel(); setReply(m) }),
      m.text && !m.once ? b("copy", "Salin", () => { exitSel(); copyText(m.text) }) : null,
      can("pin") ? b("pin", pinned ? "Lepas sematan" : "Sematkan", () => { exitSel(); togglePin(m) }) : null,
      b("trash", "Hapus", () => { exitSel(); del(m.id) }, "red"));
    selbar.hidden = false; $("#app").classList.add("selmode"); markSel();
    const row = $("#m-" + m.id); rxPick(m, (row && $(".bub,.media,.stk-w", row)) || row || list, true);
  }
  async function togglePin(m) {
    const ref = db.doc("pins/" + m.id);
    try {
      if (S.pins.some(p => p.id === m.id)) { await ref.delete(); return toast("Sematan dilepas") }
      if (S.pins.length >= 3) return toast("Maksimal 3 pesan disematkan. Lepas salah satu dulu");
      await ref.set({ text: preview(m), name: ((S.users[m.uid] || {}).name || m.name || "").slice(0, 40), by: S.uid, t: ts() }); toast("Pesan disematkan");
    } catch (x) { toast("Gagal menyematkan: " + x.message + ". Publish ulang rules dari firestore.txt.") }
  }
  function drawPin() {
    const n = S.pins.length; pinbar.hidden = !n;
    if (n) {
      if (S.pi >= n) S.pi = 0; const p = S.pins[S.pi];
      pinbar.replaceChildren(ico("pin", 20, 2), h("span", { class: "pt" }, h("small", {}, "Pesan disematkan" + (n > 1 ? " (" + (S.pi + 1) + "/" + n + ")" : "")), h("span", {}, p.text || "Pesan")));
    }
    requestAnimationFrame(measure);
  }
  pinbar.onclick = () => { const p = S.pins[S.pi]; if (!p) return; jump(p.id); S.pi = (S.pi + 1) % S.pins.length; drawPin() };
  /* tekan lama di layar sentuh, klik kanan di komputer */
  list.addEventListener("pointerdown", e => {
    clearTimeout(lp); if (e.pointerType !== "touch" || e.target.closest(".who,.cb,.rxc")) return;
    const row = e.target.closest(".msg"); if (!row) return;
    const x = e.clientX, y = e.clientY; lp = setTimeout(() => { const m = S.msgs.find(q => q.id === row.dataset.id); if (m) { lpFired = true; setTimeout(() => lpFired = false, 600); selectMsg(m) } }, 420);
    lpPos = { x, y };
  });
  list.addEventListener("pointermove", e => { if (lpPos && (Math.abs(e.clientX - lpPos.x) > 10 || Math.abs(e.clientY - lpPos.y) > 10)) { clearTimeout(lp); lpPos = null } });
  for (const t of ["pointerup", "pointercancel"]) list.addEventListener(t, () => clearTimeout(lp));
  list.addEventListener("click", e => { if (lpFired) { lpFired = false; e.stopPropagation(); e.preventDefault() } }, true);
  list.addEventListener("contextmenu", e => {
    const row = e.target.closest(".msg"); if (!row) return; e.preventDefault();
    const m = S.msgs.find(q => q.id === row.dataset.id); if (m) selectMsg(m);
  });

  /* reply: button, swipe */
  function showReply() {
    const r = S.reply, b = $("#rbar"); b.hidden = !r;
    if (r) b.querySelector(".rq").replaceChildren(h("b", {}, r.name || "Pesan"), h("span", { class: "qt" }, r.text || ""));
    requestAnimationFrame(measure);
  }
  function setReply(m) {
    S.reply = { id: m.id, name: m.type === "ai" ? AI_NAME : (S.users[m.uid] || {}).name || m.name || "", text: m.once ? "Sekali lihat" : m.type === "img" ? (m.text || "Foto").slice(0, 80) : m.type === "video" ? (m.text || "Video").slice(0, 80) : m.type === "sticker" ? "Stiker" : (m.text || "").slice(0, 80) };
    showReply(); $("#mi").focus();
  }
  $("#rx").onclick = () => { S.reply = null; showReply() };
  let sw = null;
  list.addEventListener("pointerdown", e => {
    if (e.pointerType !== "touch" || e.target.closest("button,a,.media,.who,.quote")) return;
    const row = e.target.closest(".msg"); if (!row) return;
    sw = { row, id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, on: false };
  });
  list.addEventListener("pointermove", e => {
    if (!sw || e.pointerId !== sw.id) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { sw = null; return }
      if (dx > 14 && dx > Math.abs(dy) * 1.4) { sw.on = true; sw.row.style.transition = "none" } else return;
    }
    sw.dx = Math.min(96, dx * .62);
    const i = $(".swi", sw.row); sw.row.style.transform = `translateX(${sw.dx}px)`;
    i.style.opacity = Math.min(1, sw.dx / 46); i.style.transform = `scale(${.6 + Math.min(.4, sw.dx / 110)})`;
  });
  const swEnd = () => {
    if (!sw) return; const { row, dx, on } = sw; sw = null; if (!on) return;
    row.style.transition = ""; row.style.transform = ""; const i = $(".swi", row); i.style.opacity = ""; i.style.transform = "";
    if (dx >= 50) { navigator.vibrate && navigator.vibrate(10); const m = S.msgs.find(x => x.id === row.dataset.id); if (m) setReply(m) }
  };
  list.addEventListener("pointerup", swEnd); list.addEventListener("pointercancel", swEnd);

  /* ---------- composer ---------- */
  const mi = $("#mi");
  botCmd = createBotCmd({ C, h, ico, toast, viewer,
    say: t => send({ text: t }).catch(x => toast("Gagal kirim: " + x.message)),
    post: o => { S.stick = true; return db.collection("messages").add({ uid: S.uid, name: (C.bot && C.bot.name) || "Bot", type: "bot", ev: "aio", t: ts(), ...o }) },
    me: () => (S.users[S.uid] || {}).name || "", nameOf: id => (S.users[id] || {}).name || "Anggota",
    canDel: m => m.uid === S.uid || can("delete"), del: m => db.collection("messages").doc(m.id).delete().catch(x => toast("Gagal hapus: " + x.message)),
    fill: t => { mi.value = t; updateSend(); mi.focus(); mi.setSelectionRange(t.length, t.length); hideMention() }, change: () => renderMsgs() });
  function updateSend() { $("#send").disabled = !mi.value.trim() }
  const send = o => {
    typStop();
    const r = S.reply; S.reply = null; showReply(); S.stick = true;
    const p = db.collection("messages").add({ uid: S.uid, name: (S.users[S.uid] || {}).name || "", t: ts(), ...(r ? { reply: r } : {}), ...o }); p.then(bump, () => {}); return p;
  };
  $("#comp").onsubmit = e => {
    e.preventDefault(); const t = mi.value.trim(); if (!t) return;
    if (botCmd && botCmd.run(t)) { mi.value = ""; updateSend(); hideMention(); S.stick = true; return }
    mi.value = ""; updateSend(); hideMention();
    const b = $("#send"); b.classList.remove("fly"); void b.offsetWidth; b.classList.add("fly");
    const rp = S.reply, sent = send({ text: t });
    sent.catch(x => toast("Gagal kirim: " + x.message));
    if (aiWants(t, rp)) sent.then(ref => aiAsk(t, ref && ref.id), () => {});
  };
  /* kirim sinyal mengetik (maks. sekali per 3,5 dtk), dihapus saat kirim, kosong, atau keluar dari kolom */
  let typAt = 0, typOn = false;
  function typStop() { if (!typOn) return; typOn = false; typAt = 0; if (S.uid) db.doc("typing/" + S.uid).delete().catch(() => {}) }
  function typPing() {
    const v = mi.value;
    if (!S.uid || !v.trim() || v.startsWith((C.bot && C.bot.prefix) || ".")) return typStop();
    const n = Date.now(); if (typOn && n - typAt < 3500) return;
    typOn = true; typAt = n;
    db.doc("typing/" + S.uid).set({ name: ((S.users[S.uid] || {}).name || "").slice(0, 40), t: ts() }).catch(() => {});
  }
  mi.addEventListener("input", typPing); mi.addEventListener("blur", typStop);
  addEventListener("pagehide", typStop);
  /* @mention suggestions */
  let mSel = 0;
  function hideMention() { $("#mention").hidden = true; requestAnimationFrame(measure) }
  function cmdSuggest() {
    const sg = botCmd.suggest(mi.value); if (!sg.length) return false;
    const box = $("#mention"); box.hidden = false; mSel = 0;
    const rows = sg.map(x => h("button", { type: "button", class: "mrow", onpointerdown: e => { e.preventDefault(); mi.value = (C.bot.prefix || ".") + x.word + " "; updateSend(); hideMention(); mi.focus() } }, x.el));
    rows[0].classList.add("on"); box.replaceChildren(...rows); requestAnimationFrame(measure); return true;
  }
  function mentionCheck() {
    if (cmdSuggest()) return;
    const p = mi.selectionStart, m = /(?:^|\s)@([^@\n]{0,20})$/.exec(mi.value.slice(0, p)); if (!m) return hideMention();
    const q = m[1].toLowerCase();
    const pos = u => { const a = u.name.toLowerCase().indexOf(q), b = (u.username || "").indexOf(q); return a < 0 ? b : b < 0 ? a : Math.min(a, b) };
    const c = Object.entries(S.users).filter(([id, u]) => id !== S.uid && u.name && pos(u) >= 0).sort((a, b) => pos(a[1]) - pos(b[1])).slice(0, 5);
    const allOk = ALL_TAGS.some(t => t.startsWith(q)), aiOk = aiOn() && aiPlain() && !/\s$/.test(q) && AI_TAGS.some(t => t.startsWith(q));
    if (!c.length && !allOk && !aiOk) return hideMention(); mSel = 0;
    const box = $("#mention"); box.hidden = false;
    const rows = c.map(([id, u]) => h("button", { type: "button", class: "mrow", onpointerdown: e => { e.preventDefault(); pick(u.username || u.name, m[1].length) } }, avatar(id, u.name, 30, false), u.name, unEl(u, "un", true), badge(u.role || "member")));
    if (allOk) rows.unshift(h("button", { type: "button", class: "mrow mrow-all", onpointerdown: e => { e.preventDefault(); pick("all", m[1].length) } }, h("span", { class: "allic" }, "@"), "Semua anggota", h("span", { class: "un" }, "@all")));
    if (aiOk) rows.unshift(h("button", { type: "button", class: "mrow mrow-ai", onpointerdown: e => { e.preventDefault(); pick("alya", m[1].length) } }, aiAvatar(30), AI_NAME, h("span", { class: "un" }, "@alya"), badge(AI_ROLE)));
    rows[0].classList.add("on");
    box.replaceChildren(...rows);
    requestAnimationFrame(measure);
  }
  function pick(name, qlen) {
    const p = mi.selectionStart, before = mi.value.slice(0, p - qlen - 1), after = mi.value.slice(p);
    mi.value = before + "@" + name + " " + after; const pos = (before + "@" + name + " ").length; mi.setSelectionRange(pos, pos); hideMention(); updateSend(); mi.focus();
  }
  mi.addEventListener("input", () => { updateSend(); mentionCheck() });
  mi.addEventListener("keydown", e => {
    const box = $("#mention"); if (box.hidden) return; const rows = [...box.children];
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); mSel = (mSel + (e.key === "ArrowDown" ? 1 : rows.length - 1)) % rows.length; rows.forEach((r, i) => r.classList.toggle("on", i === mSel)) }
    if (e.key === "Tab" || (e.key === "Enter" && !e.isComposing)) { e.preventDefault(); rows[mSel].dispatchEvent(new PointerEvent("pointerdown", { cancelable: true })) }
    if (e.key === "Escape") hideMention();
  });
  /* attach menu */
  $("#att").onclick = () => {
    if (attEl) return closeMenus(); closeMenus();
    const it = (i, t, fn) => h("button", { type: "button", class: "mi", onclick: () => { closeMenus(); fn() } }, ico(i, 22, 1.9), t);
    attEl = h("div", { class: "am lq", role: "menu" }, it("image", "Foto / GIF", () => $("#file").click()), it("film", "Video", () => $("#vfile").click()), it("face", "Stiker", picker), it("play", "Rekomendasi anime", anime.picker));
    $("#app").append(attEl); lens(attEl, 14, 14);
  };
  /* pratinjau layar penuh + keterangan (caption) + tombol "1" sekali lihat, seperti WhatsApp. Caption tetap bisa diisi saat sekali lihat. */
  let cmEl = null;
  function closeCm() { if (!cmEl) return; const e = cmEl; cmEl = null; if (e._rv) URL.revokeObjectURL(e._rv); e.classList.add("out"); setTimeout(() => e.remove(), 220) }
  async function composeMedia(f) {
    const isV = f.type.startsWith("video/"), isG = f.type === "image/gif";
    if (!isV && !f.type.startsWith("image/")) return toast("Pilih foto, GIF, atau video");
    if (isV && !hasUp) return toast("Video butuh hosting, isi upload di setting.js");
    if (isV && f.size > C.videoMax * 1048576) return toast("Video maksimal " + C.videoMax + " MB");
    if (isG && hasUp && f.size > C.gifMax * 1048576) return toast("GIF maksimal " + C.gifMax + " MB");
    closeCm();
    /* salin foto ke memori: file dari galeri Android bisa tidak terbaca lagi setelah input dikosongkan */
    if (!isV) { try { f = new File([await f.arrayBuffer()], f.name || "foto", { type: f.type }) } catch {} }
    const url = URL.createObjectURL(f);
    const media = isV ? h("video", { class: "cmv-m", src: url, controls: true, playsinline: true, muted: true, preload: "metadata" }) : h("img", { class: "cmv-m", src: url, alt: "Pratinjau" });
    const cap = h("input", { class: "cmv-c", placeholder: "Tambahkan keterangan...", maxlength: C.maxText, autocomplete: "off", enterkeyhint: "send", "aria-label": "Keterangan" });
    let once = false;
    const ob = h("button", { type: "button", class: "cmv-o", "aria-pressed": "false", "aria-label": "Sekali lihat", onclick: () => {
      once = !once; ob.classList.toggle("on", once); ob.setAttribute("aria-pressed", String(once));
      cap.placeholder = once ? "Keterangan (tampil saat dibuka)..." : "Tambahkan keterangan..."; toast(once ? "Sekali lihat aktif" : "Sekali lihat mati");
    } }, "1");
    const go = () => {
      const text = cap.value.trim().slice(0, C.maxText);
      closeCm(); prog("Mengirim", 0);
      (async () => {
        try {
          const o = isV ? await Promise.all([up(f, "Video"), vdim(f)]).then(([r, d]) => ({ type: "video", vid: r.url, w: d.w, h: d.h })) : { type: "img", ...await imgFor(f, { max: 1600, q: .85, dmax: C.imgMax, dq: C.imgQuality }) };
          prog(); send({ ...o, ...(text ? { text } : {}), ...(once ? { once: true } : {}) });
        } catch (x) { prog(); toast((isV ? "Video" : isG ? "GIF" : "Foto") + " gagal dikirim: " + x.message) }
      })();
    };
    cap.onkeydown = e => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); go() } };
    cmEl = h("div", { class: "cmv", role: "dialog", "aria-modal": "true", "aria-label": isV ? "Kirim video" : isG ? "Kirim GIF" : "Kirim foto" },
      h("div", { class: "cmv-t" }, h("button", { type: "button", class: "ib", "aria-label": "Tutup", onclick: closeCm }, ico("x", 22, 2.4))),
      h("div", { class: "cmv-w" }, media),
      h("div", { class: "cmv-b" }, h("div", { class: "cmv-r" }, cap, ob), h("button", { type: "button", class: "sendb", "aria-label": "Kirim", onclick: go }, ico("send", 20, 2))));
    cmEl._rv = url; document.body.append(cmEl);
  }
  $("#file").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) composeMedia(f) };
  $("#vfile").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) composeMedia(f) };
  /* stiker pribadi: tiap member punya koleksi sendiri */
  const stkCol = () => db.collection("users/" + S.uid + "/stickers");
  function picker() {
    const f = h("input", { type: "file", accept: "image/png,image/webp,image/jpeg", multiple: true, hidden: true, onchange: addStk });
    const ks = Object.entries(S.mine);
    sheet(h("div", {}, h("h2", { class: "t" }, "Stiker"), f,
      h("div", { class: "sg" },
        h("button", { class: "sk btn add", "aria-label": "Buat stiker", onclick: () => f.click() }, ico("plus", 26, 2), h("span", {}, "Buat")),
        ks.map(([id, s]) => h("div", { class: "skw" },
          h("button", { class: "sk btn", "aria-label": "Kirim stiker", onclick: () => { send({ type: "sticker", img: s.img, w: s.w, h: s.h }); closeSheet() } }, h("img", { src: s.img, alt: "Stiker" })),
          h("button", { class: "cb red x2", "aria-label": "Hapus stiker", onclick: () => stkCol().doc(id).delete() }, ico("x", 12, 2.6))))),
      ks.length ? null : h("p", { class: "hint" }, "Pilih gambar PNG atau WebP transparan untuk dijadikan stiker.")));
    S.lm = picker;
  }
  async function addStk(e) {
    const fs = [...e.target.files]; e.target.value = "";
    for (const f of fs) {
      if (Object.keys(S.mine).length >= C.maxStickers) { toast("Maksimal " + C.maxStickers + " stiker"); break }
      try { await stkCol().add({ ...await shrink(f, C.stickerSize, .9, "image/webp"), t: ts() }) } catch (x) { toast("Stiker gagal: " + x.message) }
    }
  }
  function stkSheet(m) {
    const has = Object.values(S.mine).some(s => s.img === m.img);
    sheet(h("div", { class: "stkv" }, h("img", { src: m.img, alt: "Stiker" }),
      has ? h("p", { class: "hint" }, "Sudah ada di koleksimu") : h("button", { class: "btn pri", onclick: async () => {
        if (Object.keys(S.mine).length >= C.maxStickers) return toast("Koleksi stiker penuh");
        await stkCol().add({ img: m.img, w: m.w, h: m.h, t: ts() }); closeSheet(); toast("Stiker disimpan");
      } }, "Simpan ke koleksiku")));
  }
  /* foto dan video layar penuh */
  let vwEl = null;
  function closeViewer() { if (!vwEl) return; const e = vwEl; vwEl = null; const v = $("video", e); if (v) v.pause(); e.classList.add("out"); setTimeout(() => e.remove(), 220) }
  function viewer(m, once) {
    closeViewer();
    const v = m.type === "video", src = v ? m.vid : m.img, who = (S.users[m.uid] || {}).name || m.name || "", cap = m.text ? String(m.text) : "";
    const save = () => {
      const ext = v ? "mp4" : (/^data:image\/(\w+)/.exec(src) || /\.(png|gif|webp|jpe?g)(\?|$)/i.exec(src) || [0, "jpg"])[1];
      const a = h("a", { href: dlUrl(src), download: "alya-" + m.id + "." + ext, rel: "noopener" }); document.body.append(a); a.click(); a.remove(); toast("Menyimpan " + (v ? "video" : "foto"));
    };
    const media = v ? h("video", { src, poster: once ? null : (poster(src) || null), controls: true, autoplay: true, playsinline: true, controlslist: "nodownload noplaybackrate", disablepictureinpicture: true }) : h("img", { src, alt: "Foto", draggable: "false" });
    const wrap = h("div", { class: "vwm" }, media);
    vwEl = h("div", { class: "vw" + (once ? " once" : ""), role: "dialog", "aria-modal": "true", "aria-label": v ? "Video" : "Foto" },
      wrap,
      h("div", { class: "vwb" }, h("button", { class: "ib", "aria-label": "Tutup", onclick: closeViewer }, ico("x", 20, 2.4)), h("span", { class: "vwt" }, who + " " + hm(when(m))), once ? h("small", { class: "vwo" }, ico("eye", 14, 2.2), "Sekali lihat") : h("button", { class: "btn pri sm", onclick: save }, ico("download", 16, 2.2), "Simpan")),
      cap ? h("div", { class: "vwc" }, rich(cap)) : null);
    if (once) vwEl.oncontextmenu = e => e.preventDefault();
    /* ketuk = tampil/sembunyi bilah atas dan keterangan; geser ke bawah = tutup (foto) */
    let sy = null, moved = false; const ve = vwEl;
    ve.addEventListener("pointerdown", e => { moved = false; if (v || e.target.closest("button,.vwc")) { sy = null; return } sy = { y: e.clientY, id: e.pointerId } });
    ve.addEventListener("pointermove", e => {
      if (!sy || e.pointerId !== sy.id) return; const dy = e.clientY - sy.y; if (Math.abs(dy) > 8) moved = true;
      if (dy > 0) { wrap.style.transition = "none"; wrap.style.transform = `translateY(${dy}px)`; ve.style.background = `rgba(0,0,0,${Math.max(.35, 1 - dy / 480)})` }
    });
    const end = e => { if (!sy) return; const dy = e.clientY - sy.y; sy = null; wrap.style.transition = ""; if (dy > 110) closeViewer(); else { wrap.style.transform = ""; ve.style.background = "" } };
    ve.addEventListener("pointerup", end); ve.addEventListener("pointercancel", end);
    ve.addEventListener("click", e => { if (moved || e.target.closest("button,.vwc") || e.target.tagName === "VIDEO") return; ve.classList.toggle("nb") });
    document.body.append(vwEl);
  }
  /* ---------- status / story (24 jam, gaya WhatsApp dan Instagram) ---------- */
  const ST_MS = 864e5, ST_MAX = 10, ST_SEC = 5000;
  const ST_BG = [["#7c4dff", "#ff6fb1"], ["#ff9a8b", "#ff6a88"], ["#43cea2", "#185a9d"], ["#f7971e", "#ffd200"], ["#0f2027", "#2c5364"], ["#8e2de2", "#4a00e0"], ["#232526", "#414345"], ["#ee0979", "#ff6a00"], ["#00c6ff", "#0072ff"], ["#11998e", "#38ef7d"], ["#f857a6", "#ff5858"], ["#1a1a2e", "#16213e"]];
  const ST_TC = ["#ffffff", "#111111", "#ffe066", "#ffb3d9", "#b8f5d0", "#a5d8ff"];
  const ST_FS = [26, 36, 50];
  const stHex = v => /^#[0-9a-fA-F]{6}$/.test(v) ? v : "";
  const stFont = f => FONTS.includes(f) ? f : "Fredoka";
  const stAgo = ms => { const m = Math.floor((Date.now() - ms) / 6e4); return m < 1 ? "Baru saja" : m < 60 ? m + " mnt lalu" : Math.floor(m / 60) + " jam lalu" };
  function stSave() { const cut = Date.now() - 2 * ST_MS; for (const k in stSeen) if (stSeen[k] < cut) delete stSeen[k]; try { localStorage.setItem("stSeen", JSON.stringify(stSeen)) } catch {} }
  function storyIdx() {
    const cut = Date.now() - ST_MS; S.sBy = {};
    S.stories.forEach(x => { if (x.t.toMillis() > cut && S.users[x.uid]) (S.sBy[x.uid] = S.sBy[x.uid] || []).push(x) });
  }
  function storyState(uid) { const l = S.sBy[uid]; return !l || !l.length ? "" : l.every(x => stSeen[x.id]) ? "seen" : "new" }
  function trayOrder() {
    const last = u => S.sBy[u][S.sBy[u].length - 1].t.toMillis();
    return Object.keys(S.sBy).filter(u => u !== S.uid && S.sBy[u].length).sort((a, b) => (storyState(a) === "new" ? 0 : 1) - (storyState(b) === "new" ? 0 : 1) || last(b) - last(a));
  }
  const textSlide = x => h("div", { class: "stv-tx", style: `background:linear-gradient(160deg,${stHex(x.a) || "#7c4dff"},${stHex(x.b) || "#ff6fb1"})` },
    h("p", { style: `font-family:'${stFont(x.font)}',Fredoka,sans-serif;color:${stHex(x.c) || "#fff"};font-size:${ST_FS[(x.fs | 0) - 1] || ST_FS[1]}px` }, x.text || ""));

  /* penampil layar penuh: ketuk kiri/kanan = sebelumnya/berikutnya, tahan = jeda, geser ke bawah = tutup */
  let stvEl = null;
  function storyClose() { if (!stvEl) return; const e = stvEl; stvEl = null; e._end && e._end(); e.classList.add("out"); setTimeout(() => e.remove(), 230) }
  function storyOpen(uid) {
    storyIdx(); if (!S.sBy[uid] || !S.sBy[uid].length) return profile(uid);
    storyClose(); closeMenus(); closeSheet(true);
    const order = uid === S.uid ? [uid] : [uid, ...trayOrder().filter(u => u !== uid)], lists = {};
    order.forEach(u => lists[u] = S.sBy[u].slice());
    let ui = 0, si = Math.max(0, lists[uid].findIndex(x => !stSeen[x.id])), el = 0, last = 0, raf = 0, paused = false, vid = null, fill = null, dirty = false;
    let unsubs = [], stats = { views: [], likes: new Set() }, panelEl = null;
    const stopStats = () => { unsubs.forEach(f => { try { f() } catch {} }); unsubs = [] };
    const curId = () => { const l = lists[order[ui]]; return l && l[si] && l[si].id };
    function closePanel() { if (!panelEl) return; panelEl.remove(); panelEl = null; paused = false; play() }
    function drawPanel() {
      if (!panelEl) return;
      const ids = stats.views.map(v => v.id), extra = [...stats.likes].filter(id => !ids.includes(id)), rows = [...stats.views, ...extra.map(id => ({ id }))];
      panelEl.replaceChildren(
        h("div", { class: "stv-ph" }, h("b", {}, stats.views.length + " dilihat · " + stats.likes.size + " suka"), h("button", { class: "ib", type: "button", "aria-label": "Tutup", onclick: closePanel }, ico("x", 18, 2.4))),
        h("div", { class: "stv-pl" }, rows.length ? rows.map(v => { const u = S.users[v.id] || {}; return h("div", { class: "stv-pr" + plateHost(u) }, plateEl(u), avatar(v.id, u.name, 38, false), h("div", { class: "col" }, h("span", { class: "nm" }, u.name || "Anggota"), unEl(u)), stats.likes.has(v.id) ? h("span", { class: "liked", "aria-label": "Menyukai" }, ico("heart", 18)) : null, v.t && v.t.toMillis ? h("small", {}, stAgo(v.t.toMillis())) : null) }) : h("p", { class: "hint" }, "Belum ada yang melihat story ini.")));
    }
    function openPanel() {
      if (panelEl) return; paused = true; vid && vid.pause();
      panelEl = h("div", { class: "stv-panel", role: "dialog", "aria-label": "Penonton story" });
      for (const ev of ["pointerdown", "pointerup", "pointercancel"]) panelEl.addEventListener(ev, e => e.stopPropagation());
      stvEl.append(panelEl); drawPanel();
    }
    const play = () => { if (vid && vid.play) vid.play().catch(() => { vid.muted = true; vid.play().catch(() => {}) }) };
    function next() { const l = lists[order[ui]]; if (si < l.length - 1) { si++; show() } else if (ui < order.length - 1) { ui++; si = 0; show() } else storyClose() }
    function prev() { if (si > 0) { si-- } else if (ui > 0) { ui--; si = 0 } show() }
    function tick(now) {
      if (!stvEl) return; const dt = now - last; last = now; if (!paused) el += dt;
      const p = vid ? (vid.duration ? vid.currentTime / vid.duration : 0) : el / ST_SEC;
      fill.style.width = Math.min(100, p * 100) + "%";
      if (!vid && p >= 1) return next(); raf = requestAnimationFrame(tick);
    }
    async function del() {
      paused = true; vid && vid.pause();
      if (!await ask("Hapus status ini?", "Hapus")) { paused = false; play(); return }
      const l = lists[order[ui]], x = l[si];
      try { await db.collection("stories").doc(x.id).delete() } catch (e) { toast("Gagal hapus: " + e.message); paused = false; play(); return }
      toast("Status dihapus"); paused = false; l.splice(si, 1);
      if (!l.length) { order.splice(ui, 1); if (!order.length) return storyClose(); if (ui >= order.length) ui = order.length - 1; si = 0 } else if (si >= l.length) si = l.length - 1;
      show();
    }
    function show() {
      cancelAnimationFrame(raf); vid = null; stopStats(); if (panelEl) { panelEl.remove(); panelEl = null; paused = false }
      const l = lists[order[ui]], x = l[si], u = S.users[x.uid] || {}, ms = x.t.toMillis();
      if (x.uid !== S.uid && !stSeen[x.id]) db.collection("stories").doc(x.id).collection("views").doc(S.uid).set({ uid: S.uid, t: ts() }).catch(() => {});
      stSeen[x.id] = Date.now(); dirty = true;
      const bars = h("div", { class: "stv-bars" }, l.map((_, i) => h("i", {}, h("b", { style: `width:${i < si ? 100 : 0}%` }))));
      fill = bars.children[si].firstChild;
      let body; const isrc = x.type === "img" ? surl(x.img) : "";
      if (x.type === "video" && isCl(x.vid)) { vid = h("video", { src: x.vid, playsinline: true, autoplay: true, preload: "auto" }); vid.onended = next; vid.onerror = () => setTimeout(next, 800); play(); body = vid }
      else if (isrc) body = h("img", { src: isrc, alt: "Status", draggable: "false" });
      else if (x.type === "text") body = textSlide(x);
      else body = h("div", { class: "stv-tx", style: "background:#222" }, h("p", { style: "font-size:18px;color:#fff" }, "Status tidak bisa ditampilkan"));
      const cap = x.type !== "text" && x.text ? h("div", { class: "stv-c", style: `font-family:'${stFont(x.font)}',Fredoka,sans-serif;color:${stHex(x.c) || "#fff"}` }, x.text) : null;
      const head = h("div", { class: "stv-h" },
        h("button", { class: "stv-u", onclick: () => { const id = x.uid; storyClose(); profile(id) } }, avatar(x.uid, u.name, 38, false), h("span", {}, h("b", {}, u.name || x.name || "Anggota", iconsEl(u)), h("small", {}, stAgo(ms)))),
        x.uid === S.uid || can("delete") ? h("button", { class: "ib", "aria-label": "Hapus status", onclick: del }, ico("trash", 20, 2)) : null,
        h("button", { class: "ib", "aria-label": "Tutup", onclick: () => storyClose() }, ico("x", 20, 2.4)));
      const reply = x.uid !== S.uid ? h('form',{class:'alya-story-reply'},
        h('button',{type:'button',class:'alya-story-emoji',onclick:()=>{paused=true;privateStickerPicker(x.uid,{id:x.id,owner:x.uid,preview:String(x.text||'Status foto/video').slice(0,100),thumb:surl(x.img)||'',type:x.type||'text'})}},ico('face',20)),
        h('input',{maxlength:'2000',placeholder:'Balas status…','aria-label':'Balas status dengan pesan'}),
        h('button',{type:'submit','aria-label':'Kirim balasan'},ico('send',19))) : null;
      if(reply) reply.onsubmit=async e=>{e.preventDefault();const input=reply.querySelector('input'),text=input.value.trim();if(!text)return;
        try{await privateSend(x.uid,{text,story:{id:x.id,owner:x.uid,preview:String(x.text||'Status foto/video').slice(0,100),thumb:surl(x.img||x.url||x.photo||x.src)||'',type:x.type||'text'}});storyClose();openPrivate(x.uid);toast('Balasan terkirim ke chat pribadi')}
        catch(err){toast('Gagal membalas: '+err.message)}};
      let ownBar = null;
      if (x.uid === S.uid) {
        const vw = h("span", { class: "stv-stat" }, ico("eye", 19), h("b", {}, "0")), lk = h("span", { class: "stv-stat" }, ico("heart", 19), h("b", {}, "0"));
        ownBar = h("div", { class: "stv-own", role: "button", tabindex: "0", "aria-label": "Lihat penonton dan yang menyukai", onclick: openPanel, onkeydown: e => { if (e.key === "Enter") openPanel() } }, vw, lk, h("span", { class: "stv-hint" }, "Ketuk untuk lihat daftar"));
        for (const ev of ["pointerdown", "pointerup", "pointercancel"]) ownBar.addEventListener(ev, e => e.stopPropagation());
        stats = { views: [], likes: new Set() };
        const base = db.collection("stories").doc(x.id);
        unsubs.push(base.collection("views").orderBy("t", "desc").limit(300).onSnapshot(sn => { stats.views = sn.docs.map(d => ({ id: d.id, ...d.data() })); vw.lastChild.textContent = stats.views.length; drawPanel() }, () => {}));
        unsubs.push(base.collection("likes").onSnapshot(sn => { stats.likes = new Set(sn.docs.map(d => d.id)); lk.lastChild.textContent = stats.likes.size; drawPanel() }, () => {}));
      } else if (reply) {
        const likeBtn = h("button", { type: "button", class: "alya-story-like", "aria-label": "Suka story" }, ico("heart", 22));
        const ref = db.collection("stories").doc(x.id).collection("likes").doc(S.uid), sid = x.id;
        ref.get().then(d => { if (d.exists && curId() === sid) likeBtn.classList.add("on") }).catch(() => {});
        likeBtn.onclick = () => { const on = !likeBtn.classList.contains("on"); likeBtn.classList.toggle("on", on); (on ? ref.set({ uid: S.uid, t: ts() }) : ref.delete()).catch(e => { likeBtn.classList.toggle("on", !on); toast("Gagal: " + e.message) }) };
        reply.insertBefore(likeBtn, reply.lastChild);
      }
      stvEl.replaceChildren(...[h("div", { class: "stv-m" }, body), bars, head, cap, reply, ownBar].filter(Boolean));
      el = 0; last = performance.now(); raf = requestAnimationFrame(tick);
    }
    stvEl = h("div", { class: "stv", role: "dialog", "aria-modal": "true", "aria-label": "Status" });
    let down = null;
    stvEl.addEventListener("pointerdown", e => { if (e.target.closest("button")) return; down = { x: e.clientX, y: e.clientY, t: Date.now() }; paused = true; vid && vid.pause() });
    stvEl.addEventListener("pointerup", e => {
      if (!down) return; const d = down, dx = e.clientX - d.x, dy = e.clientY - d.y; down = null; paused = false;
      if (dy > 90 && dy > Math.abs(dx)) return storyClose();
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && Date.now() - d.t < 300) return e.clientX < (document.documentElement.clientWidth||window.innerWidth) * .33 ? prev() : next();
      play();
    });
    stvEl.addEventListener("pointercancel", () => { if (down) { down = null; paused = false; play() } });
    const key = e => { if (e.key === "Escape") storyClose(); else if (e.key === "ArrowRight") next(); else if (e.key === "ArrowLeft") prev() };
    document.addEventListener("keydown", key);
    stvEl._end = () => {
      stopStats(); cancelAnimationFrame(raf); document.removeEventListener("keydown", key);
      if (vid) { vid.pause(); vid.removeAttribute("src"); vid.load() }
      if (dirty) { stSave(); S.ver++; renderMsgs() }
    };
    document.body.append(stvEl); show();
  }

  /* buat status: teks dengan font dan warna pilihan, atau foto/video dengan keterangan */
  let stcEl = null;
  function storyCompose() {
    if ((S.sBy[S.uid] || []).length >= ST_MAX) return toast("Maksimal " + ST_MAX + " status aktif");
    storyClose(); closeMenus(); if (stcEl) return;
    const st = { mode: "text", font: FONTS[0], bi: 0, a: ST_BG[0][0], b: ST_BG[0][1], c: "#ffffff", fs: 2, file: null, url: "", isV: false };
    const ta = h("textarea", { class: "stc-ta", maxlength: 300, rows: 3, placeholder: "Ketik status...", "aria-label": "Isi status", spellcheck: "false" });
    const md = h("div", { class: "stc-md" });
    const cv = h("div", { class: "stc-cv" }, md, ta);
    const fileIn = h("input", { type: "file", accept: "image/*,video/*", hidden: true });
    const sel = (row, i, cls = "on") => [...row.children].forEach((c, j) => c.classList.toggle(cls, i === j));
    function paint() {
      const t = st.mode === "text"; stcEl.dataset.m = cv.dataset.m = st.mode;
      cv.style.background = t ? `linear-gradient(160deg,${st.a},${st.b})` : "#111";
      ta.style.cssText = `font-family:'${stFont(st.font)}',Fredoka,sans-serif;color:${st.c};font-size:${t ? ST_FS[st.fs - 1] : 20}px`;
      ta.placeholder = t ? "Ketik status..." : "Tambahkan keterangan...";
    }
    function paintMedia() {
      md.classList.toggle("empty", !st.file);
      md.replaceChildren(st.file ? (st.isV ? h("video", { src: st.url, controls: true, playsinline: true, muted: true, preload: "metadata" }) : h("img", { src: st.url, alt: "Pratinjau" })) : null,
        h("button", { type: "button", class: "btn", onclick: () => fileIn.click() }, st.file ? "Ganti" : "Pilih foto atau video"));
    }
    fileIn.onchange = async () => {
      let f = fileIn.files[0]; fileIn.value = ""; if (!f) return;
      const isV = f.type.startsWith("video/"); if (!isV && !f.type.startsWith("image/")) return toast("Pilih foto atau video");
      if (isV && !hasUp) return toast("Video butuh hosting, isi upload di setting.js");
      if (isV && f.size > C.videoMax * 1048576) return toast("Video maksimal " + C.videoMax + " MB");
      if (!isV) { try { f = new File([await f.arrayBuffer()], f.name || "foto", { type: f.type }) } catch {} }
      if (st.url) URL.revokeObjectURL(st.url); st.file = f; st.isV = isV; st.url = URL.createObjectURL(f); paintMedia();
    };
    const mode = (k, label) => h("button", { type: "button", class: st.mode === k ? "on" : "", onclick: e => { st.mode = k; sel(tabs, k === "text" ? 0 : 1); paint(); if (k === "media" && !st.file) paintMedia(); else if (k === "text") ta.focus() } }, label);
    const tabs = h("div", { class: "stc-tabs", role: "tablist" }, mode("text", "Teks"), mode("media", "Foto / Video"));
    const fonts = h("div", { class: "stc-row" }, FONTS.map((f, i) => h("button", { type: "button", class: "stc-fb" + (i ? "" : " on"), style: `font-family:'${f}'`, onclick: () => { st.font = f; sel(fonts, i); paint() } }, f)));
    const bgs = h("div", { class: "stc-row only-t" }, ST_BG.map(([a, b], i) => h("button", { type: "button", class: "stc-sw" + (i ? "" : " on"), "aria-label": "Warna latar " + (i + 1), style: `background:linear-gradient(135deg,${a},${b})`, onclick: () => { st.a = a; st.b = b; sel(bgs, i); ca.value = a; cb.value = b; paint() } })));
    const ca = h("input", { type: "color", class: "stc-cl", value: st.a, "aria-label": "Warna latar 1", oninput: () => { st.a = ca.value; sel(bgs, -1); paint() } });
    const cb = h("input", { type: "color", class: "stc-cl", value: st.b, "aria-label": "Warna latar 2", oninput: () => { st.b = cb.value; sel(bgs, -1); paint() } });
    bgs.append(ca, cb);
    const cc = h("input", { type: "color", class: "stc-cl", value: st.c, "aria-label": "Warna teks", oninput: () => { st.c = cc.value; sel(tcs, -1); paint() } });
    const tcs = h("div", { class: "stc-row" }, ST_TC.map((c, i) => h("button", { type: "button", class: "stc-sw" + (i ? "" : " on"), "aria-label": "Warna teks " + (i + 1), style: `background:${c}`, onclick: () => { st.c = c; sel(tcs, i); cc.value = c; paint() } })));
    tcs.append(cc);
    const szs = h("div", { class: "stc-row only-t" }, [["A-", 1], ["A", 2], ["A+", 3]].map(([l, v]) => h("button", { type: "button", class: "stc-fb" + (v === 2 ? " on" : ""), onclick: () => { st.fs = v; sel(szs, v - 1); paint() } }, l)));
    let busy = false; const go = h("button", { type: "button", class: "btn pri sm", onclick: post }, "Bagikan");
    async function post() {
      if (busy) return; const text = ta.value.trim().slice(0, 300); let o;
      if (st.mode === "text") { if (!text) return toast("Tulis sesuatu dulu"); o = { type: "text", text, font: stFont(st.font), a: st.a, b: st.b, c: st.c, fs: st.fs } }
      else if (!st.file) return toast("Pilih foto atau video dulu");
      busy = true; go.disabled = true; go.textContent = "Mengirim...";
      try {
        if (!o) {
          const cap = text ? { text, font: stFont(st.font), c: st.c } : {};
          if (st.isV) { const [r, d] = await Promise.all([up(st.file, "Video"), vdim(st.file)]); o = { type: "video", vid: r.url, w: d.w, h: d.h, ...cap } }
          else o = { type: "img", ...await imgFor(st.file, { max: 1600, q: .85, dmax: C.imgMax, dq: C.imgQuality }), ...cap };
        }
        await db.collection("stories").add({ uid: S.uid, name: ((S.users[S.uid] || {}).name || "").slice(0, 40), t: ts(), ...o });
        prog(); closeC(); toast("Status terkirim");
      } catch (x) { prog(); busy = false; go.disabled = false; go.textContent = "Bagikan"; toast("Status gagal: " + x.message) }
    }
    function closeC() { if (!stcEl) return; const e = stcEl; stcEl = null; if (st.url) URL.revokeObjectURL(st.url); e.classList.add("out"); setTimeout(() => e.remove(), 230) }
    stcEl = h("div", { class: "stc", role: "dialog", "aria-modal": "true", "aria-label": "Buat status" },
      h("div", { class: "stc-top" }, h("button", { class: "ib", "aria-label": "Tutup", onclick: closeC }, ico("x", 20, 2.4)), tabs, go),
      cv,
      h("div", { class: "stc-tools" }, fonts, bgs, tcs, szs), fileIn);
    document.body.append(stcEl); paint(); paintMedia(); ta.focus();
  }
  /* bagian Status di menu garis tiga: tombol tambah + daftar yang punya status aktif */
  function statusStrip() {
    storyIdx();
    const me = S.uid, mine = S.sBy[me] || [], u0 = S.users[me] || {};
    const add = h("button", { class: "sti", onclick: () => storyCompose() }, h("span", { class: "stic" }, ico("plus", 22, 2.4)), h("small", {}, "Tambah"));
    const own = mine.length ? h("button", { class: "sti", onclick: () => storyOpen(me) }, h("span", { class: "stia st-" + storyState(me) }, avatar(me, u0.name, 52, false)), h("small", {}, "Story ku · " + mine.length)) : null;
    const items = trayOrder().map(id => { const u = S.users[id] || {}; return h("button", { class: "sti", onclick: () => storyOpen(id) }, h("span", { class: "stia st-" + storyState(id) }, avatar(id, u.name, 52, false)), h("small", {}, u.name || "?")) });
    return h("div", { class: "stz" }, h("div", { class: "dh" }, "Story ku"), h("div", { class: "stl" }, own, add),
      h("div", { class: "dh" }, "Story anggota"), items.length ? h("div", { class: "stl" }, items) : h("p", { class: "hint" }, "Belum ada story dari anggota lain."));
  }

  /* leaderboard */
  const LBT = [["d", "Hari ini"], ["w", "Minggu"], ["m", "Bulan"], ["all", "Semua"]];
  let lbEl = null;
  const lbRank = p => Object.entries(S.stats).map(([id, s]) => ({ id, n: cnt(s, p), all: s.all || 0 })).filter(x => x.n > 0 && S.users[x.id]).sort((a, b) => b.n - a.n || b.all - a.all).slice(0, 50);
  function lbOpen() {
    if (lbEl) return; closeMenus(); S.lbP = S.lbP || "w";
    const seg = h("div", { class: "seg s4", role: "tablist" }, h("i", { class: "segp" }), LBT.map(([k, n], i) => h("button", { type: "button", role: "tab", class: k === S.lbP ? "on" : "", onclick: e => {
      S.lbP = k; seg.dataset.i = i; seg.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === e.currentTarget)); lbDraw();
    } }, n)));
    seg.dataset.i = LBT.findIndex(x => x[0] === S.lbP);
    const body = h("div", { class: "lbb" });
    lbEl = h("section", { class: "lbv", role: "dialog", "aria-label": "Leaderboard" },
      h("header", { class: "lbh" }, h("button", { class: "ib", onclick: lbClose, "aria-label": "Kembali" }, ico("back", 22, 2.2)), h("div", {}, h("h2", {}, "Leaderboard"), h("p", {}, "Berdasarkan jumlah pesan"))), seg, body);
    lbEl._b = body; $("#app").append(lbEl); lbDraw();
  }
  function lbClose() { if (!lbEl) return; const e = lbEl; lbEl = null; e.classList.add("out"); setTimeout(() => e.remove(), 280) }
  function lbDraw() {
    if (!lbEl) return; const L = lbRank(S.lbP), b = lbEl._b, me = L.findIndex(x => x.id === S.uid);
    if (!L.length) return b.replaceChildren(h("div", { class: "empty" }, ico("trophy", 44, 1.6), h("b", { style: "font-family:Fredoka" }, "Belum ada pesan"), h("span", {}, "Kirim satu pesan dan namamu muncul di sini.")));
    const first = S.users[L[0].id], bg = surl(first.photo);
    const slot = i => {
      const x = L[i]; if (!x) return h("div", { class: "ps p" + (i + 1) + " vac" }, h("div", { class: "ring" }));
      const u = S.users[x.id];
      return h("button", { class: "ps p" + (i + 1), onclick: () => profile(x.id) }, i === 0 ? h("span", { class: "crown" }, ico("crown", 22, 1.8)) : null,
        h("div", { class: "ring" }, avatar(x.id, u.name, i ? 66 : 86, false), h("b", { class: "rk" }, "#" + (i + 1))), h("span", { class: "pn" }, displayTag(u.name, { ...u, uid: x.id })), h("span", { class: "pc" }, fmt(x.n) + " pesan"));
    };
    const row = (x, i) => {
      const u = S.users[x.id];
      return h("button", { class: "lbr r" + (i + 1) + (x.id === S.uid ? " me" : "") + plateCls(u), style: plateStyle(u), onclick: () => profile(x.id) },
        h("span", { class: "rn" }, "#" + (i + 1)), avatar(x.id, u.name, 44, false),
        h("div", { class: "lc2" }, h("span", { class: "nm" }, displayTag(u.name, { ...u, uid: x.id })), h("div", { class: "tg2" }, badge(u.role || "member"), h("span", { class: "lv" }, levelBadge(x.id, true)))),
        h("div", { class: "ct" }, h("b", {}, fmt(x.n)), h("small", {}, "pesan")));
    };
    b.replaceChildren(h("div", { class: "podium", style: bg ? `--pb:url("${bg}")` : "" }, slot(1), slot(0), slot(2)),
      h("h3", { class: "lbs" }, "Peringkat"), h("div", { class: "lbl" }, L.map(row)),
      h("div", { class: "lbme lq" }, me >= 0 ? "Kamu di peringkat #" + (me + 1) + " dengan " + fmt(L[me].n) + " pesan" : "Kamu belum punya pesan di periode ini"));
  }

  async function shrink(f, max, q, type) {
    const im = await loadImg(f), r = Math.min(1, max / Math.max(im.width, im.height)), w = Math.round(im.width * r), ht = Math.round(im.height * r), c = document.createElement("canvas"), x = c.getContext("2d");
    c.width = w; c.height = ht; if (type === "image/jpeg") { x.fillStyle = "#fff"; x.fillRect(0, 0, w, ht) }
    x.drawImage(im, 0, 0, w, ht);
    const img = c.toDataURL(type, q); if (img.length > 900000) throw new Error("gambar terlalu besar"); return { img, w, h: ht };
  }

  /* keep list padding in sync with glass bars */
  function measure() {
    const d = $("#dockw"), hd = $("#head");
    document.documentElement.style.setProperty("--dock", d.offsetHeight + 10 + "px");
    const pb = $("#pinbar"), extra = pb && !pb.hidden ? pb.offsetHeight + 8 : 0;
    document.documentElement.style.setProperty("--head", hd.offsetHeight + 8 + extra + "px");
  }
  new ResizeObserver(measure).observe($("#dockw"));

  /* ---------- Web Push: langganan perangkat ini disimpan di pushSubs/{uid_hash}; server (app/api/push) mengirim lewat web-push ---------- */
  const b64u = k => { const p = "=".repeat((4 - k.length % 4) % 4), r = atob((k + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(r, c => c.charCodeAt(0)) };
  const pushId = async ep => { const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ep))); return S.uid + "_" + [...d].slice(0, 12).map(x => x.toString(16).padStart(2, "0")).join("") };
  async function pushSync(on) {
    const key = (C.push || {}).vapidPublicKey;
    if (!key || !S.uid || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    try {
      const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(Error("service worker belum aktif")), 5000))]);
      const cur = await reg.pushManager.getSubscription();
      if (!on) { if (cur) { await db.doc("pushSubs/" + await pushId(cur.endpoint)).delete().catch(() => {}); await cur.unsubscribe() } return }
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      const sub = cur || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(key) });
      await db.doc("pushSubs/" + await pushId(sub.endpoint)).set({ uid: S.uid, sub: JSON.stringify(sub.toJSON()), t: ts() });
    } catch (e) { console.warn("Push:", e.message) }
  }
  /* keluar akun: lepas perangkat ini dari akun tersebut supaya tidak menerima push akun lama */
  async function pushDrop() {
    try { const reg = await navigator.serviceWorker.ready, cur = await reg.pushManager.getSubscription(); if (cur) await db.doc("pushSubs/" + await pushId(cur.endpoint)).delete() } catch {}
  }
  async function pushOut(title, text) {
    try {
      const r = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + await auth.currentUser.getIdToken() }, body: JSON.stringify({ title, text, name: S.cfg.name || C.appName }) });
      const j = await r.json().catch(() => ({}));
      toast(r.ok ? "Push terkirim ke " + j.sent + " perangkat" + (j.failed ? ", " + j.failed + " gagal" : "") : "Push gagal: " + (j.error || "HTTP " + r.status));
    } catch (e) { toast("Push gagal: " + e.message) }
  }

  /* ---------- broadcast dari founder: kartu notifikasi di dalam app + notifikasi sistem bila tab tidak aktif ---------- */
  const BC_LOGO = "/icons/icon-192.png";
  /* Jenis pengumuman untuk halaman Info: id disimpan di field `kind` pada koleksi broadcasts. */
  const INFO_KINDS = [["update", "Update"], ["maintenance", "Maintenance"], ["info", "Info"], ["event", "Event"]];
  const kindName = k => (INFO_KINDS.find(x => x[0] === k) || INFO_KINDS[2])[1];
  const KIND_ICON = { update: "sparkles", maintenance: "gear", info: "bubble", event: "trophy" };
  const kindIcon = (k, sz = 18) => ico(KIND_ICON[k] || "bubble", sz, 2);
  /* Formulir pengumuman: dipakai di Panel founder (tab Broadcast) dan langsung di halaman Info. */
  function bcForm(onDone) {
    let kind = "update", notify = true;
    const ti = h("input", { maxlength: 60, placeholder: "Judul, misalnya Update fitur baru", "aria-label": "Judul pengumuman" }), tx = h("textarea", { maxlength: 300, rows: 4, placeholder: "Isi pengumuman (maks. 300 karakter)", "aria-label": "Isi pengumuman" }), cnt = h("small", { class: "hint" }, "0/300");
    const pv = h("div", { class: "bcpv" }), paint = () => { cnt.textContent = tx.value.length + "/300"; pv.replaceChildren(bcCard({ title: ti.value.trim() || "Judul pengumuman", text: tx.value.trim() || "Isi pengumuman akan tampil di sini.", kind, t: null }, true)) };
    ti.oninput = tx.oninput = paint; paint();
    const kb = h("div", { class: "inf-kinds", role: "radiogroup", "aria-label": "Jenis pengumuman" });
    const drawKinds = () => kb.replaceChildren(...INFO_KINDS.map(([k, n]) => h("button", { type: "button", role: "radio", "aria-checked": String(kind === k), class: "inf-kb k-" + k + (kind === k ? " on" : ""), onclick: () => { kind = k; drawKinds(); paint() } }, kindIcon(k, 16), n)));
    drawKinds();
    const nb = h("button", { type: "button", class: "btn sm on", "aria-pressed": "true" }, "Kirim juga sebagai notifikasi (pop-up dan push)");
    const sendBtn = h("button", { type: "button", class: "btn pri wide", onclick: async () => {
      const title = ti.value.trim(), text = tx.value.trim();
      if (!title || !text) return toast("Judul dan isi wajib diisi");
      if (!await ask(notify ? "Kirim broadcast ke semua anggota?" : "Simpan ke halaman Info (tanpa notifikasi)?", notify ? "Kirim" : "Simpan")) return;
      sendBtn.disabled = true;
      try { await db.collection("broadcasts").add({ title, text, kind, quiet: !notify, by: S.uid, name: ((S.users[S.uid] || {}).name || "").slice(0, 40), t: ts() }); ti.value = tx.value = ""; paint(); toast(notify ? "Broadcast terkirim" : "Tersimpan di halaman Info"); if (notify) pushOut(title, text); onDone && onDone() }
      catch (x) { toast("Gagal kirim: " + x.message + ". Publish ulang rules dari firestore.txt."); sendBtn.disabled = false }
    } }, ico("megaphone", 18, 2), h("span", {}, "Kirim ke semua"));
    nb.onclick = () => { notify = !notify; nb.classList.toggle("on", notify); nb.setAttribute("aria-pressed", String(notify)); sendBtn.lastChild.textContent = notify ? "Kirim ke semua" : "Simpan ke halaman Info" };
    return h("div", { class: "inf-form" }, h("label", {}, "Jenis"), kb, h("label", {}, "Judul", ti), h("label", {}, "Isi", tx, cnt), nb,
      h("p", { class: "hint" }, "Semua pengumuman tampil di halaman Info. Matikan tombol di atas kalau tidak mau memunculkan pop-up dan push."), h("h3", { class: "lbs" }, "Pratinjau"), pv, sendBtn);
  }
  function bcCard(b, preview) {
    const nm = S.cfg.name || C.appName;
    return h("div", { class: "bcn" + (preview ? " pv" : "") },
      h("img", { class: "bcl", src: BC_LOGO, alt: "", width: 46, height: 46 }),
      h("div", { class: "bcb" },
        h("div", { class: "bch" }, h("b", {}, nm), h("span", { class: "bct" }, ico("megaphone", 12, 2.2), b.kind ? kindName(b.kind) : "Pengumuman"), h("time", {}, preview ? "sekarang" : "baru saja")),
        h("strong", {}, b.title), h("p", {}, b.text)),
      preview ? null : h("i", { class: "bcp" }));
  }
  /* ---------- halaman Info: riwayat pengumuman (update, maintenance, info) dari founder ---------- */
  const infoSeenKey = () => "infoSeen:" + S.uid;
  const infoLatest = () => Math.max(0, ...(S.bcs || []).map(b => b.t && b.t.toMillis ? b.t.toMillis() : 0));
  const infoUnread = () => infoLatest() > (+localStorage.getItem(infoSeenKey()) || 0);
  function infoOpen() {
    closeMenus(); waFullNext = true;
    let flt = "all", composing = false;
    const prevSeen = +localStorage.getItem(infoSeenKey()) || 0;
    const hero = h("header", { class: "inf-hero" }), chips = h("div", { class: "inf-chips", role: "tablist" }), compose = h("div", { class: "inf-compose", hidden: true }), list = h("div", { class: "inf-tl" });
    const stamp = b => b.t && b.t.toMillis ? b.t.toMillis() : 0;
    const draw = () => {
      const all = S.bcs || [], rows = all.filter(b => flt === "all" || (b.kind || "info") === flt), news = all.filter(b => stamp(b) > prevSeen).length;
      hero.replaceChildren(
        h("button", { class: "profile-settings-back inf-back", "aria-label": "Tutup", onclick: closeSheet }, ico("arrow-left", 22)),
        h("span", { class: "inf-hero-ic" }, ico("megaphone", 26, 2)),
        h("h2", {}, "Info & Update"), h("p", {}, "Kabar terbaru, update fitur, event, dan jadwal maintenance."),
        h("div", { class: "inf-stats" }, h("span", {}, h("b", {}, String(all.length)), " pengumuman"), news ? h("span", { class: "hot" }, h("b", {}, String(news)), " baru") : null),
        isF() ? h("button", { type: "button", class: "btn inf-add", "aria-expanded": String(composing), onclick: () => { composing = !composing; compose.hidden = !composing; draw(); if (composing) compose.scrollIntoView({ block: "nearest" }) } }, ico(composing ? "x" : "plus", 16, 2.4), composing ? "Tutup" : "Buat pengumuman") : null);
      chips.replaceChildren(...[["all", "Semua"], ...INFO_KINDS].map(([k, n]) => h("button", { type: "button", role: "tab", "aria-selected": String(flt === k), class: "inf-chip" + (k !== "all" ? " k-" + k : "") + (flt === k ? " on" : ""), onclick: () => { flt = k; draw() } }, k !== "all" ? kindIcon(k, 14) : null, n)));
      let last = "";
      list.replaceChildren(...(rows.length ? rows.flatMap((b, i) => {
        const d = b.t && b.t.toDate ? b.t.toDate() : new Date(), k = b.kind || "info", day = dayLabel(d), out = [];
        if (day !== last) { last = day; out.push(h("div", { class: "inf-day" }, day)) }
        out.push(h("article", { class: "inf-item k-" + k },
          h("span", { class: "inf-dot" }, kindIcon(k, 16)),
          h("div", { class: "inf-card" },
            h("div", { class: "inf-top" }, h("span", { class: "inf-kind" }, kindName(k)), i === 0 && flt === "all" ? h("span", { class: "inf-tag" }, "TERBARU") : stamp(b) > prevSeen ? h("span", { class: "inf-tag hot" }, "BARU") : null,
              h("time", {}, d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }))),
            h("h3", {}, b.title), h("p", {}, b.text),
            isF() ? h("button", { type: "button", class: "btn sm", onclick: async () => { if (await ask("Hapus pengumuman ini?", "Hapus")) db.doc("broadcasts/" + b.id).delete().catch(x => toast(x.message)) } }, ico("trash", 14), "Hapus") : null)));
        return out;
      }) : [h("div", { class: "inf-empty" }, h("span", {}, ico("megaphone", 30, 1.8)), h("p", {}, all.length ? "Belum ada pengumuman di kategori ini." : "Belum ada informasi. Update dan jadwal maintenance akan muncul di sini."))]));
    };
    if (isF()) compose.append(bcForm(() => { composing = false; compose.hidden = true; draw() }));
    draw();
    const ov = sheetEl;
    S.live = () => { if (sheetEl !== ov) return; draw() };
    sheet(h("div", { class: "profile-settings-page inf-page" }, hero, compose, chips, list));
    try { localStorage.setItem(infoSeenKey(), String(Math.max(infoLatest(), Date.now() - 5000))) } catch {}
  }
  const bcQueue = []; let bcShowing = false;
  function bcNext() {
    if (bcShowing || !bcQueue.length) return;
    const b = bcQueue.shift(); bcShowing = true;
    const el = bcCard(b); el.setAttribute("role", "alert");
    const close = () => { if (!el.isConnected || el.classList.contains("out")) return; el.classList.add("out"); setTimeout(() => { el.remove(); bcShowing = false; bcNext() }, 320) };
    el.onclick = close; document.body.append(el);
    navigator.vibrate && navigator.vibrate([40, 60, 40]);
    setTimeout(close, 10000);
    if (document.hidden && localStorage.getItem("notif") === "1" && "Notification" in window && Notification.permission === "granted") {
      try { new Notification((S.cfg.name || C.appName) + " · " + b.title, { body: b.text, icon: BC_LOGO, badge: "/icons/favicon-48.png", tag: "bc-" + b.id }) } catch {}
    }
  }
  let bcSub = null, bcFirst = true;
  function bcWatch() {
    if (bcSub) return;
    const key = "bcSeen:" + S.uid;
    bcSub = db.collection("broadcasts").orderBy("t", "desc").limit(50).onSnapshot(s => {
      S.bcs = s.docs.map(d => ({ id: d.id, ...d.data() })); try { S.live && S.live() } catch {}
      let seen = +localStorage.getItem(key) || 0, top = seen;
      const fresh = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(b => b.t && b.t.toMillis).map(b => ({ ...b, ms: b.t.toMillis() }))
        .filter(b => !b.quiet && b.ms > seen && Date.now() - b.ms < 864e5).sort((a, b) => a.ms - b.ms);
      /* buka app setelah lama: tampilkan hanya yang terbaru, jangan menumpuk */
      (bcFirst ? fresh.slice(-1) : fresh).forEach(b => { bcQueue.push(b); top = Math.max(top, b.ms) });
      s.docs.forEach(d => { const m = d.data().t; if (m && m.toMillis) top = Math.max(top, m.toMillis()) });
      bcFirst = false; if (top > seen) try { localStorage.setItem(key, String(top)) } catch {}
      bcNext();
    }, () => { bcSub = null });
  }

  /* ---------- notifications ---------- */
  function mentionKind(text) {
    if (!text) return "";
    if (/(?:^|[^\p{L}\p{N}_])@(?:all|semua)(?![\p{L}\p{N}_])/iu.test(text)) return "all";
    const me = S.users[S.uid] || {}, ks = [me.username, me.name].filter(Boolean).map(esc);
    return ks.length && new RegExp("@(?:" + ks.join("|") + ")(?![\\p{L}\\p{N}_])", "iu").test(text) ? "me" : "";
  }
  function notify(s) {
    if (!seen.size) return;
    const sys = localStorage.getItem("notif") === "1" && document.hidden && "Notification" in window && Notification.permission === "granted";
    s.docChanges().forEach(c => {
      const m = c.doc.data(); if (c.type !== "added" || seen.has(c.doc.id) || m.uid === S.uid || !m.t) return;
      const nm = m.name || "Seseorang", k = mentionKind(m.text);
      if (k) { /* tag: notifikasi khusus */
        const title = nm + (k === "all" ? " menyebut semua orang" : " menyebut kamu");
        if (document.hidden) { if (sys) try { new Notification(title, { body: m.text, tag: "mention-" + c.doc.id }) } catch (e) {} }
        else { toast(title + ": " + m.text.slice(0, 60)); navigator.vibrate && navigator.vibrate(30) }
        return;
      }
      if (sys) new Notification(m.name || "Pesan baru", { body: m.once ? "Mengirim foto sekali lihat" : m.type === "img" ? (m.text || "Mengirim foto") : m.type === "video" ? (m.text || "Mengirim video") : m.type === "sticker" ? "Mengirim stiker" : m.text });
    });
  }

  /* ---------- boot ---------- */
  const snap = (q, fn) => q.onSnapshot(fn, e => fatal("Firestore: " + e.message));
  function deny() {
    $("#app").hidden = true;
    document.body.append(h("main", { id: "login", style: "display:grid" }, h("div", { class: "lc lq" }, h("h1", {}, "Akses diblokir"), h("p", { class: "sub" }, "Akun atau jaringan kamu diblokir oleh founder."))));
  }
  const T0 = Date.now(), standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const hideBoot = () => { const b = $("#boot"); if (b) setTimeout(() => { b.classList.add("gone"); setTimeout(() => b.remove(), 450) }, Math.max(0, (standalone() ? 1100 : 400) - (Date.now() - T0))) };
  let booted = false, seeded = false;
  function seed() { /* founder: role owner dan developer dibuat otomatis kalau belum ada */
    if (seeded || !S.rolesOk || !isF() || !S.cfg.founderUid || S.cfg.rolesSeeded) return; seeded = true;
    db.doc("config/community").set({ rolesSeeded: true }, { merge: true });
    for (const id of ["owner", "developer"]) if (DEF[id] && (!S.roles[id] || !S.roles[id].perms)) db.doc("roles/" + id).set({ ...DEF[id], ...S.roles[id], perms: DEF[id].perms }, { merge: true });
  }
  /* daftar IP terblokir hanya boleh di-list oleh staf banip; member biasa cukup cek IP sendiri lewat get() */
  let bansSub = null;
  function bansWatch() {
    if (bansSub || !can("banip")) return;
    bansSub = db.collection("bans").onSnapshot(s => { S.bans = {}; s.forEach(d => S.bans[d.id] = d.data()); if (S.live) S.live() }, () => { bansSub = null });
  }
  /* data user dari Firestore dianggap tidak tepercaya: buang IP dari memori, gambar harus lolos surl */
  function cleanUser(d) {
    delete d.ip;
    for (const k of ["photo", "banner"]) if (d[k] && !surl(d[k])) delete d[k];
    if (d.bubble && d.bubble.img && !surl(d.bubble.img)) d.bubble = { ...d.bubble, img: "" };
    if (d.pfBg && !pfBgOk(d.pfBg)) delete d.pfBg;
    return d;
  }
  /* migrasi: IP lama yang masih tersimpan di dokumen user (terbaca semua orang) dipindah ke dokumen privat.
     Pemilik membersihkan miliknya sendiri saat login; founder membersihkan milik semua user. */
  async function scrubIp(id, ip) {
    const b = db.batch(); b.set(ipDoc(id), { ip, t: ts() }); b.update(db.doc("users/" + id), { ip: firebase.firestore.FieldValue.delete() }); await b.commit();
  }
  let scrubbing = false;
  async function scrubAll(s) {
    if (scrubbing || !isF()) return;
    const L = []; s.forEach(d => { const x = d.data(); if (typeof x.ip === "string" && x.ip) L.push([d.id, x.ip]) });
    if (!L.length) return; scrubbing = true;
    try { for (const [id, ip] of L) await scrubIp(id, ip) } catch (e) { console.warn("Pembersihan IP:", e.message) }
    scrubbing = false;
  }
  async function boot() {
    if (booted) return; booted = true; S.uid = auth.currentUser.uid;
    const ip = await getIp(); if (ip && (await db.doc("bans/" + key(ip)).get()).exists) { hideBoot(); return deny() }
    try {
      const me0 = await db.doc("users/" + S.uid).get(), old = me0.exists && me0.data().ip;
      if (old) await scrubIp(S.uid, ip || old);
      else if (ip) await ipDoc(S.uid).set({ ip, t: ts() });
    } catch (e) { console.warn("Simpan IP privat:", e.message) }
    $("#login").hidden = true; $("#app").hidden = false; hideBoot(); measure(); waInsideChat = false; waCurrent = "home"; waPage(new URLSearchParams(location.search).has("komik") ? "komik" : "home");
    lens($("#head"), 22, 12); lens($("#comp"), 24, 12);
    snap(db.doc("config/community"), s => { S.cfg = s.data() || {}; S.ver++; seed(); bansWatch(); renderHead(); renderMsgs() });
    bcWatch(); if (localStorage.getItem("notif") === "1") pushSync(true);
    if (!typSub) {
      let first = true;
      typSub = db.collection("typing").limit(50).onSnapshot(s => {
        s.docChanges().forEach(c => {
          const u = c.doc.id; if (u === S.uid) return;
          if (c.type === "removed") delete S.typ[u];
          else if (!first) S.typ[u] = { name: String((c.doc.data() || {}).name || ""), at: Date.now() };
        });
        first = false; drawTyping();
      }, () => { typSub = null });
    }
    db.collection("pins").limit(50).onSnapshot(s => {
      S.pins = []; s.forEach(d => S.pins.push({ id: d.id, ...d.data() }));
      S.pins.sort((a, b) => (b.t && b.t.seconds ? b.t.seconds : 1e12) - (a.t && a.t.seconds ? a.t.seconds : 1e12)); S.pi = 0; drawPin();
    }, () => { S.pins = []; drawPin() });
    snap(db.collection("roles").limit(50), s => { S.roles = {}; s.forEach(d => S.roles[d.id] = d.data()); S.rolesOk = true; S.ver++; seed(); bansWatch(); renderMsgs() });
    snap(db.collection("users/" + S.uid + "/stickers").orderBy("t"), s => { S.mine = {}; s.forEach(d => S.mine[d.id] = d.data()); if (S.lm) S.lm() });
    db.collection("stories").where("t", ">", firebase.firestore.Timestamp.fromMillis(Date.now() - ST_MS)).orderBy("t").limit(60).onSnapshot(s => {
      S.stories = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.t && x.t.toMillis); storyIdx(); S.ver++; renderMsgs();
    }, () => { S.stories = []; S.sBy = {} });
    snap(db.collection("stats").limit(100), s => { S.stats = {}; s.forEach(d => S.stats[d.id] = d.data()); lbDraw() });
    /* barang kustom buatan founder (border GIF / efek GIF): digabung ke daftar bawaan FR dan IMG_FX di tempat */
    snap(db.collection("customItems").limit(100), s => {
      for (let i = FR.length - 1; i >= 0; i--) if (FR[i].custom) FR.splice(i, 1);
      for (let i = IMG_FX.length - 1; i >= 0; i--) if (IMG_FX[i].custom) IMG_FX.splice(i, 1);
      for (let i = PLATES.length - 1; i >= 0; i--) if (PLATES[i].custom) PLATES.splice(i, 1);
      S.customDocs = {};
      s.forEach(d => {
        const v = d.data(); S.customDocs[d.id] = v;
        if (v.kind === "plate") { if (CUSTOM_ID_RE.test(d.id) && typeof v.name === "string" && v.name.trim() && surl(v.src)) PLATES.push({ id: d.id, name: v.name.trim().slice(0, 24), src: v.src, custom: true }); return }
        const c = customEntry(d.id, { ...v, src: surl(v.src) || "", still: surl(v.still) || "" });
        if (c) (c.kind === "frame" ? FR : IMG_FX).push(c.entry);
      });
      fragments.itemsChanged(); S.ver++; renderMsgs(); try { S.live && S.live() } catch {}
    });
    fragments.start(); gacha.start(); donation.start();
    if (typeof window !== "undefined" && typeof window.__loadExtraFonts === "function") window.__loadExtraFonts();
    // Heartbeat presence: visible tab only, considered online for 2 minutes.
    const presenceRef=db.collection('presence').doc(S.uid);
    const pulse=()=>{if(!document.hidden && auth.currentUser?.uid===S.uid)presenceRef.set({uid:S.uid,seenAt:ts()}).catch(e=>console.warn('Presence:',e.message));};
    pulse();setInterval(pulse,45000);
    document.addEventListener('visibilitychange',pulse);
    snap(db.collection('presence').limit(100),snapshot=>{S.presence={};snapshot.forEach(d=>{const v=d.data();if(v.seenAt?.toMillis)S.presence[d.id]=v.seenAt.toMillis()});renderHead();if(waCurrent==='community')waPage('community')});
    snap(db.collection("users").limit(200), s => {
      scrubAll(s);
      S.users = {}; s.forEach(d => S.users[d.id] = cleanUser(d.data()));
      if (S.users[S.uid] && S.users[S.uid].banned) return deny();
      storyIdx(); S.ver++; bansWatch(); buildMention(); renderHead(); renderMsgs(); lbDraw(); if (S.live) S.live(); try { profilePage.refresh() } catch {}
    });
    snap(db.collection("messages").orderBy("t", "desc").limit(C.historyLimit), s => {
      notify(s);
      S.msgs = s.docs.map(d => { const m = { id: d.id, ...d.data() }; if (m.img && !surl(m.img)) m.img = ""; if (m.vid && !isCl(m.vid)) m.vid = ""; return m }).reverse();
      S.loaded = true; renderMsgs(); if (waCurrent === "chat" && !waInsideChat) drawInbox();
    });
  }
  /* bot welcome/goodbye (setting.js, bot) */
  const botText = (ev, name, n) => {
    const b = C.bot || {}, l = b[ev] || []; if (!l.length) return "";
    return l[Math.floor(Math.random() * l.length)].replace(/\{nama\}/g, name).replace(/\{n\}/g, n || "").replace(/\{komunitas\}/g, S.cfg.name || C.appName || "komunitas").slice(0, 200);
  };
  async function botSay(ev, name, target) {
    if (!C.bot || C.bot.enabled === false) return;
    let n = 0; try { n = (await db.collection("users").limit(200).get()).size } catch {}
    const text = botText(ev, name, n); if (!text) return;
    await db.collection("messages").add({ uid: S.uid || auth.currentUser.uid, name: C.bot.name || "Bot", type: "bot", ev, text, nm: name.slice(0, 40), ...(target ? { target } : {}), t: ts() }).catch(() => {});
  }
  let joining = false;
  /* Kode founder diperiksa server (env FOUNDER_CODE) dengan wajib ID Token terverifikasi + tiket Turnstile. */
  const founderOk = async (c, ticket = "") => {
    if (!c || !auth.currentUser) return false;
    try {
      const idToken = await auth.currentUser.getIdToken();
      const r = await fetch("/api/founder", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + idToken },
        body: JSON.stringify({ code: c, ticket: ticket || lastTicket || "" })
      });
      return !!(await r.json().catch(() => ({}))).ok;
    } catch { return false }
  };
  async function join(name, code, want) {
    if (joining) return; joining = true;
    const isFounder = await founderOk(code, lastTicket);
    const uid = auth.currentUser.uid, base = { name, role: "member", bio: "", banned: false, joined: ts() };
    let un = "", note = "";
    if (want) {
      const e = unErr(want) || (RESERVED.includes(want) && !isFounder ? "Username tidak tersedia" : "");
      if (e) note = e;
      else if ((await db.doc("usernames/" + want).get()).exists) note = "Username @" + want + " sudah dipakai";
      else un = want;
    }
    if (un) {
      const b = db.batch(); b.set(db.doc("users/" + uid), { ...base, username: un }); b.set(db.doc("usernames/" + un), { uid });
      try { await b.commit() } catch { note = "Username @" + un + " gagal dipakai"; await db.doc("users/" + uid).set(base) }
    } else await db.doc("users/" + uid).set(base);
    await botSay("welcome", name, uid);
    if (isFounder) {
      const c = await db.doc("config/community").get();
      if (!c.exists) {
        await db.doc("config/community").set({ founderUid: uid, name: C.appName, badge: C.defaultBadge, banner: 0 });
        await db.doc("users/" + uid).update({ role: "founder" });
        for (const [id, r] of Object.entries(DEF)) await db.doc("roles/" + id).set(r);
      }
    }
    boot();
    if (note) setTimeout(() => toast(note + ". Atur di Pengaturan."), 900);
  }

  /* WhatsApp-inspired liquid glass navigation. Existing chat and Firebase stay intact. */
  const NAV_ICONS = {
    chat: '<path d="M4 5h16v12H9l-5 4V5z"/><path d="M8 10h8M8 14h5"/>',
    status: '<circle cx="12" cy="12" r="5"/><path d="M12 2a10 10 0 0 1 10 10M12 22A10 10 0 0 1 2 12"/>',
    timeline: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
    dracin: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="m10 9 5 3-5 3z"/>',
    community: '<circle cx="12" cy="8" r="3"/><path d="M6 20v-2a6 6 0 0 1 12 0v2M5 8a3 3 0 0 0 0 6M19 8a3 3 0 0 1 0 6M2 20v-2a4 4 0 0 1 3-3.8M22 20v-2a4 4 0 0 0-3-3.8"/>',
    calls: '<path d="M5 3h4l2 5-2.5 2a16 16 0 0 0 5.5 5.5L16 13l5 2v4a2 2 0 0 1-2 2C10 21 3 14 3 5a2 2 0 0 1 2-2z"/>'
  };
  const navIcon = key => h("span", { class: "wa-nav-icon", "aria-hidden": "true" }, (() => { const el = document.createElementNS("http://www.w3.org/2000/svg", "svg"); el.setAttribute("viewBox", "0 0 24 24"); el.setAttribute("fill", "none"); el.setAttribute("stroke", "currentColor"); el.setAttribute("stroke-width", "1.9"); el.setAttribute("stroke-linecap", "round"); el.setAttribute("stroke-linejoin", "round"); el.innerHTML = NAV_ICONS[key]; return el; })());
  const waNav = h("nav", { class: "wa-nav lq", "aria-label": "Navigasi utama" });
  const waPanel = h("section", { class: "wa-panel", hidden: true, "aria-live": "polite" });
  let waCurrent = "chat";
  let waInsideChat = false;
  let waArchived = false;
  const inboxKey = () => "alya-inbox-" + (S.uid || "guest");
  const readInboxState = () => { try { return JSON.parse(localStorage.getItem(inboxKey()) || "{}") } catch { return {} } };
  const saveInboxState = patch => localStorage.setItem(inboxKey(), JSON.stringify({ ...readInboxState(), ...patch }));
  const waInbox = h("section", { class: "wa-inbox" });
  function groupAvatar() {
    const photo = surl(S.cfg.groupPhoto);
    const border = ["mint", "emerald", "gold", "violet", "ocean"].includes(S.cfg.groupBorder) ? S.cfg.groupBorder : "none";
    return h("span", { class: "wa-chat-avatar wa-border-" + border }, photo ? h("img", { src: photo, alt: "" }) : "AC");
  }
  /* Private messages: both users are informed that Founder moderation access exists.
     Rooms use deterministic IDs so members cannot impersonate another participant. */
  const privateRoomId = other => [S.uid, other].sort().join('_');
  let privateView = null, privateUnsub = null;
  function closePrivate() {
    if (privateUnsub) { privateUnsub(); privateUnsub = null; }
    if (privateView) { privateView.remove(); privateView = null; }
  }
  function privateIdentity(id, sz = 46) {
    const u = S.users[id] || {};
    return h('span', {class:'alya-private-identity'}, avatar(id, u.name || 'Anggota', sz, false, false),
      h('span', {class:'alya-private-idtext'}, h('span',{class:'alya-private-name'},u.name || 'Anggota'),
        h('span',{class:'alya-private-badges'},badge(u.role || 'member'), h('span',{class:'lv'},levelBadge(id,true)))));
  }
  async function privateSend(other, payload) {
    if (!S.uid || !other || other === S.uid) throw new Error('Penerima tidak valid');
    const participants = [S.uid,other].sort(), roomRef = db.collection('privateChats').doc(participants.join('_'));
    const snap = await roomRef.get();
    if (!snap.exists) {
      try { await roomRef.set({participants,createdAt:ts(),updatedAt:ts()}); }
      catch (e) { if (!(await roomRef.get()).exists) throw e; }
    }
    await roomRef.collection('messages').add({uid:S.uid,...payload,t:ts()});
    await roomRef.update({updatedAt:ts(), lastMessage: String(payload.text || (payload.story ? 'Membalas story' : payload.vid ? 'Video' : payload.img ? 'Foto / stiker' : 'Pesan')).slice(0,160), lastSender:S.uid});
    S.privateTimes = {...(S.privateTimes||{}), [other]:Date.now()};
    S.privatePreviews = {...(S.privatePreviews||{}), [other]:String(payload.text || (payload.story ? 'Membalas story' : 'Media')).slice(0,160)};
    savePrivateCache();
    if (waCurrent==='chat' && !waInsideChat) drawInbox();
  }
  async function privateUpload(file, other) {
    if (!file) return;
    const video=file.type.startsWith('video/');
    if (!video && !file.type.startsWith('image/')) return toast('Pilih foto, GIF atau video');
    if (video && !hasUp) return toast('Video memerlukan hosting yang dikonfigurasi');
    if (video && file.size > C.videoMax*1048576) return toast('Video terlalu besar');
    prog('Mengunggah media',0);
    try {
      const media = video ? {type:'video',vid:(await up(file,'Video')).url} : {type:file.type==='image/gif'?'gif':'img',...(await imgFor(file,{max:1600,q:.85,dmax:C.imgMax,dq:C.imgQuality}))};
      await privateSend(other,media); prog(); toast('Media terkirim');
    } catch(e) { prog(); toast('Gagal mengirim: '+e.message); }
  }
  function privateStickerPicker(other, storyContext = null) {
    const panel=h('div',{class:'alya-private-stickers',role:'dialog','aria-label':'Pilih stiker'},
      h('div',{class:'alya-sticker-title'},'Stiker dan emoji',h('button',{onclick:()=>panel.remove()},ico('x',18))));
    const picks=['❤️','😂','😍','🥹','👍','🙏','✨','🥰','😭','🎉','💜','🫶','😎','🔥','😘','🤍'];
    const grid=h('div',{class:'alya-sticker-grid'},...picks.map(v=>h('button',{type:'button',onclick:async()=>{panel.remove();try{await privateSend(other,{type:'sticker',text:v,...(storyContext?{story:storyContext}:{})})}catch(e){toast(e.message)}}},v)));
    panel.append(grid);
    Object.values(S.mine||{}).forEach(st=>{if(st.img&&surl(st.img))grid.append(h('button',{type:'button',onclick:async()=>{panel.remove();try{await privateSend(other,{type:'sticker',img:st.img,...(storyContext?{story:storyContext}:{})})}catch(e){toast(e.message)}}},h('img',{src:surl(st.img),alt:'Stiker'})))});
    document.body.append(panel);
  }
  function privateMedia(m) {
    if (m.vid && isCl(m.vid)) return h('video',{src:m.vid,controls:true,playsinline:true,preload:'metadata',class:'alya-private-media'});
    if (m.img && surl(m.img)) return h('img',{src:surl(m.img),loading:'lazy',alt:m.type==='sticker'?'Stiker':'Foto atau GIF',class:'alya-private-media'});
    return null;
  }
  function openPrivate(other, moderation = false) {
    if (!S.uid || !S.users[other] || (!moderation && other === S.uid)) return;
    closePrivate();
    const participants = moderation ? [] : [S.uid, other].sort();
    const room = moderation ? other : privateRoomId(other);
    if (moderation && !isF()) return;
        const messages = h('div',{class:'alya-private-messages'});
    const field = h('input',{placeholder:'Tulis pesan pribadi…',maxlength:'2000','aria-label':'Pesan pribadi'});
    const send = h('button',{type:'submit',class:'alya-private-send','aria-label':'Kirim pesan'},ico('send',20));
    const mediaInput=h('input',{type:'file',accept:'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime',hidden:true,onchange:e=>{const f=e.target.files?.[0];e.target.value='';privateUpload(f,other)}});
    const attach=h('button',{type:'button',class:'alya-private-attach','aria-label':'Lampirkan foto video atau GIF',onclick:()=>mediaInput.click()},ico('plus',20));
    const stickers=h('button',{type:'button',class:'alya-private-attach','aria-label':'Stiker dan emoji',onclick:()=>privateStickerPicker(other)},ico('face',20));
    const form = h('form',{class:'alya-private-compose'},mediaInput,attach,stickers,field,send);
    const notice = h('div',{class:'alya-private-notice'},ico('eye',17),
      moderation ? 'Mode peninjauan Founder · hanya baca · akses untuk keamanan komunitas.' : 'Pesan pribadi hanya untuk peserta, namun Founder dapat meninjau percakapan demi keamanan komunitas. Jangan kirim informasi sensitif.');
    const top = h('header',{class:'alya-private-head'},h('button',{class:'alya-private-back',type:'button','aria-label':'Kembali',onclick:closePrivate},ico('back',23)),
      moderation ? h('strong',{},'Peninjauan percakapan') : h('button',{class:'alya-private-who',type:'button','aria-label':'Lihat profil',onclick:()=>profile(other)},privateIdentity(other,43),h('small',{class:'alya-private-tap'},'Ketuk untuk lihat profil')));
    privateView = h('section',{class:'alya-private-screen',role:'dialog','aria-modal':'true','aria-label':'Pesan pribadi'},top,notice,messages,moderation ? null : form);
    privateView.dataset.with = moderation ? '' : other;
    document.body.append(privateView);
    const roomRef = db.collection('privateChats').doc(room);
    if (!moderation) {
      form.onsubmit = async e => { e.preventDefault(); const text = field.value.trim(); if (!text || text.length>2000) return;
        field.value=''; try {
          await privateSend(other,{text});
        } catch(err) { field.value=text; toast('Pesan gagal dikirim: '+err.message); }
      };
    }
    privateUnsub = roomRef.collection('messages').orderBy('t','asc').limitToLast(150).onSnapshot(snapshot => {
      const nodes = [];
      snapshot.forEach(d => { const m=d.data(), u=S.users[m.uid]||{};
        nodes.push(h('div',{class:'alya-private-message'+(m.uid===S.uid?' own':'')},
          m.uid===S.uid ? null : avatar(m.uid,u.name||'Anggota',32,false,true),
          h('div',{class:'alya-private-bubble'},
            m.uid===S.uid ? null : h('div',{class:'alya-private-author'},displayTag(u.name||'Anggota',{...u,uid:m.uid}),badge(u.role||'member')),
            m.story ? h('div',{class:'alya-story-quote'}, h('strong',{},'↪ Membalas story'), h('div',{class:'alya-story-quote-content'}, m.story.thumb ? h('img',{src:surl(m.story.thumb),alt:'Pratinjau story',loading:'lazy'}) : null, h('span',{},m.story.preview||'Story'))) : null,privateMedia(m),m.text ? h('p',{},String(m.text)) : null,h('small',{},m.t?.toDate ? hm(m.t.toDate()) : ''))));
      });
      messages.replaceChildren(...nodes); messages.scrollTop=messages.scrollHeight;
    },err => { messages.replaceChildren(h('p',{class:'alya-private-error'},'Tidak bisa memuat pesan: '+err.message)); });
  }
  // Keep the inbox stable across navigation and reloads. Firestore remains authoritative;
  // local storage is only a fast cache, not a source of permissions or messages.
  const privateCacheKey = () => 'alya-private-inbox-v5-' + S.uid;
  function loadPrivateCache() {
    if (!S.uid || S.privateCacheLoadedFor === S.uid) return;
    S.privateCacheLoadedFor = S.uid;
    try {
      const data = JSON.parse(localStorage.getItem(privateCacheKey()) || '{}');
      S.privateTimes = data.times || {};
      S.privatePreviews = data.previews || {};
    } catch (_) { S.privateTimes = {}; S.privatePreviews = {}; }
  }
  function savePrivateCache() {
    try { localStorage.setItem(privateCacheKey(), JSON.stringify({times:S.privateTimes||{},previews:S.privatePreviews||{}})); } catch (_) {}
  }
  function watchPrivateRooms() {
    if (!S.uid) return;
    loadPrivateCache();
    if (S.privateWatch && S.privateWatchUid === S.uid) return;
    if (S.privateWatch) { S.privateWatch(); S.privateWatch = null; }
    S.privateWatchUid = S.uid;
    S.privateWatch = db.collection('privateChats').where('participants','array-contains',S.uid).limit(80).onSnapshot(snap => {
      const times = {...(S.privateTimes||{})}, previews = {...(S.privatePreviews||{})};
      snap.forEach(d => {
        const v=d.data(), id=(v.participants||[]).find(x=>x!==S.uid);
        if (!id) return;
        const millis = v.updatedAt?.toMillis?.() || v.createdAt?.toMillis?.() || 0;
        // Don't erase optimistic local ordering when the server timestamp is pending.
        if (millis) times[id] = Math.max(times[id]||0,millis);
        else if (!times[id]) times[id] = Date.now();
        if (v.lastMessage) previews[id] = v.lastMessage;
        else if (!previews[id]) previews[id] = 'Pesan pribadi';
        if (!v.updatedAt || !v.lastMessage) {
          d.ref.collection('messages').orderBy('t','desc').limit(1).get().then(last => {
            if (last.empty || S.uid !== S.privateWatchUid) return;
            const m=last.docs[0].data();
            const at=m.t?.toMillis?.()||0;
            if (at > (S.privateTimes?.[id]||0)) {
              S.privateTimes={...(S.privateTimes||{}),[id]:at};
              S.privatePreviews={...(S.privatePreviews||{}),[id]:m.text|| (m.img?'Foto / stiker':m.vid?'Video':'Pesan')};
              savePrivateCache();
              if (waCurrent==='chat'&&!waInsideChat) drawInbox();
            }
          }).catch(e=>console.warn('Riwayat private:',e.message));
        }
      });
      S.privateTimes=times; S.privatePreviews=previews; savePrivateCache();
      if (waCurrent==='chat' && !waInsideChat) drawInbox();
    }, err => console.warn('Sinkronisasi daftar private chat:',err.message));
  }
  function privateDirectory(onlyActive = false) {
    loadPrivateCache();
    const block=h('div',{class:'alya-private-directory'});
    block.append(h('div',{class:'sn-section-title'},h('h3',{},onlyActive?'Percakapan terbaru':'Mulai percakapan'),h('span',{},onlyActive?'Terbaru':'Anggota')));
    if (!onlyActive) block.append(h('p',{class:'alya-private-caption'},'Founder dapat meninjau pesan pribadi demi keamanan komunitas. Informasi ini terlihat oleh semua anggota.'));
    const list=h('div',{class:'alya-private-contacts'});block.append(list);
    const times=S.privateTimes||{}, previews=S.privatePreviews||{};
    const entries=Object.entries(S.users).filter(([id,u])=>id!==S.uid&&!u.banned && (onlyActive ? (times[id]||0)>0 : !(times[id]>0))).sort((a,b)=>(times[b[0]]||0)-(times[a[0]]||0)||(a[1].name||'').localeCompare(b[1].name||''));
    block.hidden = onlyActive && entries.length===0;
    list.replaceChildren(...entries.map(([id])=>h('button',{class:'alya-private-contact'+(times[id]?' has-conversation':''),type:'button',onclick:()=>openPrivate(id)},h('span',{class:'alya-private-contact-main'},privateIdentity(id),times[id]?h('span',{class:'alya-private-preview'},previews[id]||'Pesan pribadi'):null),times[id]?h('small',{class:'alya-private-time'},new Date(times[id]).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})):null,ico('back',18))));
    if (!onlyActive && isF()) block.append(h('button',{class:'alya-private-moderate',onclick:openModeration},ico('eye',17),'Tinjau percakapan (Founder)'));
    return block;
  }
  async function openModeration() {
    if (!isF()) return;
    const root=h('section',{class:'alya-private-screen',role:'dialog','aria-modal':'true','aria-label':'Peninjauan pesan pribadi'});
    root.append(h('header',{class:'alya-private-head'},h('button',{class:'alya-private-back',onclick:()=>root.remove()},ico('back',23)),h('strong',{},'Peninjauan pesan pribadi')),
      h('div',{class:'alya-private-notice'},'Akses Founder untuk moderasi keamanan. Pengguna diberi pemberitahuan bahwa percakapan dapat ditinjau.'));
    const list=h('div',{class:'alya-private-messages'}); root.append(list); document.body.append(root);
    try { const rooms=await db.collection('privateChats').orderBy('updatedAt','desc').limit(100).get();
      rooms.forEach(d=>{const users=d.data().participants||[];if(users.length!==2)return;
        list.append(h('button',{class:'alya-private-contact',onclick:()=>{root.remove();openPrivate(d.id,true);}},
          h('span',{},users.map(id=>S.users[id]?.name||'Anggota').join(' • ')),ico('eye',18))); });
      if(rooms.empty)list.append(h('p',{},'Belum ada percakapan pribadi.'));
    } catch(e) {list.append(h('p',{},'Tidak dapat memuat percakapan: '+e.message));}
  }
  // Timeline: live Firestore feed, nested replies and per-user likes.
  let timelineStop=null;
  function timelinePage(content) {
    if (timelineStop) { timelineStop(); timelineStop=null; }
    const feed=h('div',{class:'alya-feed'});
    const field=h('textarea',{placeholder:'Apa yang kamu pikirkan?',rows:2,maxlength:2000});
    const upload=h('input',{type:'file',accept:'image/jpeg,image/png,image/webp,image/gif',hidden:true});
    let selectedFile=null;
    upload.onchange=()=>{selectedFile=upload.files?.[0]||null; mediaLabel.textContent=selectedFile?selectedFile.name:'Tambah foto / GIF';};
    const mediaLabel=h('span',{},'Tambah foto / GIF');
    const send=h('button',{type:'submit',class:'alya-feed-primary'},'Posting');
    const form=h('form',{class:'alya-feed-compose'},field,upload,h('button',{type:'button',onclick:()=>upload.click()},ico('plus',17),mediaLabel),send);
    form.onsubmit=async e=>{e.preventDefault();const text=field.value.trim();if(!text&&!selectedFile)return;
      send.disabled=true;
      try {const data={uid:S.uid,text,createdAt:ts()};if(selectedFile){const f=selectedFile;const media=await imgFor(f,{max:1600,q:.82,dmax:C.imgMax,dq:C.imgQuality});data.img=media.img||media.url||'';if(!data.img)throw new Error('Upload foto tidak berhasil');}
        await db.collection('timelinePosts').add(data);field.value='';selectedFile=null;upload.value='';mediaLabel.textContent='Tambah foto / GIF';toast('Postingan diterbitkan');
      }catch(err){toast('Gagal memposting: '+err.message)}finally{send.disabled=false;}};
    content.append(form,feed);
    timelineStop=db.collection('timelinePosts').orderBy('createdAt','desc').limit(50).onSnapshot(snap=>{
      feed.replaceChildren();if(snap.empty)feed.append(h('p',{class:'wa-hint'},'Belum ada postingan. Jadilah yang pertama!'));
      snap.forEach(d=>{const post=d.data(),u=S.users[post.uid]||{},id=d.id;
        const article=h('article',{class:'alya-feed-post'},
          h('header',{class:plateHost(u).trim()},plateEl(u),avatar(post.uid,u.name||'Anggota',42,false,true),h('div',{},h('strong',{class:'alya-thread-name'},u.username?'@'+u.username:(u.name||'Anggota'),iconsEl(u)),h('small',{},post.createdAt?.toDate?.().toLocaleString('id-ID')||'Baru saja')),
            post.uid===S.uid||isF()?h('button',{type:'button',title:'Hapus postingan',onclick:async()=>{if(!confirm('Hapus postingan ini?'))return;try{await d.ref.delete()}catch(e){toast(e.message)}}},ico('trash',18)):null),
          post.text?h('p',{class:'alya-feed-text'},post.text):null,
          post.img&&surl(post.img)?h('img',{class:'alya-feed-image',src:surl(post.img),loading:'lazy',alt:'Foto postingan'}):null);
        const likes=h('button',{type:'button',class:'alya-thread-action alya-like-thumb',title:'Suka','aria-label':'Suka postingan'},ico('thumb-up',23),h('span',{},'0'));
        const comments=h('button',{type:'button',class:'alya-thread-action',title:'Komentar','aria-label':'Lihat komentar'},ico('bubble',23),h('span',{},'0'));
        const share=h('button',{type:'button',class:'alya-thread-action',title:'Bagikan','aria-label':'Bagikan postingan'},ico('send',23));
        const commentArea=h('div',{class:'alya-feed-comments'});
        let commentOverlay=null;
        const closeComments=()=>{if(!commentOverlay)return;commentOverlay.remove();commentOverlay=null;document.body.classList.remove('alya-comments-open');commentArea.remove();};
        const openComments=()=>{if(commentOverlay)return;const sheet=h('section',{class:'alya-comments-screen',role:'dialog','aria-modal':'true','aria-label':'Komentar postingan'});const top=h('header',{class:'alya-comments-top'},h('button',{type:'button',class:'alya-comments-back','aria-label':'Kembali ke Timeline',onclick:closeComments},ico('back',23)),h('strong',{},'Komentar'),h('span',{class:'alya-comments-top-spacer'}));const postPreview=h('div',{class:'alya-comments-post-preview'},avatar(post.uid,u.name||'Anggota',35,false,true),h('div',{},h('strong',{},u.username?'@'+u.username:(u.name||'Anggota'),iconsEl(u)),h('p',{},post.text||'Postingan media')));sheet.append(top,postPreview,commentArea);document.body.append(sheet);commentOverlay=sheet;document.body.classList.add('alya-comments-open');};
        const likeRef=d.ref.collection('likes').doc(S.uid);
        let liked=false;
        likeRef.onSnapshot(x=>{liked=x.exists;likes.classList.toggle('liked',liked);likes.setAttribute('aria-pressed',String(liked));});
        d.ref.collection('likes').onSnapshot(x=>{likes.querySelector('span').textContent=String(x.size);});
        likes.onclick=async()=>{try{if(liked)await likeRef.delete();else await likeRef.set({uid:S.uid,at:ts()})}catch(e){toast(e.message)}};
        comments.onclick=openComments;
        share.onclick=()=>{const link=location.origin+location.pathname+'?post='+encodeURIComponent(id);if(navigator.share)navigator.share({title:'Postingan Alya Community',url:link}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(link).then(()=>toast('Link disalin')).catch(()=>toast(link));else toast(link)};
        const commentList=h('div',{class:'alya-feed-comment-list'});
        const commentInput=h('input',{placeholder:'Tulis komentar…',maxlength:1000});
        const replyContext=h('button',{type:'button',class:'alya-reply-context',hidden:true,onclick:()=>{delete commentForm.dataset.reply;replyContext.hidden=true;commentInput.value='';}},'');
        const commentForm=h('form',{class:'alya-feed-comment-form'},replyContext,commentInput,h('button',{type:'submit','aria-label':'Kirim komentar'},ico('send',18)));
        commentForm.onsubmit=async e=>{e.preventDefault();const text=commentInput.value.trim();if(!text)return;try{await d.ref.collection('comments').add({uid:S.uid,text,createdAt:ts(),parentId:''});commentInput.value=''}catch(e){toast(e.message)}};
        d.ref.collection('comments').orderBy('createdAt','asc').limit(150).onSnapshot(cs=>{
          const entries=cs.docs.map(x=>({id:x.id,ref:x.ref,...x.data()}));
          const childrenByParent=new Map();
          entries.forEach(c=>{if(c.parentId){if(!childrenByParent.has(c.parentId))childrenByParent.set(c.parentId,[]);childrenByParent.get(c.parentId).push(c);}});
          const makeComment=(c,depth=0,seen=new Set())=>{
            if(seen.has(c.id))return null;
            const visited=new Set(seen);visited.add(c.id);
            const author=S.users[c.uid]||{};
            const name=author.username?'@'+author.username:(author.name||'Anggota');
            const replyButton=h('button',{type:'button',onclick:()=>{
              openComments();
              commentForm.dataset.reply=c.id;
              commentInput.value='@'+(author.username||author.name||'Anggota')+' ';
              replyContext.hidden=false;replyContext.textContent='Membalas '+name+'  ×';
              commentInput.focus();
            }},'Balas');
            const row=h('div',{class:'alya-feed-comment'+(depth?' is-reply':'')+plateHost(author)},
              plateEl(author),avatar(c.uid,author.name||'Anggota',34,true,true),
              h('div',{class:'alya-thread-comment-body'},
                h('strong',{class:'alya-thread-name'},name,iconsEl(author)),h('p',{},c.text),
                h('div',{class:'alya-thread-comment-tools'},
                  h('small',{},c.createdAt?.toDate?.().toLocaleDateString('id-ID')||'Baru saja'),replyButton)));
            const wrapper=h('div',{class:'alya-comment-thread'},row);
            const replies=(childrenByParent.get(c.id)||[]).filter(r=>!visited.has(r.id));
            if(replies.length){const nested=h('div',{class:'alya-thread-replies'});
              replies.forEach(r=>{const node=makeComment(r,depth+1,visited);if(node)nested.append(node);});
              wrapper.append(nested);
            }
            return wrapper;
          };
          const roots=entries.filter(c=>!c.parentId||!entries.some(p=>p.id===c.parentId));
          commentList.replaceChildren(...roots.map(c=>makeComment(c)).filter(Boolean));
          comments.querySelector('span').textContent=String(entries.length);
        });
        commentForm.addEventListener('submit',()=>{},false);
        const originalSubmit=commentForm.onsubmit;
        commentForm.onsubmit=async e=>{e.preventDefault();const text=commentInput.value.trim();if(!text)return;try{await d.ref.collection('comments').add({uid:S.uid,text,createdAt:ts(),parentId:commentForm.dataset.reply||''});commentInput.value='';delete commentForm.dataset.reply;replyContext.hidden=true}catch(e){toast(e.message)}};
        commentArea.append(commentList,commentForm);
        article.append(h('div',{class:'alya-feed-actions'},likes,comments,share));feed.append(article);
      });
    },err=>feed.replaceChildren(h('p',{class:'wa-hint'},'Timeline tidak bisa dimuat: '+err.message)));
  }
  /* baris pratinjau di daftar chat: berubah jadi "xxx sedang mengetik…" selama ada yang mengetik */
  function inboxPrev(latest) {
    const base = latest ? ((S.users[latest.uid]?.name || latest.name || "Anggota") + ": " + (latest.text || (latest.img ? "📷 Foto" : latest.vid ? "🎬 Video" : "Pesan"))).slice(0, 100) : "Belum ada pesan", t = typingText();
    return h("small", { class: "wa-prev" + (t ? " typing" : ""), "data-base": base }, t || base);
  }
  function paintInbox() { document.querySelectorAll(".wa-prev").forEach(e => { const t = typingText(); e.textContent = t || e.dataset.base || ""; e.classList.toggle("typing", !!t) }) }
  function drawInbox() {
    if (waCurrent !== "chat" || waInsideChat) return;
    watchPrivateRooms();
    const state = readInboxState(), latest = S.msgs[S.msgs.length - 1];
    const lastMillis = latest?.t?.toMillis?.() || 0;
    const unread = S.msgs.filter(m => m.uid !== S.uid && (m.t?.toMillis?.() || 0) > (state.seenAt || 0)).length;
    const archived = !!state.archived;
    let selected = false, filter = "Semua", searchText = "";
    const head = h("div", { class: "wa-inbox-head" }, waArchived ? h("button", { class: "wa-back-round", type: "button", "aria-label": "Kembali ke chat", onclick: () => { waArchived = false; drawInbox(); } }, "‹") : null, h("h1", {}, waArchived ? "Diarsipkan" : "Chat"), h("span", { class: "wa-inbox-brand" }, C.appName), h("button", { class: "wa-inbox-more", type: "button", "aria-label": "Pengaturan dan profil", "aria-haspopup": "menu", onclick: e => { e.stopPropagation(); accountMenu(); } }, "⋮"));
    const search = h("input", { class: "wa-inbox-search", placeholder: "Tanya atau cari", "aria-label": "Cari chat" });
    const filters = h("div", { class: "wa-inbox-filters" }, ...["Semua", "Belum dibaca", "Grup"].map(label => h("button", { class: "wa-filter" + (label === filter ? " active" : ""), onclick: () => { filter = label; filters.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.textContent === label)); applyFilter(); } }, label)));
    const archiveRow = h("button", { class: "wa-archive-row", onclick: () => { waArchived = !waArchived; drawInbox(); } }, navIcon("chat"), h("span", {}, "Diarsipkan"), h("b", {}, String(archived ? 1 : 0)), h("span", { class: "wa-chevron" }, "›"));
    const card = h("button", { class: "wa-chat-row", type: "button", "aria-label": "Buka grup. Tekan lama untuk memilih dan mengarsipkan.", onclick: () => {
      if (suppressClick) { suppressClick = false; return; }
      if (selected) { selected = false; refreshSelection(); return; }
      waInsideChat = true; saveInboxState({ seenAt: Date.now() }); waInbox.hidden = true;
      $("#app").classList.remove("wa-inbox-open"); $("#app").classList.add("wa-chat-focused"); $("#wa-back").hidden = false; setUnread(0); toBottom(true);
    } }, groupAvatar(),
      h("span", { class: "wa-chat-main" }, h("b", {}, S.cfg.name || C.appName), inboxPrev(latest)),
      h("span", { class: "wa-chat-meta" }, h("small", {}, lastMillis ? new Date(lastMillis).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : ""), unread && !archived ? h("b", { class: "wa-unread-count" }, unread > 999 ? "999+" : String(unread)) : null));
    let holdTimer, holdStart, suppressClick = false;
    const refreshSelection = () => { card.classList.toggle("selected", selected); actions.hidden = !selected; };
    const actions = h("div", { class: "wa-selection-bar", hidden: true },
      h("span", {}, "1 dipilih"),
      h("button", { type: "button", "aria-label": archived ? "Keluarkan dari arsip" : "Arsipkan", title: archived ? "Keluarkan dari arsip" : "Arsipkan", onclick: () => { saveInboxState({ archived: !archived }); selected = false; drawInbox(); toast(archived ? "Chat dikeluarkan dari arsip" : "Chat diarsipkan"); } }, archived ? "↥" : "↓"),
      h("button", { type: "button", "aria-label": "Batalkan pilihan", onclick: () => { selected = false; refreshSelection(); } }, "×"));
    const selectCard = () => { selected = true; suppressClick = true; refreshSelection(); if (navigator.vibrate) navigator.vibrate(25); };
    card.addEventListener("contextmenu", e => { e.preventDefault(); selectCard(); });
    card.addEventListener("pointerdown", e => { if (e.button !== 0 && e.pointerType === "mouse") return; holdStart = [e.clientX, e.clientY]; clearTimeout(holdTimer); holdTimer = setTimeout(selectCard, 480); });
    card.addEventListener("pointermove", e => { if (holdStart && Math.hypot(e.clientX - holdStart[0], e.clientY - holdStart[1]) > 12) clearTimeout(holdTimer); });
    ["pointerup", "pointercancel", "pointerleave"].forEach(event => card.addEventListener(event, () => { clearTimeout(holdTimer); holdStart = null; }));
    const listing = h("div", { class: "wa-chat-list" }, privateDirectory(true), card);
    const applyFilter = () => { card.hidden = archived !== waArchived || (filter === "Belum dibaca" && !unread) || !(S.cfg.name || C.appName).toLowerCase().includes(searchText); };
    search.oninput = () => { searchText = search.value.trim().toLowerCase(); applyFilter(); };
    applyFilter();
    waInbox.replaceChildren(...[actions, head, waArchived ? null : search, waArchived ? null : filters, !waArchived && archived ? archiveRow : null, listing,
      waArchived && !archived ? h("p", { class: "wa-archive-empty" }, "Belum ada chat yang diarsipkan") : null,
      !waArchived ? privateDirectory(false) : null].filter(Boolean));
    $("#app").classList.remove("wa-chat-focused"); $("#app").classList.add("wa-inbox-open"); waInbox.hidden = false;
  }
  const waBack = h("button", { id: "wa-back", class: "wa-back-button wa-back-round", hidden: true, type: "button", "aria-label": "Kembali ke daftar chat", onclick: () => { waInsideChat = false; waBack.hidden = true; waPage("chat"); } }, "‹");
  $("#head").prepend(waBack);

  const navEntries = [["home", "Beranda"], ["anime", "Stream"], ["dracin", "Dracin"], ["music", "Musik"], ["games", "Game"], ["komik", "Komik"], ["chat", "Chat"], ["status", "Status"], ["community", "Komunitas"], ["timeline", "Timeline"], ["calls", "Voice"], ["donate", "Donasi"], ["profile", "Profil"]];
  NAV_ICONS.anime = IC.film;
  NAV_ICONS.komik = IC.book;
  NAV_ICONS.music = '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>';
  NAV_ICONS.games = '<rect x="2.5" y="6.5" width="19" height="11" rx="5"/><path d="M7.5 10v4M5.5 12h4"/><circle cx="15.5" cy="11" r="1"/><circle cx="17.5" cy="13" r="1"/>';
  NAV_ICONS.donate = IC.heart;
  NAV_ICONS.profile = IC.user;
  NAV_ICONS.home = '<path d="M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>';
  function waPage(key) {
    komik.destroy();
    music.destroy();
    if (key !== "dracin") dracin.destroy();
    if (key !== "calls") voice.destroy();
    if (key !== "games") games.destroy();
    if (key !== "donate") donation.destroy();
    waCurrent = key;
    $("#app").classList.toggle("wa-profile", key === "profile"); waPanel.classList.toggle("wa-profile-on", key === "profile");
    if (key !== "timeline" && timelineStop) { timelineStop(); timelineStop=null; }
    if (key !== "chat") { waInsideChat = false; waBack.hidden = true; $("#app").classList.remove("wa-chat-focused"); }
    waNav.querySelectorAll("button").forEach(b => { const active = b.dataset.page === key; b.classList.toggle("active", active); b.setAttribute("aria-current", active ? "page" : "false") });
    if (typeof waMoreBtn !== "undefined") waMoreBtn.classList.toggle("active", NAV_MORE.includes(key));
    waPanel.hidden = key === "chat";
    $("#app").classList.toggle("wa-away", key !== "chat");
    if (key === "chat") { if (!waInsideChat) drawInbox(); return; }
    waInbox.hidden = true;
    const header = h("header", { class: "wa-page-head" }, h("button", { class: "wa-back-round", type: "button", "aria-label": "Kembali ke beranda", onclick: () => waPage("home") }, "←"), h("h2", {}, navEntries.find(e => e[0] === key)[1]));
    const content = h("div", { class: "wa-page-body" + (key === "home" ? " is-home" : "") });
    if (key === "home") {
      header.replaceChildren(h("div", { class: "sn-brand" }, h("span", { class: "sn-brand-mark" }, "A"), h("div", {}, h("strong", {}, C.appName), h("small", {}, "Ruang komunitasmu"))), h("button", { class: "sn-account", type: "button", "aria-label": "Profil dan pengaturan", onclick: e => { e.stopPropagation(); accountMenu(); } }, "•••"));
      const latest = S.msgs[S.msgs.length - 1];
      const state = readInboxState();
      const unread = S.msgs.filter(m => m.uid !== S.uid && (m.t?.toMillis?.() || 0) > (state.seenAt || 0)).length;
      content.append(h("div", { class: "sn-welcome" }, h("span", { class: "sn-eyebrow" }, "ALYA SPACE"), h("h2", {}, "Selamat datang kembali"), h("p", {}, "Semua ruang dan aktivitas komunitas, dalam satu tempat.")));
      content.append(h("button", { class: "sn-hero", type: "button", onclick: () => { waPage("chat"); waInsideChat = true; saveInboxState({ seenAt: Date.now() }); waInbox.hidden = true; $("#app").classList.remove("wa-inbox-open"); $("#app").classList.add("wa-chat-focused"); $("#wa-back").hidden = false; setUnread(0); toBottom(true); } },
        h("span", { class: "sn-hero-avatar" }, groupAvatar()), h("span", { class: "sn-hero-copy" }, h("small", {}, "RUANG UTAMA"), h("strong", {}, S.cfg.name || C.appName), h("span", {}, latest ? (latest.text || "Pesan terbaru tersedia").slice(0, 75) : "Masuk dan mulai mengobrol")), h("span", { class: "sn-hero-arrow" }, "→")));
      content.append(h("div", { class: "sn-section-title" }, h("h3", {}, "Jelajahi Alya")));
      const shortcuts = [["anime", "Stream", "Anime, donghua, dan drakor"], ["games", "Arena Game", "UNO, Catur, Balap & Cek Khodam"], ["komik", "Komik", "Baca manga, manhwa, manhua"], ["dracin", "Dracin", "Drama pendek vertikal"], ["music", "Musik", "Putar lagu dan simpan favorit"], ["calls", "Voice", "Ngobrol suara dan nobar"], ["donate", "Donasi", "Saweria, Discord & live alert"], ["chat", "Pesan", "Percakapan dan arsip"], ["status", "Status", "Cerita anggota"], ["community", "Komunitas", "Kenali anggota"], ["timeline", "Timeline", "Postingan komunitas"]];
      content.append(h("div", { class: "sn-shortcuts" }, ...shortcuts.map(([k,label,sub]) => h("button", { class: "sn-shortcut" + (k === "anime" ? " is-stream" : ""), type: "button", onclick: () => waPage(k) }, h("span", { class: "sn-shortcut-icon" }, navIcon(k)), k === "anime" ? h("em", { class: "sn-tag" }, "STREAM") : null, h("strong", {}, label), h("small", {}, sub)))));
      { const lb = (S.bcs || [])[0];
        content.append(h("div", { class: "sn-section-title" }, h("h3", {}, "Info & Update"), infoUnread() ? h("span", { class: "inf-new" }, "BARU") : null));
        content.append(h("div", { class: "sn-activity inf-home" }, h("span", { class: "sn-activity-icon" }, ico("megaphone", 20)), h("div", {}, h("strong", {}, lb ? lb.title : "Belum ada pengumuman"), h("small", {}, lb ? kindName(lb.kind) + " · ketuk untuk lihat semua" : "Update dan maintenance tampil di sini")), h("button", { type: "button", onclick: infoOpen, "aria-label": "Buka Info & Update" }, "→"))); }
      content.append(h("div", { class: "sn-section-title" }, h("h3", {}, "Ringkasan"), h("span", {}, "Hari ini")));
      content.append(h("div", { class: "sn-activity" }, h("span", { class: "sn-activity-icon" }, navIcon("chat")), h("div", {}, h("strong", {}, unread ? unread + " pesan belum dibaca" : "Semua pesan sudah dibaca"), h("small", {}, "Global Chat Alya Community")), h("button", { type: "button", onclick: () => waPage("chat"), "aria-label": "Lihat pesan" }, "→")));
      content.append(privateDirectory());
    } else if (key === "profile") {
      profilePage.mount(content);
    } else if (key === "komik") {
      komik.catalog(content);
    } else if (key === "anime") {
      anime.catalog(content);
    } else if (key === "dracin") {
      dracin.catalog(content);
    } else if (key === "music") {
      music.catalog(content);
    } else if (key === "status") {
      content.append(statusStrip());
      content.append(h("p", { class: "wa-hint" }, "Status akan hilang otomatis setelah 24 jam."));
    } else if (key === "community") {
      const users = Object.entries(S.users).sort((a,b) => (a[1].name || "").localeCompare(b[1].name || ""));
      { const gb = makeGroupBanner(); if (gb) content.append(gb) }
      content.append(h("div", { class: "wa-summary wa-group-summary" }, groupAvatar(), h("div", {}, h("b", {}, S.cfg.name || C.appName), h("span", {}, users.length + " anggota · " + Object.values(S.presence||{}).filter(t=>Date.now()-t<120000).length + " online")), isF() ? h("button", { class: "btn sm", onclick: () => panel("k") }, "Edit grup") : null));
      if (aiOn()) content.append(h("div", { class: "lbr cm-row ai-row", onclick: aiOpenChat },
        aiAvatar(46), h("div", { class: "lc2" }, h("span", { class: "cm-name" }, h("span", { class: "nm" }, AI_NAME)), h("div", { class: "tg2" }, badge(AI_ROLE))),
        h("span", { class: "cm-act" }, h("button", { type: "button", class: "btn sm", onclick: e => { e.stopPropagation(); aiOpenChat() } }, "Tanya"))));
      users.forEach(([id,u]) => { const me = id === S.uid;
        content.append(h("div", { class: "lbr cm-row" + (me ? " me" : "") + plateCls(u), style: plateStyle(u), onclick: () => profile(id) },
          avatar(id, u.name, 46, false, false),
          h("div", { class: "lc2" }, h("span", { class: "cm-name" }, h("span", { class: "nm" }, (u.name || "Anggota") + (me ? " (kamu)" : ""))),
            h("div", { class: "tg2" }, badge(u.role || "member"), h("span", { class: "lv" }, levelBadge(id, true)))),
          h("span", { class: "cm-act" }, me ? null : h("button", { type: "button", class: "btn sm", onclick: e => { e.stopPropagation(); openPrivate(id) } }, "Pesan"))));
      });
    } else if (key === "timeline") {
      timelinePage(content);
    } else if (key === "games") {
      games.mount(content);
    } else if (key === "donate") {
      donation.mount(content);
    } else {
      voice.mount(content);
    }
    waPanel.replaceChildren(...(key === "profile" ? [content] : [header, content]));
    waPanel.classList.remove("wa-page-enter"); if (key === "home") { void waPanel.offsetWidth; waPanel.classList.add("wa-page-enter") }
  }
  // Menu bawah: 5 menu utama + "Lainnya" (HP). Menu sekunder tetap ada di layar lebar lewat kelas wa-nav-more-item.
  const NAV_MORE = ["games", "komik", "status", "community", "timeline", "calls", "donate"];
  navEntries.filter(([key]) => key !== "calls" && key !== "profile").forEach(([key,label]) => waNav.append(h("button", { type: "button", class: "wa-nav-item" + (key === "home" ? " active" : "") + (NAV_MORE.includes(key) ? " wa-nav-more-item" : ""), "data-page": key, "aria-current": key === "home" ? "page" : "false", onclick: () => waPage(key) }, h("span", { class: "wa-nav-pill" }, navIcon(key)), h("span", { class: "wa-nav-label" }, label))));
  const waMoreBtn = h("button", { type: "button", class: "wa-nav-item wa-nav-more-btn", "aria-haspopup": "dialog", onclick: () => {
    const items = navEntries.filter(([key]) => NAV_MORE.includes(key));
    sheet(h("div", { class: "nav-more" }, h("h2", {}, "Menu lainnya"), h("div", { class: "nav-more-grid" }, ...items.map(([key,label]) => h("button", { type: "button", class: "nav-more-tile" + (waCurrent === key ? " on" : ""), onclick: () => { closeSheet(); waPage(key); } }, h("span", { class: "nav-more-ic" }, navIcon(key)), h("strong", {}, label))))));
  } }, h("span", { class: "wa-nav-pill" }, h("span", { class: "wa-nav-icon", "aria-hidden": "true" }, (() => { const el = document.createElementNS("http://www.w3.org/2000/svg", "svg"); el.setAttribute("viewBox", "0 0 24 24"); el.setAttribute("fill", "none"); el.setAttribute("stroke", "currentColor"); el.setAttribute("stroke-width", "2"); el.setAttribute("stroke-linecap", "round"); el.innerHTML = '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>'; return el; })())), h("span", { class: "wa-nav-label" }, "Lainnya"));
  waNav.append(waMoreBtn);
  waNav.append(h("button", { type: "button", class: "wa-nav-item", "data-page": "profile", "aria-current": "false", onclick: () => waPage("profile") }, h("span", { class: "wa-nav-pill" }, navIcon("profile")), h("span", { class: "wa-nav-label" }, "Profil")));
  $("#app").append(waInbox,waPanel,waNav);
  waPage("chat");
  // Back navigation for Escape / Android WebView back mapped to Escape.
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape" && e.key !== "Backspace") return;
    if (e.key === "Backspace" && /INPUT|TEXTAREA/.test(document.activeElement?.tagName || "")) return;
    if (waArchived && waCurrent === "chat" && !waInsideChat) { e.preventDefault(); waArchived = false; drawInbox(); }
    else if (waInsideChat) { e.preventDefault(); waBack.click(); }
    else if (waCurrent !== "home") { e.preventDefault(); waPage("home"); }
  });
  /* ---------- login, anti-brute-force, verifikasi email ---------- */
  const P = { name: "", code: "", user: "" }; let mode = 1, inviteRequired = false, lastTicket = "", vgCooldown = 0;
  const lerr = m => { $("#lerr").textContent = m || "" };
  const emsg = e => ({ "auth/invalid-credential": "Email atau password salah", "auth/email-already-in-use": "Email sudah terdaftar", "auth/weak-password": "Password terlalu lemah (minimal 10 karakter kombinasi huruf & angka)", "auth/popup-closed-by-user": "", "auth/invalid-email": "Format email salah", "auth/too-many-requests": "Terlalu banyak percobaan, coba lagi nanti", "auth/firebase-app-check-token-is-invalid": "Verifikasi perangkat gagal, muat ulang halaman", "auth/network-request-failed": "Jaringan bermasalah, coba lagi" }[e.code] ?? e.message);
  const isGmailSignup = em => /^[a-z0-9](?:[a-z0-9._]{0,62}[a-z0-9])?@gmail\.com$/i.test(em) && !em.includes("..");
  function updateSignupHints() {
    const eh = $("#le-hint"), ph = $("#lp-hint");
    if (eh) {
      eh.hidden = mode !== 2;
      const v = ($("#le")?.value || "").trim();
      const ok = !v ? null : isGmailSignup(v);
      eh.classList.toggle("ok", ok === true);
      eh.classList.toggle("bad", ok === false);
      eh.textContent = !v ? "Pendaftaran khusus akun @gmail.com (tanpa alias '+')" : ok ? "Email @gmail.com valid" : "Gunakan email @gmail.com asli (tanpa alias '+')";
    }
    if (ph) {
      ph.hidden = mode !== 2;
      const pw = $("#lp")?.value || "";
      const ok = !pw ? null : (pw.length >= 10 && /[a-z]/.test(pw) && /[A-Z]/.test(pw) && /\d/.test(pw) && /[^A-Za-z0-9\s]/.test(pw));
      ph.classList.toggle("ok", ok === true);
      ph.classList.toggle("bad", ok === false);
      ph.textContent = !pw ? "Minimal 10 karakter: huruf besar, kecil, angka & simbol" : ok ? "Kata sandi kuat" : "Belum lengkap: butuh min. 10 karakter (A-Z, a-z, 0-9, simbol)";
    }
  }
  function tab(m) {
    mode = m; $("#seg").dataset.i = m - 1; $("#t1").classList.toggle("on", m === 1); $("#t2").classList.toggle("on", m === 2);
    $("#ln-w").hidden = $("#lu-w").hidden = $("#lc-w").hidden = m === 1;
    if ($("#linv-w")) $("#linv-w").hidden = m === 1 || !inviteRequired;
    $("#lgo").textContent = m === 1 ? "Masuk" : "Daftar"; $("#lp").autocomplete = m === 1 ? "current-password" : "new-password"; $("#lp").minLength = m === 1 ? 6 : 10; lerr();
    updateSignupHints();
  }
  fetch("/api/auth/guard", { cache: "no-store" }).then(r => r.json()).then(j => {
    if (j && j.inviteRequired) { inviteRequired = true; if (mode === 2 && $("#linv-w")) $("#linv-w").hidden = false; }
  }).catch(() => {});
  /* ---------- challenge login (Cloudflare Turnstile) + cek App Check ---------- */
  const TS = C.turnstileKey; let tsId = null, tsToken = "";
  const loadTs = () => new Promise((ok, no) => { if (window.turnstile) return ok(); const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true; s.onload = () => ok(); s.onerror = () => no(new Error("Verifikasi keamanan gagal dimuat, periksa koneksi")); document.head.append(s) });
  async function mountChallenge() {
    const box = $("#lch"); if (!TS || !box || tsId !== null) return; tsId = -1;
    try { await loadTs(); tsId = window.turnstile.render(box, { sitekey: TS, size: "flexible", theme: document.body.classList.contains("dark") ? "dark" : "light", callback: t => { tsToken = t; lerr() }, "expired-callback": () => { tsToken = "" }, "error-callback": () => { tsToken = ""; lerr("Verifikasi keamanan bermasalah, muat ulang halaman") } }) }
    catch (x) { tsId = null; lerr(x.message) }
  }
  /* true = boleh lanjut login. Urutan: App Check (perangkat sah) lalu Turnstile (manusia), token Turnstile dicek server dan hanya berlaku sekali. */
  async function passGate() {
    lastTicket = "";
    if (C.appCheckKey) { try { await firebase.appCheck().getToken() } catch (_) { lerr("Verifikasi perangkat (App Check) gagal. Muat ulang halaman atau coba browser lain."); return false } }
    if (!TS) return true;
    if (!tsToken) { lerr("Selesaikan verifikasi keamanan dulu"); return false }
    const t = tsToken; tsToken = ""; try { window.turnstile.reset(tsId) } catch (_) {}
    try {
      const r = await fetch("/api/challenge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: t }) });
      const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) { lerr(j.error || "Verifikasi ditolak, coba lagi"); return false }
      lastTicket = j.ticket || "";
      return true;
    } catch (_) { lerr("Tidak bisa menghubungi server verifikasi"); return false }
  }
  async function authGuardCall(payload) {
    try {
      const r = await fetch("/api/auth/guard", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const j = await r.json().catch(() => ({}));
      return { ok: r.ok && !!j.ok, error: j.error || "" };
    } catch { return { ok: true, error: "" }; }
  }
  function showVerifyGate(u, note = "") {
    $("#app").hidden = true; $("#login").hidden = true;
    const vg = $("#verify-gate");
    if (vg) {
      vg.hidden = false;
      if ($("#vg-email")) $("#vg-email").textContent = u.email || "email kamu";
      if ($("#vg-msg")) $("#vg-msg").textContent = note;
    }
    hideBoot();
  }
  if ($("#vg-check")) $("#vg-check").onclick = async () => {
    const u = auth.currentUser; if (!u) return;
    const btn = $("#vg-check"); btn.disabled = true;
    try {
      await u.reload();
      if (!u.emailVerified) { if ($("#vg-msg")) $("#vg-msg").textContent = "Email belum terverifikasi. Cek inbox atau folder Spam lalu klik tautan verifikasinya."; return; }
      await u.getIdToken(true);
      location.reload();
    } catch (e) { if ($("#vg-msg")) $("#vg-msg").textContent = e.message || "Gagal memeriksa status verifikasi"; }
    finally { btn.disabled = false; }
  };
  if ($("#vg-resend")) $("#vg-resend").onclick = async () => {
    const u = auth.currentUser; if (!u) return;
    if (Date.now() < vgCooldown) { if ($("#vg-msg")) $("#vg-msg").textContent = "Tunggu sebentar sebelum mengirim ulang email verifikasi."; return; }
    vgCooldown = Date.now() + 60000;
    try {
      await u.sendEmailVerification();
      if ($("#vg-msg")) $("#vg-msg").textContent = "Tautan verifikasi baru telah dikirim. Cek inbox atau folder Spam.";
    } catch (e) { if ($("#vg-msg")) $("#vg-msg").textContent = emsg(e); }
  };
  if ($("#vg-out")) $("#vg-out").onclick = () => auth.signOut().catch(() => {});

  $("#t1").onclick = () => tab(1); $("#t2").onclick = () => tab(2);
  $("#lu").addEventListener("input", e => { e.target.value = e.target.value.replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9._]/g, "") });
  $("#le").addEventListener("input", () => { if (mode === 2) updateSignupHints(); });
  $("#lp").addEventListener("input", () => { if (mode === 2) updateSignupHints(); });
  $("#lf").onsubmit = async e => {
    e.preventDefault(); lerr(); P.name = $("#ln").value.trim(); P.code = $("#lcode").value.trim(); P.user = mode === 2 ? unClean($("#lu").value) : "";
    if (mode === 2 && unErr(P.user)) return lerr(unErr(P.user));
    const em = $("#le").value.trim(), pw = $("#lp").value, inv = ($("#linv")?.value || "").trim();
    if (mode === 2 && !P.name) return lerr("Isi nama tampilan dulu");
    if (mode === 2 && !isGmailSignup(em)) return lerr("Pendaftaran hanya menerima email @gmail.com asli (tanpa alias '+')");
    if (mode === 2 && (pw.length < 10 || !/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw) || !/[^A-Za-z0-9\s]/.test(pw))) return lerr("Kata sandi minimal 10 karakter dengan huruf besar, huruf kecil, angka, dan simbol");
    const go = $("#lgo"); go.disabled = true;
    try {
      if (!await passGate()) return;
      if (mode === 1) {
        const chk = await authGuardCall({ action: "check-login", email: em });
        if (!chk.ok) return lerr(chk.error || "Terlalu banyak percobaan login, coba lagi nanti");
        try {
          await auth.signInWithEmailAndPassword(em, pw);
          authGuardCall({ action: "record-success", email: em }).catch(() => {});
        } catch (x) {
          authGuardCall({ action: "record-fail", email: em }).catch(() => {});
          throw x;
        }
      } else {
        const chk = await authGuardCall({ action: "check-signup", email: em, password: pw, ticket: lastTicket, inviteCode: inv });
        if (!chk.ok) return lerr(chk.error || "Pendaftaran ditolak");
        const cred = await auth.createUserWithEmailAndPassword(em, pw);
        try { await cred.user.sendEmailVerification(); } catch {}
      }
    } catch (x) { lerr(emsg(x)) } finally { go.disabled = false }
  };
  $("#gg").onclick = async () => { P.code = $("#lcode").value.trim(); P.user = mode === 2 ? unClean($("#lu").value) : ""; if (unErr(P.user)) return lerr(unErr(P.user)); lerr(); try { if (!await passGate()) return; await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()) } catch (x) { lerr(emsg(x)) } };
  document.title = C.appName; $("#lt").textContent = C.appName; mi.maxLength = C.maxText;
  // Optimasi UI Login/Daftar: filter SVG displacement `lens($(".lc"), 16, 12)` dilepas agar formulir ringan di HP & desktop.

  auth.onAuthStateChanged(u => (async () => {
    if (!u) { $("#app").hidden = true; if ($("#verify-gate")) $("#verify-gate").hidden = true; $("#login").hidden = false; hideBoot(); mountChallenge(); return }
    // H-01: Wajib email terverifikasi sebelum membaca atau menulis data komunitas di Firestore.
    if (!u.emailVerified) {
      showVerifyGate(u, "Akun baru harus memverifikasi email terlebih dahulu.");
      return;
    }
    if ($("#verify-gate")) $("#verify-gate").hidden = true;
    try { S.claims = (await u.getIdTokenResult()).claims || {}; } catch { S.claims = {}; }
    const s = await db.doc("users/" + u.uid).get();
    if (s.exists) boot();
    else join((P.name || u.displayName || (u.email || "Tamu").split("@")[0]).slice(0, 20), P.code, P.user).catch(x => { joining = false; $("#login").hidden = false; hideBoot(); lerr(x.message) });
  })().catch(x => fatal(x.message)));

  /* ---------- aplikasi: service worker + ajakan pasang (hanya di website, tidak muncul di dalam aplikasi) ---------- */
  if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") { const reg = () => navigator.serviceWorker.register("/sw.js").catch(() => {}); document.readyState === "complete" ? reg() : addEventListener("load", reg) }
  let ipEv = null;
  const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent);
  function installAsk() {
    if (standalone() || $(".ia") || Date.now() - (+localStorage.getItem("pwaNo") || 0) < 6048e5 || (!ipEv && !isIos)) return;
    const close = () => { localStorage.setItem("pwaNo", Date.now()); el.classList.add("out"); setTimeout(() => el.remove(), 300) };
    const el = h("div", { class: "ia lq", role: "dialog", "aria-label": "Pasang aplikasi" },
      h("img", { src: "/icons/icon-192.png", alt: "", width: 56, height: 56 }),
      h("div", { class: "it" }, h("b", {}, "Pasang " + C.appName), h("span", {}, ipEv ? "Buka dari layar utama, layar penuh tanpa bar browser." : "Ketuk Bagikan di Safari, lalu Tambah ke Layar Utama.")),
      h("div", { class: "ib2" }, ipEv ? h("button", { class: "btn pri sm", onclick: async () => { const e = ipEv; ipEv = null; el.remove(); e.prompt(); await e.userChoice } }, "Pasang") : null, h("button", { class: "btn sm", onclick: close }, "Nanti")));
    document.body.append(el);
  }
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); ipEv = e; setTimeout(installAsk, 1500) });
  addEventListener("appinstalled", () => { const e = $(".ia"); if (e) e.remove(); ipEv = null });
  if (isIos) setTimeout(installAsk, 2500);
}
