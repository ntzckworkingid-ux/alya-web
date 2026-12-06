/* Alya AI di chat grup Alya Community.
   - Tag: @alya, @alya ai, @alyaai, @alya-ai (di chat grup).
   - Alya "kenal" semua halaman Alya Community lewat PAGES di bawah. URL API-nya terbatas, jadi yang dikirim ke AI hanya:
     indeks ringkas semua halaman (selalu) + rincian halaman yang cocok dengan kata kunci di pesan (maks. 3).
   - Ingin Alya tahu halaman/fitur baru? Tambah satu entri di PAGES (info: satu-dua kalimat pendek, tanpa tanda kutip ganda). */

import { ALYA_PERSONA_CORE, ALYA_PERSONA_LITE, tidy } from "./alya-persona.mjs";
import { LORE, SHY_RULES } from "./alya-lore.mjs";

export const AI_NAME = "Alya";
export const AI_ID = "alya-ai";
export const AI_ROLE = "ai";
export const AI_TAGS = ["alya ai", "alya-ai", "alyaai", "alya"];

/* id, nama menu, kata kunci pemicu rincian, info (fakta yang boleh dipakai Alya) */
export const PAGES = [
  { id: "home", name: "Beranda", kw: ["beranda", "home", "ringkasan", "jelajahi"],
    info: "Beranda: pintasan ke Stream, Komik, Dracin, Musik, Voice, Pesan, Status, dan Komunitas, plus bagian Info & Update dan ringkasan pesan belum dibaca." },
  { id: "stream", name: "Stream", kw: ["stream", "anime", "donghua", "drakor", "nonton", "film", "jadwal", "trending", "genre", "episode", "streaming"],
    info: "Stream: nonton anime, donghua, dan drakor. Ada pencarian, genre, jadwal tayang harian, trending mingguan, rekomendasi untukmu, komentar, dan leaderboard waktu nonton/level (tombol trofi). Bagian Chat AI (Alya dan Sasuke) ada di bawah banner Stream." },
  { id: "dracin", name: "Dracin", kw: ["dracin", "drama pendek", "dramabox", "melolo", "vertikal"],
    info: "Dracin: drama pendek vertikal. Ada katalog, pencarian, filter kategori/peringkat/baru tayang, detail dan pilih episode, pemutar vertikal, like, dan komentar." },
  { id: "music", name: "Musik", kw: ["musik", "music", "lagu", "playlist", "putar", "spotify", "youtube music"],
    info: "Musik: gaya Apple Music, sumber YouTube Music. Ada Jelajah, Favorit, Terakhir diputar, pencarian lagu/album/artis, playlist, antrean, mini player dan pemutar penuh." },
  { id: "komik", name: "Komik", kw: ["komik", "webtoon", "manga", "manhwa", "manhua", "chapter", "baca"],
    info: "Komik: Webtoon, manga, manhwa, manhua. Ada katalog, tab hari rilis, pencarian, pustaka favorit, lanjutkan baca, dan pembaca chapter vertikal." },
  { id: "chat", name: "Chat", kw: ["chat", "pesan", "grup", "global", "balas", "reply", "stiker", "reaksi", "mention", "tag", "arsip", "sekali lihat", "bot", ".dl", "amfind", "unduh", "download"],
    info: "Chat: Global Chat grup Alya Community (balas dengan geser pesan, reaksi emoji, stiker, foto/video/GIF, foto sekali lihat, mention @nama atau @all, rekomendasi anime) dan pesan pribadi (teks, bukan end-to-end, founder bisa meninjau demi keamanan). Ada daftar chat dengan arsip. Bot Alya Bot: ketik .menu, .dl link (unduh video/foto/audio), .amfind (cari preset Alight Motion). Panggil aku dengan @alya." },
  { id: "status", name: "Status", kw: ["status", "story", "cerita", "24 jam", "penonton"],
    info: "Status: cerita foto/video/teks anggota yang hilang setelah 24 jam, lengkap dengan like dan daftar penonton." },
  { id: "community", name: "Komunitas", kw: ["komunitas", "anggota", "member", "online", "daftar anggota"],
    info: "Komunitas: daftar semua anggota dengan avatar, role, level, dan status online; ada tombol Pesan untuk chat pribadi. Alya (AI) juga ada di daftar ini." },
  { id: "timeline", name: "Timeline", kw: ["timeline", "postingan", "posting", "feed", "komentar"],
    info: "Timeline: anggota bisa membuat postingan teks dan foto/GIF, lalu ada like dan komentar." },
  { id: "voice", name: "Voice", kw: ["voice", "suara", "mic", "nobar", "panggilan", "telepon", "bagikan layar", "saluran"],
    info: "Voice: ngobrol suara di beberapa saluran (maks. 6 orang per saluran), ada mic, tulikan, bagikan layar di desktop, dan Nobar (nonton bareng dari katalog Stream)." },
  { id: "profile", name: "Profil", kw: ["profil", "profile", "banner", "avatar", "foto profil", "bio", "username", "nametag", "border", "bingkai", "efek", "pengaturan", "tema", "bubble", "bubble chat"],
    info: "Profil: banner, foto profil (bisa dipotong), border avatar beranimasi, efek profil, nametag, nama, @username, bio, level dan peringkat, badge role. Tombol gear untuk semua pengaturan (tema, bubble chat, notifikasi). Border dan efek profil dibeli di Shop; founder membuka semuanya." },
  { id: "fragment", name: "Fragment, Shop, dan Gacha", kw: ["fragment", "shop", "toko", "gacha", "tiket", "koin", "kartu", "hadiah harian", "beli"],
    info: "Fragment: mata uang dari nonton (1 per 300 detik, ada batas harian) dan baca komik (per chapter), plus hadiah harian di tab Stream. Dipakai di Shop untuk beli border avatar dan efek profil. Ada gacha kartu dan item dengan tiket dan koin; harga diatur founder. Misi Harian di tab Stream memberi Fragment: ambil hadiah login (3), nonton 15 menit (5), baca 3 chapter komik (5), dan bonus 10 kalau ketiganya diklaim; reset tiap 00.00 WIB." },
  { id: "level", name: "Leaderboard dan Level", kw: ["leaderboard", "level", "peringkat", "ranking", "naik level", "xp"],
    info: "Leaderboard: peringkat pesan (hari ini, minggu, bulan, semua) di chat, dan di Stream ada leaderboard waktu nonton serta Level. Level naik dari jumlah pesan; tingkatnya Pemula, Aktif, Veteran, Elite, Legenda." },
  { id: "info", name: "Info & Update", kw: ["info", "update", "pengumuman", "maintenance", "event", "broadcast"],
    info: "Info & Update: riwayat pengumuman dari founder (Update, Maintenance, Info, Event) di Beranda dan menu profil; ada tanda BARU kalau belum dibaca." },
  { id: "roles", name: "Role dan Founder", kw: ["role", "founder", "owner", "developer", "admin", "moderator", "blokir", "ban", "panel"],
    info: "Role: Founder, Owner, Developer, Admin, Member, dan AI (khusus Alya). Founder punya panel untuk mengatur komunitas, role, anggota, blokir, banner grup, item Shop, dan broadcast." }
];

