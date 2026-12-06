const dev = process.env.NODE_ENV !== "production";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""} https://apis.google.com https://www.gstatic.com https://www.google.com https://www.recaptcha.net https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' https: data: blob: https://res.cloudinary.com https://*.supabase.co https://alyaai-rose.vercel.app https://*.googleusercontent.com https://www.gstatic.com",
  "media-src 'self' https: blob: data: https://res.cloudinary.com https://*.supabase.co",
  "connect-src 'self' https: https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://api.cloudinary.com https://*.supabase.co https://www.google.com https://www.recaptcha.net https://challenges.cloudflare.com" + (dev ? " ws://localhost:* http://localhost:*" : ""),
  "frame-src https: https://*.firebaseapp.com https://accounts.google.com https://www.google.com https://www.recaptcha.net https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(dev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

module.exports = {
  reactStrictMode: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  async headers() {
    return [
      { source: "/(.*)", headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), interest-cohort=()" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        { key: "X-DNS-Prefetch-Control", value: "off" },
        { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
      ] },
      { source: "/api/(.*)", headers: [
        { key: "Cache-Control", value: "no-store, max-age=0" },
        { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
      ] },
      { source: "/sw.js", headers: [
        { key: "Cache-Control", value: "no-cache" },
        { key: "Service-Worker-Allowed", value: "/" },
      ] },
    ];
  },
};
