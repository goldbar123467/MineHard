# BEDROCK VAULT — shrink the preview renders (8-bit palette PNG) and build previews/_contact.jpg.
#   python3 tools/blender/contact_sheet.py        (system Python with Pillow; build_all.sh --previews runs it)
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from spec import ORDER  # noqa: E402

try:
    from PIL import Image, ImageDraw
except ImportError:
    sys.exit('Pillow not installed — previews left as rendered')

PREV = os.path.join(HERE, 'previews')
tiles = []
for n in ORDER:
    p = os.path.join(PREV, n + '.png')
    if not os.path.exists(p):
        continue
    im = Image.open(p)
    if im.mode != 'P':  # fresh render: shrink it once
        im = im.convert('RGB')
        im.quantize(colors=192, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(p, optimize=True)
    tiles.append((n, im.convert('RGB')))
cols, ts = 6, 170
rows = (len(tiles) + cols - 1) // cols
sheet = Image.new('RGB', (cols * ts, rows * (ts + 18)), (12, 10, 9))
d = ImageDraw.Draw(sheet)
for i, (n, im) in enumerate(tiles):
    x, y = (i % cols) * ts, (i // cols) * (ts + 18)
    sheet.paste(im.resize((ts, ts), Image.LANCZOS), (x, y))
    d.text((x + 6, y + ts + 3), n, fill=(255, 207, 128))
sheet.save(os.path.join(PREV, '_contact.jpg'), quality=86)
print('previews:', len(tiles), 'contact sheet:', os.path.join(PREV, '_contact.jpg'))
