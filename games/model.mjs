// Logika murni untuk Arena Game Alya Community (UNO, Catur, Tebak Kata, Tebak Gambar, Underground Racing, Cek Khodam).
// Tanpa ketergantungan DOM supaya ringan, deterministik, dan dapat diuji otomatis lewat node --test.

// ============================================================================
// 1. CEK KHODAM (Deterministik per nama + mode acak)
// ============================================================================

export const KHODAM_RARITIES = [
  { id: "biasa", label: "Biasa", color: "#64748b", tier: 0 },
  { id: "langka", label: "Langka", color: "#2563eb", tier: 1 },
  { id: "epik", label: "Epik", color: "#9333ea", tier: 2 },
  { id: "mistik", label: "Mistik", color: "#d97706", tier: 3 },
  { id: "legendaris", label: "Legendaris", color: "#dc2626", tier: 4 },
];

export const KHODAM_LIST = [
  { name: "Harimau Cisewu", elem: "Bumi", rarity: "legendaris", desc: "Senyumnya menipu, tapi auranya bikin satu tongkrongan diam." },
  { name: "Naga Indosiar", elem: "Api CGI", rarity: "legendaris", desc: "Muncul dengan efek kilat berlebihan setiap kali kamu masuk ruangan." },
  { name: "Kulkas 2 Pintu", elem: "Es", rarity: "epik", desc: "Dingin di luar, tapi selalu menyimpan camilan tengah malam." },
  { name: "Mio Mirza", elem: "Angin", rarity: "legendaris", desc: "Knalpotnya terdengar dari tiga kecamatan sebelum kamu tiba." },
  { name: "Kucing Oren Pemarah", elem: "Kacau", rarity: "mistik", desc: "Berani menantang siapa saja tanpa memikirkan akibatnya." },
  { name: "Beat Karbu 2008", elem: "Bensin Irit", rarity: "epik", desc: "Tahan banting menghadapi jalan berlubang dan akhir bulan." },
  { name: "Pecel Lele Sakti", elem: "Sambal", rarity: "langka", desc: "Membawa kehangatan dan sambal terasi di waktu lapar melanda." },
  { name: "Tuyul Mohawk", elem: "Bayangan", rarity: "mistik", desc: "Gaya rambutnya nyentrik, jago mencari diskon ongkir." },
  { name: "Rawa Rontek Mini", elem: "Tanah", rarity: "mistik", desc: "Susah dikalahkan di perdebatan grup chat jam 2 pagi." },
  { name: "Macan Kumbang Ngantuk", elem: "Malam", rarity: "epik", desc: "Kuat dan berwibawa, asalkan sudah tidur minimal 9 jam." },
  { name: "Sate Taichan Gaib", elem: "Asap", rarity: "langka", desc: "Pedasnya bikin sadar dari segala halusinasi." },
  { name: "Kipas Angin Cosmos", elem: "Badai", rarity: "biasa", desc: "Selalu menempel di dinding, siap menyejukkan suasana panas." },
  { name: "Laba-Laba Sunda", elem: "Jaring", rarity: "epik", desc: "Sopan santun tingkat tinggi, tapi gerakannya tak terduga." },
  { name: "Biawak Joget", elem: "Rawa", rarity: "langka", desc: "Tetap santai dan bergoyang walau deadline tinggal 5 menit." },
  { name: "Elang Jawa Cyber", elem: "Petir", rarity: "legendaris", desc: "Matanya tajam mendeteksi typo dan sinyal Wi-Fi lemah." },
  { name: "Capybara Masbro", elem: "Tenang", rarity: "mistik", desc: "Tidak pernah panik dalam situasi segenting apa pun." },
  { name: "Bakso Beranak", elem: "Kuah", rarity: "biasa", desc: "Penuh kejutan di dalam setiap keputusan hidupmu." },
  { name: "Pocong Salto", elem: "Udara", rarity: "epik", desc: "Lompatannya penuh gaya, mencuri perhatian satu kampung." },
  { name: "Kuntilanak Suka Kopi", elem: "Kafein", rarity: "langka", desc: "Tertawa riang setiap kali kamu begadang tanpa alasan." },
  { name: "Tutup Panci Emas", elem: "Logam", rarity: "langka", desc: "Pertahanan mutlak dari omelan dan komentar pedas." },
  { name: "Komodo Drift", elem: "Aspal", rarity: "mistik", desc: "Berat badannya besar tapi tikungannya mulus seperti mobil balap." },
  { name: "Nyi Blorong Wi-Fi", elem: "Sinyal", rarity: "legendaris", desc: "Menjaga ping tetap hijau di tengah hujan deras." },
  { name: "Ayam Kampus S2", elem: "Ilmu", rarity: "biasa", desc: "Berkokok tepat saat orang lain baru mau tidur." },
  { name: "Tahu Bulat Digoreng Dadakan", elem: "Panas", rarity: "langka", desc: "Selalu muncul dengan ide mendadak jam 11 malam." },
  { name: "Singa Introvert", elem: "Sunyi", rarity: "epik", desc: "Raja hutan sejati, tapi lebih suka rebahan di kamar." },
  { name: "Lele Terbang", elem: "Air", rarity: "langka", desc: "Licin saat ditagih traktiran oleh teman satu grup." },
  { name: "Sapu Lidi Turbo", elem: "Angin", rarity: "biasa", desc: "Membersihkan drama chat dalam hitungan detik." },
  { name: "Kera Sakti Rebahan", elem: "Awan", rarity: "mistik", desc: "Punya 72 jurus, tapi 70 di antaranya jurus menunda pekerjaan." },
  { name: "Gajah Duduk Santuy", elem: "Bumi", rarity: "biasa", desc: "Nyaman dipakai segala suasana, tak tergoyahkan badai." },
  { name: "Hiu Darat", elem: "Baja", rarity: "epik", desc: "Berbahaya di jalur cepat dan sangat kompetitif saat main UNO." },
  { name: "Kambing Guling Mistis", elem: "Api", rarity: "langka", desc: "Aromanya langsung mengumpulkan seluruh warga sekitar." },
  { name: "Batu Ponari", elem: "Air", rarity: "mistik", desc: "Dipercaya menyembuhkan rasa bosan di akhir pekan." },
  { name: "Burung Hantu Overthinking", elem: "Malam", rarity: "biasa", desc: "Paling aktif berpikir filosofis jam 3 dini hari." },
  { name: "Serigala Ganteng Kalem", elem: "Bulan", rarity: "epik", desc: "Jarang bicara, sekali ngomong langsung jadi stiker grup." },
  { name: "Martabak Manis Spesial", elem: "Gula", rarity: "biasa", desc: "Manis di awal, makin berat kalau terlalu dipikirkan." },
  { name: "Pendekar Sendal Jepit", elem: "Karet", rarity: "langka", desc: "Akurasi lemparannya menyaingi penembak jitu profesional." },
  { name: "Kura-Kura Ninja KW", elem: "Got", rarity: "biasa", desc: "Jalannya pelan, tapi selalu sampai tujuan dengan selamat." },
  { name: "Garuda Nusantara Emas", elem: "Cahaya", rarity: "legendaris", desc: "Pemimpin alami dengan kharisma tinggi dan hati yang lapang." },
  { name: "Kodok Zuma", elem: "Permata", rarity: "epik", desc: "Refleks cepat, jago menembak peluang tepat sasaran." },
  { name: "Bebek Madura Bumbu Hitam", elem: "Rempah", rarity: "mistik", desc: "Misterius, gelap, namun selalu dicari semua orang." },
  { name: "Kalajengking Neon", elem: "Listrik", rarity: "epik", desc: "Sengatannya bikin lawan catur salah langkah." },
  { name: "Paus Orca Gabut", elem: "Samudra", rarity: "langka", desc: "Besar dan kuat, tapi hobinya cuma scroll beranda." },
  { name: "Raja Tuyul Crypto", elem: "Koin", rarity: "legendaris", desc: "Hoki tinggi saat gacha dan selalu untung di saat tak terduga." },
  { name: "Cicak Dinding Ninja", elem: "Bayangan", rarity: "biasa", desc: "Bisa menyimak semua obrolan grup tanpa ketahuan." },
  { name: "Banteng Merah Turbo", elem: "Stamina", rarity: "mistik", desc: "Tenaganya tidak pernah habis saat push rank semalaman." },
  { name: "Kopi Sachet Tiga Rasa", elem: "Energi", rarity: "biasa", desc: "Penyelamat nyawa di pagi hari yang suram." },
];

