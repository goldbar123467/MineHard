# ledger_desk — origin = floor centre, 1.6 × 1.2 × 0.9. The Company Office clerk's desk: panelled timber desk with
# brass trim facing the customer (+Z), a slanted writing top with a big open ledger (pages face +Z), ink pot + quill,
# a green banker's lamp (Emissive_Lamp), a pigeonhole rack with scrolls at the back, a coin stack and a service bell.
import math
import random
import townkit as T

TOP = 0.78


def build(L):
    T.mats(L)
    rng = random.Random(12)
    # ---- carcass: two pedestals + modesty panel + top
    for x in (-0.58, 0.58):
        L.box((0.4, TOP - 0.06, 0.78), at=(x, (TOP - 0.06) / 2 + 0.02, -0.03), mat='Timber', bevel=0.015, segs=1,
              name='pedestal')
        L.box((0.42, 0.06, 0.8), at=(x, 0.03, -0.03), mat='TimberDark', bevel=0.012, segs=1, name='plinth')
        for k, y in enumerate((0.2, 0.43, 0.63)):
            L.box((0.32, 0.17 if k else 0.24, 0.02), at=(x, y, 0.37), mat='TimberLight', bevel=0.008, segs=1, name='drawer')
            L.box((0.08, 0.018, 0.02), at=(x, y, 0.385), mat='Brass', bevel=0.005, segs=1, name='pull')
    L.box((0.78, 0.5, 0.04), at=(0, 0.45, 0.32), mat='TimberDark', bevel=0.012, segs=1, name='modesty')
    L.box((0.6, 0.36, 0.012), at=(0, 0.45, 0.345), mat='Timber', bevel=0.004, segs=1, name='modesty_panel')
    L.box((1.6, 0.05, 0.88), at=(0, TOP, -0.02), mat='TimberDark', bevel=0.015, segs=1, name='top')
    L.box((1.62, 0.02, 0.012), at=(0, TOP - 0.01, 0.425), mat='Brass', bevel=0, name='trim')
    L.box((1.3, 0.012, 0.6), at=(0, TOP + 0.03, -0.03), mat='Felt', bevel=0.004, segs=1, name='blotter')
    # ---- slanted lectern with the open ledger (low edge toward +Z)
    L.box((0.66, 0.05, 0.42), at=(0, TOP + 0.09, 0.0), rot=(14, 0, 0), mat='Timber', bevel=0.01, segs=1, name='lectern')
    L.box((0.6, 0.03, 0.03), at=(0, TOP + 0.05, 0.21), mat='TimberDark', bevel=0.006, segs=1, name='lectern_lip')
    for s in (-1, 1):   # open book: two page blocks + cover
        L.box((0.27, 0.035, 0.36), at=(s * 0.14, TOP + 0.135, 0.0), rot=(14, 0, s * 4), mat='Paper', bevel=0.012, segs=1,
              name='pages')
        for j in range(5):
            L.box((0.19, 0.004, 0.012), at=(s * 0.14, TOP + 0.155 - 0.0, -0.12 + j * 0.055), rot=(14, 0, s * 4),
                  mat='Ink', bevel=0, name='lines')
    L.box((0.6, 0.02, 0.39), at=(0, TOP + 0.11, 0.0), rot=(14, 0, 0), mat='PaintRed', bevel=0.008, segs=1, name='cover')
    L.box((0.012, 0.25, 0.006), at=(0.06, TOP + 0.03, 0.17), rot=(0, 0, 0), mat='PaintRed', bevel=0, name='ribbon')
    # ink pot + quill (right), coins + bell (left)
    L.lathe([(0.0, 0.0), (0.04, 0.0), (0.045, 0.035), (0.022, 0.055), (0.014, 0.07), (0.0, 0.07)], at=(0.48, TOP + 0.035, 0.12),
            mat='Ink', segs=10, name='inkpot')
    L.box((0.01, 0.26, 0.04), at=(0.5, TOP + 0.17, 0.1), rot=(10, 0, -22), mat='PaintCream', bevel=0, name='quill')
    for k in range(6):
        L.cyl(0.035, 0.012, at=(-0.36 + rng.uniform(-0.004, 0.004), TOP + 0.042 + k * 0.012, 0.16), axis='y', mat='Coin',
              segs=10, name='coin')
    for k in range(3):
        L.cyl(0.035, 0.012, at=(-0.27, TOP + 0.042 + k * 0.012, 0.2), axis='y', mat='Coin', segs=10, name='coin')
    L.cyl(0.05, 0.015, at=(-0.5, TOP + 0.043, 0.2), axis='y', mat='IronBlack', segs=10, name='bell_base')
    L.sphere(0.045, at=(-0.5, TOP + 0.05, 0.2), mat='Brass', segs=12, rings=7, hemi=True, name='bell')
    L.cyl(0.008, 0.02, at=(-0.5, TOP + 0.1, 0.2), axis='y', mat='Brass', segs=6, name='bell_knob')
    # ---- banker's lamp (back left)
    LX, LZ = -0.55, -0.22
    L.cyl(0.08, 0.025, at=(LX, TOP + 0.04, LZ), axis='y', mat='Brass', segs=12, name='lamp_base')
    L.cyl(0.012, 0.26, at=(LX, TOP + 0.18, LZ), axis='y', mat='Brass', segs=6, name='lamp_stem')
    L.cyl(0.035, 0.24, at=(LX, TOP + 0.3, LZ + 0.05), axis='x', mat='Emissive_Lamp', segs=8, name='lamp_bulb')
    L.lathe([(0.0, -0.13), (0.06, -0.13), (0.065, -0.12), (0.05, 0.0), (0.06, 0.12), (0.065, 0.13), (0.0, 0.13)],
            at=(LX, TOP + 0.33, LZ + 0.05), axis='x', mat='PaintGreen', segs=12, name='lamp_shade')
    # ---- pigeonhole rack at the back
    RZ = -0.36
    L.box((1.4, 0.38, 0.03), at=(0, TOP + 0.2, RZ - 0.1), mat='TimberDark', bevel=0.006, segs=1, name='rack_back')
    for x in (-0.7, -0.35, 0.0, 0.35, 0.7):
        L.box((0.025, 0.38, 0.2), at=(x, TOP + 0.2, RZ), mat='Timber', bevel=0.005, segs=1, name='rack_div')
    for y in (TOP + 0.025, TOP + 0.2, TOP + 0.39):
        L.box((1.43, 0.025, 0.21), at=(0, y, RZ), mat='Timber', bevel=0.005, segs=1, name='rack_shelf')
    for k in range(8):
        col, row = k % 4, k // 4
        x = -0.525 + col * 0.35 + rng.uniform(-0.05, 0.05)
        y = TOP + 0.075 + row * 0.175
        if rng.random() < 0.5:
            L.cyl(0.03, 0.18, at=(x, y, RZ), axis='z', mat='Paper', segs=8, name='scroll')
            L.cyl(0.032, 0.02, at=(x, y, RZ + 0.05), axis='z', mat='PaintRed', segs=8, name='scroll_tie')
        else:
            L.box((0.2, 0.1, 0.16), at=(x, y - 0.01, RZ), rot=(0, rng.uniform(-6, 6), 0), mat='PaintCream', bevel=0.004,
                  segs=1, name='papers')
    L.box((1.44, 0.04, 0.24), at=(0, TOP + 0.41, RZ - 0.01), mat='TimberDark', bevel=0.01, segs=1, name='rack_top')
