import "./_env.mjs";
import test from "node:test";
import assert from "node:assert/strict";
process.env.AIO_SECRET = process.env.AIO_SECRET || "uji-".repeat(10);
const { signMedia, verifyMedia, publicHttpUrl } = await import("../lib/aio-sign.mjs");

const parse = p => { const q = new URL(p, "https://x.test").searchParams; return [q.get("u"), q.get("k"), q.get("s")] };
test("tanda tangan: valid, dan ditolak kalau diubah", () => {
  const p = signMedia("https://cdn.example.com/a.mp4?x=1", "v", "kunci"); const [u, k, s] = parse(p);
  assert.equal(verifyMedia(u, k, s, "kunci"), "https://cdn.example.com/a.mp4?x=1");
  assert.equal(verifyMedia(u, "i", s, "kunci"), "");
  assert.equal(verifyMedia(Buffer.from("https://evil.test").toString("base64url"), k, s, "kunci"), "");
  assert.match(p, /^\/api\/aio\/media\?u=[A-Za-z0-9_-]+&k=v&s=[A-Za-z0-9_-]+$/); /* cocok dengan pxOk di firestore.txt */
});
test("host internal ditolak", () => {
  for (const u of ["http://localhost/a", "http://127.0.0.1/a", "http://10.1.2.3/a", "http://192.168.0.1/a", "http://169.254.169.254/a", "http://[::1]/a", "file:///etc/passwd", "http://a/b", "https://u:p@x.com/a"]) assert.equal(publicHttpUrl(u), null, u);
  assert.ok(publicHttpUrl("https://v16m.tiktokcdn.com/a.mp4"));
});