export function hashName(str) {
  const clean = String(str || "").trim().toLowerCase();
  let h = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function checkKhodam(name, salt = 0) {
  const clean = String(name || "").trim();
  if (!clean) return null;
  const seed = hashName(clean + (salt ? `#${salt}` : ""));
  const picked = KHODAM_LIST[seed % KHODAM_LIST.length];
  const rObj = KHODAM_RARITIES.find(r => r.id === picked.rarity) || KHODAM_RARITIES[0];
  const power = 120 + (rObj.tier * 180) + (seed % 160);
  const compat = 55 + ((seed >>> 5) % 45);
  return {
    target: clean.slice(0, 32),
    khodam: picked.name,
    elem: picked.elem,
    rarity: rObj,
    desc: picked.desc,
    power,
    compat,
  };
}

// ============================================================================
// 2. UNO KARTU ENGINE
// ============================================================================

export const UNO_COLORS = ["red", "blue", "green", "yellow"];
export const UNO_COLOR_NAMES = { red: "Merah", blue: "Biru", green: "Hijau", yellow: "Kuning", wild: "Wild" };

export function createUnoDeck(rng = Math.random) {
  const deck = [];
  let seq = 0;
  for (const c of UNO_COLORS) {
    deck.push({ id: `u${seq++}`, c, v: "0" });
    for (const v of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "skip", "rev", "+2"]) {
      deck.push({ id: `u${seq++}`, c, v });
      deck.push({ id: `u${seq++}`, c, v });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ id: `u${seq++}`, c: "wild", v: "wild" });
    deck.push({ id: `u${seq++}`, c: "wild", v: "+4" });
  }
  // Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function canPlayUnoCard(card, topCard, activeColor) {
  if (!card || !topCard) return false;
  if (card.c === "wild") return true;
  if (card.c === activeColor) return true;
  if (card.v === topCard.v) return true;
  return false;
}

