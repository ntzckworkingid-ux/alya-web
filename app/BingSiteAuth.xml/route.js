export const dynamic = "force-dynamic";

export function GET() {
  const raw = (process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION || "").trim();
  const code = /^[A-Za-z0-9_-]{8,128}$/.test(raw) ? raw : "";
  if (!code) {
    return new Response("Bing verification not configured", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" },
    });
  }
  const xml = `<?xml version="1.0"?>\n<users>\n  <user>${code}</user>\n</users>\n`;
  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
