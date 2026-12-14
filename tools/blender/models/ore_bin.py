# ore_bin — origin = floor centre, 1.4 × 1.0 × 1.4. A sturdy open timber bin for the Ore Depot warehouse: dark corner
# posts, plank walls with iron straps + corner brackets, a brass number plate on the front (+Z).
# NAMED CHILD NODE `ore_fill`: the ore heap (material `Ore`, tinted per ore), origin at its BASE on the bin floor
# (0, 0.12, 0) — the game scales it in Y by stock (scale 1 = heaped just above the rim, top y ≈ 0.98).
import random
import townkit as T

FLOOR = 0.12
H = 0.84        # wall top
IN = 0.6        # inner half size


def build(L):
    T.mats(L)
    rng = random.Random(4)
    L.box((1.32, FLOOR, 1.32), at=(0, FLOOR / 2, 0), mat='TimberDark', bevel=0.015, segs=1, name='floor')
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.box((0.12, H + 0.04, 0.12), at=(sx * 0.64, (H + 0.04) / 2, sz * 0.64), mat='TimberDark', bevel=0.015, segs=1,
                  name='post')
            L.box((0.14, 0.03, 0.14), at=(sx * 0.64, H + 0.055, sz * 0.64), mat='Brass', bevel=0.006, segs=1, name='cap')
    # walls: 4 planks per side, alternating tones, iron straps
    for k in range(4):
        y = FLOOR + 0.09 + k * 0.18
        m = 'Timber' if k % 2 == 0 else 'TimberLight'
        for sz in (-1, 1):
            L.box((1.18, 0.165, 0.05), at=(0, y, sz * 0.625), mat=m, bevel=0.012, segs=1, name='plank')
        for sx in (-1, 1):
            L.box((0.05, 0.165, 1.18), at=(sx * 0.625, y, 0), mat=m, bevel=0.012, segs=1, name='plank')
    for y in (FLOOR + 0.12, H - 0.08):
        for sz in (-1, 1):
            L.box((1.2, 0.04, 0.012), at=(0, y, sz * 0.656), mat='IronBlack', bevel=0, name='strap')
        for sx in (-1, 1):
            L.box((0.012, 0.04, 1.2), at=(sx * 0.656, y, 0), mat='IronBlack', bevel=0, name='strap')
    for x in (-0.45, -0.15, 0.15, 0.45):
        for y in (FLOOR + 0.12, H - 0.08):
            L.rivet((x, y, 0.662), 'z', r=0.012, mat='Brass')
    L.box((0.3, 0.16, 0.014), at=(0, 0.5, 0.657), mat='Brass', bevel=0.006, segs=1, name='plate')
    L.box((0.24, 0.1, 0.006), at=(0, 0.5, 0.666), mat='PaintCream', bevel=0, name='plate_card')
    # ---- ore_fill (child)
    EDGE, PEAK = 0.74, 0.8     # heights above the floor at the walls / middle
    T.heap_surface(L, IN - 0.02, IN - 0.02, 0.0, PEAK, EDGE, nx=8, nz=8, seed=7, rough=0.03, name='fillpart_heap')
    placed = []
    tries = 0
    while len(placed) < 20 and tries < 2000:
        tries += 1
        r = rng.uniform(0.07, 0.12)
        u, v = rng.uniform(-0.85, 0.85), rng.uniform(-0.85, 0.85)
        x, z = u * (IN - 0.02), v * (IN - 0.02)
        if any((x - px) ** 2 + (z - pz) ** 2 < ((r + pr) * 0.65) ** 2 for px, pz, pr in placed):
            continue
        y = T.heap_height(u, v, PEAK, EDGE)
        placed.append((x, z, r))
        T.chunk(L, (x, min(y + r * 0.05, 0.86 - r * 0.7 * 1.25), z), r, seed=300 + len(placed), mat='Ore', squash=0.7,
                name='fillpart_chunk')
    # all fill parts were authored relative to the floor: lift them onto it
    for ob in L.all_parts():
        if ob.name.startswith('fillpart'):
            ob.location.z += FLOOR
    T.keep_children(L, [('fillpart', 'ore_fill', (0.0, FLOOR, 0.0))])
