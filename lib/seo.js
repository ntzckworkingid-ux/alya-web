export function getSiteUrl() {
  const candidates = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
  ];
  for (const raw of candidates) {
    const val = String(raw || "").trim().replace(/\/+$/, "");
    if (!val) continue;
    const normalized = /^https?:\/\//i.test(val) ? val : "https://" + val;
    try {
      const u = new URL(normalized);
      if (u.protocol === "https:" || u.protocol === "http:") return u.origin;
    } catch {}
  }
  return "https://alyaoffcid.my.id";
}

export const SITE_NAME = "Alya Community";
export const SITE_TITLE = "Alya Community – Chat Komunitas, Anime, Dracin & Komik";
export const SITE_DESCRIPTION = "Gabung di Alya Community untuk ngobrol seru, berbagi story, nonton anime sub Indo, drama pendek Dracin, dan baca komik Webtoon gratis dalam satu aplikasi.";
export const SITE_KEYWORDS = [
  "Alya Community",
  "komunitas anime Indonesia",
  "nonton anime sub indo",
  "streaming dracin",
  "drama pendek sub indo",
  "baca komik webtoon",
  "chat komunitas online",
  "donghua sub indo",
];

export function buildJsonLd(siteUrl) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        inLanguage: "id-ID",
      },
      {
        "@type": "WebApplication",
        "@id": `${siteUrl}/#webapp`,
        url: siteUrl,
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        applicationCategory: "SocialNetworkingApplication",
        operatingSystem: "All",
        inLanguage: "id-ID",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "IDR",
        },
        featureList: [
          "Global Chat dan Private Chat Komunitas",
          "Story dan Timeline Anggota",
          "Streaming Anime, Donghua, dan Drakor",
          "Streaming Drama Pendek Dracin",
          "Baca Komik Webtoon",
        ],
      },
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: SITE_NAME,
        url: siteUrl,
        logo: `${siteUrl}/icons/icon-512.png`,
      },
    ],
  };
}
