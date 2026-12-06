export function proxyableImage(value) {
  try {
    const u=new URL(value);
    return u.protocol==='https:' && !u.username && !u.password && !u.port && (
      u.hostname==='xyz-api.animein.net' && /^\/+assets_xyz\/images\//.test(u.pathname) ||
      u.hostname==='cdn.myanimelist.net' && /^\/images\/anime\//.test(u.pathname) ||
      (u.hostname==='v2.samehadaku.how'||/^(?:[a-z0-9-]+\.)*anichin\.[a-z]{2,10}$/.test(u.hostname)) && /^\/wp-content\/uploads\//.test(u.pathname) ||
      /^(?:[a-z0-9-]+\.)*anichin\.[a-z]{2,10}$/.test(u.hostname) && /\.(?:jpe?g|png|webp|gif|avif)$/i.test(u.pathname) ||
      /^i[0-3]\.wp\.com$/.test(u.hostname) && /^\/(?:[a-z0-9-]+\.)*anichin\.[a-z]{2,10}\//.test(u.pathname) ||
      (u.hostname==='media.kitsu.app'||u.hostname==='media.kitsu.io') && /^\/anime\/poster_images\//.test(u.pathname));
  }catch{return false}
}
export const imageProxy=value=>proxyableImage(value)?'/api/anime-image?url='+encodeURIComponent(value):'';
