import "./_env.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { signMedia } from "../lib/aio-sign.mjs";

const { GET, HEAD } = await import("../app/api/aio/media/route.js");
const mk = (url, kind, headers = {}, extra = "") => new Request("https://alya.test" + signMedia(url, kind, "k") + extra, { headers });
const bytes = n => Uint8Array.from({ length: n }, (_, i) => i % 251);
const calls = [];
const upstream = (init, body = bytes(1000)) => { calls.length = 0; globalThis.fetch = async (u, o) => { calls.push({ u: String(u), h: o.headers }); return new Response(body, init) } };

test("sumber mengabaikan Range (200): kita balas 206 dengan potongan yang benar", async () => {
  upstream({ status: 200, headers: { "content-type": "video/mp4", "content-length": "1000" } });
  const r = await GET(mk("https://v16.tiktokcdn.com/a.mp4", "v", { range: "bytes=10-19" }));
  assert.equal(r.status, 206); assert.equal(r.headers.get("content-range"), "bytes 10-19/1000"); assert.equal(r.headers.get("content-length"), "10");
  assert.deepEqual([...new Uint8Array(await r.arrayBuffer())], [...bytes(1000).slice(10, 20)]);
});
test("Range terbuka (bytes=0-) dan akhir (bytes=-5)", async () => {
  upstream({ status: 200, headers: { "content-type": "video/mp4", "content-length": "1000" } });
  let r = await GET(mk("https://v16.tiktokcdn.com/a.mp4", "v", { range: "bytes=990-" }));
  assert.equal(r.headers.get("content-range"), "bytes 990-999/1000"); assert.equal((await r.arrayBuffer()).byteLength, 10);
  upstream({ status: 200, headers: { "content-type": "video/mp4", "content-length": "1000" } });
  r = await GET(mk("https://v16.tiktokcdn.com/a.mp4", "v", { range: "bytes=-5" }));
  assert.equal(r.headers.get("content-range"), "bytes 995-999/1000");
});
test("sumber sudah 206: diteruskan apa adanya; tanpa Range: 200 penuh", async () => {
  upstream({ status: 206, headers: { "content-type": "video/mp4", "content-length": "10", "content-range": "bytes 0-9/1000" } }, bytes(10));
  let r = await GET(mk("https://cdn.x.com/a.mp4", "v", { range: "bytes=0-9" }));
  assert.equal(r.status, 206); assert.equal(r.headers.get("content-range"), "bytes 0-9/1000");
  upstream({ status: 200, headers: { "content-type": "video/mp4", "content-length": "1000" } });
  r = await GET(mk("https://cdn.x.com/a.mp4", "v"));
  assert.equal(r.status, 200); assert.equal(r.headers.get("accept-ranges"), "bytes");
});
test("Referer sesuai CDN, tanpa kompresi", async () => {
  upstream({ status: 200, headers: { "content-type": "image/jpeg" } });
  await GET(mk("https://p16-sign.tiktokcdn-us.com/a.jpeg", "i"));
  assert.equal(calls[0].h.Referer, "https://www.tiktok.com/"); assert.equal(calls[0].h["Accept-Encoding"], "identity");
  await GET(mk("https://scontent.cdninstagram.com/a.jpg", "i")); assert.equal(calls[1] ? calls[1].h.Referer : calls[0].h.Referer, calls[1] ? "https://www.instagram.com/" : calls[0].h.Referer);
});
test("tipe octet-stream ditebak dari ekstensi; binary/octet-stream diterima; html ditolak", async () => {
  upstream({ status: 200, headers: { "content-type": "binary/octet-stream" } });
  let r = await GET(mk("https://cdn.x.com/pic.webp?x=1", "i")); assert.equal(r.status, 200); assert.equal(r.headers.get("content-type"), "image/webp");
  upstream({ status: 200, headers: { "content-type": "text/html" } });
  r = await GET(mk("https://cdn.x.com/pic.jpg", "i")); assert.equal(r.status, 415);
});
test("kedaluwarsa: 403/404 sumber jadi 410; tanda tangan salah 403; HEAD tanpa isi", async () => {
  upstream({ status: 403 }); assert.equal((await GET(mk("https://cdn.x.com/a.mp4", "v"))).status, 410);
  assert.equal((await GET(new Request("https://alya.test/api/aio/media?u=aaa&k=v&s=bbb"))).status, 403);
  upstream({ status: 200, headers: { "content-type": "video/mp4", "content-length": "1000" } });
  const h = await HEAD(mk("https://cdn.x.com/a.mp4", "v")); assert.equal(h.status, 200); assert.equal((await h.arrayBuffer()).byteLength, 0);
});
test("k=l: dialihkan ke halaman tujuan (302) hanya untuk URL publik bertanda tangan", async () => {
  const r = await GET(mk("https://open.spotify.com/track/1", "l")); assert.equal(r.status, 302); assert.equal(r.headers.get("location"), "https://open.spotify.com/track/1");
});

test("berkas yang mengalir lebih lama dari batas tunggu header tetap utuh (tidak terpotong)", async () => {
  process.env.AIO_OPEN_TIMEOUT_MS = "60";
  const data = bytes(1000);
  globalThis.fetch = async (u, o) => {
    const body = new ReadableStream({
      async start(ctl) {
        ctl.enqueue(data.slice(0, 500));
        await new Promise((res, rej) => { const t = setTimeout(res, 200); o.signal.addEventListener("abort", () => { clearTimeout(t); rej(new Error("aborted")) }) });
        ctl.enqueue(data.slice(500)); ctl.close();
      }
    });
    return new Response(body, { status: 200, headers: { "content-type": "video/mp4", "content-length": "1000" } });
  };
  const r = await GET(mk("https://cdn.x.com/a.mp4", "v", {}, "&dl=alya-dl-x.mp4"));
  assert.equal(r.status, 200); assert.match(r.headers.get("content-disposition"), /attachment; filename="alya-dl-x\.mp4"/);
  assert.equal((await r.arrayBuffer()).byteLength, 1000);
  delete process.env.AIO_OPEN_TIMEOUT_MS;
});
test("sumber tidak menjawab sama sekali: tetap diputus oleh batas tunggu header (504)", async () => {
  process.env.AIO_OPEN_TIMEOUT_MS = "60";
  globalThis.fetch = (u, o) => new Promise((_, rej) => o.signal.addEventListener("abort", () => rej(new Error("aborted"))));
  const r = await GET(mk("https://cdn.x.com/a.mp4", "v")); assert.equal(r.status, 504);
  delete process.env.AIO_OPEN_TIMEOUT_MS;
});
