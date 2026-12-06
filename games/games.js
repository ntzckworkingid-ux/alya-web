// Arena Game Alya Community (gaya Aktivitas Discord)
// Mencakup: UNO Kartu, Catur, Tebak Kata, Tebak Gambar, Street Underground Racing (ringan tanpa unduh 1GB+), dan Cek Khodam.
// Mendukung mode Solo instan dan Multiplayer Room real-time lewat Firestore (koleksi gameRooms & raceScores).

import {
  checkKhodam,
  UNO_COLORS,
  UNO_COLOR_NAMES,
  createUnoGame,
  canPlayUnoCard,
  unoCardLabel,
  playUnoMove,
  passUnoTurn,
  pickUnoBotMove,
  CHESS_GLYPHS,
  createChessState,
  getLegalChessMoves,
  applyChessMove,
  pickChessBotMove,
  createWordRound,
  guessWordLetter,
  normalizeGuessText,
  DRAW_PROMPTS,
  RACE_CARS,
  RACE_TARGET_DIST,
  generateRoomCode,
} from "./model.mjs";
import { playSfx, isSfxMuted, setSfxMuted, unlockAudio } from "./sfx.js";

const GAMES_META = [
  {
    id: "uno",
    title: "UNO Kartu",
    sub: "Kartu · Solo Bot & Multiplayer",
    desc: "Habiskan kartu di tanganmu dengan aksi +2, +4, Skip, Reverse, dan Wild bersama teman satu room atau lawan bot.",
    accent: "#dc2626",
    glyph: "UNO",
  },
  {
    id: "chess",
    title: "Catur",
    sub: "Papan Strategi · 1v1 & AI Bot",
    desc: "Papan catur lengkap dengan rokade, promosi bidak, deteksi skakmat, mode AI dua tingkat, dan duel 1v1 lewat kode room.",
    accent: "#78350f",
    glyph: "♞",
  },
  {
    id: "word",
    title: "Tebak Kata",
    sub: "Teka-Teki · Solo & Room",
    desc: "Tebak kosakata anime, kuliner Nusantara, game, dan budaya populer dengan petunjuk bertingkat dan skor beruntun.",
    accent: "#2563eb",
    glyph: "AZ",
  },
  {
    id: "draw",
    title: "Tebak Gambar",
    sub: "Kanvas · Sketsa Solo & Multiplayer",
    desc: "Gambar bebas di kanvas dan biarkan teman satu room menebak secara live, atau main Tebak Sketsa otomatis.",
    accent: "#7c3aed",
    glyph: "✎",
  },
  {
    id: "race",
    title: "Underground Street",
    sub: "Balap Malam · Instan Ringan + Multiplayer",
    desc: "Balapan jalanan malam terinspirasi NFS Underground 2 dengan Nitro (NOS), garasi mobil tuner, dan papan peringkat — langsung main tanpa unduh 1GB+.",
    accent: "#0284c7",
    glyph: "NOS",
  },
  {
    id: "khodam",
    title: "Cek Khodam",
    sub: "Hiburan · Bagikan ke Chat",
    desc: "Cek khodam pendampingmu atau anggota komunitas lain, lihat tingkat kelangkaan aura, lalu pamerkan hasilnya ke Global Chat.",
    accent: "#b45309",
    glyph: "✦",
  },
];

