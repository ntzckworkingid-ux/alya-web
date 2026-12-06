# Story: suka, penonton, Story ku

- Story orang lain: ada tombol hati (di bar balas). Ketuk lagi untuk batal suka. Orang lain tidak melihat jumlah suka.
- Story sendiri: bar bawah menampilkan jumlah dilihat dan suka. Ketuk untuk membuka daftar penonton (yang menyukai ditandai hati). Hanya pemilik story yang bisa membuka daftar ini.
- Menu Status: bagian "Story ku" (story kamu + tombol Tambah) terpisah dari "Story anggota". Saat membuka story sendiri, tidak lanjut ke story orang lain, begitu juga sebaliknya.
- Data: stories/{id}/views/{uid} dan stories/{id}/likes/{uid}. Wajib deploy firestore.txt terbaru.
- Penonton hanya tercatat sekali per perangkat per story (berdasarkan tanda "sudah dilihat" di perangkat).