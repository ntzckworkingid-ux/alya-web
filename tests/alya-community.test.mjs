import "./_env.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { PAGES, PAGE_INDEX, AI_TAGS, matchPages, communityPersonas, hasAlyaTag, stripAlyaTag } from "../lib/alya-community.mjs";
import { buildPrompt, LIMITS, urlLen } from "../lib/alya-persona.mjs";

const call = async body => {
  Object.assign(process.env, { APIKEY_KYZZZ: "kunci-uji" });
  const { POST } = await import("../app/api/alya-ai/route.js?" + Math.random());
  return POST(new Request("http://localhost/api/alya-ai", { method: "POST", body: JSON.stringify(body),
    headers: { "content-type": "application/json", "x-forwarded-for": "9.9." + Math.floor(Math.random() * 250) + ".1", origin: "http://localhost", host: "localhost" } }));
};
const mock = body => { const seen = []; globalThis.fetch = async u => { seen.push(new URL(u)); return { ok: true, status: 200, json: async () => body } }; return seen };

test("tag: @alya, @alya ai, @alyaai, @alya-ai dikenali; email dan kata lain tidak", () => {
  for (const t of ["@alya halo", "halo @Alya", "@alya ai apa kabar", "tolong @alyaai", "@alya-ai?", "hei @ALYA, bantu", "@alya"]) assert.ok(hasAlyaTag(t), t);
  for (const t of ["halo alya", "budi@alya.com", "@alyana halo", "@alyas", "@@alya", "alya@", ""]) assert.ok(!hasAlyaTag(t), t);
  assert.ok(!hasAlyaTag("@alya halo", false), "@alya polos dimatikan kalau ada anggota bernama alya");
  assert.ok(hasAlyaTag("@alya ai halo", false));
});
test("stripAlyaTag membuang tag dan merapikan spasi", () => {
  assert.equal(stripAlyaTag("@alya ai gimana cara beli border?"), "gimana cara beli border?");
  assert.equal(stripAlyaTag("halo @alya, siapa kamu"), "halo, siapa kamu");
  assert.equal(stripAlyaTag("@alya"), "");
  assert.equal(stripAlyaTag("@alya halo", false), "@alya halo");
});
test("Alya mengenal semua halaman: nama menu ada di indeks, tiap halaman punya info dan kata kunci", () => {
  for (const n of ["Beranda", "Stream", "Dracin", "Musik", "Komik", "Chat", "Status", "Komunitas", "Timeline", "Voice", "Profil", "Info & Update", "Leaderboard dan Level", "Fragment, Shop, dan Gacha", "Role dan Founder"]) assert.ok(PAGE_INDEX.includes(n), n);
  for (const p of PAGES) { assert.ok(p.info.length > 30 && p.kw.length, p.id); assert.ok(!p.info.includes('"'), p.id + " tanpa tanda kutip ganda"); }
  assert.ok(AI_TAGS.includes("alya"));
});
test("matchPages memilih rincian sesuai kata kunci pesan (maks. 3)", () => {
  assert.equal(matchPages("gimana cara nonton anime?")[0].id, "stream");
  assert.equal(matchPages("mau baca webtoon")[0].id, "komik");
  assert.equal(matchPages("cara pakai .dl?")[0].id, "chat");
  assert.equal(matchPages("beli border pakai fragment di shop")[0].id !== undefined, true);
  assert.ok(matchPages("anime komik dracin musik voice profil chat").length <= 3);
  assert.deepEqual(matchPages("halo apa kabar"), []);
});
test("persona komunitas membawa indeks halaman, rincian relevan, dan nama lawan bicara; prompt muat di URL", () => {
  const [full, mid, lite] = communityPersonas("cara beli border di shop pakai fragment gimana? juga anime komik dracin", "Budi <b>");
  for (const x of [full, mid, lite]) assert.ok(x.includes(PAGE_INDEX));
  assert.ok(full.includes("REFERENSI") && full.includes("Fragment"));
  assert.ok(full.indexOf("Dilarang mengaku sibuk") < full.indexOf("REFERENSI"), "aturan nyambung di depan, referensi di belakang");
  assert.ok(full.includes("Lawan bicaramu sekarang bernama Budi b."), "nama disaring dari simbol");
  const hist = Array.from({ length: 8 }, (_, i) => ({ r: i % 2 ? "a" : "u", t: "ñ".repeat(250) }));
  for (const [i, x] of [full, mid, lite].entries()) { const p = buildPrompt("x".repeat(300), i ? [] : hist, x); assert.ok(p, "persona " + i + " terlalu panjang"); assert.ok(urlLen(p) <= LIMITS.encoded + 400); }
  assert.ok(full.includes("jangan mengarang"), "larangan mengarang fitur");
});
test("route mode community: prompt memuat pengetahuan halaman, apikey tidak bocor; mode biasa tidak berubah", async () => {
  let seen = mock({ status: true, result: "Buka tab Stream, lalu pilih judulnya. Gampang, kan." });
  let j = await (await call({ message: "cara nonton anime di mana?", mode: "community", from: "Rani" })).json();
  assert.equal(j.ok, true);
  const prompt = seen[0].searchParams.get("prompt");
  assert.ok(prompt.includes(PAGE_INDEX) && prompt.includes("Stream: nonton anime") && prompt.includes("Rani") && prompt.includes("ber-role AI"));
  seen = mock({ status: true, result: "Maaf, saya tidak bisa membantu" });
  const fj = await (await call({ message: "Ap saja?", mode: "community" })).json();
  assert.equal(fj.fallback, true); assert.ok(!/sibuk/.test(fj.text), "cadangan komunitas tidak mengaku sibuk");
  assert.ok(!JSON.stringify(j).includes("kunci-uji"));
  seen = mock({ status: true, result: "Hm." });
  await call({ message: "halo" });
  assert.ok(!seen[0].searchParams.get("prompt").includes(PAGE_INDEX), "mode Stream tetap tanpa panduan halaman");
});
