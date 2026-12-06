import test from "node:test";
import assert from "node:assert/strict";

process.env.CHALLENGE_SECRET = "x".repeat(48);
process.env.TURNSTILE_SECRET_KEY = "ts-secret";
const { issueTicket, checkTicket, verifyTurnstile } = await import("../lib/challenge.mjs");
const { safeEqual, limiter, guard, appCheckRequired } = await import("../lib/server/guard.mjs");

test("tiket valid untuk IP yang sama sebelum kedaluwarsa", () => {
  const t = issueTicket("1.2.3.4", 1000);
  assert.equal(checkTicket(t, "1.2.3.4", 1500), true);
});
test("tiket ditolak: IP beda, kedaluwarsa, atau diubah", () => {
  const t = issueTicket("1.2.3.4", 1000);
  assert.equal(checkTicket(t, "9.9.9.9", 1500), false);
  assert.equal(checkTicket(t, "1.2.3.4", 1000 + 121_000), false);
  assert.equal(checkTicket(t.slice(0, -2) + "xx", "1.2.3.4", 1500), false);
  assert.equal(checkTicket("", "1.2.3.4"), false);
  assert.equal(checkTicket("a.b", "1.2.3.4"), false);
});
test("verifyTurnstile memanggil siteverify dengan secret dan IP", async () => {
  let sent;
  const ok = await verifyTurnstile("t".repeat(20), "1.2.3.4", async (url, o) => { sent = { url, body: o.body.toString() }; return { json: async () => ({ success: true }) } });
  assert.equal(ok, true);
  assert.match(sent.url, /challenges\.cloudflare\.com\/turnstile\/v0\/siteverify/);
  assert.match(sent.body, /secret=ts-secret/); assert.match(sent.body, /remoteip=1\.2\.3\.4/);
  assert.equal(await verifyTurnstile("t".repeat(20), "1.2.3.4", async () => ({ json: async () => ({ success: false }) })), false);
  assert.equal(await verifyTurnstile("pendek", "1.2.3.4", async () => { throw new Error("tidak boleh dipanggil") }), false);
});
test("safeEqual dan limiter", () => {
  assert.equal(safeEqual("abc", "abc"), true); assert.equal(safeEqual("abc", "abd"), false); assert.equal(safeEqual("a", "abc"), false);
  const l = limiter(2, 1000); assert.equal(l("k"), false); assert.equal(l("k"), false); assert.equal(l("k"), true); assert.equal(l("lain"), false);
});
test("guard menolak lintas situs dan Origin asing", async () => {
  const mk = h => new Request("https://situs.test/api/x", { headers: h });
  assert.equal((await guard(mk({ "sec-fetch-site": "cross-site" }))).status, 403);
  assert.equal((await guard(mk({ origin: "https://jahat.test", host: "situs.test" }))).status, 403);
  assert.equal(await guard(mk({ origin: "https://situs.test", host: "situs.test" })), null);
});
test("App Check wajib hanya jika ENFORCE=1 dan site key terisi", () => {
  delete process.env.APPCHECK_ENFORCE_API; delete process.env.NEXT_PUBLIC_APPCHECK_SITE_KEY;
  assert.equal(appCheckRequired(), false);
  process.env.APPCHECK_ENFORCE_API = "1"; assert.equal(appCheckRequired(), false);
  process.env.NEXT_PUBLIC_APPCHECK_SITE_KEY = "key"; assert.equal(appCheckRequired(), true);
});
