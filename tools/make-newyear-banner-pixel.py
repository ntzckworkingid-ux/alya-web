#!/usr/bin/env python3
"""Membuat banner GIF "Gacha Kartu Anime - Event Tahun Baru" (640x360, pixel art, loop 60 frame).
Jalankan dari akar proyek:  python3 tools/make-newyear-banner.py
Hasil: public/stream/newyear-banner.gif dan public/stream/newyear-banner-still.png
Kotak pojok kanan atas (x 464..614, y 16..44) sengaja kosong: ditimpa hitung mundur asli oleh gacha/gacha.js.
Digambar di kanvas 320x180 lalu diperbesar 2x (nearest) supaya pikselnya tegas seperti banner Fragment."""
import math, random, os
from PIL import Image, ImageDraw

W, H, N, MS = 320, 180, 60, 60
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'stream')

# ---- warna (satu keluarga dengan banner Fragment) ----
INK = (14, 10, 31); CREAM = (255, 241, 214); GOLD = (255, 201, 60); PINK = (255, 92, 138)
CYAN = (54, 214, 231); VIO = (138, 107, 255); BLUE = (74, 168, 255); GREY = (170, 179, 197)
RED = (214, 51, 79); RED_L = (239, 91, 115); RED_D = (163, 34, 60); STEEL = (201, 207, 230)
SKY = [(18, 15, 46), (26, 21, 64), (35, 27, 82), (47, 34, 102), (66, 42, 120)]
RAR = {'N': GREY, 'R': BLUE, 'SR': VIO, 'S': GOLD, 'SS': PINK}
RAINBOW = [PINK, GOLD, CYAN, VIO, CREAM]

# ---- huruf piksel 5x7 ----
G = {
'A':".###.|#...#|#...#|#####|#...#|#...#|#...#",'B':"####.|#...#|#...#|####.|#...#|#...#|####.",
'C':".###.|#...#|#....|#....|#....|#...#|.###.",'D':"####.|#...#|#...#|#...#|#...#|#...#|####.",
'E':"#####|#....|#....|####.|#....|#....|#####",'F':"#####|#....|#....|####.|#....|#....|#....",
'G':".###.|#...#|#....|#.###|#...#|#...#|.###.",'H':"#...#|#...#|#...#|#####|#...#|#...#|#...#",
'I':"#####|..#..|..#..|..#..|..#..|..#..|#####",'J':"..###|...#.|...#.|...#.|...#.|#..#.|.##..",
'K':"#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#",'L':"#....|#....|#....|#....|#....|#....|#####",
'M':"#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#",'N':"#...#|##..#|#.#.#|#..##|#...#|#...#|#...#",
'O':".###.|#...#|#...#|#...#|#...#|#...#|.###.",'P':"####.|#...#|#...#|####.|#....|#....|#....",
'R':"####.|#...#|#...#|####.|#.#..|#..#.|#...#",'S':".####|#....|#....|.###.|....#|....#|####.",
'T':"#####|..#..|..#..|..#..|..#..|..#..|..#..",'U':"#...#|#...#|#...#|#...#|#...#|#...#|.###.",
'V':"#...#|#...#|#...#|#...#|#...#|.#.#.|..#..",'Y':"#...#|#...#|.#.#.|..#..|..#..|..#..|..#..",
'0':".###.|#...#|#..##|#.#.#|##..#|#...#|.###.",'1':"..#..|.##..|..#..|..#..|..#..|..#..|.###.",
'2':".###.|#...#|....#|...#.|..#..|.#...|#####",'3':"####.|....#|....#|.###.|....#|....#|####.",
'7':"#####|....#|...#.|..#..|.#...|.#...|.#...",'+':".....|..#..|..#..|#####|..#..|..#..|.....",
'-':".....|.....|.....|#####|.....|.....|.....",' ':".....|.....|.....|.....|.....|.....|.....",
}
GL = {k: v.split('|') for k, v in G.items()}

