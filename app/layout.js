import "./globals.css";
import "../login-preview/login-preview.css";
import "../profile-showcase/showcase.css";
import "../profile-fx/profile-fx.css";
import "../info-page/info.css";
import "../anime-trending/trending.css";
import "../anime-foryou/foryou.css";
import "../anime-ui/anime-ui.css";
import "../anime-ui/stream-home.css";
import "../komik/css/catalog.css";
import "../komik/css/detail.css";
import "../komik/css/reader.css";
import "../komik/css/responsive.css";
import "../komik/css/shell.css";
import "../dracin/dracin.css";
import "../voice/voice.css";
import "../music/music.css";
import "../stream-hero/stream-hero.css";
import "../alya-ai/alya-ai.css";
import "../anime-ui/stream-polish.css";
import "../anime-ui/watch-yt.css";
import "../anime-ui/premium.css";
import "../anime-ui/stream-extra.css";
import "../fragments/fragments.css";
import "../gacha/gacha.css";
import "../games/games.css";
import "../donation/donation.css";
import "../stream-home/stream-home.css";
import "../anime-genres/genres.css";
import "../profile-lock/lock.css";
import "../profile-page/profile-page.css";
import "../anime-ui/level-board.css";
import "../anime-ui/stream-lux.css";
import "./theme-plain.css";
import "./profile-clean.css";
import "./refine.css";
import "./no-motion.css";
import "./responsive.css";
import { createMetadata } from "../next-seo.config.js";
import { buildJsonLd, getSiteUrl } from "../lib/seo.js";

const FONTS_CORE = "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=Fredoka:wght@400;500;600;700&family=Nunito:wght@400;600;700;800&family=DM+Sans:opsz,wght@9..40,400..700&family=Plus+Jakarta+Sans:wght@500;600;700;800&family=JetBrains+Mono:wght@500;700&family=Anton&family=Bangers&display=swap";
const FONTS_EXTRA = "https://fonts.googleapis.com/css2?family=Pacifico&family=Bungee&family=Orbitron:wght@700&family=Press+Start+2P&family=Caveat:wght@700&family=Righteous&family=Lobster&family=Audiowide&family=Permanent+Marker&family=Cinzel&family=Cinzel+Decorative&family=Creepster&family=Monoton&family=Rubik+Glitch&family=Bangers&family=Chakra+Petch&family=Russo+One&family=Black+Ops+One&family=Special+Elite&family=Satisfy&family=Dancing+Script&family=Great+Vibes&family=Abril+Fatface&family=Playfair+Display&family=Anton&family=Oswald&family=Fascinate&family=Faster+One&family=Nosifer&family=Shrikhand&family=Silkscreen&family=VT323&family=Bebas+Neue&family=Kaushan+Script&family=Gloria+Hallelujah&family=Rock+Salt&family=Sacramento&family=Michroma&family=Pirata+One&family=UnifrakturCook&family=Metal+Mania&family=Megrim&family=Iceland&display=swap";

const siteUrl = getSiteUrl();

export const metadata = createMetadata();

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#fbf3f7",
  colorScheme: "light dark",
};

const jsonLdHtml = JSON.stringify(buildJsonLd(siteUrl)).replace(/</g, "\\u003c");

export default function RootLayout({ children }) {
  const googleVerification = (process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || "").trim();
  const bingVerification = (process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION || "").trim();

  return (
    <html lang="id">
      <head>
        {googleVerification ? (
          <meta name="google-site-verification" content={googleVerification} />
        ) : null}
        {bingVerification ? (
          <meta name="msvalidate.01" content={bingVerification} />
        ) : null}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href={FONTS_CORE} rel="stylesheet" />
        <link href={FONTS_EXTRA} rel="stylesheet" media="print" id="fx-extra" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml }} />
      </head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: 'try{var n=navigator,c=n.connection,p=localStorage.getItem("lite"),lo=(n.deviceMemory&&n.deviceMemory<=4)||(n.hardwareConcurrency&&n.hardwareConcurrency<=4)||(c&&c.saveData);var th=localStorage.getItem("theme");if(th==="black"||(th!=="white"&&localStorage.getItem("dark")==="1"))document.body.classList.add("dark");if(th==="black"||th==="white")document.body.classList.add("theme-"+th);if(localStorage.getItem("dc")!=="0")document.body.classList.add("dc");if(p==="1"||(p!=="0"&&lo))document.body.classList.add("lite");var uc=localStorage.getItem("uiCss");if(uc&&typeof uc==="string"){uc=uc.slice(0,4000).replace(/<\\/?style[^>]*>/gi,"").replace(/<\\/?script[^>]*>/gi,"").replace(/@import[^;\\n]*;?/gi,"").replace(/url\\s*\\([^)]*\\)/gi,"none").replace(/expression\\s*\\([^)]*\\)/gi,"none").replace(/javascript\\s*:/gi,"").replace(/-moz-binding\\s*:[^;\\n]*/gi,"").replace(/behavior\\s*:[^;\\n]*/gi,"");if(uc.trim()){var us=document.createElement("style");us.id="ui-css";us.textContent=uc;document.head.appendChild(us)}}window.__loadExtraFonts=function(){var l=document.getElementById("fx-extra");if(l&&l.media!=="all")l.media="all"}}catch(e){}' }} />
        {/* Kalibrasi satuan layar: sebagian browser (mode desktop/jendela di Android) membaca vw, vh, dvh lebih kecil dari ukuran layar sebenarnya. Hanya dipasang bila selisihnya terdeteksi. */}
        <script dangerouslySetInnerHTML={{ __html: 'try{var d=document,r=d.documentElement,t;function fit(){var b=d.body||r,a=d.createElement("div"),c=d.createElement("div"),k="position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;";a.style.cssText=k+"width:100%;height:100%";c.style.cssText=k+"width:100vw;height:100dvh";b.appendChild(a);b.appendChild(c);var w=a.offsetWidth,h=a.offsetHeight,vw=c.offsetWidth,vh=c.offsetHeight;b.removeChild(a);b.removeChild(c);if(w>0&&Math.abs(w-vw)>w*.03)r.style.setProperty("--vw",w/100+"px");else r.style.removeProperty("--vw");if(h>0&&Math.abs(h-vh)>h*.03)r.style.setProperty("--dvh",h/100+"px");else r.style.removeProperty("--dvh")}function later(){clearTimeout(t);t=setTimeout(fit,60)}fit();addEventListener("resize",later);addEventListener("orientationchange",later);if(window.visualViewport)visualViewport.addEventListener("resize",later)}catch(e){}' }} />
        {children}
      </body>
    </html>
  );
}