export function unoCardLabel(v) {
  if (v === "skip") return "⊘";
  if (v === "rev") return "⇄";
  if (v === "wild") return "★";
  return String(v);
}

export function createUnoGame(players, rng = Math.random) {
  const deck = createUnoDeck(rng);
  const hands = {};
  for (const p of players) {
    hands[p.id] = deck.splice(0, 7);
  }
  // Cari kartu awal non-wild
  let topIdx = deck.findIndex(x => x.c !== "wild" && !["skip", "rev", "+2"].includes(x.v));
  if (topIdx < 0) topIdx = 0;
  const [top] = deck.splice(topIdx, 1);
  return {
    players: players.map(p => ({ id: p.id, name: p.name, bot: !!p.bot })),
    hands,
    deck,
    discard: [top],
    activeColor: top.c === "wild" ? "red" : top.c,
    turn: 0,
    dir: 1,
    winner: null,
    unoCalled: {},
    log: `Permainan UNO dimulai! Kartu awal ${UNO_COLOR_NAMES[top.c]} ${unoCardLabel(top.v)}.`,
  };
}

function reshuffleUnoDeck(state, rng = Math.random) {
  if (state.deck.length > 0) return;
  if (state.discard.length <= 1) return;
  const top = state.discard.pop();
  const pool = state.discard.splice(0);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  state.deck = pool;
  state.discard = [top];
}

export function nextUnoTurn(state, steps = 1) {
  const n = state.players.length;
  return ((state.turn + state.dir * steps) % n + n) % n;
}

export function drawUnoCards(state, playerId, count = 1, rng = Math.random) {
  const hand = state.hands[playerId] || (state.hands[playerId] = []);
  const drawn = [];
  for (let i = 0; i < count; i++) {
    reshuffleUnoDeck(state, rng);
    if (!state.deck.length) break;
    const c = state.deck.pop();
    hand.push(c);
    drawn.push(c);
  }
  return drawn;
}

export function playUnoMove(state, playerId, cardId, chosenColor = "red", rng = Math.random) {
  if (state.winner) return { ok: false, error: "Permainan sudah selesai" };
  const cur = state.players[state.turn];
  if (!cur || cur.id !== playerId) return { ok: false, error: "Bukan giliranmu" };
  const hand = state.hands[playerId] || [];
  const idx = hand.findIndex(c => c.id === cardId);
  if (idx < 0) return { ok: false, error: "Kartu tidak ditemukan" };
  const card = hand[idx];
  const top = state.discard[state.discard.length - 1];
  if (!canPlayUnoCard(card, top, state.activeColor)) {
    return { ok: false, error: "Kartu tidak cocok dengan warna atau angka di meja" };
  }
  hand.splice(idx, 1);
  state.discard.push(card);
  const nextColor = card.c === "wild" ? (UNO_COLORS.includes(chosenColor) ? chosenColor : "red") : card.c;
  state.activeColor = nextColor;

  if (hand.length === 0) {
    state.winner = cur;
    state.log = `${cur.name} menghabiskan semua kartu dan MENANG UNO!`;
    return { ok: true, won: true, card };
  }

  let step = 1;
  let extra = "";
  if (card.v === "rev") {
    if (state.players.length === 2) step = 2;
    else state.dir *= -1;
    extra = " (Arah dibalik)";
  } else if (card.v === "skip") {
    step = 2;
    extra = " (Giliran berikutnya dilewati)";
  } else if (card.v === "+2") {
    const victim = state.players[nextUnoTurn(state, 1)];
    drawUnoCards(state, victim.id, 2, rng);
    step = 2;
    extra = ` (${victim.name} ambil +2 kartu)`;
  } else if (card.v === "+4") {
    const victim = state.players[nextUnoTurn(state, 1)];
    drawUnoCards(state, victim.id, 4, rng);
    step = 2;
    extra = ` (${victim.name} ambil +4 kartu, warna ${UNO_COLOR_NAMES[nextColor]})`;
  } else if (card.v === "wild") {
    extra = ` (Warna diubah ke ${UNO_COLOR_NAMES[nextColor]})`;
  }

  state.turn = nextUnoTurn(state, step);
  state.log = `${cur.name} mengeluarkan ${UNO_COLOR_NAMES[card.c]} ${unoCardLabel(card.v)}${extra}.`;
  return { ok: true, won: false, card };
}

