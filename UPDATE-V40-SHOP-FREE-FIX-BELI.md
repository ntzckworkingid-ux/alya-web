# Update V40: Tag FREE di Shop, harga dari Panel Founder, fix tidak bisa beli

Gabungan wayu156 + wayu157 (V39 upload besar) sudah termasuk.

## Fix: item Shop tidak bisa dibeli
Penyebab: Shop dibuka sebagai sheet layar penuh (z-index 110), sedangkan dialog konfirmasi "Beli ... ?" dan toast hanya z-index 70/90, jadi tampil DI BELAKANG sheet. Tombol Beli terlihat tidak bereaksi dan pembelian tidak pernah dikonfirmasi. Sekarang dialog = 2000, toast = 2100 (`app/refine.css`). Berlaku juga untuk tombol Beli di Edit Profil (border/efek/nameplate) dan Gacha.

## Tag FREE
- Harga `0` = gratis. Di Shop tampil tag **FREE** (hijau) dan tombol **Ambil** (bukan Beli). Juga tampil di gembok Edit Profil ("FREE" / "Ambil Gratis").
- Barang gratis hanya membuat dokumen inventory; dompet tidak ditulis (rules mewajibkan `spent` naik untuk tulis dompet, jadi sebelumnya harga 0 pasti ditolak).
- Rules tidak berubah untuk ini, hanya batas jumlah harga di `config/shop` dinaikkan 120 -> 400. **Publish ulang `firestore.rules` / `firestore.txt`.**

## Panel Founder -> Shop
- Kolom harga menerima: angka, `0` / `free` / `gratis` (gratis), `x` (tidak dijual), kosong (harga bawaan).
- Tombol **Free** di tiap baris mengisi 0 sekali tekan; tag FREE muncul langsung di baris.
- Simpan harga -> berlaku langsung untuk semua anggota.

Berkas: `fragments/model.mjs`, `fragments/fragments.js`, `fragments/fragments.css`, `lib/chat.js`, `app/refine.css`, `firestore.txt`, `firestore.rules`, `tests/fragments.test.mjs`, `public/sw.js` (cache v31).

## Tambahan (V41)
- **Pengaturan profil -> Nameplate**: sekarang menu sendiri (sebelumnya section-nya ada tapi tidak punya menu, jadi tidak kelihatan). Isinya: Tanpa nameplate, Mata Ungu (gratis), dan nameplate buatan founder (beli/FREE di sini juga).
- **Shop**: tombol Beli / Ambil langsung membeli tanpa dialog konfirmasi dan tanpa keluar dari Shop; tombol langsung berubah jadi Pasang. Beli lewat Edit Profil (bar gembok) tetap memakai konfirmasi, kecuali nameplate yang langsung dibeli lalu dipasang.
- Cache service worker: `alya-anime-v32-nameplate-quickbuy`.
