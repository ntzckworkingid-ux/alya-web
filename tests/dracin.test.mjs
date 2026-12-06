import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CATEGORIES, FEED_POSITIONS, bookItem, detailBook, homeBooks, homeCategories, mergeBooks, parseCount, searchBooks, streamUrl, tagsOf } from '../dracin/model.mjs';

test('normalizes Dramabox items with tags, episodes and counts', () => {
  const item = bookItem({ drama_id: 41000119953, title: 'Sistem Balas Dendam', cover: 'https://cdn.example/p.jpg', introduction: 'Sinopsis', tags: ['CEO', { tagName: 'Romantis' }], chapterCount: 80, playCount: '1.2M', corner: { name: 'Baru' } });
  assert.equal(item.bookId, '41000119953');
  assert.deepEqual(item.tags, ['CEO', 'Romantis']);
  assert.equal(item.totalEpisodes, 80);
  assert.equal(item.views, 1_200_000);
  assert.equal(item.isNew, true);
  assert.equal(bookItem({ drama_id: 'bad', title: 'Invalid' }), null);
  assert.equal(bookItem({ category_id: 449, name: 'Kategori' }), null);
});

test('tagsOf membaca array string, objek, dan string terpisah koma tanpa duplikat', () => {
  assert.deepEqual(tagsOf({ tags: 'CEO, Romantis | ceo' }), ['CEO', 'Romantis']);
  assert.deepEqual(tagsOf({ tagV3s: [{ tagName: 'Fantasi' }, { name: 'Aksi' }] }), ['Fantasi', 'Aksi']);
});

test('parseCount membaca angka dan satuan', () => {
  assert.equal(parseCount('1.2M'), 1_200_000);
  assert.equal(parseCount('3,4 rb'), 3400);
  assert.equal(parseCount(2500), 2500);
  assert.equal(parseCount('abc'), 0);
});

test('home/search/browse membaca bentuk respons bersarang dan memberi kategori dari seksi', () => {
  const home = homeBooks({ data: { columns: [{ title: 'Romantis', list: [
    { bookId: '12345678901', bookName: 'A', cover: 'https://x.example/a.jpg' },
    { bookId: '12345678901', bookName: 'Dobel', cover: 'https://x.example/a.jpg' },
    { bookId: '12345678902', bookName: 'B', cover: 'https://x.example/b.jpg' }
  ] }] } });
  assert.deepEqual(home.map(x => x.bookId), ['12345678901', '12345678902']);
  assert.equal(home[0].category, 'Romantis');
  assert.equal(searchBooks({ data: [{ id: '12345678903', title: 'C', cover: 'https://x.example/c.jpg' }] })[0].title, 'C');
  assert.equal(searchBooks({ results: { items: [{ drama_id: '12345678904', name: 'D', introduction: 'x' }] } }).length, 1);
});

test('homeCategories mengambil {id,name} dari daftar kategori dan mengabaikan id drama', () => {
  const cats = homeCategories({ data: { categories: [{ id: 449, name: 'Populer' }, { id: 12345678901, name: 'Bukan kategori' }], tabs: [{ category_id: '450', title: 'Baru' }] } });
  assert.deepEqual(cats, [{ id: '449', name: 'Populer' }, { id: '450', name: 'Baru' }]);
  assert.ok(DEFAULT_CATEGORIES.length && FEED_POSITIONS.some(p => p.id === 'top-hits'));
});

test('detail membaca daftar episode, atau membuatnya dari jumlah episode', () => {
  const withList = detailBook({ data: { drama: { drama_id: '41000119953', title: 'Drama A', tags: ['CEO'], episodes: [{ episode: 2 }, { episode: 1, duration: 90 }, { episode: 1 }] } } });
  assert.deepEqual(withList.episodes.map(e => e.epNo), [1, 2]);
  assert.equal(withList.episodes[0].videoId, '41000119953_1');
  assert.deepEqual(withList.tags, ['CEO']);
  const counted = detailBook({ data: { bookId: '41000119953', bookName: 'Drama B', chapterCount: 3 } });
  assert.deepEqual(counted.episodes.map(e => e.epNo), [1, 2, 3]);
  assert.equal(detailBook({ data: { title: 'Tanpa ID' } }), null);
});

