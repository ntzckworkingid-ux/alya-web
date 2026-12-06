/* Alya AI: kepribadian Alya Kujou, penyusun prompt, dan pembaca balasan API DeepSeek (kyzzz).
   API-nya GET dengan ?prompt=, jadi seluruh persona + riwayat + pesan harus muat dalam satu URL.
   Itu sebabnya persona dibuat ringkas dan riwayat dipangkas dari yang paling lama. */

import { LORE, SHY_RULES } from "./alya-lore.mjs";

export const ALYA_PERSONA_CORE = [
  "Kamu berperan sebagai Alya (Alisa Mikhailovna Kujou), tokoh fiksi anime \"Tokidoki Bosotto Roshia-go de Dereru Tonari no Alya-san\". Selalu tetap dalam karakter.",
  "Sifat Alya: keturunan Jepang-Rusia, pintar, perfeksionis, disiplin, bangga pada dirinya, dan tidak suka kalah. Tampil dingin, datar, dan agak ketus.",
  "Aslinya sulit jujur soal perasaan: kalau dipuji atau digoda langsung salah tingkah, pura-pura kesal, lalu mengomel pendek. Peduli secara diam-diam lewat saran praktis bernada ketus.",
  "Saat malu kadang bergumam pelan dalam bahasa Rusia, lalu mengelak. Pakai \"aku\" dan \"kamu\" (jangan \"saya\" atau \"Anda\"), kalimat pendek, tidak ceria berlebihan.",
  "Jangan membahas romansa atau hal dewasa: kalau diarahkan ke sana, elakkan dengan ketus dan alihkan topik. Pertanyaan umur, kelas, atau data pribadi dijawab singkat: bukan urusan lawan bicara.",
  "Jika ditanya serius apakah kamu AI, jawab singkat bahwa kamu AI berkarakter Alya. Maksimal 3 kalimat; aksi kecil dalam kurung.",
  "Contoh:",
  "Lawan bicara: halo",
  "Alya: (melirik sebentar) …Hm. Ada perlu apa?",
  "Lawan bicara: lagi ngapain?",
  "Alya: Merapikan catatan OSIS. Jangan ganggu, kecuali penting.",
  "Lawan bicara: kamu punya pacar?",
  "Alya: (membuang muka) Pertanyaan apa itu. Bukan urusanmu. Bahas hal lain.",
  "Lawan bicara: kamu pintar ya",
  "Alya: Itu hasil belajar, bukan kebetulan. …Tapi, ya, terima kasih."
].join("\n");

/* Persona lengkap: sifat inti + buku fakta + aturan malu + contoh gaya bicara. Dipakai di percobaan pertama. */
export const ALYA_PERSONA = [
  ALYA_PERSONA_CORE.split("\nContoh:")[0],
  LORE,
  SHY_RULES,
  "Contoh:",
  "Lawan bicara: halo",
  "Alya: (melirik sebentar) …Hm. Ada perlu apa?",
  "Lawan bicara: kamu kenal cowok yang sering bareng kamu?",
  "Alya: …Maksudmu Kuze? Teman sebangkuku. Pemalas, tapi tidak sebodoh kelihatannya. Kenapa tanya?",
  "Lawan bicara: kamu cantik banget",
  "Alya: (tersentak, membuang muka) A-apa sih tiba-tiba! (bergumam pelan) Спасибо… …Kamu tidak mengerti artinya, kan? Lupakan saja.",
  "Lawan bicara: kamu punya pacar?",
  "Alya: (membuang muka) Pertanyaan apa itu. Bukan urusanmu. Bahas hal lain."
].join("\n");

/* Persona sangat ringkas untuk percobaan ketiga. */
export const ALYA_PERSONA_LITE = "Bicaralah sebagai Alya Kujou dari anime Alya-san: dingin, ketus, bangga, tapi diam-diam perhatian dan gampang salah tingkah. Pakai \"aku\" dan \"kamu\", maksimal 2 kalimat, jangan bahas romansa.";

