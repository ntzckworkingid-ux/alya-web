/* Efek profil bergambar (overlay animasi 450x880, rasio sama dengan efek profil Discord).
   Tambah efek: taruh {id}.webp (animasi transparan 450x880), {id}-still.webp (frame diam transparan),
   {id}-poster.webp (poster pilihan) di public/profile-fx/, tambah satu baris di bawah, lalu tambahkan id-nya ke pfxOk di firestore.txt. */
export const FX_W = 450, FX_H = 880;
export const IMG_FX = [
  { id: "reaching-hands", name: "Tangan dari Kegelapan", desc: "Tangan-tangan pucat menggapai dari atas profilmu, lalu menghilang ke dalam gelap." },
  { id: "solar-seraph", name: "Fajar Seraf", desc: "Seraf bersayap turun dalam cahaya matahari, dengan bulu yang melayang pelan." },
  { id: "moon-scales", name: "Timbangan Bulan", desc: "Penjaga timbangan bercahaya muncul, lalu bulan dan awan malam menetap di tepi atas." },
].map(f => ({ ...f, src: `/profile-fx/${f.id}.webp`, still: `/profile-fx/${f.id}-still.webp`, poster: `/profile-fx/${f.id}-poster.webp` }));
export const imgFx = id => IMG_FX.find(f => f.id === id) || null;
/* Opasitas tersimpan di profileEffectOpacity (0..1), sama seperti efek lain. */
export const fxOpacity = v => (typeof v === "number" && v >= 0 && v <= 1 ? v : 1);
