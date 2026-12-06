import "./_env.mjs";
import test from "node:test";
import assert from "node:assert/strict";

const call = async (qs, env = {}) => {
  Object.assign(process.env, { APIKEY_KYZZZ: "kunci-uji", ...env });
  const { GET } = await import("../app/api/amfind/route.js?" + Math.random());
  return GET(new Request("http://localhost/api/amfind?" + qs, { headers: { "x-forwarded-for": "9.9." + Math.floor(Math.random() * 250) + ".1", origin: "http://localhost", host: "localhost" } }));
};
const mock = (body, status = 200) => { const seen = []; globalThis.fetch = async u => { seen.push(new URL(u)); return { ok: status < 400, status, json: async () => body } }; return seen };

test("route amfind memanggil kyzzz /api/tools/amfind dengan url + apikey dari APIKEY_KYZZZ", async () => {
  const seen = mock({ status: true, result: { author: "prstdap", presets: [{ title: "Preset 1", url: "https://alightcreative.com/am/share/u/1", size: "5MB", by: "dapss.cc" }] } });
  const res = await call("url=" + encodeURIComponent("https://vt.tiktok.com/ZSbHnpaX6/"));
  const j = await res.json();
  assert.equal(seen[0].origin + seen[0].pathname, "https://api.kyzzz.xyz/api/tools/amfind");
  assert.equal(seen[0].searchParams.get("url"), "https://vt.tiktok.com/ZSbHnpaX6/"); assert.equal(seen[0].searchParams.get("apikey"), "kunci-uji");
  assert.equal(j.ok, true); assert.equal(j.type, "am"); assert.equal(j.items[0].link, "https://alightcreative.com/am/share/u/1");
  assert.ok(!JSON.stringify(j).includes("kunci-uji"), "apikey tidak boleh bocor ke klien");
});
test("route amfind: tanpa APIKEY_KYZZZ, apikey ditolak, hasil kosong -> pesan jelas", async () => {
  mock({}); let j = await (await call("q=x", { APIKEY_KYZZZ: " " })).json(); assert.match(j.error, /APIKEY_KYZZZ/);
  mock({ status: false, message: "Invalid apikey" }, 403); j = await (await call("q=halo")).json(); assert.match(j.error, /Apikey kyzzz ditolak/);
  mock({ status: true, result: {} }); const r = await call("url=" + encodeURIComponent("https://vt.tiktok.com/x/")); assert.equal(r.status, 404);
});
test("route amfind: JSON mentah hanya muncul bila AMFIND_DEBUG=1", async () => {
  mock({ status: true, result: { a: 1 } });
  let j = await (await call("q=halo&raw=1", { AMFIND_DEBUG: "0" })).json(); assert.equal(j.raw, undefined);
  j = await (await call("q=halo&raw=1", { AMFIND_DEBUG: "1" })).json(); assert.deepEqual(j.raw, { status: true, result: { a: 1 } });
});
