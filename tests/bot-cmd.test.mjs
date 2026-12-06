import test from "node:test";
import assert from "node:assert/strict";
import { createBotCmd } from "../lib/bot-cmd.mjs";

/* DOM tiruan paling minim: cukup untuk memastikan kartu bisa dibangun tanpa galat. */
const h = (t, a = {}, ...k) => ({ t, a, k: k.flat(9).filter(x => x != null && x !== false), dataset: {}, classList: { add() {} }, addEventListener() {}, click() { saved.push(a.href) }, remove() {} });
const saved = [];
globalThis.document = { body: { append() {} } };
const text = n => typeof n === "string" ? n : (n.k || []).map(text).join(" ");
const C = { bot: { name: "Alya Bot", prefix: ".", aio: { enabled: true, commands: [
  { cmd: ["dl"], mark: "AIO", name: "Downloader", hue: 270, hint: "y" }] } } };
const wait = () => new Promise(r => setTimeout(r, 10));
const mk = (post = async o => { posted.push(o) }) => {
  posted.length = 0; said.length = 0;
  return createBotCmd({ C, h, ico: () => h("svg"), toast() {}, viewer() {}, fill() {}, change() {}, say: t => said.push(t), post,
    me: () => "Dina", nameOf: () => "Dina", canDel: () => true, del() {} });
};
const posted = [], said = [];
const okRes = { ok: true, type: "video", title: "Judul", author: "dina", thumb: "/api/aio/media?u=a&k=i&s=b", videos: [{ url: "/api/aio/media?u=c&k=v&s=d" }], images: [], audios: [{ url: "/api/aio/media?u=e&k=a&s=f" }] };
const mockFetch = body => { globalThis.fetch = async u => { mockFetch.called = u; return { ok: body.ok !== false, status: body.ok === false ? 502 : 200, json: async () => body } } };

test("bukan perintah dikenal: diteruskan sebagai pesan biasa", () => {
  const b = mk();
  assert.equal(b.run("halo"), false); assert.equal(b.run(".lol https://a.b/c"), false); assert.equal(b.run("..."), false);
  for (const old of [".tt", ".yt", ".ig", ".fb", ".tw", ".pin", ".th", ".sp", ".aio", ".download"]) assert.equal(b.run(old + " https://a.b/c"), false, old + " sudah dihapus");
});
test(".dl tanpa link: petunjuk lokal, tidak dikirim ke grup", () => {
  const b = mk();
  assert.equal(b.run(".dl"), true);
  assert.equal(b.items[0].kind, "hint"); assert.match(text(b.el(b.items[0])), /Tempel linknya/);
  assert.equal(posted.length, 0); assert.equal(said.length, 0);
});
test(".menu: perintah tampil sebagai pesan, balasan bot dibagikan ke semua", async () => {
  const b = mk();
  assert.equal(b.run(".menu"), true); await wait();
  assert.deepEqual(said, [".menu"]); assert.equal(posted[0].aio.k, "menu"); assert.equal(b.items.length, 0);
  assert.equal(b.run(".menu"), true); assert.equal(posted.length, 1, "dalam masa tunggu tidak dikirim ulang");
  assert.match(text(b.msgEl({ id: "m0", uid: "u", aio: posted[0].aio }, new Date())), /\.dl/);
});
test(".dl link: memanggil /api/aio lalu membagikan hasil sebagai tombol unduh", async () => {
  const b = mk(); mockFetch(okRes);
  assert.equal(b.run(".DL https://vt.tiktok.com/ZS1/ dong"), true);
  assert.equal(b.items[0].status, "load"); await wait();
  assert.match(mockFetch.called, /^\/api\/aio\?url=https%3A%2F%2Fvt\.tiktok\.com%2FZS1%2F$/);
  assert.equal(said.length, 1); assert.equal(posted[0].aio.k, "video"); assert.match(posted[0].aio.vid, /^\/api\/aio\/media\?/); assert.equal(b.items.length, 0);
  const t = text(b.msgEl({ id: "m1", uid: "u", aio: posted[0].aio }, new Date()));
  assert.match(t, /Unduh video/); assert.match(t, /Unduh audio/); assert.match(t, /@dina/);
  const tags = []; (function w(n) { if (!n || typeof n === "string") return; tags.push(n.t); (n.k || []).forEach(w) })(b.msgEl({ id: "m1b", uid: "u", aio: posted[0].aio }, new Date()));
  assert.ok(!tags.includes("video") && !tags.includes("audio"), "tidak ada pemutar video/audio, hanya tombol unduh");
});
test("slide foto: gambar digabung per baris, tombol unduh semua + per foto", async () => {
  const b = mk(); mockFetch({ ok: true, type: "images", title: "s", author: "", thumb: "", videos: [], audios: [], images: [{ url: "/api/aio/media?u=1&k=i&s=a" }, { url: "/api/aio/media?u=2&k=i&s=b" }] });
  b.run(".dl https://a.b/c"); await wait();
  assert.equal(posted[0].aio.imgs.split("\n").length, 2);
  const t2 = text(b.msgEl({ id: "m2", uid: "u", aio: posted[0].aio }, new Date()));
  assert.match(t2, /Unduh semua \(2 foto\)/); assert.match(t2, /Foto 2/);
});
test("galat penyedia: kartu galat lokal, tidak dibagikan", async () => {
  const b = mk(); mockFetch({ ok: false, error: "apikey salah" });
  b.run(".dl https://a.b/c"); await wait();
  assert.equal(b.items[0].status, "err"); assert.match(text(b.el(b.items[0])), /apikey salah/); assert.equal(posted.length, 0);
});
test("rules belum dipublish: hasil jatuh ke tampilan lokal", async () => {
  const b = mk(async () => { throw new Error("denied") }); mockFetch(okRes);
  b.run(".dl https://a.b/c"); await wait();
  assert.equal(b.items.length, 1); assert.equal(b.items[0].status, "ok"); assert.match(text(b.el(b.items[0])), /Hanya kamu/);
});
test("saran ketikan", () => {
  const b = mk();
  assert.equal(b.suggest(".d").length, 1); assert.equal(b.suggest(".dl").length, 0); assert.equal(b.suggest("halo").length, 0); assert.equal(b.suggest(".").length, 3);
});