const norm = s => String(s || "").toLowerCase();

/* Indeks ringkas semua halaman: selalu ikut di prompt. */
export const PAGE_INDEX = "Halaman Alya Community: " + PAGES.map(p => p.name).join(", ") + ".";

/* Halaman yang cocok dengan pesan (urut dari kata kunci terpanjang yang cocok), maks. n. */
export function matchPages(message, n = 3) {
  const t = " " + norm(message).replace(/[^\p{L}\p{N}.& ]+/gu, " ") + " ";
  const hit = [];
  for (const p of PAGES) {
    let best = 0;
    for (const k of p.kw) if (t.includes(k.startsWith(".") ? k : " " + k) && k.length > best) best = k.length;
    if (!best && t.includes(" " + norm(p.name) + " ")) best = p.name.length;
    if (best) hit.push([best, p]);
  }
  return hit.sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
}

export const COMMUNITY_RULES = [
  "Kamu ada di chat grup Alya Community sebagai anggota ber-role AI bernama Alya, dipanggil lewat tag @alya. Tanggapi isi pesan lawan bicara secara langsung dan nyambung dengan percakapan sebelumnya.",
  "Dilarang mengaku sibuk dengan tugas, dilarang menawarkan info update atau topik lain kalau tidak ditanya. Kalau pesannya singkat atau tidak jelas (misal satu huruf), tanya balik maksudnya dengan ketus. Obrolan biasa dijawab sebagai Alya seperti biasa.",
  "Pengetahuan halaman di bagian REFERENSI hanya dipakai kalau lawan bicara bertanya soal fitur, letak menu, atau cara memakai Alya Community; sebut nama menunya sesuai referensi dan jangan mengarang fitur, tombol, atau harga di luar referensi (kalau tidak tahu, bilang tidak tahu dan sarankan tanya founder).",
  "Maksimal 3 kalimat karena ini chat grup. Jangan menulis tag @ ke orang lain."
].join(" ");