def text(d, x, y, s, col, sc=1, shadow=None, cols=None):
    """Gambar teks 5x7. cols = daftar warna per huruf (opsional). Mengembalikan x akhir."""
    for i, ch in enumerate(s):
        rows = GL.get(ch, GL[' '])
        c = cols[i % len(cols)] if cols else col
        for ry, row in enumerate(rows):
            for rx, v in enumerate(row):
                if v == '#':
                    if shadow:
                        d.rectangle([x + rx * sc + 1, y + ry * sc + 1, x + rx * sc + sc, y + ry * sc + sc], fill=shadow)
        for ry, row in enumerate(rows):
            for rx, v in enumerate(row):
                if v == '#':
                    d.rectangle([x + rx * sc, y + ry * sc, x + rx * sc + sc - 1, y + ry * sc + sc - 1], fill=c)
        x += 6 * sc
    return x

def px(d, x, y, c, s=1):
    d.rectangle([int(x), int(y), int(x) + s - 1, int(y) + s - 1], fill=c)

def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

rnd = random.Random(2027)
STARS = [(rnd.randrange(4, 316), rnd.randrange(3, 120), rnd.randrange(N), rnd.random() < .22) for _ in range(46)]
BUILD = []
x = 0
while x < W:
    w = rnd.choice([14, 18, 22, 26, 16]); h = rnd.randrange(14, 36)
    wins = [(wx, wy, rnd.random()) for wx in range(x + 3, x + w - 3, 5) for wy in range(160 - h + 4, 156, 6)]
    BUILD.append((x, w, h, wins)); x += w + rnd.choice([0, 0, 2])
GROUND = 160

def sky(d):
    bands = [0, 34, 70, 104, 134]
    for i, y0 in enumerate(bands):
        y1 = bands[i + 1] if i + 1 < len(bands) else H
        d.rectangle([0, y0, W, y1], fill=SKY[i])
        if i:  # ambang berpiksel: dua baris catur di batas pita
            for yy in (y0, y0 + 1):
                for xx in range((yy) % 2, W, 2):
                    px(d, xx, yy, SKY[i - 1] if yy == y0 else SKY[i])

def fireworks(d, f):
    spec = [(268, 58, 22, 2, GOLD), (200, 104, 20, 24, PINK), (156, 122, 15, 42, CYAN)]
    for cx, cy, R, s, col in spec:
        age = (f - s) % N
        if age < 10:  # roket naik
            yy = GROUND - (GROUND - cy) * age / 10
            px(d, cx, yy, CREAM); px(d, cx, yy + 2, col); px(d, cx, yy + 4, mix(col, INK, .6))
        elif age < 44:
            u = age - 10; t = u / 34
            r = R * (1 - (1 - min(1, t * 1.15)) ** 2)
            c = CREAM if t < .18 else (col if t < .6 else mix(col, INK, .55))
            for k in range(14):
                a = 2 * math.pi * k / 14 + (0.2 if k % 2 else 0)
                rr = r * (1 if k % 2 == 0 else .72)
                px(d, cx + math.cos(a) * rr, cy + math.sin(a) * rr + 0.012 * u * u, c, 2 if t < .6 else 1)
            if t < .3: px(d, cx - 1, cy - 1, CREAM, 3)

