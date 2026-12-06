# V46 - Fix level tembus + Top Orang Tajir

## Fix
Leaderboard Level: kartu `.lvr` memakai grid tanpa batas lebar kolom dan `.tg2` dipaksa nowrap, sehingga badge ADMIN/FOUNDER yang lebar mendorong angka level keluar kartu. Sekarang kolom `minmax(0,1fr)`, badge boleh turun baris, angka level dibatasi lebar.

## Baru: tab "Tajir" di leaderboard Stream
Tombol trofi di Stream -> pilih Nonton / Level / **Tajir**. Isi: kartu harta kamu, podium emas/perak/perunggu, 50 teratas dengan bar harta relatif ke #1 dan gelar (Perintis, Berada, Juragan, Konglomerat, Sultan).

## Data
Dompet `fragments/{uid}` hanya terbaca pemiliknya, jadi saldo disalin ke koleksi publik `fragmentTop/{uid}` ({bal, at}). Rules mewajibkan `bal` sama dengan dompet asli, jadi tidak bisa dipalsukan. Disinkronkan otomatis setiap saldo berubah (tunda 2,5 detik). Founder yang membuka aplikasi mengisi semua member sekali per sesi.

## Deploy
Publish ulang `firestore.rules` (sama dengan firestore.txt). Deploy ulang (cache v35).