const clickBtn = (n, re) => { let hit; (function w(x) { if (!x || typeof x === "string" || hit) return; if (x.t === "button" && re.test(text(x) + " " + (x.a["aria-label"] || ""))) hit = x; (x.k || []).forEach(w) })(n); return hit };
test("tombol Unduh video: menyimpan lewat proxy dengan nama berkas (tanpa kirim video)", async () => {
  const b = mk(); mockFetch(okRes); saved.length = 0;
  b.run(".dl https://vt.tiktok.com/ZS1/"); await wait();
  const e = b.msgEl({ id: "m7", uid: "u", aio: posted[0].aio }, new Date());
  globalThis.fetch = async () => ({ ok: true, status: 200 });
  await clickBtn(e, /Unduh video/).a.onclick({ currentTarget: {} }); await wait();
  assert.equal(saved.length, 1); assert.match(saved[0], /^\/api\/aio\/media\?u=c&k=v&s=d&dl=alya-dl-/); assert.match(saved[0], /\.mp4$/);
});
test("link kedaluwarsa saat unduh: diambil ulang sekali dari link asal, lalu yang baru diunduh", async () => {
  const b = mk(); mockFetch(okRes); saved.length = 0;
  b.run(".dl https://vt.tiktok.com/ZS1/"); await wait();
  const e = b.msgEl({ id: "m8", uid: "u", aio: posted[0].aio }, new Date());
  const fresh = { ...okRes, videos: [{ url: "/api/aio/media?u=baru&k=v&s=z" }] };
  globalThis.fetch = async (u, o) => (o && o.method === "HEAD") ? { ok: false, status: 403 } : { ok: true, status: 200, json: async () => fresh };
  await clickBtn(e, /Unduh video/).a.onclick({ currentTarget: {} }); await wait();
  assert.equal(saved.length, 1); assert.match(saved[0], /u=baru/);
});
test("link kedaluwarsa dan penyegaran gagal: pesan, tidak mengunduh", async () => {
  const msgs = []; const b = createBotCmd({ C, h, ico: () => h("svg"), toast: t => msgs.push(t), viewer() {}, fill() {}, change() {}, say() {}, post: async o => { posted.push(o) }, me: () => "D", nameOf: () => "D", canDel: () => true, del() {} });
  mockFetch(okRes); posted.length = 0; saved.length = 0;
  b.run(".dl https://vt.tiktok.com/ZS1/"); await wait();
  const e = b.msgEl({ id: "m9", uid: "u", aio: posted[0].aio }, new Date());
  globalThis.fetch = async (u, o) => (o && o.method === "HEAD") ? { ok: false, status: 403 } : { ok: false, status: 502, json: async () => ({ ok: false, error: "x" }) };
  await clickBtn(e, /Unduh video/).a.onclick({ currentTarget: {} }); await wait();
  assert.equal(saved.length, 0); assert.ok(msgs.some(m => /kedaluwarsa/.test(m)));
});