export function passUnoTurn(state, playerId, rng = Math.random) {
  if (state.winner) return { ok: false };
  const cur = state.players[state.turn];
  if (!cur || cur.id !== playerId) return { ok: false };
  const drawn = drawUnoCards(state, playerId, 1, rng);
  state.turn = nextUnoTurn(state, 1);
  state.log = `${cur.name} mengambil ${drawn.length} kartu dari dek.`;
  return { ok: true, drawn };
}

export function pickUnoBotMove(state, botId) {
  const hand = state.hands[botId] || [];
  const top = state.discard[state.discard.length - 1];
  const playable = hand.filter(c => canPlayUnoCard(c, top, state.activeColor));
  if (!playable.length) return { action: "draw" };
  // Prioritaskan kartu non-wild / aksi terlebih dahulu
  const nonWild = playable.filter(c => c.c !== "wild");
  const chosen = (nonWild.length ? nonWild : playable)[0];
  // Pilih warna terbanyak di tangan untuk Wild
  const counts = { red: 0, blue: 0, green: 0, yellow: 0 };
  for (const c of hand) if (counts[c.c] != null) counts[c.c]++;
  const bestColor = UNO_COLORS.slice().sort((a, b) => counts[b] - counts[a])[0];
  return { action: "play", cardId: chosen.id, color: bestColor };
}

// ============================================================================
// 3. CATUR (CHESS) ENGINE LENGKAP + AI BOT
// ============================================================================

export const CHESS_GLYPHS = {
  wK: "♔", wQ: "♕", wR: "♖", wB: "♗", wN: "♘", wP: "♙",
  bK: "♚", bQ: "♛", bR: "♜", bB: "♝", bN: "♞", bP: "♟",
};

const PIECE_VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };

export function createChessState() {
  const b = Array.from({ length: 8 }, () => Array(8).fill(null));
  const back = ["R", "N", "B", "Q", "K", "B", "N", "R"];
  for (let c = 0; c < 8; c++) {
    b[0][c] = "b" + back[c];
    b[1][c] = "bP";
    b[6][c] = "wP";
    b[7][c] = "w" + back[c];
  }
  return {
    board: b,
    turn: "w",
    castle: { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: null,
    history: [],
    captured: { w: [], b: [] },
    lastMove: null,
    status: "playing", // playing | check | checkmate | stalemate
    winner: null,
  };
}

const inBoard = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

function cloneBoard(board) {
  return board.map(row => row.slice());
}

export function isSquareAttacked(board, r, c, byColor) {
  const pawnDir = byColor === "w" ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = r + pawnDir, pc = c + dc;
    if (inBoard(pr, pc) && board[pr][pc] === byColor + "P") return true;
  }
  const knights = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  for (const [dr, dc] of knights) {
    const nr = r + dr, nc = c + dc;
    if (inBoard(nr, nc) && board[nr][nc] === byColor + "N") return true;
  }
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nr = r + dr, nc = c + dc;
      if (inBoard(nr, nc) && board[nr][nc] === byColor + "K") return true;
    }
  }
  const orth = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of orth) {
    let nr = r + dr, nc = c + dc;
    while (inBoard(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p[0] === byColor && (p[1] === "R" || p[1] === "Q")) return true;
        break;
      }
      nr += dr; nc += dc;
    }
  }
  const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diag) {
    let nr = r + dr, nc = c + dc;
    while (inBoard(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p[0] === byColor && (p[1] === "B" || p[1] === "Q")) return true;
        break;
      }
      nr += dr; nc += dc;
    }
  }
  return false;
}

export function findKing(board, color) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === color + "K") return [r, c];
    }
  }
  return null;
}

export function isKingInCheck(board, color) {
  const pos = findKing(board, color);
  if (!pos) return false;
  return isSquareAttacked(board, pos[0], pos[1], color === "w" ? "b" : "w");
}

