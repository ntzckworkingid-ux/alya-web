import test from "node:test";
import assert from "node:assert/strict";
import { normalizeFind } from "../lib/find-normalize.mjs";
import { normalizeAio } from "../lib/aio-normalize.mjs";

test("pencarian: larik lagu dibaca (judul, artis, sampul, cuplikan, tautan)", () => {
  const r = normalizeFind({ status: true, data: { results: [
    { title: "I Will Be Fine", artist: "Dina", cover: "https://x.test/c1.jpg", preview: "https://x.test/p1.mp3", url: "https://open.spotify.com/track/1" },
    { title: "Fine", artists: [{ name: "A" }, { name: "B" }], image: { url: "https://x.test/c2.jpg" }, link: "https://x.test/t2" }] } }, { mode: "q" });
  assert.equal(r.type, "list"); assert.equal(r.items.length, 2);
  assert.deepEqual({ ...r.items[0], tag: "", size: "", ratio: "", by: "" }, { title: "I Will Be Fine", sub: "Dina", thumb: "https://x.test/c1.jpg", aud: "https://x.test/p1.mp3", vid: "", link: "https://open.spotify.com/track/1", tag: "", size: "", ratio: "", by: "" });
  assert.equal(r.items[1].sub, "A, B"); assert.equal(r.items[1].thumb, "https://x.test/c2.jpg");
});
test("mode link: video didahulukan seperti downloader", () => {
  const r = normalizeFind({ data: { title: "v", nowm: "https://x.test/a.mp4", cover: "https://x.test/c.jpg" } }, { mode: "url", inputUrl: "https://vt.tiktok.com/x" });
  assert.equal(r.type, "video"); assert.equal(r.videos[0].url, "https://x.test/a.mp4"); assert.equal(r.items.length, 0);
});
test("mode link: satu lagu yang dikenali menjadi daftar satu item", () => {
  const r = normalizeFind({ result: { title: "Lagu", artist: "Dina", cover: "https://x.test/c.jpg", spotify: "https://open.spotify.com/track/9" } }, { mode: "url" });
  assert.equal(r.type, "list"); assert.equal(r.items[0].link, "https://open.spotify.com/track/9");
});
test("teks dibersihkan dari URL, objek tanpa petunjuk bukan hasil, kosong = none", () => {
  const r = normalizeFind({ data: [{ title: "Lagu http://evil.test/x bagus", artist: "A" }, { name: "cuma nama" }] }, { mode: "q" });
  assert.equal(r.items.length, 1); assert.ok(!/http/.test(r.items[0].title));
  assert.equal(normalizeFind({ data: {} }, { mode: "q" }).type, "none");
});
test("downloader: m3u8 diturunkan, heic dibuang bila ada jpg", () => {
  const v = normalizeAio({ data: { medias: [{ url: "https://x.test/a.m3u8", type: "video" }, { url: "https://x.test/b.mp4", type: "video" }] } });
  assert.equal(v.videos[0].url, "https://x.test/b.mp4");
  const i = normalizeAio({ data: { images: ["https://x.test/1.jpeg", "https://x.test/1.heic", "https://x.test/2.jpeg"] } });
  assert.equal(i.images.length, 2); assert.ok(i.images.every(x => !/heic/.test(x.url)));
});
test("am: item preset dibaca (judul, tautan, jenis, ukuran, rasio, pembuat), video & author dari link", () => {
  const r = normalizeFind({ status: true, data: { author: { username: "prstdap" }, presets: [
    { title: "Prstdap || 1150", url: "https://alightcreative.com/am/share/u/1", size: "5MB", by: "@dapss.cc" },
    { name: "XML", link: "https://drive.google.com/file/d/1/view", type: "xml", size: "104.6 KB", ratio: "9:16", author: "dapss.cc" }] } }, { mode: "url", inputUrl: "https://www.tiktok.com/@prstdap/video/1", am: true });
  assert.equal(r.type, "am"); assert.equal(r.video, "https://www.tiktok.com/@prstdap/video/1"); assert.equal(r.author, "prstdap");
  assert.equal(r.items[0].by, "dapss.cc"); assert.equal(r.items[0].size, "5MB");
  assert.deepEqual([r.items[1].tag, r.items[1].size, r.items[1].ratio], ["xml", "104.6 KB", "9:16"]);
  assert.equal(normalizeFind({ data: {} }, { mode: "q", am: true }).type, "none");
});
test("am (kyzzz): tautan preset berupa larik string biasa tetap terbaca, tanpa duplikat", () => {
  const r = normalizeFind({ status: true, creator: "kyzzz", result: { tiktok: "https://www.tiktok.com/@a/video/1", author: "a",
    links: ["https://alightcreative.com/am/share/u/1", "https://alightcreative.com/am/share/u/1", "https://drive.google.com/file/d/9/view", "https://example.com/bukan-preset"] } },
  { mode: "url", inputUrl: "https://vt.tiktok.com/x", am: true });
  assert.equal(r.type, "am"); assert.deepEqual(r.items.map(i => i.link), ["https://alightcreative.com/am/share/u/1", "https://drive.google.com/file/d/9/view"]);
});
test("am (kyzzz): objek berjudul + tautan string tambahan digabung tanpa menggandakan", () => {
  const r = normalizeFind({ status: true, result: { author: { username: "z" }, presets: [{ title: "P1", url: "https://alightcreative.com/am/share/u/1", size: "5MB" }], extra: "https://alightcreative.com/am/share/u/2" } },
  { mode: "url", inputUrl: "https://vt.tiktok.com/x", am: true });
  assert.deepEqual(r.items.map(i => i.link), ["https://alightcreative.com/am/share/u/1", "https://alightcreative.com/am/share/u/2"]); assert.equal(r.items[0].title, "P1");
});
