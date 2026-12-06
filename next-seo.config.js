import { getSiteUrl, SITE_DESCRIPTION, SITE_KEYWORDS, SITE_NAME, SITE_TITLE } from "./lib/seo.js";

const siteUrl = getSiteUrl();
const googleVerification = (process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || "").trim();
const bingVerification = (process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION || "").trim();

const defaultSeoConfig = {
  title: SITE_TITLE,
  defaultTitle: SITE_TITLE,
  titleTemplate: `%s | ${SITE_NAME}`,
  description: SITE_DESCRIPTION,
  canonical: siteUrl,
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: siteUrl,
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: `${siteUrl}/icons/icon-512.png`,
        width: 512,
        height: 512,
        alt: SITE_NAME,
        type: "image/png",
      },
    ],
  },
  twitter: {
    cardType: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [`${siteUrl}/icons/icon-512.png`],
  },
  additionalMetaTags: [
    { name: "application-name", content: SITE_NAME },
    { name: "keywords", content: SITE_KEYWORDS.join(", ") },
    { name: "mobile-web-app-capable", content: "yes" },
    ...(googleVerification ? [{ name: "google-site-verification", content: googleVerification }] : []),
    ...(bingVerification ? [{ name: "msvalidate.01", content: bingVerification }] : []),
  ],
  additionalLinkTags: [
    { rel: "icon", href: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" },
    { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
    { rel: "manifest", href: "/manifest.json" },
  ],
};

export function createMetadata(overrides = {}) {
  const activeTitle = overrides.title || defaultSeoConfig.title;
  const activeDescription = overrides.description || defaultSeoConfig.description;
  const activePath = overrides.path || "/";
  const activeUrl = new URL(activePath, siteUrl).toString();
  const ogImages = overrides.images || defaultSeoConfig.openGraph.images;

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: activeTitle,
      template: defaultSeoConfig.titleTemplate,
    },
    description: activeDescription,
    applicationName: SITE_NAME,
    keywords: SITE_KEYWORDS,
    authors: [{ name: SITE_NAME, url: siteUrl }],
    creator: SITE_NAME,
    publisher: SITE_NAME,
    alternates: {
      canonical: activePath,
    },
    manifest: "/manifest.json",
    icons: {
      icon: [
        { url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" },
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: "/icons/apple-touch-icon.png",
    },
    appleWebApp: { capable: true, title: "Alya", statusBarStyle: "default" },
    openGraph: {
      type: defaultSeoConfig.openGraph.type,
      locale: defaultSeoConfig.openGraph.locale,
      url: activeUrl,
      siteName: defaultSeoConfig.openGraph.siteName,
      title: activeTitle,
      description: activeDescription,
      images: ogImages,
    },
    twitter: {
      card: defaultSeoConfig.twitter.cardType,
      title: activeTitle,
      description: activeDescription,
      images: ogImages.map(img => (typeof img === "string" ? img : img.url)),
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    other: {
      "mobile-web-app-capable": "yes",
    },
  };
}

export default defaultSeoConfig;
