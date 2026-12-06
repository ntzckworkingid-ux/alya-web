import test from 'node:test';
import assert from 'node:assert/strict';
import { weekDays, parseTime, scheduleItems, withStatus, nowMinutes } from '../lib/anime-schedule.mjs';

const now = Date.parse('2026-11-25T12:49:00+07:00'); // Rabu 12.49 WIB

test('weekDays: 7 hari mulai hari ini menurut WIB', () => {
  const d = weekDays(now, 7);
  assert.deepEqual(d.map(x => x.num + ' ' + x.short), ['25 Rab', '26 Kam', '27 Jum', '28 Sab', '29 Min', '30 Sen', '01 Sel']);
  assert.equal(d[0].key, 'RABU'); assert.equal(d[0].today, true); assert.equal(d[1].today, false);
});
test('weekDays: tanggal WIB bukan tanggal UTC', () => {
  assert.equal(weekDays(Date.parse('2026-11-25T20:00:00Z'), 7)[0].num, '26');
});
test('parseTime: berbagai bentuk jam', () => {
  assert.equal(parseTime('21:27'), 21 * 60 + 27);
  assert.equal(parseTime('21.27'), 21 * 60 + 27);
  assert.equal(parseTime('03:27:00'), 207);
  assert.equal(parseTime('2026-11-25 22:06:00'), 22 * 60 + 6);
  assert.equal(parseTime(Date.parse('2026-11-25T22:06:00+07:00') / 1000), 22 * 60 + 6);
  assert.equal(parseTime('segera'), null); assert.equal(parseTime(''), null); assert.equal(parseTime(null), null);
});
test('scheduleItems: urut jam, tanpa duplikat, tanpa jam di akhir', () => {
  const items = scheduleItems({ movie: [
    { id_movie: 'c', title: 'C', time: '22:06', episode: 7 },
    { id_movie: 'x', title: 'Tanpa jam' },
    { id_movie: 'a', title: 'A', jam: '03:27', eps: 21 },
    { id_movie: 'a', title: 'A dobel', jam: '03:27' },
    { id_movie: 'b', title: 'B', time: '21:27:00', last_episode: 'Episode 7' }
  ] });
  assert.deepEqual(items.map(i => i.id), ['a', 'b', 'c', 'x']);
  assert.deepEqual(items.map(i => i.time), ['03:27', '21:27', '22:06', '']);
  assert.deepEqual(items.map(i => i.ep), ['21', '7', '7', '']);
});
test('scheduleItems: bentuk respons lain dan data kosong', () => {
  assert.equal(scheduleItems([{ id: '1', title: 'A', time: '10:00' }]).length, 1);
  assert.deepEqual(scheduleItems(null), []); assert.deepEqual(scheduleItems({}), []);
});
test('withStatus: hanya hari ini yang "sudah tayang"; garis penuh sebagian', () => {
  const items = scheduleItems([{ id: 'a', title: 'A', time: '03:27' }, { id: 'b', title: 'B', time: '21:27' }, { id: 'c', title: 'C', time: '22:06' }]);
  const today = withStatus(items, true, nowMinutes(now, 7));
  assert.deepEqual(today.map(i => i.aired), [true, false, false]);
  assert.ok(today[0].fill > 0 && today[0].fill < 1); assert.equal(today[1].fill, 0);
  assert.deepEqual(withStatus(items, false, 12 * 60).map(i => i.aired), [false, false, false]);
  assert.equal(withStatus(items, true, 23 * 60).at(-1).fill, 1);
});
test('scheduleItems: jam ditemukan walau nama kolom tidak dikenal atau bersarang', () => {
  const items = scheduleItems([
    { id: 'a', title: 'A', waktu_tayang: '21:27' },
    { id: 'b', title: 'B', info: { start_at: '2026-11-25 22:06:00' } },
    { id: 'c', title: 'C', updated: '2026-11-25' }
  ]);
  assert.deepEqual(items.map(i => i.time), ['21:27', '22:06', '']);
});
