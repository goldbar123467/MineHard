# shop_counter — the Sell Counter. Origin = floor center, 2.8 × 2.6 × 1.3, customer side = front (+Z).
# Counter top at y≈1.05; striped awning + glowing SELL sign above; shelves with ore behind.
import math
import random


def build(L):
    rng = random.Random(3)
    # ---- counter
    CZ = 0.12
    L.box((2.56, 0.08, 0.76), at=(0, 0.04, CZ), mat='IronBlack', bevel=0.015, segs=1, name='plinth')
    L.box((2.48, 0.92, 0.66), at=(0, 0.54, CZ - 0.02), mat='WoodPlank', bevel=0.015, segs=1, uv=1.5, grain=0, name='body')
    for x in (-1.22, -0.41, 0.41, 1.22):
        L.box((0.1, 0.92, 0.05), at=(x, 0.54, CZ + 0.33), mat='WoodDark', bevel=0.015, segs=1, uv=1.5, grain=1, name='trim')
        L.box((0.12, 0.07, 0.06), at=(x, 0.12, CZ + 0.335), mat='Brass', bevel=0.008, segs=1, name='foot_cap')
    for y in (0.14, 0.94):
        L.box((2.5, 0.06, 0.05), at=(0, y, CZ + 0.325), mat='WoodDark', bevel=0.012, segs=1, uv=1.5, grain=0, name='rail')
    # front emblem: brass coin
    for x in (-0.82, 0.82):
        L.cyl(0.13, 0.03, at=(x, 0.55, CZ + 0.34), axis='z', mat='Brass', segs=16, bevel=0.008, bsegs=1, name='coin_emblem')
        L.cyl(0.08, 0.012, at=(x, 0.55, CZ + 0.36), axis='z', mat='Emissive_Gold', segs=6, name='coin_gem')
    L.box((0.62, 0.3, 0.03), at=(0, 0.6, CZ + 0.335), mat='WoodPlankDark', bevel=0.01, segs=1, grain=0, name='plaque')
    L.box((0.5, 0.025, 0.012), at=(0, 0.69, CZ + 0.355), mat='Brass', bevel=0, name='plaque_line')
    L.box((0.5, 0.025, 0.012), at=(0, 0.51, CZ + 0.355), mat='Brass', bevel=0, name='plaque_line')
    L.cyl(0.07, 0.02, at=(0, 0.6, CZ + 0.358), axis='z', mat='Gold', segs=12, name='plaque_coin')
    # counter top
    L.box((2.8, 0.08, 0.86), at=(0, 1.02, CZ + 0.04), mat='WoodDark', bevel=0.02, segs=2, uv=1.2, grain=0, name='top')
    L.box((2.8, 0.035, 0.03), at=(0, 1.02, CZ + 0.485), mat='Brass', bevel=0.006, segs=1, name='top_edge')
    # ---- items on the counter
    # balance scale
    SX = -0.75
    L.cyl(0.09, 0.03, at=(SX, 1.075, CZ), axis='y', mat='Brass', segs=14, bevel=0.006, name='scale_base')
    L.cyl(0.014, 0.36, at=(SX, 1.25, CZ), axis='y', mat='Brass', segs=8, name='scale_post')
    L.box((0.5, 0.02, 0.02), at=(SX, 1.42, CZ), mat='Brass', bevel=0.004, segs=1, name='scale_beam')
    L.sphere(0.022, at=(SX, 1.44, CZ), mat='Brass', segs=8, rings=5, name='scale_knob')
    for dx in (-0.23, 0.23):
        for k in range(3):
            a = k / 3 * 2 * math.pi
            L.tube([(SX + dx, 1.41, CZ), (SX + dx + math.cos(a) * 0.07, 1.22, CZ + math.sin(a) * 0.07)], 0.003,
                   mat='Iron', segs=3, caps=False, name='string')
        L.lathe([(0.0, 1.2), (0.075, 1.21), (0.085, 1.235), (0.07, 1.225), (0.0, 1.215)], at=(SX + dx, 0, CZ), mat='Brass',
                segs=14, name='pan')
    for k in range(3):
        L.cyl(0.028, 0.008, at=(SX - 0.23, 1.24 + k * 0.009, CZ), axis='y', mat='Gold', segs=8, name='coin')
    # coin stacks
    for (x, z, n) in ((0.25, CZ + 0.1, 4), (0.36, CZ - 0.02, 6), (0.18, CZ - 0.1, 3)):
        for k in range(n):
            L.cyl(0.035, 0.011, at=(x + rng.uniform(-0.004, 0.004), 1.066 + k * 0.012, z + rng.uniform(-0.004, 0.004)),
                  axis='y', mat='Gold', segs=8, name='coin')
    # ledger book + quill
    L.box((0.32, 0.05, 0.24), at=(0.85, 1.085, CZ + 0.02), rot=(0, 12, 0), mat='PaintRed', bevel=0.012, segs=1, name='book')
    L.box((0.3, 0.035, 0.225), at=(0.855, 1.085, CZ + 0.02), rot=(0, 12, 0), mat='Paper', bevel=0.004, segs=1, name='pages')
    # glowing ore sample on a cloth
    L.box((0.34, 0.01, 0.26), at=(-0.15, 1.065, CZ + 0.05), rot=(0, -8, 0), mat='Cloth', bevel=0, name='cloth')
    L.ico(0.07, at=(-0.15, 1.11, CZ + 0.05), scale=(1.2, 0.8, 1), mat='Rock', sub=1, jitter=0.2, seed=2, name='ore')
    for k in range(3):
        L.lathe([(0.0, 0.0), (0.018, 0.0), (0.02, 0.06 + 0.02 * k), (0.0, 0.09 + 0.025 * k)],
                at=(-0.15 + (k - 1) * 0.035, 1.11, CZ + 0.05), rot=((k - 1) * 20, 0, (k - 1) * -25), mat='Emissive_Ore',
                segs=6, smooth=False, name='ore_crystal')

    # ---- back frame: posts + shelves
    PZ = -0.52
    for x in (-1.3, 1.3):
        L.box((0.14, 2.42, 0.14), at=(x, 1.21, PZ), mat='WoodDark', bevel=0.02, segs=2, uv=1.2, grain=1, name='post')
        L.box((0.18, 0.1, 0.18), at=(x, 0.05, PZ), mat='IronBlack', bevel=0.015, segs=1, name='post_foot')
    L.box((2.46, 1.3, 0.04), at=(0, 1.75, PZ - 0.05), mat='WoodPlankDark', bevel=0.01, segs=1, uv=1.2, grain=0, name='backboard')
    for y in (1.45, 1.9):
        L.box((2.46, 0.04, 0.26), at=(0, y, PZ + 0.1), mat='Wood', bevel=0.01, segs=1, uv=1.5, grain=0, name='shelf')
        for x in (-0.9, 0.0, 0.9):
            L.prism([(0.0, 0.0), (0.2, 0.0), (0.0, -0.16)], 0.03, at=(x, y - 0.02, PZ - 0.03), plane='zy', mat='IronBlack',
                    name='bracket')
    # shelf items: jars with glowing ore, small crates, a lantern-ish lamp
    items = [(-1.0, 1.47, 'jar'), (-0.7, 1.47, 'jar'), (-0.3, 1.47, 'box'), (0.35, 1.47, 'jar'), (0.75, 1.47, 'box'),
             (-0.85, 1.92, 'box'), (-0.4, 1.92, 'jar'), (0.15, 1.92, 'jar'), (0.6, 1.92, 'jar'), (1.0, 1.92, 'box')]
    for i, (x, y, kind) in enumerate(items):
        if kind == 'jar':
            L.lathe([(0.0, 0.0), (0.06, 0.0), (0.07, 0.04), (0.07, 0.16), (0.045, 0.19), (0.045, 0.21), (0.0, 0.21)],
                    at=(x, y, PZ + 0.1), mat='GlassDark', segs=8, name='jar')
            L.cyl(0.05, 0.03, at=(x, y + 0.215, PZ + 0.1), axis='y', mat='Brass' if i % 2 else 'Copper', segs=8, name='lid')
            L.ico(0.045, at=(x, y + 0.08, PZ + 0.1), scale=(1, 1.4, 1), mat='Emissive_Ore' if i % 3 else 'Emissive_Gold',
                  sub=0, jitter=0.1, seed=i, name='jar_glow')
        else:
            L.box((0.18, 0.14, 0.16), at=(x, y + 0.07, PZ + 0.1), rot=(0, rng.uniform(-15, 15), 0), mat='WoodPlank',
                  bevel=0.01, segs=1, uv=2, grain=0, name='smallbox')
    # ---- awning: sloped striped canvas on a timber frame
    AY_BACK, AY_FRONT = 2.36, 2.06
    AZ_BACK, AZ_FRONT = PZ - 0.1, 0.62
    ln = math.hypot(AZ_FRONT - AZ_BACK, AY_BACK - AY_FRONT)
    ang = math.degrees(math.atan2(AY_BACK - AY_FRONT, AZ_FRONT - AZ_BACK))
    mz, my = (AZ_BACK + AZ_FRONT) / 2, (AY_BACK + AY_FRONT) / 2
    L.box((2.84, 0.03, ln), at=(0, my, mz), rot=(ang, 0, 0), mat='Canvas', bevel=0.008, segs=1, uv=1.25, name='awning')
    for x in (-1.3, 1.3):
        L.box((0.08, 0.08, ln + 0.05), at=(x, my - 0.05, mz), rot=(ang, 0, 0), mat='WoodDark', bevel=0.012, segs=1,
              grain=2, name='rafter')
        L.box((0.07, 0.6, 0.07), at=(x, AY_FRONT - 0.32, AZ_FRONT - 0.32), rot=(-45, 0, 0), mat='WoodDark', bevel=0.01, segs=1,
              grain=1, name='strut')
    # scalloped valance along the front edge
    teeth = 12
    poly = [(1.42, 0.0)]
    for k in range(teeth, -1, -1):
        x = -1.42 + 2.84 * k / teeth
        poly.append((x, 0.0))
    poly = [(-1.42, 0.0), (1.42, 0.0)]
    for k in range(teeth, 0, -1):
        xr = -1.42 + 2.84 * k / teeth
        xm = xr - 1.42 / teeth
        poly.append((xr, -0.12))
        poly.append((xm, -0.2))
    poly.append((-1.42, -0.12))
    L.prism(poly, 0.02, at=(0, AY_FRONT + 0.02, AZ_FRONT + 0.015), plane='xy', mat='Canvas', uv=1.25, name='valance')
    # ---- sign standing on the awning
    SY, SZ = 2.39, 0.3
    L.box((1.5, 0.36, 0.06), at=(0, SY, SZ), mat='WoodPlankDark', bevel=0.02, segs=2, uv=1.5, grain=0, name='sign')
    L.box((1.56, 0.42, 0.04), at=(0, SY, SZ - 0.02), mat='Brass', bevel=0.012, segs=1, name='sign_frame')
    L.text('SELL', 0.27, at=(0, SY - 0.01, SZ + 0.04), depth=0.03, mat='Emissive_Gold', name='sign_text')
    for x in (-0.6, 0.6):
        L.cyl(0.075, 0.025, at=(x, SY, SZ + 0.035), axis='z', mat='Gold', segs=14, name='sign_coin')
    for x in (-0.55, 0.55):
        L.box((0.06, 0.3, 0.06), at=(x, SY - 0.28, SZ - 0.06), mat='WoodDark', bevel=0.01, segs=1, name='sign_leg')
