# Update V43: Fix kartu SSS+ gepeng + kartu gacha tidak pixel

## Fix kartu SSS+
Penyebab: kartu (dan chip) rarity SSS+ diberi class `rb` (rainbow). `app/globals.css` sudah punya `.rb` untuk badge role (`display:inline-flex; height:22px`), jadi kartu SSS+ ikut menjadi flex setinggi 22-24px (gepeng, semua label bertumpuk). Hanya SSS+ yang kena karena hanya rarity itu yang memakai class tersebut.
Perbaikan: class diganti `gx-rbw` (`gacha/reveal.js`, `gacha/gacha.js`, `gacha/gacha.css`). Sudah diuji di Chromium dengan SELURUH css aplikasi dimuat: tinggi kartu 347px untuk lebar 248px (rasio 5:7), baik hasil 1x maupun 10x.

## Tampilan kartu baru (tidak pixel)
- Sudut membulat, bingkai logam tipis, bayangan lembut, balik kartu halus (bukan bertahap).
- Tipografi biasa (Bricolage Grotesque / Nunito) menggantikan Press Start 2P. Nameplate gelap dengan nama krem dan seri berwarna rarity.
- Pip rarity berupa titik bulat, nomor seri `No.xxx`, tag rarity dan BARU berbentuk pil.
- Per rarity: N abu polos; R bingkai tipis ganda; SR garis emas dalam; S bingkai emas ganda + kilap; SS berlian di sudut + bintang berkedip; SSS+ cincin holografik berputar + lapisan foil pelangi.
- Punggung kartu: pola anyaman halus dengan emblem lingkaran.
- Adegan kapsul, kembang api, dan huruf rarity besar di layar hasil tetap bergaya piksel (itu "panggung"-nya); yang berubah hanya kartunya.
- "Kurangi gerak" mematikan semua animasi kartu.

Cache service worker: `alya-anime-v34-gacha-kartu-halus`. Tidak ada perubahan rules.
