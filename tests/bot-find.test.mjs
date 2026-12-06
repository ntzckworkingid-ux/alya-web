import test from "node:test";
import assert from "node:assert/strict";
import { createBotCmd } from "../lib/bot-cmd.mjs";

const h = (t, a = {}, ...k) => { const n = { t, a, k: k.flat(9).filter(x => x != null && x !== false), classList: { add() {}, remove() {} }, addEventListener() {}, replaceWith(x) { n.replacedBy = x }, click() { saved.push(a.href) }, remove() {} }; return n };
const saved = [];
globalThis.document = { body: { append() {} } };
const text = n => typeof n === "string" ? n : (n.k || []).map(text).join(" ");
const walk = (n, f) => { if (!n || typeof n === "string") return; f(n); (n.k || []).forEach(c => walk(c, f)) };
const C = { bot: { name: "Alya Bot", prefix: ".", aio: { enabled: true, commands: [
  { cmd: ["tt"], mark: "TT", name: "TikTok", hue: 340, hint: "x" },
  { cmd: ["amfind", "amfinder"], mark: "AM", name: "AM Finder", hue: 195, hint: "z", api: "/api/amfind", search: true }] } } };
const posted = [], said = [], urls = [];
const mk = () => { posted.length = 0; said.length = 0; urls.length = 0;
  return createBotCmd({ C, h, ico: () => h("svg"), toast() {}, viewer() {}, fill() {}, change() {}, say: t => said.push(t), post: async o => { posted.push(o) },
    me: () => "Dina", nameOf: () => "Dina", canDel: () => true, del() {} }) };
const wait = () => new Promise(r => setTimeout(r, 10));
const mockFetch = (...bodies) => { let i = 0; globalThis.fetch = async u => { urls.push(u); const body = bodies[Math.min(i++, bodies.length - 1)]; return { ok: body.ok !== false, status: 200, json: async () => body } } };
const px = (n, k) => `/api/aio/media?u=${n}&k=${k}&s=sig`;
const am = { ok: true, mode: "url", type: "am", video: "https://www.tiktok.com/@prstdap/video/7694944091783695624", author: "prstdap", q: "", items: [
  { title: "𝙋𝙧𝙨𝙩𝙙𝙖𝙥 || 1150", tag: "", size: "5MB", link: "https://alightcreative.com/am/share/u/VOs/p/Af-0ea2", ratio: "", by: "dapss.cc" },
  { title: "Project Link", tag: "", size: "5MB", link: "https://alightcreative.com/am/share/u/VOsC", ratio: "", by: ".mnhgk" },
  { title: "𝙋𝙧𝙨𝙩𝙙𝙖𝙥 || 1150", tag: "xml", size: "104.6 KB", link: "https://drive.google.com/file/d/1t4/view?usp=drivesdk", ratio: "9:16", by: "dapss.cc" }] };

