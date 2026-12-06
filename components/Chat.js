"use client";
import { useEffect } from "react";
import LoginPreview from "../login-preview/login-preview";

/* Markup statis. Seluruh perilaku (Firebase, pesan, menu, sheet) dijalankan lib/chat.js setelah halaman tampil. */
export default function Chat() {
  useEffect(() => {
    import("../lib/chat").then(m => m.default()).catch(e => console.error("Alya gagal dimulai:", e));
    import("../lib/emoji-apple").then(m => m.default()).catch(() => {});
  }, []);

  return (
    <>
      <div id="wall" aria-hidden="true"></div>
      <svg id="defs" width="0" height="0" aria-hidden="true" focusable="false"><defs></defs></svg>

      <main id="login" className="lp-land" hidden>
        <LoginPreview />
        <div className="lp-back" onClick={() => document.getElementById("login").classList.remove("lp-open")}></div>
        <div className="lc">
          <button type="button" className="lp-x" aria-label="Tutup" onClick={() => document.getElementById("login").classList.remove("lp-open")}>×</button>
          <div className="logo" aria-hidden="true">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1.2-4.3A8 8 0 1 1 21 12z" /><path d="M9 11.5h.01M12.5 11.5h.01M16 11.5h.01" strokeWidth="2.6" /></svg>
          </div>
          <h1 id="lt"></h1>
          <p className="sub">Ruang ngobrol, game, dan nonton buat semua member.</p>
          <div className="seg" id="seg" data-i="0" role="tablist">
            <i className="segp"></i>
            <button type="button" id="t1" className="on" role="tab">Masuk</button>
            <button type="button" id="t2" role="tab">Daftar</button>
          </div>
          <form id="lf">
            <label id="ln-w" hidden>Nama tampilan<input id="ln" maxLength={20} autoComplete="nickname" placeholder="Nama kamu di komunitas" /></label>
            <label id="lu-w" hidden>Username (opsional)<input id="lu" maxLength={20} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="contoh: alya.ai" /></label>
            <label>Email<input id="le" type="email" required autoComplete="email" placeholder="nama@gmail.com" /><small id="le-hint" className="lp-fhint" hidden>Pendaftaran khusus akun @gmail.com</small></label>
            <label>Kata sandi<input id="lp" type="password" minLength={6} required autoComplete="current-password" /><small id="lp-hint" className="lp-fhint" hidden>Minimal 10 karakter: huruf besar, kecil, angka &amp; simbol</small></label>
            <label id="linv-w" hidden>Kode undangan<input id="linv" maxLength={64} autoComplete="off" placeholder="Masukkan kode undangan komunitas" /></label>
            <label id="lc-w" hidden>Kode founder (opsional)<input id="lcode" autoComplete="off" /></label>
            <div id="lch"></div>
            <p id="lerr" role="alert"></p>
            <button className="btn pri wide" id="lgo">Masuk</button>
          </form>
          <button type="button" className="btn wide" id="gg">Lanjut dengan Google</button>
        </div>
      </main>

      <main id="verify-gate" hidden>
        <div className="lc">
          <div className="logo" aria-hidden="true">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m3 7 9 6 9-6" /></svg>
          </div>
          <h1>Verifikasi Email</h1>
          <p className="sub">Kami mengirim tautan verifikasi ke <b id="vg-email"></b>. Klik tautan di email kamu terlebih dahulu untuk membuka ruang komunitas.</p>
          <p id="vg-msg" role="status"></p>
          <button type="button" className="btn pri wide" id="vg-check">Saya Sudah Verifikasi</button>
          <button type="button" className="btn wide" id="vg-resend">Kirim Ulang Email Verifikasi</button>
          <button type="button" className="btn wide" id="vg-out">Keluar</button>
        </div>
      </main>

      <div id="app" hidden>
        <header id="head" className="lq">
          <button type="button" id="menu" className="ib" aria-label="Buka menu">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h10M4 17h16" /></svg>
          </button>
          <div className="ttl"><h1 id="cname"></h1><p id="csub"></p></div>
          <button type="button" id="lbb" className="ib" aria-label="Leaderboard"></button>
          <button type="button" id="me" className="avb" aria-label="Akun saya" aria-haspopup="menu" aria-expanded="false"></button>
        </header>

        <div id="list" role="log" aria-live="polite" aria-label="Pesan"></div>

        <button type="button" id="down" className="ib" aria-label="Ke pesan terbaru">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
          <b id="unread"></b>
        </button>

        <div id="dockw">
          <div id="upl" className="lq" hidden><span></span><i><b></b></i></div>
          <div id="mention" className="lq" hidden></div>
          <div id="rbar" className="lq" hidden>
            <div className="rq"></div>
            <button type="button" className="cb" id="rx" aria-label="Batal balas">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
          <form id="comp" className="lq" autoComplete="off">
            <button type="button" className="ib flat" id="att" aria-label="Lampirkan" aria-haspopup="menu">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="m21 11.5-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9" /></svg>
            </button>
            <input id="mi" placeholder="Ketik pesan..." autoComplete="off" enterKeyHint="send" aria-label="Tulis pesan" />
            <button className="sendb" id="send" aria-label="Kirim" disabled>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 3 10 14M21 3l-7 18-4-8-8-4z" /></svg>
            </button>
          </form>
        </div>
      </div>

      <input type="file" id="file" accept="image/*" hidden />
      <input type="file" id="vfile" accept="video/*" hidden />
      <div id="boot" role="status" aria-label="Memuat">
        <span className="boot-glow" aria-hidden="true"></span>
        <div className="boot-logo"><span className="boot-ring" aria-hidden="true"></span><img src="/icons/icon-192.png" alt="" width="96" height="96" /></div>
        <b>Alya Community</b>
        <small>Menyiapkan ruang ngobrol dan nonton…</small>
        <span className="boot-bar" aria-hidden="true"><span></span></span>
        <small className="boot-slow">Koneksi agak lambat, sebentar lagi…</small>
      </div>
    </>
  );
}
