#!/usr/bin/env python3
"""Membuat banner GIF 16:9 "Gacha Kartu Anime - Event Tahun Baru" dari ilustrasi Alya AI (800x450, loop 24 frame).
Jalankan dari akar proyek:  python3 tools/make-newyear-banner.py
Hasil: public/stream/newyear-banner.gif dan public/stream/newyear-banner-still.png
Kotak kosong di kanan bawah (x 390..780, y 318..408 dari 800x450) ditimpa hitung mundur asli oleh gacha/gacha.js
(kelas .gcb-cd). Banner lama versi piksel ada di tools/make-newyear-banner-pixel.py.
Teknik: kanvas digambar 2x lalu diperkecil; palet dikunci dari gambar dasar dan hanya area bintang/hati yang
berubah per frame, sehingga GIF kecil. Ganti ilustrasi: timpa tools/art/alya-banner-art.jpg."""
import math, os
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'public', 'stream')
ART = os.path.join(HERE, 'art', 'alya-banner-art.jpg')
W, H, S, N, MS = 800, 450, 2, 24, 80          # ukuran akhir, skala gambar, jumlah frame, ms per frame
F_BLACK = '/usr/share/fonts/opentype/inter/InterDisplay-Black.otf'
F_BOLD = '/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf'

SKY1, SKY2 = (190, 224, 255), (150, 203, 255)
WHITE = (255, 255, 255); BLUE = (63, 134, 230); BLUE_L = (169, 211, 255); INK = (36, 80, 143)
ROSE = (255, 147, 168); BUTTER = (255, 226, 154)

def s(v): return int(round(v * S))
def font(path, size): return ImageFont.truetype(path, s(size))

def gradient():
    g = Image.new('RGB', (1, H * S))
    for y in range(H * S):
        t = y / (H * S - 1)
        g.putpixel((0, y), tuple(int(SKY1[i] + (SKY2[i] - SKY1[i]) * t) for i in range(3)))
    return g.resize((W * S, H * S))

def heart_pts(cx, cy, r, n=40):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        x = 16 * math.sin(t) ** 3
        y = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        pts.append((cx + x * r / 17, cy + y * r / 17))
    return pts

def star_pts(cx, cy, r, k=.28):
    return [(cx, cy - r), (cx + r * k, cy - r * k), (cx + r, cy), (cx + r * k, cy + r * k),
            (cx, cy + r), (cx - r * k, cy + r * k), (cx - r, cy), (cx - r * k, cy - r * k)]

def build_base():
    art = Image.open(ART).convert('RGB')
    img = gradient()
    # ilustrasi dibuat samar sebagai latar
    bg = art.resize((W * S, W * S)).crop((0, s(120), W * S, s(120) + H * S)).filter(ImageFilter.GaussianBlur(s(9)))
    img = Image.blend(img, bg, .22)
    d = ImageDraw.Draw(img, 'RGBA')
    for x in range(0, W + 1, 30):  # kisi halus
        d.line([(s(x), 0), (s(x), s(H))], fill=(255, 255, 255, 60), width=S)
    for y in range(0, H + 1, 30):
        d.line([(0, s(y)), (s(W), s(y))], fill=(255, 255, 255, 60), width=S)
    # awan di bawah
    for cx, cy, r in [(40, 440, 52), (110, 452, 44), (200, 448, 34), (610, 458, 46), (700, 446, 54), (780, 452, 40), (470, 462, 36)]:
        d.ellipse([s(cx - r), s(cy - r), s(cx + r), s(cy + r)], fill=(255, 255, 255, 150))
    # stiker ilustrasi (kiri), miring -3 derajat
    box, side = (250, 10, 1010, 770), 316
    crop = art.crop(box).resize((s(side), s(side)), Image.LANCZOS)
    m = Image.new('L', crop.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, crop.size[0] - 1, crop.size[1] - 1], radius=s(26), fill=255)
    card = Image.new('RGBA', (s(side + 20), s(side + 20)), (0, 0, 0, 0))
    cd = ImageDraw.Draw(card)
    cd.rounded_rectangle([0, 0, card.size[0] - 1, card.size[1] - 1], radius=s(32), fill=WHITE + (255,))
    card.paste(crop, (s(10), s(10)), m)
    cd.rounded_rectangle([s(10), s(10), s(10 + side) - 1, s(10 + side) - 1], radius=s(26), outline=(107, 180, 255, 140), width=s(2))
    # label pita di sudut kanan bawah stiker
    rib = ImageDraw.Draw(card)
    rib.rounded_rectangle([s(side - 118), s(side - 40), s(side + 24), s(side - 4)], radius=s(18), fill=ROSE + (255,))
    rib.text((s(side - 47), s(side - 22)), 'Alya AI', font=font(F_BLACK, 20), fill=WHITE, anchor='mm')
    card = card.rotate(3, resample=Image.BICUBIC, expand=True)
    shadow = Image.new('RGBA', card.size, (0, 0, 0, 0)); shadow.paste((36, 80, 143, 110), mask=card.split()[3])
    shadow = shadow.filter(ImageFilter.GaussianBlur(s(9)))
    px, py = s(26), s(48)
    img.paste(shadow, (px + s(2), py + s(12)), shadow)
    img.paste(card, (px, py), card)
    d = ImageDraw.Draw(img, 'RGBA')
    # kolom kanan: tag, judul, subjudul
    d.rounded_rectangle([s(396), s(26), s(396 + 176), s(26 + 30)], radius=s(15), fill=WHITE + (255,), outline=(107, 180, 255, 255), width=s(2))
    d.text((s(396 + 88), s(26 + 15)), 'Event tahunan', font=font(F_BOLD, 16), fill=BLUE, anchor='mm')
    def bubble(x, y, txt, size, off=5):
        f = font(F_BLACK, size)
        d.text((s(x), s(y + off)), txt, font=f, fill=BLUE_L, stroke_width=s(9), stroke_fill=BLUE_L)
        d.text((s(x), s(y)), txt, font=f, fill=BLUE, stroke_width=s(9), stroke_fill=WHITE)
    bubble(398, 70, 'Tahun Baru', 62)
    bubble(398, 142, '2027', 104)
    d.text((s(398), s(262)), 'Gacha kartu anime, border, dan item', font=font(F_BOLD, 17), fill=INK)
    d.text((s(398), s(284)), 'edisi terbatas dari Alya Community.', font=font(F_BOLD, 17), fill=INK)
    # piring kosong untuk hitung mundur (ditimpa DOM)
    d.rounded_rectangle([s(390), s(318), s(780), s(408)], radius=s(24), fill=(255, 255, 255, 120), outline=WHITE + (255,), width=s(3))
    return img.resize((W, H), Image.LANCZOS), img

