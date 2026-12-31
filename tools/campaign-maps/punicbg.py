# Sfondo della Seconda guerra punica: Mediterraneo occidentale ritagliato dallo sfondo illustrato romano, con la sua cornice
# (bordo sinistro e basso originali, bordo destro e cartiglio in alto riportati). Canvas 971×611, poi ingrandito 2×.
import os
from PIL import Image, ImageDraw, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); I = Image.open(os.path.join(H, "img", "roman-src.png")).convert("RGB")
TOP, CUT, W, HH = 205, 900, 971, 611
c = Image.new("RGB", (W, HH)); c.paste(I.crop((0, TOP, CUT + 40, 816)), (0, 0))
def soft(im, box, pos, mask): c.paste(im.crop(box), pos, mask)
m = Image.new("L", (91, HH), 255); d = ImageDraw.Draw(m)
for x in range(20): d.line([(x, 0), (x, HH)], fill=int(255 * x / 20))
soft(I, (1365, TOP, 1456, 816), (880, 0), m)  # bordo destro
def top(box, pos, tail):  # fascia alta: tralcio, metà cartiglio e la sua coda
    w = box[2] - box[0]; k = Image.new("L", (w, 110), 0); e = ImageDraw.Draw(k); e.rectangle([0, 0, w, 62], fill=255); e.polygon([(x - box[0], y) for x, y in tail], fill=255)
    soft(I, (box[0], 0, box[2], 110), pos, k.filter(ImageFilter.GaussianBlur(1.2)))
top((0, 0, 486, 110), (0, 0), [(300, 0), (486, 0), (486, 70), (350, 68), (348, 92), (242, 96), (262, 66), (244, 40)])
top((971, 0, 1456, 110), (486, 0), [(971, 0), (1176, 0), (1232, 40), (1212, 66), (1234, 94), (1126, 92), (1124, 68), (971, 70)])
# giunta al centro del cartiglio sfumata
m = Image.new("L", (40, 72), 0); d = ImageDraw.Draw(m)
for x in range(40): d.line([(x, 0), (x, 72)], fill=int(255 * (1 - abs(x - 19.5) / 20)))
c.paste(c.crop((420, 0, 460, 72)), (466, 0), m)
c.save(os.path.join(H, "img", "punic-src.png"))