function pseudoMoves(state, r, c) {
  const piece = state.board[r][c];
  if (!piece) return [];
  const color = piece[0], type = piece[1], enemy = color === "w" ? "b" : "w";
  const moves = [];
  const push = (tr, tc, extra = {}) => moves.push({ fr: r, fc: c, tr, tc, ...extra });

  if (type === "P") {
    const dir = color === "w" ? -1 : 1;
    const startRow = color === "w" ? 6 : 1;
    const r1 = r + dir;
    if (inBoard(r1, c) && !state.board[r1][c]) {
      push(r1, c);
      const r2 = r + dir * 2;
      if (r === startRow && !state.board[r2][c]) push(r2, c, { doublePush: true });
    }
    for (const dc of [-1, 1]) {
      const nc = c + dc;
      if (!inBoard(r1, nc)) continue;
      const target = state.board[r1][nc];
      if (target && target[0] === enemy) push(r1, nc);
      else if (state.enPassant && state.enPassant[0] === r1 && state.enPassant[1] === nc) {
        push(r1, nc, { ep: true });
      }
    }
  } else if (type === "N") {
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
      const nr = r + dr, nc = c + dc;
      if (inBoard(nr, nc) && state.board[nr][nc]?.[0] !== color) push(nr, nc);
    }
  } else if (type === "B" || type === "R" || type === "Q") {
    const dirs = [];
    if (type !== "B") dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    if (type !== "R") dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    for (const [dr, dc] of dirs) {
      let nr = r + dr, nc = c + dc;
      while (inBoard(nr, nc)) {
        const t = state.board[nr][nc];
        if (!t) push(nr, nc);
        else {
          if (t[0] === enemy) push(nr, nc);
          break;
        }
        nr += dr; nc += dc;
      }
    }
  } else if (type === "K") {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr, nc = c + dc;
        if (inBoard(nr, nc) && state.board[nr][nc]?.[0] !== color) push(nr, nc);
      }
    }
    // Rokade (Castling)
    const row = color === "w" ? 7 : 0;
    if (r === row && c === 4 && !isSquareAttacked(state.board, row, 4, enemy)) {
      if (state.castle[color + "K"] && !state.board[row][5] && !state.board[row][6] && state.board[row][7] === color + "R" &&
          !isSquareAttacked(state.board, row, 5, enemy) && !isSquareAttacked(state.board, row, 6, enemy)) {
        push(row, 6, { castle: "K" });
      }
      if (state.castle[color + "Q"] && !state.board[row][1] && !state.board[row][2] && !state.board[row][3] && state.board[row][0] === color + "R" &&
          !isSquareAttacked(state.board, row, 3, enemy) && !isSquareAttacked(state.board, row, 2, enemy)) {
        push(row, 2, { castle: "Q" });
      }
    }
  }
  return moves;
}

function applyRawMove(board, m) {
  const b = cloneBoard(board);
  const p = b[m.fr][m.fc];
  b[m.fr][m.fc] = null;
  if (m.ep) b[m.fr][m.tc] = null;
  if (m.castle === "K") { b[m.fr][5] = b[m.fr][7]; b[m.fr][7] = null; }
  if (m.castle === "Q") { b[m.fr][3] = b[m.fr][0]; b[m.fr][0] = null; }
  if (p[1] === "P" && (m.tr === 0 || m.tr === 7)) b[m.tr][m.tc] = p[0] + "Q";
  else b[m.tr][m.tc] = p;
  return b;
}

export function getLegalChessMoves(state, r, c) {
  const piece = state.board[r][c];
  if (!piece || piece[0] !== state.turn) return [];
  return pseudoMoves(state, r, c).filter(m => !isKingInCheck(applyRawMove(state.board, m), state.turn));
}

export function getAllLegalChessMoves(state) {
  const all = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (state.board[r][c]?.[0] === state.turn) {
        all.push(...getLegalChessMoves(state, r, c));
      }
    }
  }
  return all;
}

const sqName = (r, c) => "abcdefgh"[c] + (8 - r);

export function applyChessMove(state, fr, fc, tr, tc) {
  if (state.status === "checkmate" || state.status === "stalemate") return null;
  const legal = getLegalChessMoves(state, fr, fc);
  const m = legal.find(x => x.tr === tr && x.tc === tc);
  if (!m) return null;

  const piece = state.board[fr][fc];
  const color = piece[0];
  const captured = m.ep ? state.board[fr][tc] : state.board[tr][tc];
  const nextBoard = applyRawMove(state.board, m);
  const nextCastle = { ...state.castle };
  if (piece === "wK") { nextCastle.wK = false; nextCastle.wQ = false; }
  if (piece === "bK") { nextCastle.bK = false; nextCastle.bQ = false; }
  if (fr === 7 && fc === 0 || tr === 7 && tc === 0) nextCastle.wQ = false;
  if (fr === 7 && fc === 7 || tr === 7 && tc === 7) nextCastle.wK = false;
  if (fr === 0 && fc === 0 || tr === 0 && tc === 0) nextCastle.bQ = false;
  if (fr === 0 && fc === 7 || tr === 0 && tc === 7) nextCastle.bK = false;

  const nextEp = m.doublePush ? [(fr + tr) / 2, fc] : null;
  const nextTurn = color === "w" ? "b" : "w";
  const capObj = { w: state.captured.w.slice(), b: state.captured.b.slice() };
  if (captured) capObj[color].push(captured);

  const note = m.castle === "K" ? "O-O" : m.castle === "Q" ? "O-O-O" : `${piece[1] === "P" ? "" : piece[1]}${captured ? "x" : ""}${sqName(tr, tc)}`;
  const next = {
    board: nextBoard,
    turn: nextTurn,
    castle: nextCastle,
    enPassant: nextEp,
    history: [...state.history, note],
    captured: capObj,
    lastMove: { fr, fc, tr, tc, captured: !!captured },
    status: "playing",
    winner: null,
  };
  const inCheck = isKingInCheck(next.board, nextTurn);
  const replies = getAllLegalChessMoves(next);
  if (replies.length === 0) {
    next.status = inCheck ? "checkmate" : "stalemate";
    next.winner = inCheck ? color : "draw";
  } else if (inCheck) {
    next.status = "check";
  }
  return next;
}

