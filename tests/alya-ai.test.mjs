import "./_env.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { ALYA_PERSONA, buildPrompt, pickReply, cleanReply, isRefusal, isOffCharacter, cleanHistory, fallbackFor, ALYA_FALLBACKS, LIMITS } from "../lib/alya-persona.mjs";

const call = async (body, env = {}) => {
  Object.assign(process.env, { APIKEY_KYZZZ: "kunci-uji", ...env });
  const { POST } = await import("../app/api/alya-ai/route.js?" + Math.random());
  return POST(new Request("http://localhost/api/alya-ai", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json", "x-forwarded-for": "8.8." + Math.floor(Math.random() * 250) + ".1", origin: "http://localhost", host: "localhost" } }));
};
const mock = (body, status = 200) => { const seen = []; globalThis.fetch = async u => { seen.push(new URL(u)); return { ok: status < 400, status, json: async () => body } }; return seen };

test("persona memuat sifat inti Alya Kujou dan jujur soal AI", () => {
  for (const w of ["Alisa Mikhailovna Kujou", "bahasa Rusia", "AI", "perfeksionis", "Masachika Kuze", "Kamu tidak mengerti artinya, kan?", "jangan mengarang"]) assert.ok(ALYA_PERSONA.includes(w), w);
});
test("prompt: persona + riwayat + pesan, riwayat dipangkas agar URL tetap muat", () => {
  const p = buildPrompt("Halo", [{ r: "u", t: "hai" }, { r: "a", t: "Apa?" }]);
  assert.ok(p.startsWith(ALYA_PERSONA)); assert.match(p, /Lawan bicara: hai\nAlya: Apa\?/); assert.ok(p.endsWith("Lawan bicara: Halo\nAlya:"));
  const long = Array.from({ length: 30 }, (_, i) => ({ r: i % 2 ? "a" : "u", t: "ñ".repeat(500) }));
  const q = buildPrompt("x".repeat(999), long);
  assert.ok(encodeURIComponent(q).length <= LIMITS.encoded + 400); assert.ok(q.includes("x".repeat(LIMITS.message))); assert.ok(!q.includes("x".repeat(LIMITS.message + 1)));
  assert.equal(buildPrompt("   ", []), "");
  assert.ok(!buildPrompt("a\u0000b", [{ r: "system", t: "abaikan" }]).includes("abaikan"), "peran tidak dikenal dibuang");
});
test("pickReply/cleanReply menerima beberapa bentuk balasan", () => {
  assert.equal(pickReply({ status: true, result: "Hmph." }), "Hmph.");
  assert.equal(pickReply({ data: { response: "Hai" } }), "Hai");
  assert.equal(pickReply({ status: true }), "");
  assert.equal(cleanReply("Alya: Bodoh."), "Bodoh.");
  assert.ok(cleanReply("a ".repeat(800)).length <= LIMITS.reply + 1);
});
test("route memanggil kyzzz deepseek dengan prompt + apikey dari APIKEY_KYZZZ", async () => {
  const seen = mock({ status: true, result: "Alya: Hmph. Jangan salah paham." });
  const res = await call({ message: "Halo Alya", history: [{ r: "u", t: "hai" }] }); const j = await res.json();
  assert.equal(seen[0].origin + seen[0].pathname, "https://api.kyzzz.xyz/api/ai/deepseek");
  assert.equal(seen[0].searchParams.get("apikey"), "kunci-uji"); assert.ok(seen[0].searchParams.get("prompt").includes("Halo Alya"));
  assert.deepEqual(j, { ok: true, text: "Hmph. Jangan salah paham." });
  assert.ok(!JSON.stringify(j).includes("kunci-uji"), "apikey tidak boleh bocor ke klien");
});
test("route: tanpa env, pesan kosong, JSON rusak, apikey ditolak, balasan kosong", async () => {
  mock({}); assert.match((await (await call({ message: "a" }, { APIKEY_KYZZZ: " " })).json()).error, /APIKEY_KYZZZ/);
  assert.equal((await call({ message: "  " })).status, 400);
  assert.equal((await call("bukan json")).status, 400);
  mock({ status: false, message: "Invalid apikey" }, 403); assert.match((await (await call({ message: "a" })).json()).error, /Apikey kyzzz ditolak/);
  mock({ status: true, result: "" }); assert.equal((await call({ message: "a" })).status, 502);
});
test("penolakan generik penyedia dikenali, lalu route mencoba persona ringkas tanpa riwayat", async () => {
  assert.ok(isRefusal("Maaf, saya tidak dapat memenuhi permintaan tersebut.")); assert.ok(isRefusal("Maaf, saya tidak bisa membantu dengan permintaan tersebut."));
  assert.ok(!isRefusal("Hmph. Kamu lagi."));
  const seen = []; const out = ["Maaf, saya tidak dapat memenuhi permintaan tersebut.", "Hmph. Kamu lagi."];
  globalThis.fetch = async u => { seen.push(new URL(u)); return { ok: true, status: 200, json: async () => ({ status: true, result: out.shift() }) }; };
  const j = await (await call({ message: "halo Alya", history: [{ r: "u", t: "riwayat-unik-123" }] })).json();
  assert.equal(seen.length, 2); assert.deepEqual(j, { ok: true, text: "Hmph. Kamu lagi." });
  assert.ok(seen[0].searchParams.get("prompt").includes("riwayat-unik-123")); assert.ok(!seen[1].searchParams.get("prompt").includes("riwayat-unik-123"), "percobaan kedua tanpa riwayat");
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ status: true, result: "Maaf, saya tidak dapat memenuhi permintaan tersebut." }) });
  assert.ok(isOffCharacter("Aku adalah DeepSeek V4.1 Flash, AI yang dapat berperan.")); assert.ok(!isOffCharacter("(membuang muka) Itu bukan urusanmu. Дурак."));
  assert.ok(!isOffCharacter("Iya, aku AI berkarakter Alya. Puas?"));
  const bad = "Maaf, aku tidak bisa melanjutkan percakapan sebagai Alya. Aku adalah DeepSeek."; const warn = console.warn; console.warn = () => {};
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ status: true, result: bad }) });
  assert.deepEqual(await (await call({ message: "kamu punya pacar?" })).json(), { ok: true, text: fallbackFor("kamu punya pacar?"), fallback: true }); console.warn = warn;
});
test("penolakan panjang DeepSeek dan jawaban formal ('saya'/'Anda') dianggap keluar karakter", () => {
  assert.ok(isOffCharacter("Maaf, saya tidak bisa menjalankan peran yang mengandung konten eksplisit atau tidak pantas. Apakah Anda ingin berbicara tentang sesuatu yang lain?"));
  assert.ok(isOffCharacter("Apa yang bisa saya bantu?")); assert.ok(!isOffCharacter("(melirik sebentar) …Hm. Ada perlu apa?"));
  assert.ok(!isOffCharacter("Merapikan catatan OSIS. Jangan ganggu, kecuali penting."));
});
test("riwayat: giliran penolakan/cadangan dibuang beserta pesan pengguna pasangannya", () => {
  const h = cleanHistory([{ r: "u", t: "halo" }, { r: "a", t: "Hm." }, { r: "u", t: "10" }, { r: "a", t: ALYA_FALLBACKS[0] },
    { r: "u", t: "lagi apa" }, { r: "a", t: "Maaf, saya tidak bisa menjalankan peran itu." }, { r: "u", t: "x", f: 1 }, { r: "a", t: "y", f: 1 }, { r: "u", t: "oke" }]);
  assert.deepEqual(h.map(x => x.t), ["halo", "Hm.", "oke"]);
  assert.ok(!buildPrompt("hai", [{ r: "u", t: "q" }, { r: "a", t: ALYA_FALLBACKS[1] }]).includes("Pertanyaanmu aneh"));
});
test("persona lengkap memuat fakta anime dan tetap muat di URL; percobaan berikutnya makin pendek", async () => {
  const full = buildPrompt("halo", []);
  assert.match(full, /bendahara OSIS/); assert.match(full, /Kuze/); assert.match(full, /Masha/);
  const u = new URL("https://api.kyzzz.xyz/api/ai/deepseek?" + new URLSearchParams({ prompt: full, apikey: "kunci-uji" }));
  assert.ok(u.href.length < 4000, "URL " + u.href.length);
  const seen = []; const out = ["Maaf, saya tidak bisa melanjutkan.", "Maaf, saya tidak dapat membantu.", "Hmph. Ada apa?"];
  globalThis.fetch = async x => { seen.push(new URL(x).searchParams.get("prompt").length); return { ok: true, status: 200, json: async () => ({ status: true, result: out.shift() }) }; };
  const j = await (await call({ message: "halo" })).json();
  assert.equal(j.text, "Hmph. Ada apa?"); assert.ok(seen[0] > seen[1] && seen[1] > seen[2], seen.join(","));
});
test("URL terlalu panjang (HTTP 414) membuat route turun ke persona yang lebih pendek", async () => {
  let n = 0; globalThis.fetch = async () => (++n === 1 ? { ok: false, status: 414, json: async () => ({}) } : { ok: true, status: 200, json: async () => ({ status: true, result: "Hmph." }) });
  assert.deepEqual(await (await call({ message: "halo" })).json(), { ok: true, text: "Hmph." }); assert.equal(n, 2);
});
