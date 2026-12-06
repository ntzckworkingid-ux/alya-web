// Web Push: pembantu murni (diuji di tests/push.test.mjs). Pengiriman nyata ada di app/api/push/route.js.
export const cut = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n);
export function validPush(body) {
  const title = cut(body?.title, 60), text = cut(body?.text, 300), name = cut(body?.name, 40);
  return title && text ? { title, text, name } : null;
}
// Balasan Firestore REST (list dokumen pushSubs) -> [{id, uid, sub}] hanya yang bentuknya benar dan https.
export function parseSubs(json) {
  const out = [];
  for (const d of json?.documents ?? []) {
    try {
      const id = String(d.name || '').split('/').pop();
      const sub = JSON.parse(d.fields?.sub?.stringValue || '');
      if (id && /^https:\/\//.test(sub?.endpoint || '') && sub?.keys?.p256dh && sub?.keys?.auth)
        out.push({ id, uid: d.fields?.uid?.stringValue || '', sub: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } } });
    } catch { /* lewati dokumen rusak */ }
  }
  return out;
}
export const pushPayload = ({ title, text, name }) => JSON.stringify({ title: (name ? name + ' · ' : '') + title, body: text, tag: 'bc-' + Date.now(), url: '/' });
