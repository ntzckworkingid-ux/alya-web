import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maskEmail, rankText, SETTING_IDX, sig } from '../profile-page/model.mjs';

test('maskEmail menyamarkan bagian depan, menyisakan huruf pertama dan dua terakhir', () => {
  assert.equal(maskEmail('budiwayu77@gmail.com'), 'b*******77@gmail.com');
  assert.equal(maskEmail('abc@x.id'), 'a**@x.id');
  assert.equal(maskEmail('ab@x.id'), 'a*@x.id');
  assert.equal(maskEmail('a@x.id'), 'a@x.id');
  assert.equal(maskEmail(''), '');
  assert.equal(maskEmail(null), '');
  assert.ok(!maskEmail('budiwayu77@gmail.com').includes('budiwayu'));
});

test('rankText', () => {
  assert.equal(rankText(0), 'PERINGKAT #1');
  assert.equal(rankText(4), 'PERINGKAT #5');
  assert.equal(rankText(-1), 'BELUM BERPERINGKAT');
  assert.equal(rankText(undefined), 'BELUM BERPERINGKAT');
});

test('sig stabil untuk data sama dan berubah kalau data berubah', () => {
  assert.equal(sig([{ a: 1 }, 2]), sig([{ a: 1 }, 2]));
  assert.notEqual(sig([{ a: 1 }, 2]), sig([{ a: 2 }, 2]));
});

const chat = readFileSync(new URL('../lib/chat.js', import.meta.url), 'utf8');

test('indeks kategori pengaturan sama dengan urutan di settings() pada chat.js', () => {
  const cats = chat.match(/const categories = \[([\s\S]*?)\n    \];/)[1].split('\n').map(l => l.match(/\["[^"]+", ([^,\]]+)/)).filter(Boolean).map(m => m[1].replace(/"/g, ''));
  assert.equal(cats[SETTING_IDX.profil], 'Profil');
  assert.equal(cats[SETTING_IDX.nametag], 'Nama & animasi');
  assert.equal(cats[SETTING_IDX.border], 'Border avatar');
  assert.equal(cats[SETTING_IDX.efek], 'Efek profil');
  assert.equal(cats[SETTING_IDX.banner], 'Banner profil');
  assert.equal(cats[SETTING_IDX.bubble], 'Bubble chat');
  assert.equal(cats[SETTING_IDX.tampilan], 'Tampilan');
  assert.equal(cats[SETTING_IDX.latar], 'Warna latar profil');
});

test('tab Profil terpasang di navigasi bawah dan halaman', () => {
  assert.match(chat, /\["profile", "Profil"\]/);
  assert.match(chat, /NAV_ICONS\.profile = IC\.user/);
  assert.match(chat, /data-page": "profile"/);
  assert.match(chat, /key === "profile"\) \{\s*profilePage\.mount\(content\)/);
  assert.match(chat, /key === "profile" \? \[content\] : \[header, content\]/);
  assert.match(chat, /function settings\(only\)/);
});

test('css dan layout memuat halaman profil', () => {
  assert.match(readFileSync(new URL('../app/layout.js', import.meta.url), 'utf8'), /profile-page\/profile-page\.css/);
  const css = readFileSync(new URL('../profile-page/profile-page.css', import.meta.url), 'utf8');
  assert.match(css, /var\(--chip\)/);
  assert.doesNotMatch(css, /#120d24/);
  assert.match(css, /repeat\(7,/);
});