SPARK = [  # x, y, radius, fase, warna
    (372, 38, 11, .00, WHITE), (746, 36, 15, .30, BUTTER), (356, 236, 9, .55, WHITE), (770, 262, 12, .80, WHITE),
    (30, 36, 12, .15, BUTTER), (262, 40, 8, .65, WHITE), (150, 410, 10, .40, WHITE), (752, 304, 9, .20, BUTTER),
]
HEARTS = [(400, 438, 8, .00), (560, 440, 7, .50), (770, 440, 7, .25)]

def layer(t):
    """Kembalikan daftar (bbox, RGBA 2x) elemen beranimasi pada frame t (0..N-1)."""
    out = []
    for x, y, r, ph, col in SPARK:
        k = abs(math.sin(math.pi * ((t / N + ph) % 1))); k = .25 + .75 * k
        rr = r * (.55 + .5 * k); pad = int(r * 1.4) + 2
        box = (int(x - pad), int(y - pad), int(x + pad), int(y + pad))
        im = Image.new('RGBA', (s(pad * 2), s(pad * 2)), (0, 0, 0, 0)); dd = ImageDraw.Draw(im)
        c = s(pad)
        glow = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(glow).polygon(star_pts(c, c, s(rr * 1.15)), fill=col + (int(150 * k),))
        im = Image.alpha_composite(im, glow.filter(ImageFilter.GaussianBlur(s(2))))
        ImageDraw.Draw(im).polygon(star_pts(c, c, s(rr)), fill=col + (int(255 * k),))
        out.append((box, im))
    for x, y, r, ph in HEARTS:
        u = (t / N + ph) % 1; yy = y - 30 * u; a = math.sin(math.pi * u)
        pad = r + 3; box = (int(x - pad), int(yy - pad), int(x + pad), int(yy + pad))
        im = Image.new('RGBA', (s(pad * 2), s(pad * 2)), (0, 0, 0, 0)); c = s(pad)
        ImageDraw.Draw(im).polygon(heart_pts(c, c, s(r)), fill=ROSE + (int(230 * a),), outline=WHITE + (int(255 * a),))
        out.append((box, im))
    return out

def render_frame(big, t):
    f = big.copy()
    for (x0, y0, x1, y1), im in layer(t):
        f.paste(im, (s(x0), s(y0)), im)
    return f.resize((W, H), Image.LANCZOS)

def main():
    base, big = build_base()
    pal = base.quantize(colors=255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)  # indeks 255 = transparan
    still = render_frame(big, 10)
    still.quantize(colors=256, method=Image.Quantize.MEDIANCUT).save(os.path.join(OUT, 'newyear-banner-still.png'), optimize=True)
    full_frames = []
    for t in range(N):
        full = render_frame(big, t)
        p = pal.copy()
        for (x0, y0, x1, y1), _ in layer(t):
            box = (max(0, x0), max(0, y0), min(W, x1), min(H, y1))
            p.paste(full.crop(box).quantize(palette=pal, dither=Image.Dither.NONE), box[:2])
        full_frames.append(p)
    # Simpan tiap frame utuh (palet sama), lalu biarkan ImageMagick menghitung selisih antar-frame supaya berkas kecil.
    import subprocess, tempfile, shutil
    tmp = tempfile.mkdtemp()
    try:
        names = []
        for i, f in enumerate(full_frames):
            n = os.path.join(tmp, 'f%02d.gif' % i); f.save(n); names.append(n)
        out = os.path.join(OUT, 'newyear-banner.gif')
        subprocess.run(['convert', '-delay', str(MS // 10), '-loop', '0', '-dispose', 'none'] + names +
                       ['-layers', 'OptimizeTransparency', out], check=True)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print('ok')

if __name__ == '__main__':
    main()
