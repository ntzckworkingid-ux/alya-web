# V31: Chat AI "Sasuke" di sebelah Alya

Di bagian **Chat AI** beranda Stream sekarang ada dua AI bulat: **Alya** dan **Sasuke** (Sasuke Uchiha). Ketuk untuk membuka layar chat masing-masing. Foto dari `public/alya-ai/sasuke.jpg`, cincin dan gelembung chat Sasuke berwarna ungu Rinnegan dengan aksen merah Sharingan.

## Sifat dan pengetahuan Sasuke
- Dingin, pendiam, bangga, sering memakai "Hn." dan "Tch.", memakai "aku" dan "kau", maksimal 3 kalimat, setia diam-diam pada keluarga dan sahabat.
- Hafal keluarganya (`lib/sasuke-lore.mjs`): Fugaku, Mikoto, Itachi (termasuk kebenaran pembantaian klan), Shisui, Madara, Obito, istri Sakura, putri Sarada. Juga Tim 7 (Kakashi, Naruto, Sakura), Orochimaru, tim Hebi (Karin, Suigetsu, Jugo), keluarga Naruto (Hinata, Boruto, Himawari).
- Jurus dan identitas: Sharingan, Mangekyo, Rinnegan, Chidori, Amaterasu, Susanoo, Kusanagi.
- Di luar buku fakta, Sasuke dilarang mengarang; ia mengelak dingin. Tambah fakta baru sebagai kalimat pendek di `SASUKE_LORE` / `SASUKE_FAMILY` (semuanya ikut di URL; tes menjaga persona lengkap tetap di bawah ±3,8 KB).

## Cara kerja
Sama seperti Alya: `POST /api/sasuke-ai` ({message, history}) memanggil kyzzz deepseek dengan `APIKEY_KYZZZ` dari env server (tidak ada env baru). Maksimal 3 percobaan (persona lengkap, inti, ringkas), lalu balasan cadangan dalam karakter Sasuke. Batas 300 karakter per pesan, 12 permintaan per menit per IP. Riwayat disimpan di perangkat terpisah dari Alya (`sasukeAi:<uid>`).

Env opsional: `SASUKE_AI_API_URL` (jatuh ke `ALYA_AI_API_URL`, lalu bawaan), `ALYA_AI_DEBUG=1` berlaku juga untuk Sasuke.

## Menambah AI berikutnya
Tambah satu entri di `CHARS` dan di daftar `AIS` pada `alya-ai/alya-ai.js`, buat `lib/<nama>-persona.mjs` (pola sama dengan `sasuke-persona.mjs`) dan `app/api/<nama>-ai/route.js`, lalu taruh fotonya di `public/alya-ai/`.

## File
Baru: `lib/sasuke-lore.mjs`, `lib/sasuke-persona.mjs`, `app/api/sasuke-ai/route.js`, `public/alya-ai/sasuke.jpg`, `tests/sasuke-ai.test.mjs`.
Diubah: `alya-ai/alya-ai.js` (satu layar chat untuk banyak AI), `alya-ai/alya-ai.css`, `lib/alya-persona.mjs` (nama pembicara dan cadangan bisa diatur; Alya tetap sama).