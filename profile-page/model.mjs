// Fungsi murni untuk halaman Profil (dites di tests/profile-page.test.mjs).

// "budi.santoso77@gmail.com" -> "b***********77@gmail.com". Email pendek tetap disamarkan tanpa membuka isinya.
export function maskEmail(email) {
  const s = String(email || '').trim();
  const at = s.lastIndexOf('@');
  if (at < 1) return s ? '*'.repeat(Math.min(s.length, 8)) : '';
  const local = s.slice(0, at), domain = s.slice(at);
  if (local.length <= 2) return local[0] + '*'.repeat(local.length - 1) + domain;
  if (local.length <= 4) return local[0] + '*'.repeat(local.length - 1) + domain;
  return local[0] + '*'.repeat(local.length - 3) + local.slice(-2) + domain;
}

// Teks peringkat di bawah avatar. index = posisi di leaderboard (0 = nomor satu), -1 = belum masuk.
export function rankText(index) {
  return Number.isInteger(index) && index >= 0 ? 'PERINGKAT #' + (index + 1) : 'BELUM BERPERINGKAT';
}

// Kategori Pengaturan yang bisa dibuka langsung dari kartu Tampilan. Angka = indeks di settings() pada lib/chat.js.
export const SETTING_IDX = Object.freeze({ profil: 0, nametag: 1, border: 2, efek: 3, banner: 4, bubble: 5, tampilan: 6, latar: 10 });

// Tanda tangan data yang dipakai untuk memutuskan perlu menggambar ulang atau tidak.
export function sig(parts) {
  try { return JSON.stringify(parts); } catch { return String(Math.random()); }
}
