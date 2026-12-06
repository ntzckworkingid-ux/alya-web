"use client";
import { useEffect, useRef, useState } from "react";

/* Halaman depan (landing) sebelum login, tema manga/anime (V55):
   bar atas dengan tautan + tombol Masuk, pita genre berjalan, judul raksasa berlatar garis fokus manga, jendela aplikasi yang menumpuk ke bawah,
   lalu bagian fitur sebagai "episode" selang-seling kiri/kanan, kartu tambahan, ajakan daftar ("episode berikutnya"), dan footer.
   Warna mengikuti tema aplikasi (bawaan terang/gelap, Putih polos, Hitam polos) lewat variabel CSS.
   Form login asli (id #lf, #le, #lp, #t1, #t2, ...) tetap dijalankan lib/chat.js; di sini hanya dibuka sebagai jendela.
   Animasi scroll (V54): elemen "dibangun" satu per satu saat di-scroll oleh kursor Alya, Sasuke, dan Founder (bergaya editor kolaborasi),
   ditambah bar progres, parallax stiker hero, pita genre berjalan, dan kartu melayang. Dimatikan otomatis bila perangkat memilih prefers-reduced-motion.
   Aturan animasi halaman ini ada di login-preview.css (bagian V54) dan dikecualikan di app/no-motion.css lewat .lp-page. */

const NAV = [
  ["Chat", "lp-chat"],
  ["Stream", "lp-stream"],
  ["Profil", "lp-profil"],
  ["Voice", "lp-voice"],
];

const MORE = [
  ["Level dan peringkat", "Kumpulkan poin dari aktivitasmu, naik level, lalu lihat posisimu di papan peringkat.", "M4 20V10M10 20V4M16 20v-7M22 20H2"],
  ["Event dan misi", "Selesaikan misi harian dan ikut event musiman untuk dapat fragmen dan hadiah.", "M5 21V4M5 4h12l-2.5 4 2.5 4H5"],
  ["Toko dan koleksi", "Tukar fragmen dengan border avatar, nama beranimasi, dan efek profil, lalu pamerkan.", "M4 8h16l-1.2 11H5.2zM8 8a4 4 0 0 1 8 0"],
  ["Alya AI dan Sasuke AI", "Tanya, ngobrol, atau minta bantuan ke dua teman AI langsung di dalam chat.", "M12 3a6 6 0 0 0-6 6v2l-2 3h16l-2-3V9a6 6 0 0 0-6-6zM9.5 18a2.5 2.5 0 0 0 5 0"],
];

const TICK = ["Anime", "Donghua", "Drakor", "Dracin", "Komik", "Musik", "Voice", "Nobar"];

const root = () => document.getElementById("login");
const openLogin = tab => {
  const r = root(); if (!r) return;
  r.classList.add("lp-open");
  const t = document.getElementById(tab === 2 ? "t2" : "t1"); if (t) t.click();
};
const goto = id => { document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "smooth" }) };

/* kursor pembangun halaman: [nama, warna] */
const CUR = [["Alya", "#ff4d8d"], ["Sasuke", "#7c6cff"], ["Founder", "#f5a524"]];

/* kelompok yang anaknya muncul berurutan setelah induk .lp-rv tampil */
const STAGGER = ".lp-msgs,.lp-chatpan,.lp-strpan,.lp-prof,.lp-pinfo,.lp-tags,.lp-pstat,.lp-peers,.lp-mgrid";

function Ico({ d, s = 22, w = 1.9 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
  );
}