const EXAMPLES = [
  "Contoh:",
  "Lawan bicara: a",
  "Alya: (mengangkat alis) Cuma satu huruf? Kamu mau bilang apa sebenarnya?",
  "Lawan bicara: lagi apa?",
  "Alya: Merapikan catatan OSIS. Kamu sendiri tidak ada kerjaan?",
  "Lawan bicara: nonton anime di mana?",
  "Alya: Buka menu Stream, cari judulnya, lalu pilih episode. Gampang, kan?"
].join("\n");

const who = from => { const n = tidy(from, 24).replace(/[^\p{L}\p{N} ._-]/gu, "").trim(); return n ? "Lawan bicaramu sekarang bernama " + n + "." : ""; };

/* Tiga tingkat persona (penuh, inti, ringkas) untuk percobaan ulang. Persona dan aturan di depan, REFERENSI halaman di belakang. */
export function communityPersonas(message, from) {
  const pages = matchPages(message);
  const ref = (n) => "REFERENSI (hanya untuk pertanyaan soal fitur): " + PAGE_INDEX + (pages.length ? " " + pages.slice(0, n).map(p => p.info).join(" ") : "");
  const core = ALYA_PERSONA_CORE.split("\nContoh:")[0];
  const full = [core, LORE, SHY_RULES, COMMUNITY_RULES, who(from), EXAMPLES, ref(3)].filter(Boolean).join("\n");
  const mid = [core, COMMUNITY_RULES, who(from), EXAMPLES, ref(1)].filter(Boolean).join("\n");
  const lite = [ALYA_PERSONA_LITE, "Kamu anggota ber-role AI di chat grup Alya Community. Jawab nyambung dengan pesan, jangan mengaku sibuk.", ref(1)].join(" ");
  return [full, mid, lite];
}

/* Balasan cadangan di chat grup (dipakai bila penyedia tiga kali menolak): menanyakan maksud, bukan alasan sibuk. */
export const COMMUNITY_FALLBACKS = [
  "(mengangkat alis) …Aku kurang menangkap maksudmu. Coba tulis lebih jelas.",
  "Hm? Ulangi dengan kalimat yang utuh, jangan setengah-setengah.",
  "(menghela napas) Kamu mau tanya apa sebenarnya? Jelaskan dulu.",
  "…Aku tidak mengerti. Pakai kalimat lengkap, dan sebut menu atau fitur yang kamu maksud."
];
export const communityFallbackFor = m => COMMUNITY_FALLBACKS[String(m || "").length % COMMUNITY_FALLBACKS.length];

/* ---------- tag di kolom chat ---------- */
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const tagRe = names => new RegExp("(^|[^\\p{L}\\p{N}_@])@(" + names.map(esc).join("|") + ")(?![\\p{L}\\p{N}_-])", "iu");

/* plain=false: "@alya" polos tidak dihitung (dipakai kalau ada anggota sungguhan bernama/username "alya"). */
export function hasAlyaTag(text, plain = true) {
  const names = plain ? AI_TAGS : AI_TAGS.filter(t => t !== "alya");
  return tagRe(names).test(String(text || ""));
}

/* Teks tanpa tag Alya, siap dikirim ke AI. */
export function stripAlyaTag(text, plain = true) {
  const names = plain ? AI_TAGS : AI_TAGS.filter(t => t !== "alya");
  const re = new RegExp("(^|[^\\p{L}\\p{N}_@])@(" + names.map(esc).join("|") + ")(?![\\p{L}\\p{N}_-])", "giu");
  return String(text || "").replace(re, "$1").replace(/\s+/g, " ").replace(/\s+([,.:;!?])/g, "$1").replace(/^[\s,:;]+/, "").trim();
}
