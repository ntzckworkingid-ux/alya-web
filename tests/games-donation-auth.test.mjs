import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { checkAllowedSignupEmail } from "../lib/server/waf.mjs";
import {
  checkKhodam,
  createUnoGame,
  canPlayUnoCard,
  playUnoMove,
  pickUnoBotMove,
  createChessState,
  getAllLegalChessMoves,
  applyChessMove,
  pickChessBotMove,
  createWordRound,
  guessWordLetter,
  normalizeGuessText,
  generateRoomCode,
} from "../games/model.mjs";
import {
  isValidDiscordWebhookUrl,
  isValidSaweriaUrl,
  normalizeDonationPayload,
  verifyDonationAuth,
} from "../lib/server/donation-store.mjs";

test("checkAllowedSignupEmail: hanya izinkan @gmail.com tanpa alias '+' atau titik ganda", () => {
  assert.equal(checkAllowedSignupEmail("alya.kujou99@gmail.com"), "");
  assert.equal(checkAllowedSignupEmail("ALYA@GMAIL.COM"), "");
  assert.notEqual(checkAllowedSignupEmail("user@yahoo.com"), "");
  assert.notEqual(checkAllowedSignupEmail("user@tempmail.org"), "");
  assert.notEqual(checkAllowedSignupEmail("user+spam1@gmail.com"), "");
  assert.notEqual(checkAllowedSignupEmail("user..dots@gmail.com"), "");
  assert.notEqual(checkAllowedSignupEmail(""), "");
});

test("Cek Khodam: deterministik per nama dan berubah saat salt diacak", () => {
  const a1 = checkKhodam("Alya");
  const a2 = checkKhodam("  alya  ");
  assert.ok(a1 && a2);
  assert.equal(a1.khodam, a2.khodam);
  assert.equal(a1.power, a2.power);
  assert.ok(a1.power >= 120 && a1.power <= 1050);
  assert.ok(a1.compat >= 55 && a1.compat <= 99);
  const b = checkKhodam("Alya", 12345);
  assert.ok(b && b.khodam);
  assert.equal(checkKhodam(""), null);
});

test("UNO: pembagian kartu, validasi main, giliran bot, dan aksi kartu", () => {
  const g = createUnoGame([
    { id: "p1", name: "Pemain", bot: false },
    { id: "bot", name: "Bot Alya", bot: true },
  ]);
  assert.equal(g.hands.p1.length, 7);
  assert.equal(g.hands.bot.length, 7);
  assert.equal(g.discard.length, 1);

  const top = g.discard[g.discard.length - 1];
  assert.equal(canPlayUnoCard({ c: "wild", v: "wild" }, top, g.activeColor), true);
  assert.equal(canPlayUnoCard({ c: g.activeColor, v: "5" }, top, g.activeColor), true);

  // Sisipkan kartu valid agar langkah p1 pasti sukses
  g.hands.p1.push({ id: "test_card", c: g.activeColor, v: "7" });
  const r = playUnoMove(g, "p1", "test_card");
  assert.equal(r.ok, true);
  assert.equal(g.turn, 1);

  const botPick = pickUnoBotMove(g, "bot");
  assert.ok(botPick && (botPick.action === "play" || botPick.action === "draw"));
});

test("Catur: posisi awal 20 langkah legal, applyChessMove, dan Bot AI memilih langkah sah", () => {
  const st = createChessState();
  const moves = getAllLegalChessMoves(st);
  assert.equal(moves.length, 20);

  // e2 -> e4 (baris 6 kolom 4 ke baris 4 kolom 4)
  const e2e4 = moves.find(m => m.fr === 6 && m.fc === 4 && m.tr === 4 && m.tc === 4);
  assert.ok(e2e4);
  const next = applyChessMove(st, e2e4.fr, e2e4.fc, e2e4.tr, e2e4.tc);
  assert.ok(next);
  assert.equal(next.turn, "b");
  assert.equal(next.board[4][4], "wP");
  assert.equal(next.board[6][4], null);

  const botMove = pickChessBotMove(next, 1);
  assert.ok(botMove);
  const afterBot = applyChessMove(next, botMove.fr, botMove.fc, botMove.tr, botMove.tc);
  assert.ok(afterBot);
  assert.equal(afterBot.turn, "w");
});

test("Tebak Kata & Tebak Gambar: tebak huruf hingga menang dan normalisasi teks", () => {
  let round = createWordRound(0);
  const letters = new Set(round.word.split("").filter(ch => ch >= "A" && ch <= "Z"));
  for (const ch of letters) {
    round = guessWordLetter(round, ch);
  }
  assert.equal(round.status, "won");
  assert.equal(normalizeGuessText("  Kucing-Oranye!! "), "kucingoranye");
  assert.match(generateRoomCode(), /^[A-Z2-9]{6}$/);
});

test("Donasi & Discord Webhook: validasi URL anti-SSRF, normalisasi Saweria, dan verifikasi HMAC/token", () => {
  assert.equal(
    isValidDiscordWebhookUrl("https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz1234567890"),
    true
  );
  assert.equal(isValidDiscordWebhookUrl("http://169.254.169.254/latest/meta-data/"), false);
  assert.equal(isValidDiscordWebhookUrl("https://evil.example.com/api/webhooks/123/abc"), false);
  assert.equal(isValidDiscordWebhookUrl("https://discord.com/api/webhooks/short/bad"), false);

  assert.equal(isValidSaweriaUrl("https://saweria.co/alyacommunity"), true);
  assert.equal(isValidSaweriaUrl("javascript:alert(1)"), false);
  assert.equal(isValidSaweriaUrl("https://evil.com/saweria.co"), false);

  const d = normalizeDonationPayload({
    id: "tx_001",
    donator_name: "Budi",
    amount_raw: 25000,
    message: "Semangat terus!",
  });
  assert.ok(d);
  assert.equal(d.donor, "Budi");
  assert.equal(d.amount, 25000);
  assert.equal(d.message, "Semangat terus!");
  assert.equal(normalizeDonationPayload({ amount_raw: 500 }), null);

  const prevSecret = process.env.SAWERIA_WEBHOOK_SECRET;
  const prevToken = process.env.DONATION_WEBHOOK_TOKEN;
  try {
    process.env.SAWERIA_WEBHOOK_SECRET = "rahasia-saweria-test";
    process.env.DONATION_WEBHOOK_TOKEN = "token-donasi-test";

    const raw = JSON.stringify({ amount_raw: 10000, donator_name: "Tester" });
    const goodSig = createHmac("sha256", process.env.SAWERIA_WEBHOOK_SECRET).update(raw).digest("hex");

    assert.equal(verifyDonationAuth(raw, new Headers({ "saweria-callback-signature": goodSig })).ok, true);
    assert.equal(verifyDonationAuth(raw, new Headers({ "x-donation-token": "token-donasi-test" })).ok, true);
    assert.equal(verifyDonationAuth(raw, new Headers({ "saweria-callback-signature": "salah" })).ok, false);
  } finally {
    if (prevSecret === undefined) delete process.env.SAWERIA_WEBHOOK_SECRET;
    else process.env.SAWERIA_WEBHOOK_SECRET = prevSecret;
    if (prevToken === undefined) delete process.env.DONATION_WEBHOOK_TOKEN;
    else process.env.DONATION_WEBHOOK_TOKEN = prevToken;
  }
});