/* jendela aplikasi di bawah judul, mirip tangkapan layar Discord */
function AppWindow() {
  return (
    <div className="lp-win" aria-hidden="true">
      <aside className="lp-rail">
        <img src="/icons/icon-192.png" alt="" />
        <i /><i /><i />
      </aside>
      <aside className="lp-chan">
        <b>Alya Community</b>
        <small>Teks</small>
        <span># umum</span>
        <span className="on"># nonton-bareng</span>
        <span># musik</span>
        <small>Voice</small>
        <span><Ico d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7" s={14} /> Santai</span>
        <span><Ico d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7" s={14} /> Nobar</span>
      </aside>
      <div className="lp-main">
        <div className="lp-mh"># nonton-bareng<small>Anime, drakor, dan donghua</small></div>
        <div className="lp-msgs">
          <div className="lp-m"><img src="/alya-ai/alya.jpg" alt="" /><div><small>Alya AI <i>BOT</i></small><p>Hmph, akhirnya datang juga. Ketik <code>.tt</code> atau <code>.yt</code> buat unduh video.</p></div></div>
          <div className="lp-m"><img src="/alya-ai/sasuke.jpg" alt="" /><div><small>Sasuke AI</small><p>Hn. Nobar malam ini?</p></div></div>
          <div className="lp-m me"><div><p>Gas, aku join voice ya</p></div></div>
          <div className="lp-m"><img src="/icons/icon-192.png" alt="" /><div><small>Founder</small><p>Event tahun baru sudah buka di Stream.</p></div></div>
        </div>
        <div className="lp-comp">Kirim pesan ke # nonton-bareng</div>
      </div>
    </div>
  );
}