test(".amfind tanpa isi: petunjuk yang menyebut kata kunci", () => {
  const b = mk(); assert.equal(b.run(".amfind"), true);
  assert.match(text(b.el(b.items[0])), /kata kunci/); assert.equal(posted.length, 0);
});
test(".amfind link TikTok: balasan teks preset persis seperti formatnya", async () => {
  const b = mk(); mockFetch(am);
  assert.equal(b.run(".amfind https://www.tiktok.com/@prstdap/video/7694944091783695624"), true); await wait();
  assert.match(urls[0], /^\/api\/amfind\?url=https%3A%2F%2Fwww\.tiktok\.com/);
  const d = posted[0].aio; assert.equal(d.k, "am"); assert.equal(d.src, "https://www.tiktok.com/@prstdap/video/7694944091783695624");
  const L = "─────────────────";
  assert.equal(d.txt, ["[ AM PRESET FOUND ]", L, "Video  : https://www.tiktok.com/@prstdap/video/7694944091783695624", "Author : @prstdap", "Preset : 3 tersedia", L, "",
    "1. [5MB] 𝙋𝙧𝙨𝙩𝙙𝙖𝙥 || 1150", "   https://alightcreative.com/am/share/u/VOs/p/Af-0ea2", "   By: @dapss.cc", "",
    "2. [5MB] Project Link", "   https://alightcreative.com/am/share/u/VOsC", "   By: @.mnhgk", "",
    "3. [XML] 𝙋𝙧𝙨𝙩𝙙𝙖𝙥 || 1150", "   https://drive.google.com/file/d/1t4/view?usp=drivesdk", "   Size: 104.6 KB", "   Ratio: 9:16", "   By: @dapss.cc"].join("\n"));
  const e = b.msgEl({ id: "f1", uid: "u", aio: d }, new Date()); let links = 0; walk(e, n => { if (n.t === "a" && /^https:/.test(n.a.href || "")) links++ });
  assert.equal(links, 4, "link video + 3 preset"); assert.match(text(e), /Salin semua/);
});
test(".amfind kata kunci: memanggil ?q= dan memakai kepala Query", async () => {
  const b = mk(); mockFetch({ ...am, mode: "q", video: "", author: "" });
  b.run(".amfind i will be fine"); await wait();
  assert.equal(urls[0], "/api/amfind?q=i%20will%20be%20fine"); assert.match(posted[0].aio.txt, /^\[ AM PRESET FOUND \]\n─+\nQuery  : i will be fine\nPreset : 3 tersedia/); assert.equal(posted[0].aio.q, "i will be fine");
});
test("teks dari dokumen orang lain: hanya tautan http(s) yang bisa diketuk", () => {
  const b = mk(); const e = b.msgEl({ id: "f2", uid: "u", aio: { k: "am", cmd: "amfind", txt: "x javascript:alert(1) https://ok.test/a y" } }, new Date());
  const hs = []; walk(e, n => { if (n.t === "a" && n.a.href) hs.push(n.a.href) }); assert.deepEqual(hs, ["https://ok.test/a"]);
});
test("unduh foto saat link kedaluwarsa: diambil ulang sekali dari link asal", async () => {
  const b = mk(); saved.length = 0;
  const old = { id: "m9", uid: "u", aio: { k: "images", cmd: "dl", src: "https://vt.tiktok.com/x", imgs: [px("1", "i"), px("2", "i")].join("\n") } };
  const e = b.msgEl(old, new Date());
  let btn; walk(e, n => { if (n.t === "button" && /Unduh semua/.test(text(n))) btn = n });
  assert.ok(btn, "ada tombol unduh semua");
  const fresh = { ok: true, type: "images", title: "", author: "", thumb: "", videos: [], audios: [], images: [{ url: px("n1", "i") }, { url: px("n2", "i") }] };
  globalThis.fetch = async (u, o) => { urls.push(u); return (o && o.method === "HEAD") ? { ok: false, status: 403 } : { ok: true, status: 200, json: async () => fresh } };
  urls.length = 0; await btn.a.onclick({ currentTarget: {} }); await wait(); await new Promise(r => setTimeout(r, 600));
  assert.equal(urls.filter(u => !/^\/api\/aio\/media/.test(u)).length, 1, "penyegaran hanya sekali");
  assert.equal(saved.length, 2); assert.ok(saved.every(x => /u=n[12]&/.test(x)));
});
test("link asal juga gagal: peringatan, tidak berulang", async () => {
  const msgs = []; const b2 = createBotCmd({ C, h, ico: () => h("svg"), toast: t => msgs.push(t), viewer() {}, fill() {}, change() {}, say() {}, post: async () => {}, me: () => "D", nameOf: () => "D", canDel: () => true, del() {} });
  saved.length = 0;
  const e = b2.msgEl({ id: "m10", uid: "u", aio: { k: "images", cmd: "dl", src: "https://vt.tiktok.com/x", imgs: px("1", "i") } }, new Date());
  let btn; walk(e, n => { if (n.t === "button" && /Unduh foto/.test(text(n))) btn = n });
  globalThis.fetch = async (u, o) => (o && o.method === "HEAD") ? { ok: false, status: 403 } : { ok: false, status: 502, json: async () => ({ ok: false, error: "x" }) };
  await btn.a.onclick({ currentTarget: {} }); await btn.a.onclick({ currentTarget: {} });
  assert.equal(saved.length, 0); assert.ok(msgs.some(m => /kedaluwarsa/.test(m)));
});
