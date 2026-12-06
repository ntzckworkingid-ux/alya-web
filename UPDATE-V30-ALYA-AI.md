# V30: Chat AI "Alya" di Stream

Bagian **Chat AI** (deretan AI bulat, saat ini Alya) muncul tepat di bawah banner beranda Stream. Ketuk untuk membuka layar chat. AI baru ditambah di array `AIS` pada `alya-ai/alya-ai.js`.

## Cara kerja
- Jika DeepSeek membalas penolakan generik ("Maaf, saya tidak dapat…"), server otomatis mencoba lagi dengan persona yang sama tanpa riwayat; bila tetap keluar karakter, Alya menjawab singkat dalam karakter.
- Browser mengirim `POST /api/alya-ai` ({message, history}). Server menyusun prompt (persona + 6 giliran terakhir + pesan) lalu memanggil
  `https://api.kyzzz.xyz/api/ai/deepseek?prompt=...&apikey=...`.
- **Apikey hanya dibaca dari env `APIKEY_KYZZZ` di server**, tidak ada di kode dan tidak dikirim ke browser. Isi di Vercel > Settings > Environment Variables, lalu redeploy.
- Riwayat chat disimpan di perangkat (localStorage, per akun), maksimal 40 pesan. Tombol tempat sampah menghapusnya.
- Batas: 300 karakter per pesan, 12 permintaan per menit per IP.

## Mengubah sifat Alya
Semua ada di `lib/alya-persona.mjs` (`ALYA_PERSONA`). API kyzzz memakai GET, jadi persona sengaja ringkas; prompt terenkode dijaga di bawah ±3200 karakter dengan memangkas riwayat terlama.

## Env opsional
- `ALYA_AI_API_URL` ganti endpoint (harus https).
- `ALYA_AI_DEBUG=1` lalu kirim `{"message":"x","raw":true}` ke `/api/alya-ai` untuk melihat JSON mentah penyedia.

## File
`alya-ai/alya-ai.js`, `alya-ai/alya-ai.css`, `app/api/alya-ai/route.js`, `lib/alya-persona.mjs`, `public/alya-ai/alya.jpg`, `tests/alya-ai.test.mjs`. Terhubung lewat `lib/anime.js` dan `app/layout.js`.

## Jika Alya selalu membalas kalimat cadangan
Buka Vercel > Logs, cari `[alya-ai] fallback`: isinya balasan asli penyedia. Atau set `ALYA_AI_DEBUG=1`, balasan JSON `/api/alya-ai` akan membawa field `debug`.

## Penolakan penyedia
- Balasan yang menolak ("tidak bisa menjalankan peran…", "konten eksplisit") atau memakai "saya"/"Anda" dianggap keluar karakter. Server mencoba maksimal 3 kali, lalu memakai satu dari beberapa kalimat cadangan Alya (`fallback:true`).
- Balasan cadangan dan penolakan tidak ikut dikirim lagi sebagai riwayat (server juga membersihkan riwayat lama di perangkat).

## Buku fakta Alya (`lib/alya-lore.mjs`)
Berisi fakta cerita (Kuze, Masha, OSIS, kebiasaan bergumam Rusia) dan aturan sifat malu. Alya dilarang mengarang tokoh di luar daftar. Tambah satu baris pendek per fakta di `LORE`. Percobaan pertama memakai persona lengkap (±3,4 KB URL); bila ditolak, keluar karakter, atau URL ditolak (HTTP 414), server turun ke persona inti lalu persona ringkas.