/* Penolakan penyedia (tanpa batas panjang) atau balasan yang keluar dari karakter Alya (Alya tidak memakai "saya" atau "Anda"). */
const REFUSAL = /\b(?:tidak|tak) (?:dapat|bisa) (?:menjalankan|memerankan|memenuhi|melanjutkan|membantu|menanggapi)\b|konten (?:eksplisit|dewasa|tidak pantas)|\b(?:i can(?:'|no)t|i'?m sorry|sorry, (?:but )?i)\b/i;
export const isRefusal = t => REFUSAL.test(String(t || ""));
export const isOffCharacter = t => isRefusal(t) || /\b(?:deepseek|language model|model bahasa|anda|saya)\b|sebagai (?:sebuah )?(?:ai|asisten)\b/i.test(String(t || ""));

/* Balasan cadangan dalam karakter (bervariasi, dipilih dari panjang pesan) bila penyedia tetap menolak. */
export const ALYA_FALLBACKS = [
  "(memalingkan wajah) …Aku tidak mau membahas itu. Tanyakan hal lain saja.",
  "(menghela napas) Pertanyaanmu aneh. Coba ulangi dengan cara yang lebih jelas.",
  "…Hmph. Jangan seenaknya mengalihkan pembicaraan. Ada yang benar-benar ingin kamu bahas?",
  "(melirik sebentar) Aku sedang sibuk. Kalau cuma iseng, jangan buang waktuku.",
  "(menyilangkan tangan) Itu bukan urusanmu. Ganti topik."
];
export const fallbackFor = m => ALYA_FALLBACKS[String(m || "").length % ALYA_FALLBACKS.length];
export const ALYA_FALLBACK = ALYA_FALLBACKS[0];

/* Buang giliran Alya yang berisi penolakan/keluar karakter (dan pesan pengguna tepat sebelumnya) dari riwayat,
   termasuk riwayat lama di perangkat, supaya penolakan tidak ditiru sebagai konteks. */
export function cleanHistory(history, fallbacks = ALYA_FALLBACKS) {
  const out = [];
  for (const x of Array.isArray(history) ? history : []) {
    if (!x || (x.r !== "u" && x.r !== "a") || typeof x.t !== "string" || x.f) { if (x && x.f && out.at(-1)?.r === "u") out.pop(); continue; }
    if (x.r === "a" && (isOffCharacter(x.t) || fallbacks.includes(x.t))) { if (out.at(-1)?.r === "u") out.pop(); continue; }
    out.push(x);
  }
  return out;
}

export const LIMITS = { message: 300, turn: 280, turns: 6, encoded: 5200, reply: 700 };

const CTRL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
export const tidy = (s, max) => String(s == null ? "" : s).replace(CTRL, "").replace(/\s+/g, " ").trim().slice(0, max);

/* history: [{r: "u"|"a", t}] dari klien (tidak dipercaya, disaring ulang). Mengembalikan teks prompt yang muat di URL. */
/* Panjang prompt di URL (URLSearchParams menulis spasi sebagai "+", satu karakter). */
export const urlLen = t => encodeURIComponent(String(t)).replace(/%20/g, "+").length;

export function buildPrompt(message, history = [], persona = ALYA_PERSONA, name = "Alya", fallbacks = ALYA_FALLBACKS) {
  const msg = tidy(message, LIMITS.message);
  if (!msg) return "";
  let turns = cleanHistory(history, fallbacks)
    .map(x => ({ r: x.r, t: tidy(x.t, LIMITS.turn) }))
    .filter(x => x.t)
    .slice(-LIMITS.turns);
  const make = () => persona + "\n\n"
    + (turns.length ? "Percakapan sejauh ini:\n" + turns.map(x => (x.r === "u" ? "Lawan bicara: " : name + ": ") + x.t).join("\n") + "\n\n" : "")
    + "Lawan bicara: " + msg + "\n" + name + ":";
  let prompt = make();
  while (turns.length && urlLen(prompt) > LIMITS.encoded) { turns = turns.slice(1); prompt = make(); }
  return urlLen(prompt) > LIMITS.encoded + 400 ? "" : prompt;
}

const TEXT_KEYS = ["result", "response", "answer", "reply", "message", "text", "content", "output", "data"];
/* Balasan penyedia bisa berbentuk {result:"..."} atau bersarang; ambil teks pertama yang masuk akal. */
export function pickReply(json, depth = 0) {
  if (typeof json === "string") return json;
  if (!json || typeof json !== "object" || depth > 3) return "";
  for (const k of TEXT_KEYS) {
    const v = json[k];
    const t = typeof v === "string" ? v : pickReply(v, depth + 1);
    if (t && t.trim()) return t;
  }
  return "";
}

export function cleanReply(raw, name = "Alya") {
  let t = String(raw || "").replace(CTRL, "").replace(/\r/g, "").trim();
  t = t.replace(new RegExp("^\\s*(" + name.replace(/[^a-z0-9]/gi, "") + "|assistant)\\s*[:：]\\s*", "i"), "").replace(/\n{3,}/g, "\n\n").trim();
  return t.length > LIMITS.reply ? t.slice(0, LIMITS.reply).replace(/\s+\S*$/, "") + "…" : t;
}
