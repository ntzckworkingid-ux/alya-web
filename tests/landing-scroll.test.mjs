import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const js = readFileSync(new URL("../login-preview/login-preview.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../login-preview/login-preview.css", import.meta.url), "utf8");
const nm = readFileSync(new URL("../app/no-motion.css", import.meta.url), "utf8");

test("setiap elemen lp-rv punya arah data-rv yang dikenal", () => {
  const tags = js.match(/<(?:div|h1|h2|p) className="[^"]*lp-rv[^>]*>/g) || [];
  assert.ok(tags.length >= 10);
  for (const t of tags) assert.match(t, /data-rv="[ulrz]"/, t);
});

test("aturan sembunyi hanya aktif lewat .lp-anim (tanpa JS konten tetap tampil)", () => {
  assert.match(css, /\.lp-anim \.lp-rv:not\(\.in\)/);
  assert.doesNotMatch(css, /(^|\n)\.lp-rv\s*\{[^}]*opacity:0/);
});

test("animasi dimatikan saat prefers-reduced-motion", () => {
  assert.match(js, /prefers-reduced-motion: reduce/);
});

test("no-motion.css mengecualikan halaman depan", () => {
  assert.ok((nm.match(/:not\(\.lp-page\):not\(\.lp-page \*\)/g) || []).length >= 3);
});

test("tiga kursor dan loop berhenti saat halaman tersembunyi", () => {
  assert.match(js, /const CUR = \[\["Alya"[^\]]*\], \["Sasuke"[^\]]*\], \["Founder"/);
  assert.match(js, /r\.hidden \|\| document\.hidden/);
});

test("tema manga: tanpa bintang/kilau/orb di halaman depan", () => {
  assert.doesNotMatch(js, /Star|lp-star|lp-orb|lp-deco/);
  assert.doesNotMatch(css, /lp-star|lp-orb|lp-deco|lp-tw/);
  assert.doesNotMatch(js, /M20 0c1\.6/);
});

test("kursor tenggelam di dasar halaman dan jatuh dari atas saat scroll naik", () => {
  assert.match(js, /sunk/);
  assert.match(js, /c\.fall = true/);
  assert.match(css, /\.lp-cur\.off\{[^}]*opacity:0/);
  assert.match(css, /\.lp-cur\.fall\{/);
});