function evalBoard(board) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const centerBonus = (r >= 2 && r <= 5 && c >= 2 && c <= 5) ? 14 : 0;
      const val = (PIECE_VAL[p[1]] || 0) + centerBonus;
      score += p[0] === "w" ? val : -val;
    }
  }
  return score;
}

export function pickChessBotMove(state, depth = 2) {
  const moves = getAllLegalChessMoves(state);
  if (!moves.length) return null;
  const maximizing = state.turn === "w";
  let best = moves[0];
  let bestVal = maximizing ? -Infinity : Infinity;

  function minimax(st, d, alpha, beta, max) {
    if (d === 0 || st.status === "checkmate" || st.status === "stalemate") {
      if (st.status === "checkmate") return st.winner === "w" ? 99999 : -99999;
      if (st.status === "stalemate") return 0;
      return evalBoard(st.board);
    }
    const ms = getAllLegalChessMoves(st);
    if (max) {
      let v = -Infinity;
      for (const m of ms) {
        const nx = applyChessMove(st, m.fr, m.fc, m.tr, m.tc);
        v = Math.max(v, minimax(nx, d - 1, alpha, beta, false));
        alpha = Math.max(alpha, v);
        if (beta <= alpha) break;
      }
      return v;
    } else {
      let v = Infinity;
      for (const m of ms) {
        const nx = applyChessMove(st, m.fr, m.fc, m.tr, m.tc);
        v = Math.min(v, minimax(nx, d - 1, alpha, beta, true));
        beta = Math.min(beta, v);
        if (beta <= alpha) break;
      }
      return v;
    }
  }

  for (const m of moves) {
    const nx = applyChessMove(state, m.fr, m.fc, m.tr, m.tc);
    const val = minimax(nx, Math.max(0, depth - 1), -Infinity, Infinity, !maximizing) + (Math.random() - 0.5) * 6;
    if ((maximizing && val > bestVal) || (!maximizing && val < bestVal)) {
      bestVal = val;
      best = m;
    }
  }
  return best;
}

// ============================================================================
// 4. TEBAK KATA (WORD GUESS)
// ============================================================================

export const WORD_BANK = [
  { word: "NARUTO", cat: "Anime", hint: "Ninja berambut kuning dari Konoha" },
  { word: "SASUKE", cat: "Anime", hint: "Pengguna Sharingan dari klan Uchiha" },
  { word: "ONEPIECE", cat: "Anime", hint: "Petualangan bajak laut mencari harta karun" },
  { word: "SHINGEKI", cat: "Anime", hint: "Judul Jepang anime para Titan" },
  { word: "KOMODO", cat: "Hewan", hint: "Kadal purba raksasa asli Indonesia" },
  { word: "RENDANG", cat: "Kuliner", hint: "Masakan daging kaya rempah dari Minangkabau" },
  { word: "MARTABAK", cat: "Kuliner", hint: "Jajanan malam manis atau telur" },
  { word: "SAWERIA", cat: "Komunitas", hint: "Platform donasi populer untuk kreator Indonesia" },
  { word: "DISCORD", cat: "Aplikasi", hint: "Tempat nongkrong voice, chat, dan main bareng" },
  { word: "SKYLINE", cat: "Otomotif", hint: "Mobil legendaris Nissan di balapan jalanan" },
  { word: "NITROUS", cat: "Otomotif", hint: "Gas pendorong kecepatan ekstra saat balapan" },
  { word: "DRIFTING", cat: "Otomotif", hint: "Teknik menikung sambil membuat ban belakang selip" },
  { word: "KHODAM", cat: "Hiburan", hint: "Pendamping gaib kocak yang sering dicek di internet" },
  { word: "SAMURAI", cat: "Sejarah", hint: "Ksatria pembawa katana dari Jepang" },
  { word: "BROMO", cat: "Wisata", hint: "Gunung berapi dengan lautan pasir di Jawa Timur" },
  { word: "BOROBUDUR", cat: "Wisata", hint: "Candi Buddha terbesar di Indonesia" },
  { word: "SATEAYAM", cat: "Kuliner", hint: "Daging tusuk bakar dengan bumbu kacang" },
  { word: "ANGKLUNG", cat: "Budaya", hint: "Alat musik bambu dari Jawa Barat" },
  { word: "BATIK", cat: "Budaya", hint: "Kain bermotif khas warisan Nusantara" },
  { word: "GARUDA", cat: "Nusantara", hint: "Burung mitologi lambang negara" },
  { word: "GALAKSI", cat: "Sains", hint: "Kumpulan miliaran bintang di alam semesta" },
  { word: "GRAVITASI", cat: "Sains", hint: "Gaya tarik bumi yang menahan kita tetap berpijak" },
  { word: "KOMPUTER", cat: "Teknologi", hint: "Perangkat pemroses data dan program" },
  { word: "INTERNET", cat: "Teknologi", hint: "Jaringan global penghubung semua perangkat" },
  { word: "PLAYLIST", cat: "Musik", hint: "Daftar putar lagu favoritmu" },
  { word: "KARAOKENAN", cat: "Musik", hint: "Bernyanyi seru mengikuti lirik di layar" },
  { word: "CHESS", cat: "Game", hint: "Permainan papan 64 kotak penuh strategi" },
  { word: "MINECRAFT", cat: "Game", hint: "Game kotak-kotak membangun dunia bebas" },
  { word: "VALORANT", cat: "Game", hint: "Game tembak-menembak taktis 5 lawan 5" },
  { word: "GENSHIN", cat: "Game", hint: "Game RPG dunia terbuka di benua Teyvat" },
  { word: "UNDERGROUND", cat: "Game", hint: "Tema balapan jalanan malam penuh neon" },
  { word: "INDOMIE", cat: "Kuliner", hint: "Mi instan legendaris penyelamat anak kos" },
  { word: "KOPIKENANGAN", cat: "Minuman", hint: "Kopi susu kekinian dengan nama nostalgia" },
  { word: "PELANGI", cat: "Alam", hint: "Lengkungan tujuh warna setelah hujan reda" },
  { word: "TSUNAMI", cat: "Alam", hint: "Gelombang laut raksasa akibat gempa bawah laut" },
  { word: "ASTRONOT", cat: "Profesi", hint: "Penjelajah ruang angkasa di luar atmosfer" },
];