export default function LoginPreview() {
  const [evt, setEvt] = useState(null);
  const [app, setApp] = useState(false);
  const [hint, setHint] = useState("");
  const pageRef = useRef(null);

  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    setApp(standalone);
    /* jendela login: tutup dengan Esc; buka otomatis kalau ada pesan galat dari lib/chat.js */
    const key = e => { if (e.key === "Escape") root()?.classList.remove("lp-open") };
    const onPrompt = e => { e.preventDefault(); setEvt(e) };
    const onInstalled = () => { setEvt(null); setApp(true) };
    addEventListener("keydown", key);
    addEventListener("beforeinstallprompt", onPrompt);
    addEventListener("appinstalled", onInstalled);
    const err = document.getElementById("lerr");
    const mo = err ? new MutationObserver(() => { if (err.textContent.trim()) root()?.classList.add("lp-open") }) : null;
    if (mo) mo.observe(err, { childList: true, characterData: true, subtree: true });
    return () => { removeEventListener("keydown", key); removeEventListener("beforeinstallprompt", onPrompt); removeEventListener("appinstalled", onInstalled); if (mo) mo.disconnect() };
  }, []);

  /* ---------- animasi scroll: bar progres, parallax, muncul saat scroll, dan kursor yang "membangun" halaman ---------- */
  useEffect(() => {
    const page = pageRef.current, r = root();
    if (!page || !r || !("IntersectionObserver" in window)) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const top = page.querySelector(".lp-top"), prog = page.querySelector(".lp-prog");
    const fx = [...page.querySelectorAll(".lp-hero .lp-sfx")].map((el, i) => [el, [.2, .32, .14][i % 3]]);
    const cs = [...page.querySelectorAll(".lp-cur")].map((el, i) => ({
      el, i, name: CUR[i][0], col: CUR[i][1],
      x: innerWidth * [.8, .2, .5][i], y: -40, tx: 0, ty: 0, item: null, phase: 0, until: 0, clicked: false, fall: false, vy: 0, bounce: 0, wait: 0,
    }));

    /* anak kelompok muncul berurutan setelah induknya tampil */
    page.querySelectorAll(STAGGER).forEach(g => [...g.children].forEach((c, i) => { c.classList.add("lp-st"); c.style.setProperty("--i", i) }));

    const q = [];
    const reveal = (el, c) => {
      if (el.classList.contains("in")) return;
      if (c) { el.style.setProperty("--cc", c.col); el.classList.add("lp-sel"); setTimeout(() => el.classList.remove("lp-sel"), 1300) }
      el.classList.add("in");
      io.unobserve(el);
    };
    const io = new IntersectionObserver(es => es.forEach(e => {
      const el = e.target, k = q.findIndex(o => o.el === el);
      if (el.classList.contains("in")) { io.unobserve(el); return }
      if (e.isIntersecting) { if (k < 0) q.push({ el, t0: performance.now() }) }
      else {
        if (k > -1) q.splice(k, 1);
        /* sudah terlewat di atas layar (scroll cepat atau lompat lewat menu): munculkan langsung */
        if (e.rootBounds && e.boundingClientRect.bottom < e.rootBounds.top) reveal(el, null);
      }
    }), { root: r, threshold: .12, rootMargin: "0px 0px -8% 0px" });
    page.querySelectorAll(".lp-rv").forEach(el => io.observe(el));
    page.classList.add("lp-anim");

    let raf = 0, last = 0, lastTop = r.scrollTop, vel = 0, sunk = false;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    const frame = now => {
      raf = 0;
      if (r.hidden || document.hidden) return;
      const dt = Math.min(now - last, 64) / 1000; last = now;
      const st = r.scrollTop, W = r.clientWidth || innerWidth, H = r.clientHeight || innerHeight;
      vel += ((st - lastTop) - vel) * .25; lastTop = st;

      /* bar progres, bayangan header, parallax hero */
      const max = Math.max(1, r.scrollHeight - H);
      if (prog) prog.style.transform = "scaleX(" + clamp(st / max, 0, 1).toFixed(4) + ")";
      if (top) top.classList.toggle("lp-sc", st > 8);
      if (st < 1500) fx.forEach(([el, f]) => { el.style.translate = "0 " + (st * f).toFixed(1) + "px" });

      /* sampai dasar halaman: kursor tenggelam. Scroll naik lagi: kursor jatuh dari atas */
      if (max > 240) {
        if (!sunk && st >= max - 30) {
          sunk = true;
          while (q.length) reveal(q.shift().el, null);
          cs.forEach((c, n) => {
            if (c.item) { reveal(c.item, null); c.item = null; c.phase = 0 }
            c.fall = false;
            const el = c.el; clearTimeout(c.t);
            c.t = setTimeout(() => { el.classList.remove("on", "fall"); el.classList.add("off") }, n * 160);
          });
        } else if (sunk && st < max - 170) {
          sunk = false;
          cs.forEach((c, n) => {
            clearTimeout(c.t);
            c.el.classList.remove("off"); c.el.classList.add("on", "fall");
            c.y = -90; c.vy = 0; c.bounce = 0; c.fall = true; c.wait = now + n * 240;
            c.x = W * [.8, .14, .5][n] + (n - 1) * 24;
            c.el.style.transform = "translate3d(" + c.x.toFixed(1) + "px,-90px,0)";
          });
        }
      }

      /* beri tugas ke kursor yang menganggur; antrean yang menunggu terlalu lama dimunculkan tanpa kursor */
      for (let n = q.length - 1; n >= 0; n--) if (now - q[n].t0 > 1500) { reveal(q[n].el, null); q.splice(n, 1) }
      for (const c of cs) {
        if (!sunk && c.phase === 0 && q.length) { const o = q.shift(); c.item = o.el; c.phase = 1; c.until = now + 900; c.clicked = false }
      }

      for (const c of cs) {
        let tx, ty, k = 5;
        if (c.item) {
          const b = c.item.getBoundingClientRect();
          tx = b.left + b.width * [.82, .22, .55][c.i];
          ty = b.top + Math.min(b.height, 150) * [.4, .8, .2][c.i];
          k = 9;
          if (c.phase === 1 && (now > c.until || Math.hypot(tx - c.x, ty - c.y) < 46)) {
            /* kursor tiba: klik, elemen dipilih lalu muncul */
            reveal(c.item, c); c.phase = 2; c.until = now + 800;
            c.el.classList.remove("lp-click"); void c.el.offsetWidth; c.el.classList.add("lp-click");
          } else if (c.phase === 2 && now > c.until) { c.item = null; c.phase = 0 }
        } else {
          /* menganggur: melayang pelan, terseret arah scroll */
          const t = now / 1000 + c.i * 2.1;
          tx = W * [.8, .14, .5][c.i] + Math.sin(t * .8) * 34;
          ty = H * [.34, .62, .8][c.i] + Math.cos(t * .6) * 26 - clamp(vel * 3, -90, 90);
        }
        tx = clamp(tx, 6, W - 30); ty = clamp(ty, 58, H - 34);
        if (sunk) {
          /* tenggelam pelan ke bawah layar */
          c.y += (H + 110 - c.y) * (1 - Math.exp(-dt * 2.6));
          c.x += (tx - c.x) * (1 - Math.exp(-dt * 1.5));
        } else if (c.fall) {
          /* jatuh dari atas dengan gravitasi, memantul kecil lalu menetap */
          if (now >= c.wait) {
            c.vy += 2700 * dt; c.y += c.vy * dt;
            if (c.y >= ty) {
              c.y = ty;
              if (c.vy > 300 && c.bounce < 2) { c.vy = -c.vy * .36; c.bounce++ }
              else { c.fall = false; c.vy = 0; c.el.classList.remove("fall") }
            }
          }
          c.x += (tx - c.x) * (1 - Math.exp(-dt * 3));
        } else {
          const a = 1 - Math.exp(-dt * k);
          c.x += (tx - c.x) * a; c.y += (ty - c.y) * a;
        }
        c.el.style.transform = "translate3d(" + c.x.toFixed(1) + "px," + c.y.toFixed(1) + "px,0)";
        if (!sunk && !c.fall && !c.el.classList.contains("on")) { c.el.classList.remove("off"); c.el.classList.add("on") }
      }
      raf = requestAnimationFrame(frame);
    };
    const run = () => { if (!raf && !r.hidden && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame) } };

    const mo = new MutationObserver(run);
    mo.observe(r, { attributes: true, attributeFilter: ["hidden"] });
    document.addEventListener("visibilitychange", run);
    run();
    return () => {
      if (raf) cancelAnimationFrame(raf);
      mo.disconnect(); io.disconnect();
      document.removeEventListener("visibilitychange", run);
      page.classList.remove("lp-anim");
    };
  }, []);

  async function install() {
    if (evt) { const e = evt; setEvt(null); e.prompt(); try { await e.userChoice } catch {} return }
    setHint(/iPhone|iPad|iPod/.test(navigator.userAgent)
      ? "Ketuk tombol Bagikan di Safari, lalu pilih Tambah ke Layar Utama."
      : "Buka menu browser (titik tiga), lalu pilih Instal aplikasi atau Tambahkan ke layar utama.");
  }

  return (
    <div className="lp-page" ref={pageRef}>
      {/* ---------- kursor pembangun halaman (hiasan, mengikuti scroll) ---------- */}
      <div className="lp-curs" aria-hidden="true">
        {CUR.map(([n, c]) => (
          <div key={n} className="lp-cur" style={{ "--cc": c }}>
            <svg viewBox="0 0 24 24"><path d="M4 3l16 7.2-6.8 2.1L10.3 20z" fill="currentColor" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>
            <span>{n}</span>
          </div>
        ))}
      </div>

      {/* ---------- bar atas ---------- */}
      <header className="lp-top">
        <div className="lp-topin">
          <div className="lp-brand"><img src="/icons/icon-192.png" alt="" loading="lazy" decoding="async" width="34" height="34" /><b>Alya Community</b></div>
          <nav className="lp-links" aria-label="Bagian halaman">
            {NAV.map(([t, id]) => <button key={id} type="button" onClick={() => goto(id)}>{t}</button>)}
          </nav>
          <button type="button" className="lp-login" onClick={() => openLogin(1)}>Masuk</button>
        </div>
        <i className="lp-prog" aria-hidden="true" />
      </header>

      {/* ---------- pita genre berjalan ---------- */}
      <div className="lp-tick" aria-hidden="true">
        <div className="lp-tk">
          {[0, 1].map(n => <span key={n}>{TICK.map(t => <b key={t} style={{ font: "inherit" }}>{t}<i>/</i></b>)}</span>)}
        </div>
      </div>

      {/* ---------- hero ---------- */}
      <section className="lp-hero">
        <span className="lp-sfx a" aria-hidden="true">Nobar!</span>
        <span className="lp-sfx b" aria-hidden="true">Gas!</span>
        <span className="lp-sfx c" aria-hidden="true">1080p</span>
        <div className="lp-hin">
          <h1 className="lp-rv" data-rv="u">Bayangkan sebuah <em>tempat...</em></h1>
          <p className="lp-rv" data-rv="u">...di mana kamu bisa ngobrol, nonton anime dan drama, baca komik, dan dengar musik bareng teman. Alya Community adalah ruang santai buat kamu dan komunitasmu, lengkap dengan profil yang bisa kamu atur sendiri.</p>
          <div className="lp-cta lp-rv" data-rv="u">
            {!app && (
              <button type="button" className="lp-b lp-b1" onClick={install}>
                <Ico d="M12 3v12M7 11l5 5 5-5M5 20h14" s={22} w={2.2} />
                Pasang Aplikasi
              </button>
            )}
            <button type="button" className={`lp-b ${app ? "lp-b1" : "lp-b2"}`} onClick={() => openLogin(2)}>Daftar gratis</button>
          </div>
          {hint && <p className="lp-hint" role="status">{hint}</p>}
        </div>
        <div className="lp-art lp-rv" data-rv="z">
          <AppWindow />
          <div className="lp-fl lp-fl1" aria-hidden="true">
            <div className="lp-voice">
              <span><img src="/alya-ai/alya.jpg" alt="" loading="lazy" decoding="async" /><img src="/alya-ai/sasuke.jpg" alt="" loading="lazy" decoding="async" /><img src="/icons/icon-192.png" alt="" loading="lazy" decoding="async" /></span>
              <small>Voice Santai</small><b>3 sedang ngobrol</b>
            </div>
          </div>
          <div className="lp-fl lp-fl2" aria-hidden="true">
            <img src="/stream/newyear-banner-still.png" alt="" loading="lazy" decoding="async" />
            <small>Sedang tayang</small><b>Event Tahun Baru</b>
          </div>
        </div>
      </section>

      {/* ---------- fitur selang-seling ---------- */}
      <section className="lp-sec lp-first" id="lp-chat">
        <div className="lp-txt lp-rv" data-rv="l">
          <small className="lp-eye">Chat</small>
          <h2>Ngobrol tanpa batas</h2>
          <p>Chat global, chat pribadi, grup, dan status. Kirim foto, video, dan balas pesan dengan gaya yang kamu mau. Semua rapi dalam satu tempat.</p>
          <button type="button" className="lp-link" onClick={() => openLogin(2)}>Mulai ngobrol</button>
        </div>
        <div className="lp-vis lp-rv" data-rv="r" aria-hidden="true">
          <div className="lp-pan lp-chatpan">
            <div className="lp-m"><img src="/alya-ai/sasuke.jpg" alt="" loading="lazy" decoding="async" /><div><small>Sasuke AI</small><p>Nanti malam jadi nobar?</p></div></div>
            <div className="lp-m me"><div><p className="lp-reply"><em>Sasuke AI</em>Nanti malam jadi nobar?</p><p>Jadi dong, aku siapin voice-nya</p></div></div>
            <div className="lp-m"><img src="/alya-ai/alya.jpg" alt="" loading="lazy" decoding="async" /><div><small>Alya AI <i>BOT</i></small><div className="lp-pic"><img src="/stream/fragment-banner-still.png" alt="" loading="lazy" decoding="async" /></div></div></div>
          </div>
        </div>
      </section>

      <section className="lp-sec rev" id="lp-stream">
        <div className="lp-txt lp-rv" data-rv="r">
          <small className="lp-eye">Stream</small>
          <h2>Nonton dan baca, semua ada</h2>
          <p>Anime, donghua, drakor, dracin, dan komik dalam satu menu. Lanjut tonton dari episode terakhir, simpan favorit, dan temukan judul baru lewat rekomendasi.</p>
          <button type="button" className="lp-link" onClick={() => openLogin(2)}>Mulai nonton</button>
        </div>
        <div className="lp-vis lp-rv" data-rv="l" aria-hidden="true">
          <div className="lp-pan lp-strpan">
            <div className="lp-hbn"><img src="/stream/newyear-banner-still.png" alt="" loading="lazy" decoding="async" /></div>
            <div className="lp-chips"><span className="on">Anime</span><span>Donghua</span><span>Drakor</span><span>Dracin</span><span>Komik</span></div>
            <div className="lp-cards"><i /><i /><i /><i /></div>
          </div>
        </div>
      </section>

      <section className="lp-sec" id="lp-profil">
        <div className="lp-txt lp-rv" data-rv="l">
          <small className="lp-eye">Profil</small>
          <h2>Profil sesuka kamu</h2>
          <p>Pasang banner, border avatar, nama beranimasi, dan efek profil. Semuanya langsung tampil di profilmu dan di setiap chat.</p>
          <button type="button" className="lp-link" onClick={() => openLogin(2)}>Buat profilmu</button>
        </div>
        <div className="lp-vis lp-rv" data-rv="r" aria-hidden="true">
          <div className="lp-pan lp-prof">
            <div className="lp-pban" />
            <div className="lp-pav"><img src="/alya-ai/alya.jpg" alt="" loading="lazy" decoding="async" /></div>
            <div className="lp-pinfo">
              <b>Nama kamu</b>
              <small>@username</small>
              <div className="lp-tags"><span>Level 12</span><span>Member</span><span>Nama animasi</span></div>
              <div className="lp-pstat"><div><b>24</b><small>Favorit</small></div><div><b>9</b><small>Teman</small></div><div><b>3</b><small>Border</small></div></div>
            </div>
          </div>
        </div>
      </section>

      <section className="lp-sec rev" id="lp-voice">
        <div className="lp-txt lp-rv" data-rv="r">
          <small className="lp-eye">Musik dan voice</small>
          <h2>Nongkrong lewat suara</h2>
          <p>Dengarkan musik, buat playlist, lalu masuk ke voice buat ngobrol bareng teman sambil nonton atau santai.</p>
          <button type="button" className="lp-link" onClick={() => openLogin(2)}>Gabung voice</button>
        </div>
        <div className="lp-vis lp-rv" data-rv="l" aria-hidden="true">
          <div className="lp-pan lp-vcpan">
            <div className="lp-vh"><Ico d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7" s={16} /> Voice Santai</div>
            <div className="lp-peers">
              <div className="on"><img src="/alya-ai/alya.jpg" alt="" loading="lazy" decoding="async" /><small>Alya</small></div>
              <div><img src="/alya-ai/sasuke.jpg" alt="" loading="lazy" decoding="async" /><small>Sasuke</small></div>
              <div><img src="/icons/icon-192.png" alt="" loading="lazy" decoding="async" /><small>Founder</small></div>
            </div>
            <div className="lp-player">
              <span className="lp-disc"><Ico d="M9 18V6l10-2v12M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM19 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z" s={20} /></span>
              <div><b>Playlist santai</b><small>Diputar bareng semua orang</small></div>
              <i />
            </div>
          </div>
        </div>
      </section>

      {/* ---------- masih banyak lagi ---------- */}
      <section className="lp-more">
        <h2 className="lp-rv" data-rv="u">Masih banyak lagi</h2>
        <div className="lp-mgrid lp-rv" data-rv="u">
          {MORE.map(([t, d, ic]) => (
            <article key={t} className="lp-mc">
              <span><Ico d={ic} s={24} /></span>
              <h3>{t}</h3>
              <p>{d}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ---------- ajakan daftar ---------- */}
      <section className="lp-end">
        <div className="lp-endin lp-rv" data-rv="z">
          <small className="lp-eye">Episode berikutnya</small>
          <h2>Siap gabung?</h2>
          <p>Buat akun gratis dan langsung masuk ke komunitas.</p>
          <div className="lp-cta">
            <button type="button" className="lp-b lp-b1" onClick={() => openLogin(2)}>Buat akun</button>
            <button type="button" className="lp-b lp-b2" onClick={() => openLogin(1)}>Masuk</button>
          </div>
        </div>
      </section>

      <footer className="lp-foot">
        <div className="lp-brand"><img src="/icons/icon-192.png" alt="" loading="lazy" decoding="async" width="30" height="30" /><b>Alya Community</b></div>
        <small>Ruang ngobrol dan nonton buat semua member.</small>
        <div className="lp-fl3">
          <button type="button" onClick={() => openLogin(1)}>Masuk</button>
          <button type="button" onClick={() => openLogin(2)}>Daftar</button>
        </div>
      </footer>
    </div>
  );
}