def skyline(d, f):
    for bx, bw, bh, wins in BUILD:
        d.rectangle([bx, GROUND - bh, bx + bw - 1, GROUND], fill=(16, 12, 38))
        d.rectangle([bx, GROUND - bh, bx + bw - 1, GROUND - bh], fill=(30, 24, 66))
        for wx, wy, r in wins:
            on = r < .45 or (r < .6 and (f // 15 + int(r * 100)) % 2 == 0)
            if on: px(d, wx, wy, GOLD if r < .3 else (255, 143, 74), 2)

def ground(d):
    d.rectangle([0, GROUND, W, H], fill=(36, 27, 74))
    d.rectangle([0, GROUND, W, GROUND + 1], fill=(70, 56, 128))
    for xx in range(0, W, 16): d.rectangle([xx, GROUND + 4, xx, H], fill=(26, 20, 56))
    d.rectangle([0, GROUND + 12, W, GROUND + 12], fill=(26, 20, 56))

def capsule(d, cx, cy, top, bot=CREAM, r=4):
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=bot)
    d.pieslice([cx - r, cy - r, cx + r, cy + r], 180, 360, fill=top)
    d.arc([cx - r, cy - r, cx + r, cy + r], 0, 360, fill=INK)
    px(d, cx - 2, cy - 2, CREAM)

def machine(d, f):
    cx = 272
    d.rectangle([252, 76, 292, 80], fill=STEEL); d.rectangle([252, 76, 292, 76], fill=CREAM)
    d.ellipse([250, 74, 294, 120], fill=(24, 44, 92), outline=(143, 211, 255))
    pile = [(260, 112, 'SS'), (268, 114, 'R'), (276, 113, 'N'), (284, 112, 'SR'), (264, 105, 'S'), (273, 106, 'SS'), (281, 105, 'R'), (269, 98, 'N'), (278, 99, 'S')]
    for i, (px_, py_, k) in enumerate(pile):
        j = round(math.sin(2 * math.pi * (f / N * 2 + i / 9)) * 1.4)
        capsule(d, px_, py_ + j, RAR[k])
    for xx, yy, ln in [(256, 84, 6), (257, 92, 3)]: d.rectangle([xx, yy, xx, yy + ln], fill=(214, 238, 255))
    d.rectangle([252, 119, 292, 154], fill=RED); d.rectangle([252, 119, 253, 154], fill=RED_L); d.rectangle([289, 119, 292, 154], fill=RED_D)
    d.rectangle([252, 121, 292, 123], fill=CREAM)
    text(d, 258, 127, 'GACHA', CREAM, 1)
    a = 2 * math.pi * f / 30
    d.ellipse([266, 137, 278, 149], fill=GOLD, outline=INK)
    d.line([272, 143, 272 + round(math.cos(a) * 4), 143 + round(math.sin(a) * 4)], fill=INK, width=1)
    d.rectangle([262, 150, 282, 155], fill=INK)
    d.rectangle([248, 155, 296, GROUND], fill=(59, 47, 110)); d.rectangle([248, 155, 296, 155], fill=(90, 74, 150))

def card(d, cx, cy, col, w=11, h=15, shine=None):
    d.rectangle([cx - w // 2, cy - h // 2, cx + w // 2, cy + h // 2], fill=col)
    d.rectangle([cx - w // 2 + 1, cy - h // 2 + 1, cx + w // 2 - 1, cy + h // 2 - 1], fill=(30, 22, 70))
    d.rectangle([cx - w // 2 + 2, cy - h // 2 + 2, cx + w // 2 - 2, cy + 1], fill=(62, 46, 128))
    px(d, cx - 1, cy + 3, col, 3)
    if shine is not None:
        sx = cx - w // 2 + 1 + int(shine * (w - 2))
        d.rectangle([sx, cy - h // 2 + 1, sx, cy + h // 2 - 1], fill=CREAM)

def dispense(d, f):
    # kapsul menggelinding keluar (f 4..18), terbuka (f 20), kartu SSS+ naik dan berkilau (f 22..52), memudar
    cap_x = 304; gy = GROUND - 4
    if 4 <= f < 20:
        t = (f - 4) / 16; x = 272 + (cap_x - 272) * t; y = 150 + (gy - 150) * min(1, t * 1.6) - abs(math.sin(t * 9)) * 4 * (1 - t)
        capsule(d, round(x), round(y), RAINBOW[f % 5])
    elif 20 <= f < 24:
        capsule(d, cap_x, gy, RAINBOW[f % 5])
    if 20 <= f < 60:
        u = f - 20
        if u < 8:
            for k in range(10):
                a = 2 * math.pi * k / 10; r = 3 + u * 1.7
                px(d, cap_x + math.cos(a) * r, gy + math.sin(a) * r * .8, RAINBOW[(k + f) % 5], 2 if u < 5 else 1)
        if u >= 3:
            rise = min(1, (u - 3) / 14); cy = gy - 4 - 22 * (1 - (1 - rise) ** 2)
            fade = u > 32
            col = RAINBOW[(f // 2) % 5]
            if not fade or f % 2 == 0:
                if u > 34: col = mix(col, INK, min(.8, (u - 34) / 20))
                card(d, cap_x, round(cy), col, shine=((u - 14) / 14 if 14 <= u <= 28 else None))
            if 8 <= u < 36:
                for k in range(3):
                    sx = cap_x + (-9, 10, -3)[k]; sy = cy + (-9, -2, -14)[k] + ((f + k * 7) % 6) * -0.6
                    if (f + k * 5) % 8 < 5: px(d, sx, sy, CREAM); px(d, sx - 1, sy, GOLD); px(d, sx + 1, sy, GOLD); px(d, sx, sy - 1, GOLD); px(d, sx, sy + 1, GOLD)

def pill(d):
    d.rectangle([232, 8, 307, 22], fill=INK); d.rectangle([232, 8, 307, 22], outline=(74, 63, 122))

def frame(f):
    im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    sky(d)
    for sx, sy, ph, big in STARS:
        v = (f + ph) % N
        c = CREAM if v < 14 else ((150, 140, 200) if v < 40 else (90, 80, 150))
        px(d, sx, sy, c)
        if big and v < 14: px(d, sx - 1, sy, c); px(d, sx + 1, sy, c); px(d, sx, sy - 1, c); px(d, sx, sy + 1, c)
    fireworks(d, f); skyline(d, f); ground(d); machine(d, f); dispense(d, f)
    pill(d)
    SH = (8, 6, 22)
    text(d, 14, 12, 'GACHA KARTU', CREAM, 3, SH)
    gc = [GOLD, PINK, CYAN, VIO, CREAM]
    x2 = text(d, 14, 38, 'ANIME', None, 3, SH, cols=gc)
    text(d, x2 + 6, 38, '2027', GOLD if (f // 10) % 2 == 0 else CREAM, 3, SH)
    text(d, 14, 68, 'EVENT SPESIAL MENUJU TAHUN BARU', CREAM, 1, SH)
    text(d, 14, 80, 'TARIK KARTU N SAMPAI SSS+', VIO, 1, SH)
    cx = 14
    for tag in ['N', 'R', 'SR', 'S', 'SS', 'SSS+']:
        col = RAINBOW[(f // 3) % 5] if tag == 'SSS+' else RAR[tag]
        w = len(tag) * 6 + 4
        d.rectangle([cx + 1, 99, cx + w, 110], fill=SH); d.rectangle([cx, 98, cx + w - 1, 109], fill=col)
        text(d, cx + 3, 101, tag, INK, 1); cx += w + 4
    return im

frames = [frame(i) for i in range(N)]
cols = set()
for im in frames: cols |= {c for _, c in im.getcolors(W * H)}
cols = sorted(cols); assert len(cols) <= 255, len(cols)
pal = Image.new('P', (1, 1)); flat = [v for c in cols for v in c]; pal.putpalette(flat + [0] * (768 - len(flat)))
big = [im.quantize(palette=pal, dither=Image.Dither.NONE).resize((W * 2, H * 2), Image.NEAREST) for im in frames]
os.makedirs(OUT, exist_ok=True)
gif = os.path.join(OUT, 'newyear-banner.gif'); still = os.path.join(OUT, 'newyear-banner-still.png')
big[0].save(gif, save_all=True, append_images=big[1:], duration=MS, loop=0, optimize=False, disposal=1)
frames[38].resize((W * 2, H * 2), Image.NEAREST).save(still, optimize=True)
print(len(cols), 'warna;', os.path.getsize(gif) // 1024, 'KB gif;', os.path.getsize(still) // 1024, 'KB png')
