// Modul Donasi Saweria + Discord Webhook + Live Web Notification Alert (SSE + Firestore realtime)
import { playSfx, speakDonation, isDonateTtsOn, setDonateTts, unlockAudio } from "../games/sfx.js";

function fmtRp(n) {
  return "Rp " + Math.max(0, Math.round(Number(n) || 0)).toLocaleString("id-ID");
}

function safeSaweria(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  try {
    const u = new URL(s);
    return u.protocol === "https:" && (u.hostname === "saweria.co" || u.hostname === "www.saweria.co") ? u.href : "";
  } catch {
    return "";
  }
}

export function createDonation({ h, db, ts, auth, state, toast, isFounder }) {
  let started = false;
  let sse = null;
  let fsOff = null;
  let host = null;
  let alertWrap = null;
  let queue = [];
  let showing = false;
  const seenIds = new Set();

  let serverCfg = {
    saweriaUrl: "",
    discordConfigured: false,
    webhookConfigured: false,
  };
  let items = [];

  function ensureAlertWrap() {
    if (alertWrap && alertWrap.isConnected) return alertWrap;
    alertWrap = h("div", { class: "dn-toast-wrap", role: "status", "aria-live": "polite" });
    document.body.append(alertWrap);
    return alertWrap;
  }

  function showLiveAlert(item) {
    if (!item) return;
    queue.push(item);
    if (!showing) drainQueue();
  }

  function drainQueue() {
    if (!queue.length) {
      showing = false;
      return;
    }
    showing = true;
    const item = queue.shift();
    const wrap = ensureAlertWrap();
    const amtText = item.amountText || fmtRp(item.amount);
    const card = h(
      "div",
      { class: "dn-alert" },
      h("div", { class: "dn-alert-top" }, item.source === "test" ? "Simulasi Notifikasi Donasi" : "Donasi Baru Masuk"),
      h("div", { class: "dn-alert-main" }, item.donor || "Seseorang", h("span", { class: "dn-alert-amt" }, amtText)),
      item.message ? h("p", { class: "dn-alert-msg" }, `“${item.message}”`) : null
    );
    wrap.replaceChildren(card);
    playSfx("donate");
    speakDonation(item.donor || "Seseorang", amtText, item.message || "");
    setTimeout(() => {
      card.remove();
      drainQueue();
    }, 6500);
  }

  function ingestItem(item, alertNow = false) {
    if (!item || !item.id || seenIds.has(item.id)) return;
    seenIds.add(item.id);
    items = [item, ...items.filter(x => x.id !== item.id)].slice(0, 30);
    if (alertNow) showLiveAlert(item);
    if (host) render();
  }

  function start() {
    if (started) return;
    started = true;

    // 1. Muat konfigurasi & riwayat donasi awal dari server
    fetch("/api/donation/feed", { cache: "no-store" })
      .then(r => r.json())
      .then(j => {
        if (!j || !j.ok) return;
        serverCfg = {
          saweriaUrl: j.saweriaUrl || "",
          discordConfigured: !!j.discordConfigured,
          webhookConfigured: !!j.webhookConfigured,
        };
        if (Array.isArray(j.items)) {
          j.items.forEach(it => ingestItem(it, false));
        }
        if (host) render();
      })
      .catch(() => {});

    // 2. Berlangganan live SSE dari /api/donation/feed?stream=1
    if (typeof EventSource !== "undefined") {
      try {
        sse = new EventSource("/api/donation/feed?stream=1");
        sse.addEventListener("donation", e => {
          try {
            const it = JSON.parse(e.data);
            ingestItem(it, true);
          } catch {}
        });
      } catch {}
    }

    // 3. Berlangganan koleksi Firestore donations (lintas instance serverless / broadcast founder)
    try {
      let firstSnap = true;
      fsOff = db
        .collection("donations")
        .orderBy("createdAt", "desc")
        .limit(20)
        .onSnapshot(
          snap => {
            snap.docChanges().forEach(ch => {
              if (ch.type !== "added") return;
              const d = ch.doc.data() || {};
              const it = {
                id: ch.doc.id,
                donor: d.donor || "Seseorang",
                amount: Number(d.amount) || 0,
                amountText: fmtRp(d.amount),
                message: d.message || "",
                source: d.source || "saweria",
                createdAt: d.createdAt?.toMillis?.() || Date.now(),
              };
              ingestItem(it, !firstSnap);
            });
            firstSnap = false;
          },
          () => {}
        );
    } catch {}
  }

  function destroy() {
    host = null;
  }

  function effectiveSaweriaUrl() {
    const cfgUrl = safeSaweria(state().cfg?.saweriaUrl);
    return cfgUrl || safeSaweria(serverCfg.saweriaUrl) || "";
  }

  function mount(container) {
    host = h("div", { class: "dn-page" });
    container.append(host);
    render();
  }

  function render() {
    if (!host) return;
    const swUrl = effectiveSaweriaUrl();
    const webhookUrl = (typeof location !== "undefined" ? location.origin : "") + "/api/donation/webhook";

    const hero = h(
      "div",
      { class: "dn-hero" },
      h(
        "div",
        {},
        h("h2", {}, "Dukung Alya Community via Saweria"),
        h("p", {}, "Setiap dukungan yang masuk lewat Saweria otomatis memunculkan notifikasi live bersuara di web komunitas dan diteruskan ke Discord Webhook.")
      ),
      h(
        "div",
        { class: "dn-hero-acts" },
        swUrl
          ? h("a", { class: "dn-cta", href: swUrl, target: "_blank", rel: "noopener noreferrer" }, "Donasi di Saweria →")
          : h("span", { class: "dn-cta alt" }, "Link Saweria belum diatur Founder"),
        h(
          "button",
          {
            type: "button",
            class: "dn-cta alt",
            onclick: () => {
              unlockAudio();
              showLiveAlert({
                id: "local_" + Date.now(),
                donor: state().users?.[state().uid]?.name || "Member Alya",
                amount: 25000,
                amountText: fmtRp(25000),
                message: "Semangat terus buat Alya Community!",
                source: "test",
              });
            },
          },
          "Pratinjau Notifikasi Web"
        )
      )
    );

    // Hitung Top Donatur
    const totals = new Map();
    for (const it of items) {
      if (it.source === "test") continue;
      totals.set(it.donor, (totals.get(it.donor) || 0) + (Number(it.amount) || 0));
    }
    const topList = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);

    const ttsBtn = h(
      "button",
      {
        type: "button",
        class: "gm-btn sm",
        onclick: () => {
          unlockAudio();
          const next = !isDonateTtsOn();
          setDonateTts(next);
          ttsBtn.textContent = next ? "Suara Pembaca (TTS): Aktif" : "Suara Pembaca (TTS): Mati";
        },
      },
      isDonateTtsOn() ? "Suara Pembaca (TTS): Aktif" : "Suara Pembaca (TTS): Mati"
    );

    const feedCard = h(
      "div",
      { class: "dn-card" },
      h("div", { class: "dn-item-h" }, h("h3", {}, "Donasi Terbaru"), ttsBtn),
      items.length
        ? h(
            "div",
            { class: "dn-list" },
            ...items.slice(0, 12).map(it =>
              h(
                "div",
                { class: "dn-item" },
                h(
                  "div",
                  { class: "dn-item-h" },
                  h("strong", {}, it.donor + (it.source === "test" ? " (Tes)" : "")),
                  h("span", { class: "dn-item-amt" }, it.amountText || fmtRp(it.amount))
                ),
                it.message ? h("p", {}, it.message) : null
              )
            )
          )
        : h("p", { style: "color:var(--soft);font-size:13.5px;margin:0" }, "Belum ada donasi yang masuk sesi ini. Donasi yang dikirim via Saweria akan langsung tampil di sini dan muncul sebagai banner live.")
    );

    const topCard = h(
      "div",
      { class: "dn-card" },
      h("h3", {}, "Top Supporter"),
      topList.length
        ? h(
            "div",
            { class: "dn-list" },
            ...topList.map(([name, amt], i) =>
              h(
                "div",
                { class: "dn-item" },
                h("div", { class: "dn-item-h" }, h("strong", {}, `#${i + 1} ${name}`), h("span", { class: "dn-item-amt" }, fmtRp(amt)))
              )
            )
          )
        : h("p", { style: "color:var(--soft);font-size:13.5px;margin:0" }, "Jadilah pendukung pertama yang masuk daftar Top Supporter!")
    );

    // Panel pengaturan & tes khusus Founder
    let founderCard = null;
    if (isFounder && isFounder()) {
      const urlIn = h("input", {
        type: "url",
        value: swUrl,
        placeholder: "https://saweria.co/namakamu",
      });
      const testDonorIn = h("input", { value: "Sultan Alya", placeholder: "Nama donatur tes" });
      const testAmtIn = h("input", { type: "number", value: "50000", min: "1000", step: "1000" });
      const testMsgIn = h("input", { value: "Mantap web Alya makin keren!", placeholder: "Pesan tes donasi" });

      founderCard = h(
        "div",
        { class: "dn-card" },
        h("h3", {}, "Pengaturan Saweria & Discord Webhook (Founder)"),
        h("div", { style: "font-size:13px;color:var(--soft)" },
          `Status server: Webhook Saweria ${serverCfg.webhookConfigured ? "Aktif" : "Belum diisi env"} · Discord Webhook ${serverCfg.discordConfigured ? "Aktif" : "Belum diisi env"}`
        ),
        h("div", {}, h("small", { style: "color:var(--soft)" }, "URL Webhook untuk dipasang di Dashboard Saweria (Integration → Webhook):"), h("div", { class: "dn-code" }, webhookUrl)),
        h(
          "div",
          { class: "dn-form" },
          h("label", { style: "margin:0" }, "Tautan Halaman Saweria Publik", urlIn),
          h(
            "div",
            { class: "dn-row" },
            h(
              "button",
              {
                type: "button",
                class: "gm-btn sm pri",
                onclick: async () => {
                  const clean = safeSaweria(urlIn.value);
                  if (urlIn.value.trim() && !clean) return toast("URL harus berawalan https://saweria.co/");
                  try {
                    await db.doc("config/community").set({ saweriaUrl: clean }, { merge: true });
                    toast("Link Saweria disimpan!");
                  } catch (e) {
                    toast("Gagal menyimpan: " + (e?.message || ""));
                  }
                },
              },
              "Simpan Link Saweria"
            ),
            h(
              "button",
              {
                type: "button",
                class: "gm-btn sm",
                onclick: async () => {
                  try {
                    await navigator.clipboard.writeText(webhookUrl);
                    toast("URL Webhook disalin!");
                  } catch {
                    toast(webhookUrl);
                  }
                },
              },
              "Salin URL Webhook"
            )
          )
        ),
        h("hr", { style: "border:0;border-top:1px solid var(--line);margin:4px 0" }),
        h("strong", { style: "font-size:13.5px" }, "Kirim Tes Live Alert ke Semua Member & Discord"),
        h(
          "div",
          { class: "dn-form" },
          testDonorIn,
          testAmtIn,
          testMsgIn,
          h(
            "div",
            { class: "dn-row" },
            h(
              "button",
              {
                type: "button",
                class: "gm-btn sm ok",
                onclick: async () => {
                  unlockAudio();
                  const donor = testDonorIn.value.trim().slice(0, 40) || "Founder";
                  const amount = Math.max(1000, Math.round(Number(testAmtIn.value) || 10000));
                  const message = testMsgIn.value.trim().slice(0, 200);
                  try {
                    // 1) Tulis ke Firestore donations agar semua tab/member online menerima live banner
                    await db.collection("donations").add({
                      donor,
                      amount,
                      message,
                      source: "test",
                      createdAt: ts(),
                    });
                    // 2) Kirim juga ke endpoint server (dan Discord Webhook bila terpasang)
                    const tok = await auth.currentUser?.getIdToken?.().catch(() => "");
                    if (tok) {
                      const r = await fetch("/api/donation/feed", {
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json",
                          Authorization: "Bearer " + tok,
                        },
                        body: JSON.stringify({ donor, amount, message, sendDiscord: true }),
                      });
                      const j = await r.json().catch(() => ({}));
                      toast(j.discordSent ? "Tes alert terkirim ke Web & Discord!" : "Tes alert terkirim ke semua member Web!");
                    } else {
                      toast("Tes alert terkirim ke semua member Web!");
                    }
                  } catch (e) {
                    toast("Gagal kirim tes: " + (e?.message || ""));
                  }
                },
              },
              "Kirim Tes Live + Discord"
            )
          )
        )
      );
    }

    host.replaceChildren(hero, h("div", { class: "dn-grid" }, feedCard, topCard), founderCard || "");
  }

  return { start, mount, destroy, showLiveAlert };
}
