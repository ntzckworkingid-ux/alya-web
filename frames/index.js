/* Daftar border avatar. Tambah border baru:
   1. taruh gambar PNG/WebP transparan di public/frames/
   2. salin frames/rose-setting.js jadi frames/namabaru-setting.js, ubah isinya
   3. tambah dua baris di bawah: import dan masukkan ke daftar */
import rose from "./rose-setting.js";
import violetChess from "./violet-chess-setting.js";
import frostChess from "./frost-chess-setting.js";
import royalOcean from "./royal-ocean-setting.js";

import catHeart from "./cat-heart-setting.js";
import devilPumpkin from "./devil-pumpkin-setting.js";
import akatsukiRaven from "./akatsuki-raven-setting.js";
import bloodCrescent from "./blood-crescent-setting.js";
import royalGold from "./royal-gold-setting.js";
import skullCrawler from "./skull-crawler-setting.js";
import teethMaw from "./teeth-maw-setting.js";
import kittyBow from "./kitty-bow-setting.js";
import nekoSleepy from "./neko-sleepy-setting.js";
import decoHand from "./deco-hand-setting.js";
import decoCollar from "./deco-collar-setting.js";

const frames = [bloodCrescent, royalGold, skullCrawler, teethMaw, kittyBow, nekoSleepy, violetChess, frostChess, rose, royalOcean, catHeart, devilPumpkin, akatsukiRaven, decoHand, decoCollar];

export default frames;
