import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAio, aioError } from "../lib/aio-normalize.mjs";

test("video: nowm didahulukan, avatar diabaikan", () => {
  const r = normalizeAio({ status: true, data: { title: "Halo", author: { nickname: "dina", avatar: "https://x.test/a.jpg" },
    cover: "https://x.test/c.jpg", wmplay: "https://x.test/wm.mp4", nowm: "https://x.test/nowm.mp4", music: "https://x.test/m.mp3" } });
  assert.equal(r.type, "video");
  assert.equal(r.videos[0].url, "https://x.test/nowm.mp4");
  assert.equal(r.thumb, "https://x.test/c.jpg");
  assert.equal(r.author, "dina");
  assert.equal(r.audios.length, 1);
  assert.ok(!r.images.some(i => i.url.includes("a.jpg")));
});
test("slide foto: array images dibaca, cover tidak dobel", () => {
  const r = normalizeAio({ result: { desc: "slide", cover: "https://x.test/c.jpg", images: ["https://x.test/1.jpg", "https://x.test/2.jpg", "https://x.test/c.jpg"] } });
  assert.equal(r.type, "images"); assert.equal(r.images.length, 2);
});
test("medias [{url,type,quality}]", () => {
  const r = normalizeAio({ data: { medias: [{ url: "https://x.test/a?id=1", type: "video", quality: "720p" }, { url: "https://x.test/b?id=2", type: "image" }] } });
  assert.equal(r.videos[0].label, "720p"); assert.equal(r.images.length, 1);
});
test("tanpa media dan galat penyedia", () => {
  assert.equal(normalizeAio({ data: { title: "x" } }).type, "none");
  assert.match(aioError({ status: false, message: "apikey salah" }), /apikey/);
  assert.equal(aioError({ status: true }), "");
});
