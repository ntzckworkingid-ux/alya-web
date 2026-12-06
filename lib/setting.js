/* Semua pengaturan Alya Community ada di file ini. */
import frames from "../frames/index.js";

const SETTING={
  // Semua nilai di bawah dibaca dari .env.local / env Vercel (lihat .env.example). Harus ditulis persis begini supaya Next.js menyisipkannya.
  firebase:{
    apiKey:process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain:process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId:process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket:process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId:process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId:process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    measurementId:process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID
  },
  // Kunci situs reCAPTCHA v3 untuk Firebase App Check (lihat SECURITY.md). Kosong = App Check mati.
  appCheckKey:process.env.NEXT_PUBLIC_APPCHECK_SITE_KEY||"",
  // Kunci situs Cloudflare Turnstile untuk challenge login. Rahasianya (TURNSTILE_SECRET_KEY) hanya ada di server.
  turnstileKey:process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY||"",
  // Kode klaim founder TIDAK lagi ada di sini: diperiksa server lewat /api/founder (env FOUNDER_CODE).
  appName:"Alya Community",
  // Web Push (notifikasi ke HP walau app tertutup). Kunci PRIVATE-nya harus ada di env Vercel: VAPID_PRIVATE_KEY (lihat PUSH-SETUP.md)
  push:{vapidPublicKey:process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY||""},
  defaultBadge:"Official",
  maxText:500,        // batas karakter per pesan
  historyLimit:80,    // jumlah pesan terakhir yang dimuat
  deleteOwn:true,     // member boleh hapus pesannya sendiri (founder selalu bisa hapus semua)
  imgMax:800,         // sisi terpanjang foto dalam px
  imgQuality:0.72,    // kualitas JPEG 0-1
  stickerSize:256,    // ukuran stiker dalam px
  ipLookup:"/api/ip", // endpoint cek IP (api/ip.js, jalan otomatis di Vercel)
  // Hosting file untuk video, GIF, dan foto besar: upload diproksi aman lewat server (/api/media/upload) memakai SUPABASE_SERVICE_ROLE_KEY.
  // Kunci Supabase TIDAK lagi dikirim ke browser agar bucket media tidak bisa di-upload anonim (lihat SUPABASE-SETUP.md).
  upload:{url:process.env.NEXT_PUBLIC_SUPABASE_URL||"", bucket:process.env.NEXT_PUBLIC_SUPABASE_BUCKET||"media", serverUpload:true},
  videoMax:40,        // batas video dalam MB
  gifMax:8,           // batas banner/gambar GIF dalam MB
  maxStickers:40,     // jumlah stiker pribadi per member
  tzOffset:7,         // zona waktu leaderboard (7 = WIB)
  levelDiv:6,         // makin besar makin lambat naik level: level = akar(total pesan / levelDiv) + 1
  // pilihan hak akses yang bisa dicentang founder saat membuat role (dicek juga di firestore.rules)
  permList:[["delete","Hapus pesan siapa saja"],["block","Blokir dan buka blokir user"],["banip","Blokir IP"],["setrole","Atur role anggota"],["pin","Sematkan pesan"]],
  theme:{ink:"#3d2b52",soft:"#7a6590",pink:"#ff8fc2",lil:"#b79cff",sky:"#8fd3ff"},
  // pasangan warna banner komunitas yang bisa dipilih founder
  banners:[["#ff9ecb","#b69cff"],["#8fd3ff","#b8f2e6"],["#ffc98f","#ff9ecb"],["#b8f2e6","#8fd3ff"],["#d9b8ff","#8fb8ff"],["#ffe08f","#ffb3d1"]],
  // font role. Font baru juga harus ditambahkan di link Google Fonts pada index.html
  fonts:["Fredoka","Pacifico","Bungee","Orbitron","Press Start 2P","Caveat","Righteous","Lobster","Audiowide","Permanent Marker","Cinzel","Cinzel Decorative","Creepster","Monoton","Rubik Glitch","Bangers","Chakra Petch","Russo One","Black Ops One","Special Elite","Satisfy","Dancing Script","Great Vibes","Abril Fatface","Playfair Display","Anton","Oswald","Fascinate","Faster One","Nosifer","Shrikhand","Silkscreen","VT323","Bebas Neue","Kaushan Script","Gloria Hallelujah","Rock Salt","Sacramento","Michroma","Pirata One","UnifrakturCook","Metal Mania","Megrim","Iceland"],
  // ikon kecil di dalam pita role (kunci = id role). Ganti URL-nya kalau ikon dipindah ke public/icons/
  roleIcons:{
    founder:"https://alyaai-rose.vercel.app/f/6d69fcd7d3.jpg",
    developer:"https://alyaai-rose.vercel.app/f/2a351b38a1.jpg"
  },
  // border avatar: tiap border punya file sendiri di folder frames/ (lihat frames/index.js)
  frames,
  // efek animasi border, bisa digabung. Kunci harus sama dengan kelas .fx-... di app/globals.css
  frameFx:[["glow","Cahaya"],["breath","Napas"],["spin","Berputar"],["sparkle","Berkilau"]],
  // Voice chat & nobar (lihat UPDATE-VOICE.md). Mesh WebRTC: kualitas turun bila terlalu banyak orang, jadi dibatasi max per saluran.
  // iceServers: STUN publik + TURN. TURN wajib untuk banyak jaringan seluler (CGNAT); isi NEXT_PUBLIC_TURN_URL/USERNAME/CREDENTIAL dengan TURN milikmu.
  voice:{
    channels:[{id:"lounge",name:"Lounge"},{id:"nobar",name:"Ruang Nobar"},{id:"game",name:"Main Bareng"},{id:"santai",name:"Santai"}],
    max:6,
    heartbeatMs:20000,
    iceServers:[
      {urls:["stun:stun.l.google.com:19302","stun:stun1.l.google.com:19302"]},
      // TURN ExpressTURN (bawaan). Env NEXT_PUBLIC_TURN_* di Vercel menimpa nilai ini. Kredensial TURN memang terlihat di browser.
      {urls:(process.env.NEXT_PUBLIC_TURN_URL||"turn:free.expressturn.com:3478").split(","),
       username:process.env.NEXT_PUBLIC_TURN_USERNAME||"000000002110952933",
       credential:process.env.NEXT_PUBLIC_TURN_CREDENTIAL||"1aUJ+lFxhihMu+ofnLQ38n4tWdA="}
    ]
  },
  // bot otomatis (gaya bot Discord): sambutan saat member baru bergabung, perpisahan saat member diblokir.
  // Placeholder: {nama} nama member, {n} jumlah anggota, {komunitas} nama komunitas. Satu templat dipilih acak.
  bot:{
    enabled:true,
    name:"Alya Bot",
    icon:"/icons/icon-192.png",
    // kartu gambar 16:9 di atas teks: latar custom + foto profil member di tengah + judul. Kosongkan latar untuk gradasi bawaan.
    // Taruh gambar di public/bot/ (misalnya /bot/welcome.jpg), disarankan rasio 16:9 (1280x720). Boleh juga link file dari Supabase kamu.
    card:true,
    // Perintah bot di kolom ketik (diawali titik). Hasilnya hanya tampil untuk yang mengetik, tidak dikirim ke grup.
    // Tempel link setelah perintah, contoh:  .dl https://vt.tiktok.com/xxxx
    prefix:".",
    // Alya AI di chat grup: ketik @alya (atau @alya ai) lalu pertanyaanmu. Membalas sebagai anggota ber-role AI bernama "Alya"
    // dan hafal semua halaman Alya Community. Balas pesan Alya juga otomatis memanggilnya lagi. Server: /api/alya-ai (mode community).
    alyaAi:{enabled:true,name:"Alya",photo:"/alya-ai/alya.jpg",cooldown:5000},
    // gambar sampul kartu .menu (rasio 16:9). Kosong = pakai ikon bot di atas pola bawaan.
    menuThumb:"",
    aio:{
      enabled:true,
      // Apikey penyedia = env server APIKEY_KYZZZ (TIDAK di file ini, karena file ini ikut ke browser).
      endpoint:"https://api.kyzzz.xyz/api/download/aio",
      quality:"720p",   // parameter quality ke penyedia (video); boleh 360p / 480p / 720p / 1080p
      // Hanya satu perintah unduh: .dl <link apa saja>. Hasilnya tombol unduh (video / foto / audio), bukan pemutar.
      commands:[
        {cmd:["dl"],mark:"AIO",name:"Downloader",hue:270,hint:"Unduh video, foto, atau audio dari link platform apa pun",host:[]},
        // api = route sendiri (bukan endpoint aio di atas). search:true = boleh diikuti kata kunci, bukan hanya link.
        {cmd:["amfind","amfinder"],mark:"AM",name:"AM Preset",hue:195,hint:"Cari preset Alight Motion dari link TikTok atau kata kunci",api:"/api/amfind",search:true,host:[]}
      ]
    },
    // AM Finder (.amfind). Apikey TIDAK di sini (file ini ikut ke browser): pakai env APIKEY_KYZZZ.
    amfind:{
      enabled:true,
      endpoint:"https://api.kyzzz.xyz/api/tools/amfind"
    },
    welcomeBg:"",
    goodbyeBg:"",
    welcomeTitle:"WELCOME",
    goodbyeTitle:"GOODBYE",
    welcome:[
      "Selamat datang, {nama}! \u{1F389} Kamu anggota ke-{n} di {komunitas}. Jangan malu, kenalan dulu ya.",
      "Halo {nama}, senang kamu gabung di {komunitas}! \u{1F338} Sekarang kita {n} orang.",
      "{nama} baru saja mendarat di {komunitas}! \u2728 Yuk sapa dia."
    ],
    goodbye:[
      "{nama} sudah tidak bersama kita lagi. Sampai jumpa! \u{1F44B}",
      "Sampai jumpa, {nama}. Pintu {komunitas} tetap terbuka kalau suatu hari kembali."
    ]
  },
  // username yang tidak boleh dipakai member biasa (founder tetap boleh)
  reservedUsernames:["admin","administrator","founder","owner","developer","moderator","mod","staff","support","system","alya","all","semua","everyone","here"],
  // role bawaan yang dibuat otomatis saat founder klaim
  defaultRoles:{
    founder:{name:"Founder",a:"#ff2e93",b:"#4a74ff",font:"Pacifico",glitch:true},
    owner:{name:"Owner",a:"#ffb41f",b:"#d6246e",font:"Righteous",glitch:false,perms:["delete","block","pin"]},
    developer:{name:"Developer",a:"#00dca0",b:"#6a4dff",font:"Orbitron",glitch:true,perms:["delete","block","pin"]},
    admin:{name:"Admin",a:"#12a8ff",b:"#25e39a",font:"Orbitron",glitch:true},
    ai:{name:"AI",a:"#7c5cff",b:"#2ee6d6",font:"Orbitron",glitch:false,glow:true},
    member:{name:"Member",a:"#ff8fc2",b:"#c79bff",font:"Fredoka",glitch:false}
  }
};

export default SETTING;