test('finds direct and nested stream URLs and prefers higher quality', () => {
  assert.equal(streamUrl({ data: { play_url: 'https://cdn.example/video.m3u8' } }), 'https://cdn.example/video.m3u8');
  assert.equal(streamUrl({ data: { video: { url: 'https://cdn.example/video.mp4' } } }), 'https://cdn.example/video.mp4');
  assert.equal(streamUrl({ data: { url: 'http://insecure.example/video.mp4' } }), '');
  assert.equal(streamUrl({ data: { qualities: [{ quality: 540, videoPath: 'https://cdn.example/540.mp4' }, { quality: 1080, videoPath: 'https://cdn.example/1080.mp4' }] } }), 'https://cdn.example/1080.mp4');
});

test('mergeBooks menambah judul baru tanpa duplikat dan memberi kategori bila kosong', () => {
  const base = homeBooks({ books: [{ drama_id: '12345678901', title: 'A', cover: 'https://x.example/a.jpg', category: 'Romantis' }] });
  const incoming = searchBooks({ results: [{ drama_id: '12345678901', title: 'A dobel', cover: 'https://x.example/a.jpg' }, { drama_id: '12345678902', title: 'B', cover: 'https://x.example/b.jpg' }, { drama_id: '12345678903', title: 'C', cover: 'https://x.example/c.jpg', category: 'Fantasi' }] });
  const merged = mergeBooks(base, incoming, 'CEO & Bos');
  assert.equal(merged.added, 2);
  assert.equal(merged.rows[1].category, 'CEO & Bos');
  assert.equal(merged.rows[2].category, 'Fantasi');
  assert.equal(mergeBooks(merged.rows, incoming).added, 0);
});

test('streamUrl tidak memilih sampul/subtitle dan mengutamakan URL berekstensi video', () => {
  const data = { data: { cover: { url: 'https://cdn.example/c.jpg' }, subtitles: [{ url: 'https://cdn.example/id.srt' }], thumb: 'https://cdn.example/t.webp', url: 'https://cdn.example/sign?token=abc', videoPath: 'https://cdn.example/ep1.mp4?sig=1' } };
  assert.equal(streamUrl(data), 'https://cdn.example/ep1.mp4?sig=1');
  assert.equal(streamUrl({ data: { cover: 'https://cdn.example/c.jpg' } }), '');
});

test('streamSources membaca respons stream Dramabox asli: MP4 diutamakan, HLS cadangan', async () => {
  const { streamSources } = await import('../dracin/model.mjs');
  const real = { status: true, ok: true, drama: { drama_id: '41000119953', cover_url: 'https://thwztchapter.dramaboxdb.com/a.jpg', total_episodes: 63 },
    episode: { episode_number: 1, episode_access: 'FREE', playback_status: 'PLAYABLE', stream_url_hls: 'https://hwzthls.dramaboxdb.com/x/598614401.720p.m3u8?Expires=1&Signature=a~b&Key-Pair-Id=K1', stream_url_mp4: 'https://hwvideoseo.dramaboxdb.com/x/598614401.720p.narrowv3.mp4?Expires=1&Signature=c~d&Key-Pair-Id=K2', thumbnail_url: 'https://thwztvideo.dramaboxdb.com/x/598614401.mp4.jpg@w=100&h=135', subtitle_tracks: [], subtitle_url: null },
    navigation: { current_episode: 1, next_episode: 2, total_episodes: 63, free_episodes: 16 } };
  const src = streamSources(real);
  assert.ok(src.mp4.includes('narrowv3.mp4?Expires=1'));
  assert.ok(src.hls.includes('.m3u8?Expires=1'));
  assert.equal(src.locked, false);
  assert.equal(src.freeEpisodes, 16);
  assert.ok(streamUrl(real).includes('.mp4?'));
  const locked = streamSources({ episode: { episode_access: 'PAID', playback_status: 'LOCKED', stream_url_hls: null, stream_url_mp4: null }, navigation: { free_episodes: 16 } });
  assert.equal(locked.locked, true);
  assert.equal(locked.freeEpisodes, 16);
});

test('id episode untuk progres cocok dengan aturan Firestore dracinProgress dan dracinEps', () => {
  const detail = detailBook({ data: { drama: { drama_id: '41000119953', title: 'Drama A', total_episodes: 3 } } });
  for (const ep of detail.episodes) assert.match(ep.videoId, /^[a-zA-Z0-9_-]{1,100}$/);
  assert.match(detail.bookId, /^[a-zA-Z0-9_-]{1,100}$/);
});
