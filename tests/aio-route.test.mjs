import "./_env.mjs";
import test from "node:test";
import assert from "node:assert/strict";

process.env.AIO_SECRET ||= "x".repeat(40);
const call = async (qs, env = {}) => {
  Object.assign(process.env, { APIKEY_KYZZZ: "kunci-uji", ...env });
  const { GET } = await import("../app/api/aio/route.js?" + Math.random());
  return GET(new Request("http://localhost/api/aio?" + qs, { headers: { "x-forwarded-for": "8.8." + Math.floor(Math.random() * 250) + ".1", origin: "http://localhost", host: "localhost" } }));
};
const mock = (body, status = 200) => { const seen = []; globalThis.fetch = async u => { seen.push(new URL(u)); return { ok: status < 400, status, json: async () => body } }; return seen };
const link = "https://vt.tiktok.com/ZSsyPANHA/";

test("aio memakai kyzzz /api/download/aio dengan url, quality=720p, apikey dari APIKEY_KYZZZ", async () => {
  const seen = mock({ status: true, result: { title: "Judul", author: "dina", thumbnail: "https://cdn.test/c.jpg", medias: [{ url: "https://cdn.test/v.mp4", type: "video", quality: "720p" }] } });
  const j = await (await call("url=" + encodeURIComponent(link))).json();
  assert.equal(seen[0].origin + seen[0].pathname, "https://api.kyzzz.xyz/api/download/aio");
  assert.equal(seen[0].searchParams.get("url"), link); assert.equal(seen[0].searchParams.get("quality"), "720p"); assert.equal(seen[0].searchParams.get("apikey"), "kunci-uji");
  assert.equal(j.ok, true); assert.equal(j.type, "video"); assert.match(j.videos[0].url, /^\/api\/aio\/media\?u=/);
  assert.ok(!JSON.stringify(j).includes("kunci-uji") && !JSON.stringify(j).includes("cdn.test"), "apikey dan URL CDN mentah tidak bocor");
});
test("aio: quality dari klien hanya nilai yang dikenal, lainnya jatuh ke bawaan", async () => {
  let seen = mock({ status: true, result: { medias: [{ url: "https://cdn.test/v.mp4", type: "video" }] } });
  await call("url=" + encodeURIComponent(link) + "&quality=1080p"); assert.equal(seen[0].searchParams.get("quality"), "1080p");
  seen = mock({ status: true, result: { medias: [{ url: "https://cdn.test/v.mp4", type: "video" }] } });
  await call("url=" + encodeURIComponent(link) + "&quality=evil%26x%3D1"); assert.equal(seen[0].searchParams.get("quality"), "720p");
});
test("aio: kunci kosong, ditolak penyedia, tanpa media -> pesan jelas", async () => {
  mock({}); let j = await (await call("url=" + encodeURIComponent(link), { APIKEY_KYZZZ: " " })).json(); assert.match(j.error, /APIKEY_KYZZZ/);
  mock({ status: false, message: "Invalid apikey" }, 403); j = await (await call("url=" + encodeURIComponent(link))).json(); assert.match(j.error, /Apikey kyzzz ditolak/);
  mock({ status: true, result: { title: "x" } }); const r = await call("url=" + encodeURIComponent(link)); assert.equal(r.status, 404);
});
