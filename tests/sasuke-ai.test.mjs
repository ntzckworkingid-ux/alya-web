import "./_env.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { SASUKE_PERSONA, SASUKE_PERSONA_CORE, SASUKE_PERSONA_LITE, buildPrompt, cleanReply, isOffCharacter, fallbackFor, SASUKE_FALLBACKS } from "../lib/sasuke-persona.mjs";
import { urlLen, LIMITS } from "../lib/alya-persona.mjs";

const call = async (body) => {
  Object.assign(process.env, { APIKEY_KYZZZ: "kunci-uji" });
  const { POST } = await import("../app/api/sasuke-ai/route.js?" + Math.random());
  return POST(new Request("http://localhost/api/sasuke-ai", { method: "POST", body: JSON.stringify(body),
    headers: { "content-type": "application/json", "x-forwarded-for": "8.8." + Math.floor(Math.random() * 250) + ".1", origin: "http://localhost", host: "localhost" } }));
};
const mock = (body, status = 200) => { const seen = []; globalThis.fetch = async u => { seen.push(new URL(u)); return { ok: status < 400, status, json: async () => body }; }; return seen; };

test("persona memuat sifat inti dan seluruh keluarga Sasuke", () => {
  for (const w of ["Sasuke Uchiha", "Hn.", "Fugaku", "Mikoto", "Itachi", "Sakura Haruno", "Sarada", "Naruto Uzumaki", "Kakashi", "Orochimaru", "jangan mengarang", "AI berkarakter Sasuke"]) assert.ok(SASUKE_PERSONA.includes(w), w);
});
test("prompt memakai label Sasuke, persona muat di URL, riwayat dipangkas", () => {
  const p = buildPrompt("Halo", [{ r: "u", t: "hai" }, { r: "a", t: "Hn." }]);
  assert.ok(p.startsWith(SASUKE_PERSONA)); assert.match(p, /Lawan bicara: hai\nSasuke: Hn\./); assert.ok(p.endsWith("Lawan bicara: Halo\nSasuke:"));
  assert.ok(urlLen(SASUKE_PERSONA) < 3800, "persona lengkap " + urlLen(SASUKE_PERSONA));
  const long = Array.from({ length: 30 }, (_, i) => ({ r: i % 2 ? "a" : "u", t: "ñ".repeat(500) }));
  assert.ok(urlLen(buildPrompt("x", long)) <= LIMITS.encoded + 400);
  assert.ok(urlLen(SASUKE_PERSONA_CORE) < urlLen(SASUKE_PERSONA) && urlLen(SASUKE_PERSONA_LITE) < urlLen(SASUKE_PERSONA_CORE));
});
test("cleanReply buang awalan Sasuke:, penolakan dan 'saya/Anda' dianggap keluar karakter", () => {
  assert.equal(cleanReply("Sasuke: Hn. Bodoh."), "Hn. Bodoh.");
  assert.ok(isOffCharacter("Maaf, saya tidak dapat memerankan karakter ini.")); assert.ok(!isOffCharacter("Hn. Itachi kakakku."));
  assert.ok(SASUKE_FALLBACKS.includes(fallbackFor("halo")));
});
test("route memanggil kyzzz dengan persona Sasuke dan tidak membocorkan apikey", async () => {
  const seen = mock({ status: true, result: "Sasuke: Hn. Kau lagi." });
  const j = await (await call({ message: "Siapa kakakmu?", history: [] })).json();
  assert.deepEqual(j, { ok: true, text: "Hn. Kau lagi." });
  assert.equal(seen[0].searchParams.get("apikey"), "kunci-uji"); assert.ok(seen[0].searchParams.get("prompt").includes("Itachi"));
  assert.ok(!JSON.stringify(j).includes("kunci-uji"));
});
test("route: pesan kosong 400, penolakan tiga kali jadi balasan cadangan Sasuke", async () => {
  assert.equal((await call({ message: "  " })).status, 400);
  mock({ status: true, result: "Maaf, saya tidak dapat memenuhi permintaan tersebut." }); const warn = console.warn; console.warn = () => {};
  const j = await (await call({ message: "halo" })).json(); console.warn = warn;
  assert.equal(j.fallback, true); assert.ok(SASUKE_FALLBACKS.includes(j.text));
});