export function createWordRound(index = null) {
  const i = Number.isInteger(index) ? ((index % WORD_BANK.length) + WORD_BANK.length) % WORD_BANK.length : Math.floor(Math.random() * WORD_BANK.length);
  const item = WORD_BANK[i];
  return {
    word: item.word,
    cat: item.cat,
    hint: item.hint,
    guessed: [],
    wrong: 0,
    maxWrong: 6,
    hintLevel: 0,
    status: "playing", // playing | won | lost
  };
}

export function guessWordLetter(round, rawLetter) {
  if (!round || round.status !== "playing") return round;
  const ch = String(rawLetter || "").trim().toUpperCase();
  if (!/^[A-Z]$/.test(ch) || round.guessed.includes(ch)) return round;
  const guessed = [...round.guessed, ch];
  const hit = round.word.includes(ch);
  const wrong = hit ? round.wrong : round.wrong + 1;
  const won = [...round.word].every(l => guessed.includes(l));
  const lost = !won && wrong >= round.maxWrong;
  return { ...round, guessed, wrong, status: won ? "won" : lost ? "lost" : "playing", lastHit: hit };
}

export function normalizeGuessText(s) {
  return String(s || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

// ============================================================================
// 5. TEBAK GAMBAR (DRAW & GUESS) + SKETSA SOLO
// ============================================================================

export const DRAW_PROMPTS = [
  { word: "Kucing", cat: "Hewan", strokes: [
    ["#1e293b", 4, 140, 170, 140, 110, 165, 130, 195, 130, 220, 110, 220, 170, 180, 195, 140, 170],
    ["#1e293b", 4, 163, 152, 166, 152], ["#1e293b", 4, 196, 152, 199, 152],
    ["#f43f5e", 4, 176, 166, 184, 166, 180, 172],
    ["#1e293b", 3, 120, 158, 150, 164], ["#1e293b", 3, 120, 172, 150, 170],
    ["#1e293b", 3, 240, 158, 210, 164], ["#1e293b", 3, 240, 172, 210, 170],
  ] },
  { word: "Rumah", cat: "Bangunan", strokes: [
    ["#dc2626", 5, 110, 140, 180, 75, 250, 140, 110, 140],
    ["#1e293b", 4, 125, 140, 125, 225, 235, 225, 235, 140],
    ["#92400e", 4, 165, 225, 165, 175, 195, 175, 195, 225],
    ["#0284c7", 4, 140, 158, 158, 158, 158, 176, 140, 176, 140, 158],
  ] },
  { word: "Mobil", cat: "Kendaraan", strokes: [
    ["#2563eb", 5, 85, 185, 95, 145, 135, 140, 155, 110, 225, 110, 250, 140, 285, 150, 285, 185, 85, 185],
    ["#0f172a", 6, 125, 190, 135, 180, 145, 190, 135, 200, 125, 190],
    ["#0f172a", 6, 235, 190, 245, 180, 255, 190, 245, 200, 235, 190],
    ["#facc15", 5, 275, 158, 290, 158],
  ] },
  { word: "Matahari", cat: "Alam", strokes: [
    ["#f59e0b", 6, 180, 110, 210, 122, 222, 152, 210, 182, 180, 194, 150, 182, 138, 152, 150, 122, 180, 110],
    ["#f59e0b", 4, 180, 80, 180, 100], ["#f59e0b", 4, 180, 204, 180, 224],
    ["#f59e0b", 4, 108, 152, 128, 152], ["#f59e0b", 4, 232, 152, 252, 152],
    ["#f59e0b", 4, 130, 102, 144, 116], ["#f59e0b", 4, 216, 188, 230, 202],
    ["#f59e0b", 4, 230, 102, 216, 116], ["#f59e0b", 4, 144, 188, 130, 202],
  ] },
  { word: "Bintang", cat: "Alam", strokes: [
    ["#eab308", 5, 180, 72, 200, 130, 260, 130, 212, 166, 230, 225, 180, 190, 130, 225, 148, 166, 100, 130, 160, 130, 180, 72],
  ] },
  { word: "Pohon", cat: "Alam", strokes: [
    ["#78350f", 8, 180, 230, 180, 155],
    ["#16a34a", 6, 180, 75, 135, 130, 155, 130, 120, 170, 240, 170, 205, 130, 225, 130, 180, 75],
  ] },
  { word: "Kopi", cat: "Minuman", strokes: [
    ["#78350f", 5, 130, 130, 138, 210, 212, 210, 220, 130, 130, 130],
    ["#78350f", 5, 220, 145, 245, 150, 245, 180, 215, 188],
    ["#94a3b8", 3, 155, 115, 160, 95, 155, 80],
    ["#94a3b8", 3, 185, 115, 190, 95, 185, 80],
  ] },
  { word: "Pedang", cat: "Benda", strokes: [
    ["#475569", 6, 180, 65, 192, 95, 190, 180, 170, 180, 168, 95, 180, 65],
    ["#d97706", 6, 140, 180, 220, 180],
    ["#78350f", 7, 180, 180, 180, 228],
  ] },
  { word: "Ikan", cat: "Hewan", strokes: [
    ["#0284c7", 5, 115, 150, 155, 115, 215, 125, 245, 150, 215, 175, 155, 185, 115, 150],
    ["#0284c7", 5, 245, 150, 280, 120, 275, 180, 245, 150],
    ["#0f172a", 5, 145, 142, 148, 142],
  ] },
  { word: "Pizza", cat: "Makanan", strokes: [
    ["#d97706", 6, 120, 95, 240, 95, 180, 225, 120, 95],
    ["#eab308", 5, 132, 112, 228, 112],
    ["#dc2626", 7, 165, 135, 168, 135], ["#dc2626", 7, 198, 145, 201, 145], ["#dc2626", 7, 180, 178, 183, 178],
  ] },
  { word: "Roket", cat: "Antariksa", strokes: [
    ["#e11d48", 5, 180, 65, 208, 115, 208, 185, 152, 185, 152, 115, 180, 65],
    ["#2563eb", 5, 152, 160, 126, 195, 152, 185], ["#2563eb", 5, 208, 160, 234, 195, 208, 185],
    ["#38bdf8", 6, 180, 125, 182, 125],
    ["#f97316", 5, 165, 192, 180, 228, 195, 192],
  ] },
  { word: "Mahkota", cat: "Benda", strokes: [
    ["#eab308", 6, 105, 195, 105, 120, 145, 155, 180, 100, 215, 155, 255, 120, 255, 195, 105, 195],
    ["#dc2626", 6, 180, 168, 182, 168],
  ] },
];

// ============================================================================
// 6. STREET UNDERGROUND RACING (NFSU2-Inspired Lightweight Web Racer)
// ============================================================================

export const RACE_CARS = [
  { id: "r34", name: "Skyline R34 GT-R", color: "#2563eb", neon: "#38bdf8", topSpeed: 295, accel: 1.04, handling: 1.02 },
  { id: "rx7", name: "Mazda RX-7 Spirit", color: "#e11d48", neon: "#fb7185", topSpeed: 288, accel: 1.08, handling: 1.08 },
  { id: "supra", name: "Supra MK4 Twin-T", color: "#f97316", neon: "#fbbf24", topSpeed: 305, accel: 1.0, handling: 0.96 },
  { id: "evo9", name: "Lancer Evo IX", color: "#eab308", neon: "#fde047", topSpeed: 286, accel: 1.06, handling: 1.06 },
  { id: "civic", name: "Civic Type-R Street", color: "#10b981", neon: "#34d399", topSpeed: 278, accel: 1.05, handling: 1.12 },
];

export const RACE_TARGET_DIST = 3000; // 3.0 km sprint underground

export function generateRoomCode(rng = Math.random) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(rng() * chars.length)];
  return out;
}