export function createGames({ h, db, ts, state, toast, sendChat }) {
  let root = null;
  let activeGame = null;
  let cleanups = [];
  let lobbyOff = null;
  let openRooms = [];

  const me = () => {
    const S = state();
    return {
      uid: S.uid || "guest",
      name: (S.users && S.uid && S.users[S.uid]?.name) || "Member",
    };
  };

  function cleanupGame() {
    while (cleanups.length) {
      const fn = cleanups.pop();
      try { fn(); } catch {}
    }
  }

  function destroy() {
    cleanupGame();
    if (lobbyOff) {
      try { lobbyOff(); } catch {}
      lobbyOff = null;
    }
    root = null;
  }

  function roomRef(code) {
    return db.collection("gameRooms").doc(String(code || "").toUpperCase());
  }

  function mount(container) {
    destroy();
    root = h("div", { class: "gm" });
    container.append(root);
    // Pantau daftar room multiplayer aktif
    try {
      lobbyOff = db
        .collection("gameRooms")
        .orderBy("updatedAt", "desc")
        .limit(20)
        .onSnapshot(
          snap => {
            openRooms = snap.docs
              .map(d => ({ id: d.id, ...d.data() }))
              .filter(r => r.status !== "closed");
            if (!activeGame && root) renderLobby();
          },
          () => {}
        );
    } catch {}
    if (activeGame) openGame(activeGame);
    else renderLobby();
  }

  function soundToggleBtn() {
    const btn = h(
      "button",
      {
        type: "button",
        class: "gm-btn sm",
        onclick: () => {
          unlockAudio();
          const next = !isSfxMuted();
          setSfxMuted(next);
          if (!next) playSfx("tap");
          btn.textContent = next ? "Suara: Mati" : "Suara: Nyala";
        },
      },
      isSfxMuted() ? "Suara: Mati" : "Suara: Nyala"
    );
    return btn;
  }

  // ==========================================================================
  // LOBI ARENA GAME
  // ==========================================================================
  function renderLobby() {
    if (!root) return;
    cleanupGame();
    activeGame = null;
    const joinIn = h("input", {
      placeholder: "KODE ROOM",
      maxLength: 8,
      "aria-label": "Kode room multiplayer",
    });

    async function joinByCode() {
      const code = joinIn.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (code.length < 4) return toast("Masukkan kode room yang benar");
      try {
        const snap = await roomRef(code).get();
        if (!snap.exists) return toast("Room " + code + " tidak ditemukan");
        const data = snap.data();
        openGame(data.game, code);
      } catch (e) {
        toast("Gagal masuk room: " + (e?.message || "cek aturan Firestore"));
      }
    }

    const header = h(
      "div",
      { class: "gm-head" },
      h(
        "div",
        { class: "gm-head-l" },
        h(
          "div",
          {},
          h("h2", {}, "Arena Game Komunitas"),
          h("p", {}, "Main bareng ala Aktivitas Discord — UNO, Catur, Tebak Kata, Tebak Gambar, Balap Underground, dan Cek Khodam.")
        )
      ),
      h("div", { class: "gm-head-r" }, soundToggleBtn())
    );

    const grid = h(
      "div",
      { class: "gm-grid" },
      ...GAMES_META.map(g =>
        h(
          "button",
          {
            type: "button",
            class: "gm-card",
            onclick: () => {
              unlockAudio();
              playSfx("tap");
              openGame(g.id);
            },
          },
          h(
            "div",
            { class: "gm-card-top" },
            h("span", { class: "gm-card-ico", style: `background:${g.accent}` }, g.glyph),
            h("div", {}, h("h3", {}, g.title), h("div", { class: "gm-card-meta" }, g.sub))
          ),
          h("p", {}, g.desc),
          h("div", { class: "gm-card-foot" }, h("span", {}, "Main sekarang"), h("span", {}, "→"))
        )
      )
    );

    const roomBar = h(
      "div",
      { class: "gm-roombar" },
      h("strong", {}, "Gabung Room Multiplayer"),
      joinIn,
      h("button", { type: "button", class: "gm-btn pri sm", onclick: joinByCode }, "Masuk Room")
    );

    const roomList = openRooms.length
      ? h(
          "div",
          { class: "gm-rooms" },
          ...openRooms.slice(0, 8).map(r => {
            const gm = GAMES_META.find(x => x.id === r.game);
            const pCount = Array.isArray(r.players) ? r.players.length : 1;
            return h(
              "div",
              { class: "gm-room-item" },
              h(
                "div",
                {},
                h("b", {}, `${gm ? gm.title : r.game} · `, h("span", { class: "gm-mono" }, r.id)),
                h("small", {}, `Host: ${r.hostName || "Member"} · ${pCount} pemain`)
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "gm-btn sm pri",
                  onclick: () => openGame(r.game, r.id),
                },
                "Gabung"
              )
            );
          })
        )
      : h("p", { style: "color:var(--gm-soft);font-size:13px;margin:0 4px" }, "Belum ada room terbuka saat ini. Buka salah satu game lalu klik Buat Room untuk mabar.");

    root.replaceChildren(header, grid, roomBar, roomList);
  }

  function openGame(gameId, roomCode = null) {
    if (!root) return;
    cleanupGame();
    activeGame = gameId;
    const meta = GAMES_META.find(g => g.id === gameId) || GAMES_META[0];
    const stage = h("div", { class: "gm-stage" });
    const header = h(
      "div",
      { class: "gm-head" },
      h(
        "div",
        { class: "gm-head-l" },
        h("button", { type: "button", class: "gm-btn sm", onclick: () => { playSfx("tap"); renderLobby(); } }, "← Lobi"),
        h("div", {}, h("h2", {}, meta.title), h("p", {}, meta.sub))
      ),
      h("div", { class: "gm-head-r" }, soundToggleBtn())
    );
    root.replaceChildren(header, stage);

    if (gameId === "uno") mountUno(stage, roomCode);
    else if (gameId === "chess") mountChess(stage, roomCode);
    else if (gameId === "word") mountWord(stage, roomCode);
    else if (gameId === "draw") mountDraw(stage, roomCode);
    else if (gameId === "race") mountRace(stage, roomCode);
    else if (gameId === "khodam") mountKhodam(stage);
  }

  // Helper multiplayer room untuk UNO / Chess / Word / Draw / Race
  async function createSharedRoom(gameId, initialPayload) {
    const u = me();
    const code = generateRoomCode();
    const doc = {
      game: gameId,
      hostUid: u.uid,
      hostName: u.name.slice(0, 32),
      status: "open",
      players: [{ id: u.uid, name: u.name.slice(0, 24) }],
      payload: JSON.stringify(initialPayload),
      updatedAt: ts(),
    };
    await roomRef(code).set(doc);
    toast("Room " + code + " dibuat! Bagikan kodenya ke teman.");
    if (sendChat) {
      // opsional: user bisa klik tombol bagikan ke chat
    }
    return code;
  }

  function shareRoomToChat(gameTitle, code) {
    if (!sendChat) return toast("Kode room: " + code);
    sendChat({ text: `🎮 Ayo mabar ${gameTitle}! Masuk Arena Game lalu masukkan kode room: ${code}` });
    toast("Undangan room dikirim ke Global Chat!");
  }

  // ==========================================================================
  // 1. UNO KARTU (Solo vs Bot & Multiplayer Room)
  // ==========================================================================
  function mountUno(stage, initialCode) {
    const u = me();
    let mode = initialCode ? "mp" : "solo";
    let roomCode = initialCode || "";
    let roomOff = null;
    let roomDoc = null;
    let game = createUnoGame([
      { id: u.uid, name: u.name, bot: false },
      { id: "bot-alya", name: "Alya Bot", bot: true },
      { id: "bot-sasuke", name: "Sasuke Bot", bot: true },
    ]);
    let pendingWild = null;
    let botTimer = null;

    cleanups.push(() => {
      clearTimeout(botTimer);
      if (roomOff) roomOff();
    });

    async function saveMp(nextState, extra = {}) {
      if (!roomCode) return;
      try {
        await roomRef(roomCode).update({
          payload: JSON.stringify(nextState),
          updatedAt: ts(),
          ...extra,
        });
      } catch (e) {
        toast("Gagal sinkron UNO: " + (e?.message || ""));
      }
    }

    function connectRoom(code) {
      if (roomOff) roomOff();
      mode = "mp";
      roomCode = code;
      roomOff = roomRef(code).onSnapshot(
        async snap => {
          if (!snap.exists) {
            toast("Room tidak ditemukan");
            mode = "solo";
            roomCode = "";
            draw();
            return;
          }
          roomDoc = snap.data();
          const players = Array.isArray(roomDoc.players) ? roomDoc.players : [];
          if (!players.some(p => p.id === u.uid) && players.length < 4 && roomDoc.status === "open") {
            const nextPlayers = [...players, { id: u.uid, name: u.name.slice(0, 24) }];
            await roomRef(code).update({ players: nextPlayers, updatedAt: ts() }).catch(() => {});
            return;
          }
          try {
            const parsed = JSON.parse(roomDoc.payload || "null");
            if (parsed && parsed.hands) game = parsed;
          } catch {}
          draw();
        },
        () => toast("Gagal membaca room UNO")
      );
    }

    function scheduleBot() {
      clearTimeout(botTimer);
      if (mode !== "solo" || game.winner) return;
      const cur = game.players[game.turn];
      if (!cur || !cur.bot) return;
      botTimer = setTimeout(() => {
        const move = pickUnoBotMove(game, cur.id);
        if (move.action === "play") {
          const r = playUnoMove(game, cur.id, move.cardId, move.color);
          playSfx(r.won ? "win" : "card");
        } else {
          passUnoTurn(game, cur.id);
          playSfx("tap");
        }
        draw();
        scheduleBot();
      }, 750);
    }

    function playCard(card) {
      if (game.winner) return;
      if (card.c === "wild") {
        pendingWild = card.id;
        draw();
        return;
      }
      const r = playUnoMove(game, u.uid, card.id, card.c);
      if (!r.ok) return toast(r.error);
      playSfx(r.won ? "win" : (game.hands[u.uid]?.length === 1 ? "uno" : "card"));
      if (mode === "mp") saveMp(game);
      else scheduleBot();
      draw();
    }

    function pickWildColor(col) {
      if (!pendingWild) return;
      const cid = pendingWild;
      pendingWild = null;
      const r = playUnoMove(game, u.uid, cid, col);
      if (!r.ok) return toast(r.error);
      playSfx(r.won ? "win" : "card");
      if (mode === "mp") saveMp(game);
      else scheduleBot();
      draw();
    }

    function drawCard() {
      const r = passUnoTurn(game, u.uid);
      if (!r.ok) return toast("Belum giliranmu");
      playSfx("tap");
      if (mode === "mp") saveMp(game);
      else scheduleBot();
      draw();
    }

    function draw() {
      const top = game.discard[game.discard.length - 1];
      const cur = game.players[game.turn];
      const myTurn = !game.winner && cur && cur.id === u.uid;
      const myHand = game.hands[u.uid] || [];

      const bar = h(
        "div",
        { class: "gm-bar" },
        h(
          "div",
          { class: "gm-bar-info" },
          h("strong", {}, mode === "mp" ? `Room UNO ${roomCode}` : "Mode Solo vs 2 Bot"),
          h("span", {}, `Warna aktif: ${UNO_COLOR_NAMES[game.activeColor]}`),
          h("span", {}, `Arah: ${game.dir === 1 ? "Searah ↻" : "Berbalik ↺"}`)
        ),
        h(
          "div",
          { class: "gm-head-r" },
          mode === "solo"
            ? h(
                "button",
                {
                  type: "button",
                  class: "gm-btn sm pri",
                  onclick: async () => {
                    try {
                      const code = await createSharedRoom("uno", { waiting: true });
                      connectRoom(code);
                    } catch (e) {
                      toast("Gagal buat room: " + (e?.message || ""));
                    }
                  },
                },
                "Buat Room Mabar"
              )
            : h(
                "button",
                { type: "button", class: "gm-btn sm", onclick: () => shareRoomToChat("UNO", roomCode) },
                "Bagikan Kode"
              ),
          h(
            "button",
            {
              type: "button",
              class: "gm-btn sm",
              onclick: () => {
                pendingWild = null;
                if (mode === "mp" && roomDoc) {
                  const ps = (roomDoc.players || []).map(p => ({ id: p.id, name: p.name, bot: false }));
                  if (ps.length < 2) ps.push({ id: "bot-alya", name: "Alya Bot", bot: true });
                  game = createUnoGame(ps);
                  saveMp(game, { status: "playing" });
                } else {
                  game = createUnoGame([
                    { id: u.uid, name: u.name, bot: false },
                    { id: "bot-alya", name: "Alya Bot", bot: true },
                    { id: "bot-sasuke", name: "Sasuke Bot", bot: true },
                  ]);
                }
                playSfx("card");
                draw();
              },
            },
            mode === "mp" && roomDoc?.status === "open" ? "Mulai Game Room" : "Main Ulang"
          )
        )
      );

      // Jika room multiplayer masih menunggu host memulai
      if (mode === "mp" && roomDoc && roomDoc.status === "open" && (!game.hands || !game.hands[u.uid])) {
        const ps = roomDoc.players || [];
        stage.replaceChildren(
          bar,
          h(
            "div",
            { class: "gm-status" },
            h("span", {}, `Menunggu pemain di Room ${roomCode} (${ps.length}/4): ${ps.map(p => p.name).join(", ")}`),
            h(
              "button",
              {
                type: "button",
                class: "gm-btn sm ok",
                onclick: () => {
                  const list = ps.map(p => ({ id: p.id, name: p.name, bot: false }));
                  if (list.length < 2) return toast("Minimal 2 pemain untuk mulai mabar UNO");
                  game = createUnoGame(list);
                  saveMp(game, { status: "playing" });
                },
              },
              "Mulai Sekarang"
            )
          )
        );
        return;
      }

      const opps = h(
        "div",
        { class: "uno-opps" },
        ...game.players
          .filter(p => p.id !== u.uid)
          .map(p =>
            h(
              "div",
              { class: "uno-opp" + (cur && cur.id === p.id ? " turn" : "") },
              h("strong", {}, p.name),
              h("span", { class: "gm-mono" }, `${(game.hands[p.id] || []).length} kartu`)
            )
          )
      );

      const center = h(
        "div",
        { class: "uno-center" },
        h(
          "div",
          { class: "uno-pile" },
          h(
            "button",
            {
              type: "button",
              class: "uno-card back" + (myTurn ? " playable" : ""),
              disabled: !myTurn,
              onclick: drawCard,
            },
            "AMBIL"
          ),
          h("span", {}, `Dek (${game.deck.length})`)
        ),
        h(
          "div",
          { class: "uno-pile" },
          h(
            "div",
            { class: `uno-card c-${top.c === "wild" ? game.activeColor : top.c}` },
            h("small", {}, unoCardLabel(top.v)),
            unoCardLabel(top.v)
          ),
          h("span", {}, `Aktif: ${UNO_COLOR_NAMES[game.activeColor]}`)
        )
      );

      const colorPicker = pendingWild
        ? h(
            "div",
            { class: "uno-color-pick" },
            h("strong", {}, "Pilih warna Wild:"),
            ...UNO_COLORS.map(c =>
              h(
                "button",
                {
                  type: "button",
                  class: `uno-cbtn c-${c}`,
                  style: `background:${c === "red" ? "#dc2626" : c === "blue" ? "#2563eb" : c === "green" ? "#16a34a" : "#d97706"}`,
                  onclick: () => pickWildColor(c),
                },
                UNO_COLOR_NAMES[c]
              )
            )
          )
        : null;

      const handEl = h(
        "div",
        { class: "uno-hand" },
        ...myHand.map(card => {
          const ok = myTurn && canPlayUnoCard(card, top, game.activeColor);
          return h(
            "button",
            {
              type: "button",
              class: `uno-card c-${card.c} ${ok ? "playable" : "dim"}`,
              disabled: !ok,
              onclick: () => playCard(card),
            },
            h("small", {}, unoCardLabel(card.v)),
            unoCardLabel(card.v)
          );
        })
      );

      const status = h(
        "div",
        { class: "gm-status" },
        h("span", {}, game.winner ? `🏆 ${game.log}` : `${myTurn ? "Giliranmu! " : `Giliran ${cur?.name || "..."} · `}${game.log}`),
        myHand.length === 1 && !game.winner
          ? h("button", { type: "button", class: "gm-btn sm warn", onclick: () => { playSfx("uno"); toast("UNO!!"); } }, "Teriak UNO!")
          : null
      );

      stage.replaceChildren(
        bar,
        status,
        h("div", { class: "uno-table" }, opps, center, colorPicker, handEl)
      );
    }

    if (initialCode) connectRoom(initialCode);
    else draw();
  }

  // ==========================================================================
  // 2. CATUR (Solo vs AI Bot & Multiplayer 1v1 Room)
  // ==========================================================================
  function mountChess(stage, initialCode) {
    const u = me();
    let mode = initialCode ? "mp" : "solo";
    let roomCode = initialCode || "";
    let myColor = "w";
    let botDepth = 2;
    let roomOff = null;
    let chess = createChessState();
    let selected = null;
    let legalTargets = [];
    let botTimer = null;

    cleanups.push(() => {
      clearTimeout(botTimer);
      if (roomOff) roomOff();
    });

    async function saveChessMp() {
      if (!roomCode) return;
      await roomRef(roomCode)
        .update({ payload: JSON.stringify(chess), updatedAt: ts() })
        .catch(() => toast("Gagal kirim langkah catur"));
    }

    function connectChessRoom(code) {
      if (roomOff) roomOff();
      mode = "mp";
      roomCode = code;
      roomOff = roomRef(code).onSnapshot(
        async snap => {
          if (!snap.exists) {
            toast("Room catur tidak ditemukan");
            mode = "solo";
            roomCode = "";
            draw();
            return;
          }
          const d = snap.data();
          const players = Array.isArray(d.players) ? d.players : [];
          if (!players.some(p => p.id === u.uid) && players.length < 2) {
            await roomRef(code)
              .update({ players: [...players, { id: u.uid, name: u.name.slice(0, 24) }], status: "playing", updatedAt: ts() })
              .catch(() => {});
            return;
          }
          myColor = players[0]?.id === u.uid ? "w" : "b";
          try {
            const parsed = JSON.parse(d.payload || "null");
            if (parsed && parsed.board) chess = parsed;
          } catch {}
          selected = null;
          legalTargets = [];
          draw();
        },
        () => toast("Gagal menghubungkan room catur")
      );
    }

    function triggerChessBot() {
      clearTimeout(botTimer);
      if (mode !== "solo" || chess.turn !== "b" || chess.status === "checkmate" || chess.status === "stalemate") return;
      botTimer = setTimeout(() => {
        const mv = pickChessBotMove(chess, botDepth);
        if (mv) {
          const next = applyChessMove(chess, mv.fr, mv.fc, mv.tr, mv.tc);
          if (next) {
            chess = next;
            if (chess.status === "checkmate") playSfx("win");
            else if (chess.status === "check") playSfx("check");
            else if (chess.lastMove?.captured) playSfx("capture");
            else playSfx("move");
          }
        }
        draw();
      }, 420);
    }

    function onSquareClick(r, c) {
      if (chess.status === "checkmate" || chess.status === "stalemate") return;
      if (mode === "solo" && chess.turn !== "w") return;
      if (mode === "mp" && chess.turn !== myColor) return toast("Menunggu giliran lawan");

      if (selected) {
        const move = legalTargets.find(m => m.tr === r && m.tc === c);
        if (move) {
          const next = applyChessMove(chess, selected[0], selected[1], r, c);
          if (next) {
            chess = next;
            selected = null;
            legalTargets = [];
            if (chess.status === "checkmate") playSfx("win");
            else if (chess.status === "check") playSfx("check");
            else if (chess.lastMove?.captured) playSfx("capture");
            else playSfx("move");
            if (mode === "mp") saveChessMp();
            else triggerChessBot();
            draw();
            return;
          }
        }
      }

      const piece = chess.board[r][c];
      if (piece && piece[0] === chess.turn) {
        selected = [r, c];
        legalTargets = getLegalChessMoves(chess, r, c);
        playSfx("tap");
      } else {
        selected = null;
        legalTargets = [];
      }
      draw();
    }

    function draw() {
      const turnText =
        chess.status === "checkmate"
          ? `Skakmat! ${chess.winner === "w" ? "Putih" : "Hitam"} menang`
          : chess.status === "stalemate"
          ? "Seri (Stalemate)"
          : `${chess.turn === "w" ? "Giliran Putih" : "Giliran Hitam"}${chess.status === "check" ? " · SKAK!" : ""}`;

      const bar = h(
        "div",
        { class: "gm-bar" },
        h(
          "div",
          { class: "gm-bar-info" },
          h("strong", {}, mode === "mp" ? `Catur 1v1 · Room ${roomCode} (${myColor === "w" ? "Putih" : "Hitam"})` : "Catur vs AI Bot"),
          h("span", {}, turnText)
        ),
        h(
          "div",
          { class: "gm-head-r" },
          mode === "solo"
            ? h(
                "button",
                {
                  type: "button",
                  class: "gm-btn sm",
                  onclick: () => {
                    botDepth = botDepth === 1 ? 2 : 1;
                    draw();
                  },
                },
                botDepth === 1 ? "AI: Santai" : "AI: Normal"
              )
            : null,
          mode === "solo"
            ? h(
                "button",
                {
                  type: "button",
                  class: "gm-btn sm pri",
                  onclick: async () => {
                    try {
                      chess = createChessState();
                      const code = await createSharedRoom("chess", chess);
                      connectChessRoom(code);
                    } catch (e) {
                      toast("Gagal buat room catur: " + (e?.message || ""));
                    }
                  },
                },
                "Buat Room 1v1"
              )
            : h(
                "button",
                { type: "button", class: "gm-btn sm", onclick: () => shareRoomToChat("Catur", roomCode) },
                "Bagikan Kode"
              ),
          h(
            "button",
            {
              type: "button",
              class: "gm-btn sm",
              onclick: () => {
                chess = createChessState();
                selected = null;
                legalTargets = [];
                if (mode === "mp") saveChessMp();
                draw();
              },
            },
            "Reset Papan"
          )
        )
      );

      const boardEl = h("div", { class: "ch-board", role: "grid", "aria-label": "Papan catur" });
      const rows = myColor === "b" && mode === "mp" ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
      const cols = myColor === "b" && mode === "mp" ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

      for (const r of rows) {
        for (const c of cols) {
          const p = chess.board[r][c];
          const isSel = selected && selected[0] === r && selected[1] === c;
          const isCan = legalTargets.some(m => m.tr === r && m.tc === c);
          const isLast = chess.lastMove && ((chess.lastMove.fr === r && chess.lastMove.fc === c) || (chess.lastMove.tr === r && chess.lastMove.tc === c));
          const isChk = chess.status === "check" && p === chess.turn + "K";
          const cls = `ch-sq ${(r + c) % 2 === 0 ? "light" : "dark"}${isSel ? " sel" : ""}${isLast ? " last" : ""}${isCan ? " can" : ""}${isCan && p ? " occ" : ""}${isChk ? " chk" : ""}`;
          boardEl.append(
            h(
              "button",
              {
                type: "button",
                class: cls,
                "aria-label": `Kotak ${"abcdefgh"[c]}${8 - r}`,
                onclick: () => onSquareClick(r, c),
              },
              p ? h("span", { class: p[0] === "w" ? "ch-piece-w" : "ch-piece-b" }, CHESS_GLYPHS[p]) : ""
            )
          );
        }
      }

      const side = h(
        "div",
        { class: "ch-side" },
        h("div", { class: "gm-status" }, h("span", {}, turnText)),
        h("div", {}, h("small", { style: "color:var(--gm-soft)" }, "Bidak dimakan Putih"), h("div", { class: "ch-caps" }, chess.captured.w.map(p => CHESS_GLYPHS[p]).join(" ") || "—")),
        h("div", {}, h("small", { style: "color:var(--gm-soft)" }, "Bidak dimakan Hitam"), h("div", { class: "ch-caps" }, chess.captured.b.map(p => CHESS_GLYPHS[p]).join(" ") || "—")),
        h("div", {}, h("small", { style: "color:var(--gm-soft)" }, `Riwayat langkah (${chess.history.length})`), h("div", { class: "ch-moves" }, ...chess.history.map((m, i) => h("span", {}, `${i + 1}. ${m}`))))
      );

      stage.replaceChildren(bar, h("div", { class: "ch-wrap" }, boardEl, side));
    }

    if (initialCode) connectChessRoom(initialCode);
    else draw();
  }

  // ==========================================================================
  // 3. TEBAK KATA (Solo & Multiplayer Room)
  // ==========================================================================
  function mountWord(stage, initialCode) {
    let mode = initialCode ? "mp" : "solo";
    let roomCode = initialCode || "";
    let roomOff = null;
    let streak = 0;
    let round = createWordRound();

    const onKey = e => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (/^[a-zA-Z]$/.test(e.key) && round.status === "playing") {
        pickLetter(e.key.toUpperCase());
      }
    };
    window.addEventListener("keydown", onKey);
    cleanups.push(() => {
      window.removeEventListener("keydown", onKey);
      if (roomOff) roomOff();
    });

    async function syncWordMp() {
      if (!roomCode) return;
      await roomRef(roomCode)
        .update({ payload: JSON.stringify(round), updatedAt: ts() })
        .catch(() => {});
    }

    function connectWordRoom(code) {
      if (roomOff) roomOff();
      mode = "mp";
      roomCode = code;
      roomOff = roomRef(code).onSnapshot(snap => {
        if (!snap.exists) return;
        try {
          const parsed = JSON.parse(snap.data().payload || "null");
          if (parsed && parsed.word) round = parsed;
        } catch {}
        draw();
      }, () => {});
    }

    function pickLetter(ch) {
      if (round.status !== "playing" || round.guessed.includes(ch)) return;
      round = guessWordLetter(round, ch);
      if (round.status === "won") {
        streak++;
        playSfx("win");
      } else if (round.status === "lost") {
        streak = 0;
        playSfx("wrong");
      } else {
        playSfx(round.lastHit ? "correct" : "wrong");
      }
      if (mode === "mp") syncWordMp();
      draw();
    }

    function revealOneHint() {
      if (round.status !== "playing") return;
      round.hintLevel = Math.min(2, round.hintLevel + 1);
      if (round.hintLevel === 2) {
        const unguessed = [...round.word].find(l => !round.guessed.includes(l));
        if (unguessed) {
          round = guessWordLetter(round, unguessed);
          if (mode === "mp") syncWordMp();
        }
      }
      playSfx("tap");
      draw();
    }

    function draw() {
      const bar = h(
        "div",
        { class: "gm-bar" },
        h(
          "div",
          { class: "gm-bar-info" },
          h("strong", {}, mode === "mp" ? `Room Tebak Kata ${roomCode}` : "Tebak Kata"),
          h("span", {}, `Kategori: ${round.cat}`),
          h("span", { class: "gm-mono" }, `Nyawa: ${round.maxWrong - round.wrong}/${round.maxWrong}`),
          h("span", { class: "gm-mono" }, `Streak: ${streak}`)
        ),
        h(
          "div",
          { class: "gm-head-r" },
          h("button", { type: "button", class: "gm-btn sm", disabled: round.status !== "playing", onclick: revealOneHint }, round.hintLevel === 0 ? "Petunjuk" : "Buka 1 Huruf"),
          mode === "solo"
            ? h(
                "button",
                {
                  type: "button",
                  class: "gm-btn sm pri",
                  onclick: async () => {
                    try {
                      const code = await createSharedRoom("word", round);
                      connectWordRoom(code);
                    } catch (e) {
                      toast("Gagal buat room: " + (e?.message || ""));
                    }
                  },
                },
                "Buat Room Mabar"
              )
            : h("button", { type: "button", class: "gm-btn sm", onclick: () => shareRoomToChat("Tebak Kata", roomCode) }, "Bagikan Kode"),
          h(
            "button",
            {
              type: "button",
              class: "gm-btn sm ok",
              onclick: () => {
                round = createWordRound();
                if (mode === "mp") syncWordMp();
                playSfx("tap");
                draw();
              },
            },
            "Kata Berikutnya"
          )
        )
      );

      const slots = h(
        "div",
        { class: "wd-word" },
        ...[...round.word].map(l => {
          const show = round.guessed.includes(l) || round.status === "lost";
          return h("span", { class: "wd-slot" + (show ? " rev" : "") }, show ? l : "");
        })
      );

      const clue = h(
        "div",
        { class: "gm-status" },
        h(
          "span",
          {},
          round.status === "won"
            ? `🎉 Benar! Katanya adalah ${round.word}.`
            : round.status === "lost"
            ? `Kesempatan habis! Jawabannya adalah ${round.word}.`
            : round.hintLevel >= 1
            ? `Petunjuk: ${round.hint}`
            : `Tebak kata bertema ${round.cat} (${round.word.length} huruf). Ketik huruf atau klik tombol di bawah.`
        )
      );

      const keys = h(
        "div",
        { class: "wd-keys" },
        ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(ch => {
          const used = round.guessed.includes(ch);
          const hit = used && round.word.includes(ch);
          return h(
            "button",
            {
              type: "button",
              class: "wd-key" + (used ? (hit ? " hit" : " miss") : ""),
              disabled: used || round.status !== "playing",
              onclick: () => pickLetter(ch),
            },
            ch
          );
        })
      );

      stage.replaceChildren(bar, clue, slots, keys);
    }

    if (initialCode) connectWordRoom(initialCode);
    else draw();
  }

  // ==========================================================================
  // 4. TEBAK GAMBAR (Kanvas Multiplayer Room + Tebak Sketsa Solo)
  // ==========================================================================
  function mountDraw(stage, initialCode) {
    const u = me();
    let mode = initialCode ? "mp" : "solo-guess"; // solo-guess | solo-free | mp
    let roomCode = initialCode || "";
    let roomOff = null;
    let drawerUid = u.uid;
    let promptIdx = Math.floor(Math.random() * DRAW_PROMPTS.length);
    let currentPrompt = DRAW_PROMPTS[promptIdx];
    let strokes = [];
    let guesses = [];
    let score = 0;
    let solved = false;
    let brushColor = "#1e293b";
    let brushSize = 5;
    let animTimer = null;

    const canvas = h("canvas", { class: "dr-canvas", width: 360, height: 270 });
    const ctx2d = canvas.getContext("2d");

    cleanups.push(() => {
      clearInterval(animTimer);
      if (roomOff) roomOff();
    });

    function redrawCanvas(list = strokes) {
      ctx2d.fillStyle = "#ffffff";
      ctx2d.fillRect(0, 0, canvas.width, canvas.height);
      ctx2d.lineCap = "round";
      ctx2d.lineJoin = "round";
      for (const st of list) {
        if (!Array.isArray(st) || st.length < 4) continue;
        ctx2d.strokeStyle = st[0] || "#1e293b";
        ctx2d.lineWidth = Number(st[1]) || 4;
        ctx2d.beginPath();
        ctx2d.moveTo(st[2], st[3]);
        for (let i = 4; i < st.length; i += 2) {
          ctx2d.lineTo(st[i], st[i + 1]);
        }
        ctx2d.stroke();
      }
    }

    function startSoloSketch() {
      clearInterval(animTimer);
      solved = false;
      promptIdx = (promptIdx + 1) % DRAW_PROMPTS.length;
      currentPrompt = DRAW_PROMPTS[promptIdx];
      strokes = [];
      redrawCanvas([]);
      let sIdx = 0;
      animTimer = setInterval(() => {
        if (sIdx >= currentPrompt.strokes.length) {
          clearInterval(animTimer);
          return;
        }
        strokes.push(currentPrompt.strokes[sIdx++]);
        redrawCanvas(strokes);
      }, 650);
    }

    // Pointer drawing pada kanvas
    let drawing = false;
    let curStroke = null;
    function getPt(e) {
      const r = canvas.getBoundingClientRect();
      return [
        Math.round(((e.clientX - r.left) / r.width) * canvas.width),
        Math.round(((e.clientY - r.top) / r.height) * canvas.height),
      ];
    }
    const canDrawNow = () => mode === "solo-free" || (mode === "mp" && drawerUid === u.uid);

    canvas.addEventListener("pointerdown", e => {
      if (!canDrawNow()) return;
      drawing = true;
      canvas.setPointerCapture?.(e.pointerId);
      const [x, y] = getPt(e);
      curStroke = [brushColor, brushSize, x, y, x + 0.1, y + 0.1];
      strokes.push(curStroke);
      redrawCanvas(strokes);
    });
    canvas.addEventListener("pointermove", e => {
      if (!drawing || !curStroke) return;
      const [x, y] = getPt(e);
      if (curStroke.length < 180) {
        curStroke.push(x, y);
        redrawCanvas(strokes);
      }
    });
    const finishStroke = () => {
      if (!drawing) return;
      drawing = false;
      curStroke = null;
      if (mode === "mp" && roomCode) syncDrawMp();
    };
    canvas.addEventListener("pointerup", finishStroke);
    canvas.addEventListener("pointercancel", finishStroke);

    async function syncDrawMp() {
      if (!roomCode) return;
      await roomRef(roomCode)
        .update({
          payload: JSON.stringify({
            drawerUid,
            word: currentPrompt.word,
            cat: currentPrompt.cat,
            strokes: strokes.slice(-45),
            guesses: guesses.slice(-20),
            solved,
          }),
          updatedAt: ts(),
        })
        .catch(() => {});
    }

    function connectDrawRoom(code) {
      if (roomOff) roomOff();
      clearInterval(animTimer);
      mode = "mp";
      roomCode = code;
      roomOff = roomRef(code).onSnapshot(snap => {
        if (!snap.exists) return;
        const d = snap.data();
        try {
          const p = JSON.parse(d.payload || "null");
          if (p) {
            drawerUid = p.drawerUid || d.hostUid;
            currentPrompt = { word: p.word || "Kucing", cat: p.cat || "Umum", strokes: [] };
            strokes = Array.isArray(p.strokes) ? p.strokes : [];
            guesses = Array.isArray(p.guesses) ? p.guesses : [];
            solved = !!p.solved;
            redrawCanvas(strokes);
          }
        } catch {}
        drawUi();
      }, () => {});
    }

    const logEl = h("div", { class: "dr-log" });
    const guessInput = h("input", { placeholder: "Ketik tebakanmu..." });
    const guessForm = h(
      "form",
      {
        class: "dr-form",
        onsubmit: e => {
          e.preventDefault();
          const txt = guessInput.value.trim();
          if (!txt) return;
          guessInput.value = "";
          const match = normalizeGuessText(txt) === normalizeGuessText(currentPrompt.word);
          if (match && !solved) {
            solved = true;
            score += 100;
            guesses.push({ by: u.name, text: `Benar! Jawabannya ${currentPrompt.word} (+100)`, ok: true });
            playSfx("win");
          } else {
            guesses.push({ by: u.name, text: txt, ok: false });
            playSfx(match ? "correct" : "tap");
          }
          if (mode === "mp") syncDrawMp();
          drawUi();
        },
      },
      guessInput,
      h("button", { type: "submit", class: "gm-btn sm pri" }, "Tebak")
    );

    const PALETTE = ["#1e293b", "#dc2626", "#2563eb", "#16a34a", "#eab308", "#9333ea", "#f97316", "#ffffff"];

    function drawUi() {
      const amDrawer = canDrawNow();
      const bar = h(
        "div",
        { class: "gm-bar" },
        h(
          "div",
          { class: "gm-bar-info" },
          h("strong", {}, mode === "mp" ? `Room Tebak Gambar ${roomCode}` : mode === "solo-free" ? "Mode Gambar Bebas" : "Tebak Sketsa Otomatis"),
          h("span", {}, `Kategori: ${currentPrompt.cat}`),
          h("span", { class: "gm-mono" }, `Skor: ${score}`)
        ),
        h(
          "div",
          { class: "gm-head-r" },
          mode !== "mp"
            ? h(
                "button",
                {
                  type: "button",
                  class: "gm-btn sm",
                  onclick: () => {
                    mode = mode === "solo-guess" ? "solo-free" : "solo-guess";
                    clearInterval(animTimer);
                    strokes = [];
                    solved = false;
                    if (mode === "solo-guess") startSoloSketch();
                    else redrawCanvas([]);
                    drawUi();
                  },
                },
                mode === "solo-guess" ? "Mode Gambar Bebas" : "Mode Tebak Sketsa"
              )
            : null,
          mode !== "mp"
            ? h(
                "button",
                {
                  type: "button",
                  class: "gm-btn sm pri",
                  onclick: async () => {
                    try {
                      drawerUid = u.uid;
                      strokes = [];
                      guesses = [];
                      solved = false;
                      const code = await createSharedRoom("draw", {
                        drawerUid: u.uid,
                        word: currentPrompt.word,
                        cat: currentPrompt.cat,
                        strokes: [],
                        guesses: [],
                        solved: false,
                      });
                      connectDrawRoom(code);
                    } catch (e) {
                      toast("Gagal buat room gambar: " + (e?.message || ""));
                    }
                  },
                },
                "Buat Room Mabar"
              )
            : h("button", { type: "button", class: "gm-btn sm", onclick: () => shareRoomToChat("Tebak Gambar", roomCode) }, "Bagikan Kode"),
          h(
            "button",
            {
              type: "button",
              class: "gm-btn sm ok",
              onclick: () => {
                promptIdx = (promptIdx + 1) % DRAW_PROMPTS.length;
                currentPrompt = DRAW_PROMPTS[promptIdx];
                strokes = [];
                solved = false;
                if (mode === "solo-guess") startSoloSketch();
                else redrawCanvas([]);
                if (mode === "mp") {
                  drawerUid = u.uid;
                  syncDrawMp();
                }
                drawUi();
              },
            },
            "Ronde Baru"
          )
        )
      );

      const status = h(
        "div",
        { class: "gm-status" },
        h(
          "span",
          {},
          amDrawer
            ? `Kata yang harus digambar: ${currentPrompt.word} (${currentPrompt.cat})`
            : solved
            ? `🎉 Tertebak! Jawabannya adalah ${currentPrompt.word}.`
            : `Tebak gambar bertema ${currentPrompt.cat} (${currentPrompt.word.length} huruf)`
        )
      );

      const tools = amDrawer
        ? h(
            "div",
            { class: "dr-tools" },
            ...PALETTE.map(col =>
              h("button", {
                type: "button",
                class: "dr-swatch" + (brushColor === col ? " on" : ""),
                style: `background:${col};${col === "#ffffff" ? "box-shadow:inset 0 0 0 1px #94a3b8" : ""}`,
                "aria-label": "Warna " + col,
                onclick: () => {
                  brushColor = col;
                  drawUi();
                },
              })
            ),
            h("button", { type: "button", class: "gm-btn sm", onclick: () => { brushSize = brushSize === 4 ? 9 : 4; drawUi(); } }, `Kuas: ${brushSize}px`),
            h("button", { type: "button", class: "gm-btn sm", onclick: () => { strokes.pop(); redrawCanvas(strokes); if (mode === "mp") syncDrawMp(); } }, "Undo"),
            h("button", { type: "button", class: "gm-btn sm danger", onclick: () => { strokes = []; redrawCanvas([]); if (mode === "mp") syncDrawMp(); } }, "Hapus")
          )
        : null;

      logEl.replaceChildren(
        ...guesses.map(g => h("div", { class: g.ok ? "ok" : "" }, h("strong", {}, g.by + ": "), g.text))
      );
      logEl.scrollTop = logEl.scrollHeight;

      stage.replaceChildren(
        bar,
        status,
        h(
          "div",
          { class: "dr-wrap" },
          h("div", { class: "dr-canvas-box" }, canvas, tools),
          h("div", { class: "dr-chat" }, logEl, amDrawer && mode === "mp" ? h("small", { style: "color:var(--gm-soft)" }, "Kamu sedang menggambar; temanmu menebak di sini.") : guessForm)
        )
      );
    }

    if (initialCode) connectDrawRoom(initialCode);
    else {
      startSoloSketch();
      drawUi();
    }
  }

  // ==========================================================================
  // 5. STREET UNDERGROUND RACING (Ringan tanpa download 1GB+ · Solo & Multiplayer)
  // ==========================================================================
  function mountRace(stage, initialCode) {
    const u = me();
    let carIdx = 0;
    let roomCode = initialCode || "";
    let roomOff = null;
    let rivals = {};
    let leaderboard = [];
    let running = false;
    let rafId = 0;
    let syncTimer = null;

    // Status balapan
    let speed = 0;
    let dist = 0;
    let nitro = 100;
    let carX = 0.5; // 0.18 .. 0.82
    let carTilt = 0;
    let score = 0;
    let elapsedMs = 0;
    let finished = false;
    let roadOffset = 0;
    let traffic = [];
    let keys = { left: false, right: false, nos: false };

    const canvas = h("canvas", { class: "rc-canvas", width: 640, height: 400 });
    const ctx2d = canvas.getContext("2d");
    const spEl = h("b", {}, "0 KM/H");
    const distEl = h("b", {}, "0 / 3000 m");
    const nosEl = h("b", {}, "100%");
    const timeEl = h("b", {}, "0.0 dtk");
    const statusText = h("span", {}, "Pilih mobil tuner dari garasi lalu tekan Mulai Balapan. Ringan (<50KB), tanpa unduh ROM!");
    const lbBox = h("div", { class: "rc-lb" });

    // Muat papan peringkat global Underground
    try {
      const lbOff = db
        .collection("raceScores")
        .orderBy("timeMs", "asc")
        .limit(8)
        .onSnapshot(
          snap => {
            leaderboard = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            renderLb();
          },
          () => {}
        );
      cleanups.push(lbOff);
    } catch {}

    function renderLb() {
      if (!leaderboard.length) {
        lbBox.replaceChildren(h("small", { style: "color:var(--gm-soft)" }, "Belum ada catatan waktu 3 KM. Jadilah pembalap tercepat pertama!"));
        return;
      }
      lbBox.replaceChildren(
        ...leaderboard.map((row, idx) =>
          h(
            "div",
            { class: "rc-lb-row" },
            h("span", {}, `#${idx + 1} `, h("strong", {}, row.name || "Pembalap"), ` · ${row.car || "R34"}`),
            h("span", { class: "gm-mono" }, `${((row.timeMs || 0) / 1000).toFixed(2)} dtk`)
          )
        )
      );
    }

    function connectRaceRoom(code) {
      if (roomOff) roomOff();
      roomCode = code;
      roomOff = roomRef(code).onSnapshot(snap => {
        if (!snap.exists) return;
        try {
          const p = JSON.parse(snap.data().payload || "{}");
          rivals = p.rivals || {};
        } catch {}
      }, () => {});
    }

    const onKeyDown = e => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;
      if (e.key === " " || e.key === "Shift" || e.key === "ArrowUp") {
        if (running) e.preventDefault();
        keys.nos = true;
      }
    };
    const onKeyUp = e => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
      if (e.key === " " || e.key === "Shift" || e.key === "ArrowUp") keys.nos = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    cleanups.push(() => {
      running = false;
      cancelAnimationFrame(rafId);
      clearInterval(syncTimer);
      if (roomOff) roomOff();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    });

    function resetRace() {
      const car = RACE_CARS[carIdx];
      speed = 65;
      dist = 0;
      nitro = 100;
      carX = 0.5;
      carTilt = 0;
      score = 0;
      elapsedMs = 0;
      finished = false;
      traffic = [
        { lane: 0.28, y: -120, spd: 95, col: "#e2e8f0" },
        { lane: 0.72, y: -320, spd: 110, col: "#f43f5e" },
        { lane: 0.5, y: -540, spd: 88, col: "#fbbf24" },
      ];
      statusText.textContent = `Balap Underground dimulai dengan ${car.name}! Hindari lalu lintas dan tahan NOS.`;
    }

    async function saveBestScore(ms) {
      try {
        const car = RACE_CARS[carIdx];
        const ref = db.collection("raceScores").doc(u.uid);
        const prev = await ref.get();
        if (!prev.exists || (prev.data().timeMs || Infinity) > ms) {
          await ref.set({
            uid: u.uid,
            name: u.name.slice(0, 24),
            car: car.name,
            timeMs: Math.round(ms),
            topSpeed: car.topSpeed,
            at: ts(),
          });
        }
      } catch {}
    }

    function startRace() {
      unlockAudio();
      resetRace();
      running = true;
      playSfx("countdown", true);
      let lastTs = performance.now();

      clearInterval(syncTimer);
      if (roomCode) {
        syncTimer = setInterval(() => {
          if (!running && !finished) return;
          const nextRivals = {
            ...rivals,
            [u.uid]: { name: u.name.slice(0, 18), dist: Math.round(dist), speed: Math.round(speed), done: finished, ms: Math.round(elapsedMs) },
          };
          roomRef(roomCode).update({ payload: JSON.stringify({ rivals: nextRivals }), updatedAt: ts() }).catch(() => {});
        }, 700);
      }

      const loop = now => {
        if (!running) return;
        const dt = Math.min(0.05, (now - lastTs) / 1000);
        lastTs = now;
        const car = RACE_CARS[carIdx];

        const boosting = keys.nos && nitro > 2;
        const maxSpd = boosting ? car.topSpeed + 65 : car.topSpeed;
        if (boosting) {
          nitro = Math.max(0, nitro - dt * 36);
          speed += dt * 150 * car.accel;
        } else {
          nitro = Math.min(100, nitro + dt * 11);
          speed += dt * 78 * car.accel;
        }
        speed = Math.min(maxSpd, Math.max(55, speed));

        const steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        carX = Math.min(0.82, Math.max(0.18, carX + steer * dt * 0.78 * car.handling));
        carTilt = steer * 0.14;

        const mps = speed / 3.6;
        dist += mps * dt * 1.45;
        elapsedMs += dt * 1000;
        roadOffset = (roadOffset + speed * dt * 3.8) % 80;

        // Perbarui lalu lintas
        for (const t of traffic) {
          t.y += (speed - t.spd) * dt * 2.4 + 90 * dt;
          if (t.y > 460) {
            t.y = -110 - Math.random() * 240;
            t.lane = [0.26, 0.5, 0.74][Math.floor(Math.random() * 3)];
            t.spd = 80 + Math.random() * 55;
            score += 25;
          }
          // Tabrakan
          const dx = Math.abs(t.lane - carX);
          const dy = Math.abs(t.y - 310);
          if (dx < 0.09 && dy < 44) {
            speed = Math.max(65, speed * 0.45);
            t.y = -180;
            playSfx("crash");
          }
        }

        renderRaceFrame(car, boosting);
        spEl.textContent = `${Math.round(speed)} KM/H`;
        distEl.textContent = `${Math.min(RACE_TARGET_DIST, Math.round(dist))} / ${RACE_TARGET_DIST} m`;
        nosEl.textContent = `${Math.round(nitro)}%`;
        timeEl.textContent = `${(elapsedMs / 1000).toFixed(1)} dtk`;

        if (dist >= RACE_TARGET_DIST) {
          running = false;
          finished = true;
          playSfx("win");
          statusText.textContent = `🏁 FINISH! Waktu 3 KM: ${(elapsedMs / 1000).toFixed(2)} detik dengan ${car.name}.`;
          saveBestScore(elapsedMs);
          if (roomCode) {
            const nextRivals = {
              ...rivals,
              [u.uid]: { name: u.name.slice(0, 18), dist: RACE_TARGET_DIST, speed: Math.round(speed), done: true, ms: Math.round(elapsedMs) },
            };
            roomRef(roomCode).update({ payload: JSON.stringify({ rivals: nextRivals }), updatedAt: ts() }).catch(() => {});
          }
          return;
        }
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    }

    function renderRaceFrame(car, boosting) {
      const W = canvas.width, H = canvas.height;
      // Langit malam kota Underground
      const sky = ctx2d.createLinearGradient(0, 0, 0, 140);
      sky.addColorStop(0, "#050816");
      sky.addColorStop(1, "#1e1b4b");
      ctx2d.fillStyle = sky;
      ctx2d.fillRect(0, 0, W, 140);

      // Siluet gedung kota
      ctx2d.fillStyle = "#0f172a";
      for (let i = 0; i < 16; i++) {
        const bw = 34 + (i % 3) * 14;
        const bh = 38 + ((i * 29) % 68);
        ctx2d.fillRect(i * 44 - 10, 140 - bh, bw, bh);
      }

      // Aspal jalan tol perspektif malam
      ctx2d.fillStyle = "#0b1120";
      ctx2d.fillRect(0, 140, W, H - 140);

      // Jalan utama
      ctx2d.fillStyle = "#1e293b";
      ctx2d.beginPath();
      ctx2d.moveTo(W * 0.36, 140);
      ctx2d.lineTo(W * 0.64, 140);
      ctx2d.lineTo(W * 0.94, H);
      ctx2d.lineTo(W * 0.06, H);
      ctx2d.closePath();
      ctx2d.fill();

      // Garis pembatas neon tepi jalan
      ctx2d.strokeStyle = boosting ? "#38bdf8" : "#f43f5e";
      ctx2d.lineWidth = 4;
      ctx2d.beginPath();
      ctx2d.moveTo(W * 0.36, 140); ctx2d.lineTo(W * 0.06, H);
      ctx2d.moveTo(W * 0.64, 140); ctx2d.lineTo(W * 0.94, H);
      ctx2d.stroke();

      // Marka jalan bergerak
      ctx2d.strokeStyle = "rgba(248,250,252,.55)";
      ctx2d.lineWidth = 3;
      for (let y = 140 + (roadOffset % 40); y < H; y += 44) {
        const p = (y - 140) / (H - 140);
        const lx1 = W * 0.5 - (W * 0.05 + p * W * 0.14);
        const lx2 = W * 0.5 + (W * 0.05 + p * W * 0.14);
        ctx2d.beginPath();
        ctx2d.moveTo(lx1, y); ctx2d.lineTo(lx1, y + 16);
        ctx2d.moveTo(lx2, y); ctx2d.lineTo(lx2, y + 16);
        ctx2d.stroke();
      }

      // Mobil lalu lintas
      for (const t of traffic) {
        if (t.y < 140) continue;
        const p = Math.max(0.15, (t.y - 140) / (H - 140));
        const tx = W * 0.5 + (t.lane - 0.5) * (W * 0.25 + p * W * 0.62);
        const tw = 24 + p * 38;
        const th = 30 + p * 46;
        ctx2d.fillStyle = t.col;
        ctx2d.fillRect(tx - tw / 2, t.y - th / 2, tw, th);
        ctx2d.fillStyle = "#ef4444";
        ctx2d.fillRect(tx - tw / 2 + 3, t.y + th / 2 - 6, 8, 4);
        ctx2d.fillRect(tx + tw / 2 - 11, t.y + th / 2 - 6, 8, 4);
      }

      // Mobil pemain + neon underglow
      const px = W * 0.08 + carX * W * 0.84;
      const py = 315;
      ctx2d.save();
      ctx2d.translate(px, py);
      ctx2d.rotate(carTilt);
      ctx2d.shadowColor = car.neon;
      ctx2d.shadowBlur = boosting ? 28 : 16;
      ctx2d.fillStyle = car.color;
      ctx2d.beginPath();
      ctx2d.roundRect(-24, -40, 48, 80, 10);
      ctx2d.fill();
      ctx2d.shadowBlur = 0;
      // Kaca mobil
      ctx2d.fillStyle = "#0f172a";
      ctx2d.fillRect(-17, -22, 34, 24);
      // Lampu belakang
      ctx2d.fillStyle = "#fb7185";
      ctx2d.fillRect(-20, 32, 12, 5);
      ctx2d.fillRect(8, 32, 12, 5);
      // Api Nitro (NOS)
      if (boosting) {
        ctx2d.fillStyle = "#38bdf8";
        ctx2d.beginPath();
        ctx2d.moveTo(-12, 40); ctx2d.lineTo(-6, 66 + Math.random() * 14); ctx2d.lineTo(0, 40);
        ctx2d.moveTo(0, 40); ctx2d.lineTo(6, 66 + Math.random() * 14); ctx2d.lineTo(12, 40);
        ctx2d.fill();
      }
      ctx2d.restore();

      // Overlay progress lawan multiplayer (jika di room)
      const rivalList = Object.entries(rivals).filter(([id]) => id !== u.uid);
      if (rivalList.length) {
        ctx2d.fillStyle = "rgba(15,23,42,.72)";
        ctx2d.fillRect(12, 12, 210, 22 + rivalList.length * 18);
        ctx2d.fillStyle = "#38bdf8";
        ctx2d.font = "bold 11px monospace";
        ctx2d.fillText(`ROOM ${roomCode} LIVE`, 20, 28);
        rivalList.slice(0, 4).forEach(([, rv], idx) => {
          ctx2d.fillStyle = "#f8fafc";
          ctx2d.fillText(`${rv.name}: ${Math.min(100, Math.round(((rv.dist || 0) / RACE_TARGET_DIST) * 100))}%`, 20, 46 + idx * 18);
        });
      }
    }

    function drawRaceShell() {
      const bar = h(
        "div",
        { class: "gm-bar" },
        h(
          "div",
          { class: "gm-bar-info" },
          h("strong", {}, roomCode ? `Underground Room ${roomCode}` : "Street Underground 3 KM"),
          h("span", {}, "Kontrol: Panah / A-D · Spasi untuk Nitro (NOS)")
        ),
        h(
          "div",
          { class: "gm-head-r" },
          !roomCode
            ? h(
                "button",
                {
                  type: "button",
                  class: "gm-btn sm",
                  onclick: async () => {
                    try {
                      const code = await createSharedRoom("race", { rivals: {} });
                      connectRaceRoom(code);
                      drawRaceShell();
                    } catch (e) {
                      toast("Gagal buat room balap: " + (e?.message || ""));
                    }
                  },
                },
                "Buat Room Balap"
              )
            : h("button", { type: "button", class: "gm-btn sm", onclick: () => shareRoomToChat("Underground Racing", roomCode) }, "Bagikan Kode"),
          h("button", { type: "button", class: "gm-btn sm pri", onclick: startRace }, running ? "Ulangi Balap" : "Mulai Balap")
        )
      );

      const garage = h(
        "div",
        { class: "rc-garage" },
        ...RACE_CARS.map((c, idx) =>
          h(
            "button",
            {
              type: "button",
              class: "rc-car-opt" + (carIdx === idx ? " on" : ""),
              onclick: () => {
                carIdx = idx;
                playSfx("tap");
                drawRaceShell();
                renderRaceFrame(RACE_CARS[carIdx], false);
              },
            },
            h("strong", {}, c.name),
            h("small", { style: "color:var(--gm-soft)" }, `Top ${c.topSpeed} KM/H`),
            h("span", { class: "rc-car-bar", style: `background:linear-gradient(90deg,${c.color},${c.neon})` })
          )
        )
      );

      const hud = h(
        "div",
        { class: "rc-hud" },
        h("div", { class: "rc-stat" }, h("small", {}, "Kecepatan"), spEl),
        h("div", { class: "rc-stat" }, h("small", {}, "Jarak Sprint"), distEl),
        h("div", { class: "rc-stat" }, h("small", {}, "Nitro (NOS)"), nosEl),
        h("div", { class: "rc-stat" }, h("small", {}, "Waktu"), timeEl)
      );

      const bindHold = (el, keyName, sfx) => {
        const on = e => {
          e.preventDefault();
          keys[keyName] = true;
          if (sfx) playSfx(sfx);
        };
        const off = () => {
          keys[keyName] = false;
        };
        el.addEventListener("pointerdown", on);
        el.addEventListener("pointerup", off);
        el.addEventListener("pointerleave", off);
        el.addEventListener("pointercancel", off);
        return el;
      };

      const touchControls = h(
        "div",
        { class: "rc-touch" },
        bindHold(h("button", { type: "button", class: "rc-tbtn" }, "◀ Kiri"), "left"),
        bindHold(h("button", { type: "button", class: "rc-tbtn nos" }, "⚡ NITRO (NOS)"), "nos", "nitro"),
        bindHold(h("button", { type: "button", class: "rc-tbtn" }, "Kanan ▶"), "right")
      );

      stage.replaceChildren(
        bar,
        h("div", { class: "gm-status" }, statusText),
        garage,
        hud,
        canvas,
        touchControls,
        h("div", {}, h("h4", { style: "margin:4px 0 8px" }, "Papan Peringkat Underground 3 KM"), lbBox)
      );
      renderRaceFrame(RACE_CARS[carIdx], false);
      renderLb();
    }

    if (initialCode) connectRaceRoom(initialCode);
    drawRaceShell();
  }

  // ==========================================================================
  // 6. CEK KHODAM ("karna itu penting")
  // ==========================================================================
  function mountKhodam(stage) {
    const u = me();
    let salt = 0;
    let last = checkKhodam(u.name, 0);
    const input = h("input", {
      value: u.name,
      maxLength: 32,
      placeholder: "Ketik namamu atau nama teman...",
      "aria-label": "Nama untuk cek khodam",
    });

    function runCheck(newSalt = 0) {
      const nm = input.value.trim();
      if (!nm) return toast("Ketik nama dulu buat cek khodam!");
      salt = newSalt;
      last = checkKhodam(nm, salt);
      unlockAudio();
      playSfx("khodam", last.rarity.tier);
      draw();
    }

    function draw() {
      const users = Object.values(state().users || {})
        .map(x => x?.name)
        .filter(Boolean)
        .slice(0, 8);

      const form = h(
        "form",
        {
          class: "kh-form",
          onsubmit: e => {
            e.preventDefault();
            runCheck(0);
          },
        },
        input,
        h("button", { type: "submit", class: "gm-btn pri" }, "Cek Khodam"),
        h("button", { type: "button", class: "gm-btn warn", onclick: () => runCheck(salt + 1) }, "Acak Ulang")
      );

      const quickMembers = users.length
        ? h(
            "div",
            { class: "kh-members" },
            h("small", { style: "width:100%;color:var(--gm-soft)" }, "Cek cepat member komunitas:"),
            ...users.map(nm =>
              h(
                "button",
                {
                  type: "button",
                  class: "gm-btn sm",
                  onclick: () => {
                    input.value = nm;
                    runCheck(0);
                  },
                },
                nm
              )
            )
          )
        : null;

      const card = last
        ? h(
            "div",
            { class: "kh-res" },
            h("small", { style: `color:${last.rarity.color};font-weight:800;letter-spacing:.08em` }, `${last.rarity.label.toUpperCase()} · ELEMEN ${last.elem.toUpperCase()}`),
            h("div", { style: "font-size:13px;color:#cbd5e1" }, `Khodam pendamping untuk ${last.target}`),
            h("h3", {}, last.khodam),
            h("p", {}, last.desc),
            h(
              "div",
              { class: "kh-meta" },
              h("span", { class: "gm-mono" }, `Kekuatan Aura: ${last.power}`),
              h("span", {}, "·"),
              h("span", { class: "gm-mono" }, `Kecocokan: ${last.compat}%`)
            ),
            h(
              "div",
              { class: "kh-acts" },
              h(
                "button",
                {
                  type: "button",
                  class: "gm-btn ok sm",
                  onclick: () => {
                    if (!sendChat) return toast("Chat belum siap");
                    sendChat({
                      text: `🔮 Cek Khodam ${last.target}: ${last.khodam} [${last.rarity.label} · Elemen ${last.elem} · Aura ${last.power}] — "${last.desc}"`,
                    });
                    toast("Hasil Cek Khodam dibagikan ke Global Chat!");
                  },
                },
                "Bagikan ke Global Chat"
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "gm-btn sm",
                  onclick: async () => {
                    const txt = `Khodam ${last.target}: ${last.khodam} (${last.rarity.label}, Elemen ${last.elem}, Aura ${last.power}) — ${last.desc}`;
                    try {
                      await navigator.clipboard.writeText(txt);
                      toast("Hasil khodam disalin!");
                    } catch {
                      toast(txt);
                    }
                  },
                },
                "Salin Teks"
              )
            )
          )
        : null;

      stage.replaceChildren(form, quickMembers, card);
    }

    draw();
  }

  return { mount, destroy, openGame };
}
