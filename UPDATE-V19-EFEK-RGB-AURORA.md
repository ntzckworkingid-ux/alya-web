# V19: 4 efek profil baru ala Discord (CSS keyframes + kanvas)

## WAJIB: publish ulang `firestore.txt`
Id baru `rgb-aura`, `aurora-glow`, `comets`, `rgb-sparks` ditambahkan ke `pfxOk`. Tanpa publish, Firestore menolak menyimpan efek ini.

## Efek baru (menu Efek Profil, profil, pratinjau Pengaturan)
- **RGB Aura** (CSS keyframes): cincin RGB berputar di tepi profil, cahaya RGB berdenyut, lingkar glow di sekitar avatar.
- **Aurora Glow** (CSS gradient): gumpalan gradien hijau/biru/pink melayang, kilau menyapu, glow lembut di avatar.
- **Comet Shower** (kanvas): komet dengan ekor bercahaya melintas diagonal.
- **RGB Sparkle** (kanvas): percikan yang warnanya berganti RGB sambil melayang dan berkelip.

## Teknis
- `profile-effect/cssfx.js` + `cssfx.css`: efek CSS. Masuknya memakai Web Animations API (memudar + mengecil sedikit), pengganti Framer Motion untuk DOM biasa.
- `profile-effect/particles.js`: dua jenis partikel baru (`comets`, `rgb-sparks`) memakai pengatur animasi bersama yang sudah ada.
- Posisi glow avatar lewat variabel CSS `--ax`, `--ay`, `--as` (profil penuh, pratinjau pengaturan, kartu menu, dan miniatur sudah disesuaikan).
- Mode hemat dan "kurangi gerak": animasi CSS dimatikan, partikel diam.
- Tailwind dan Framer Motion tidak dipasang: UI profil di proyek ini DOM biasa (bukan komponen React), jadi dipakai CSS keyframes + Web Animations API supaya tidak menambah dependensi.
- Menambah efek CSS: tambah varian di `VARIANTS` (`cssfx.js`), gayanya di `cssfx.css`, satu baris di `registry.js`, dan id di `pfxOk`.