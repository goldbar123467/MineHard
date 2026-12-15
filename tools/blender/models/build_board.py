# build_board — Larry's Build Board: where every station in the mine is commissioned and upgraded (src/world/buildBoard.js).
# A sturdy timber notice board under a little shingle roof, pinned with blueprints (blue sheets with chalk-white
# drawings), a clipboard of orders and a lantern hanging from the eave; at its foot a crate of rolled blueprints, a
# toolbox and a mallet. Origin = floor centre, ~2.0 × 2.6 × 1.0, the board faces +Z. Baked (Emissive_* stay live).
import math
import random
import buildkit as K

MATS_EXTRA = {
    'Cork':            ('#a8794c', 0.0, 0.95, None, 0),
    'Blueprint':       ('#2f5f9e', 0.0, 0.85, None, 0),
    'BlueprintDark':   ('#24497c', 0.0, 0.85, None, 0),
    'Chalk':           ('#e8f0ff', 0.0, 0.9, None, 0),
    'Paper':           ('#efe4c8', 0.0, 0.9, None, 0),
    'PinRed':          ('#d23a32', 0.2, 0.4, None, 0),
    'Brass':           ('#c9973a', 0.8, 0.35, None, 0),
    'IronBlack':       ('#2a2624', 0.6, 0.5, None, 0),
    'Shingle':         ('#7a4a2e', 0.0, 0.85, None, 0),
    'Toolbox':         ('#b5532e', 0.2, 0.6, None, 0),
}


def sheet(L, x, y, w, h, z, mat='Blueprint', rot=0.0, lines=True, rng=None):
    L.box((w, h, 0.006), at=(x, y, z), rot=(0, 0, rot), mat=mat, bevel=0.0, segs=1, name='sheet')
    L.sphere(0.018, at=(x, y + h / 2 - 0.035, z + 0.008), scale=(1, 1, 0.5), mat='PinRed', segs=6, rings=4, name='pin')
    if not lines:
        return
    r = rng or random.Random(3)
    # a few chalk lines: a machine silhouette-ish sketch
    for k in range(4):
        lw = w * r.uniform(0.35, 0.75)
        L.box((lw, 0.008, 0.003), at=(x + r.uniform(-0.05, 0.05) * w, y - h * 0.3 + k * h * 0.18, z + 0.004), rot=(0, 0, rot),
              mat='Chalk', bevel=0.0, segs=1, name='line')
    L.box((0.008, h * 0.45, 0.003), at=(x - w * 0.28, y - h * 0.05, z + 0.004), rot=(0, 0, rot), mat='Chalk', bevel=0.0, segs=1, name='line')
    L.torus(min(w, h) * 0.12, 0.004, at=(x + w * 0.22, y + h * 0.12, z + 0.004), axis='z', mat='Chalk', segs=12, ring=3, name='gear')


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    rng = random.Random(11)
    W, H, Y0 = 1.7, 1.15, 0.85
    # posts + feet
    for s in (-1, 1):
        K.beam(L, (s * (W / 2 + 0.06), 0.0, 0.0), (s * (W / 2 + 0.06), 2.25, 0.0), 0.12, 0.12, mat='TimberDark', name='post')
        K.beam(L, (s * (W / 2 + 0.06), 0.03, -0.32), (s * (W / 2 + 0.06), 0.03, 0.32), 0.12, 0.1, mat='TimberDark', name='foot')
        K.beam(L, (s * (W / 2 + 0.06), 0.06, -0.26), (s * (W / 2 + 0.06), 0.55, 0.0), 0.06, 0.06, mat='TimberDark', name='brace')
    # the board: a timber frame around cork
    L.box((W, H, 0.06), at=(0, Y0 + H / 2, -0.01), mat='Cork', bevel=0.01, segs=1, name='cork')
    for (x, y, w, h) in ((0, Y0 + H + 0.03, W + 0.16, 0.08), (0, Y0 - 0.03, W + 0.16, 0.08)):
        L.box((w, h, 0.1), at=(x, y, 0.0), mat='Timber', bevel=0.012, segs=1, name='frame')
    for s in (-1, 1):
        L.box((0.08, H + 0.14, 0.1), at=(s * (W / 2 + 0.0), Y0 + H / 2, 0.0), mat='Timber', bevel=0.012, segs=1, name='frame')
    # header plank (the game paints "BUILD BOARD" on a separate face — leave it blank)
    L.box((1.2, 0.26, 0.05), at=(0, Y0 + H + 0.26, 0.03), mat='SignBoard', bevel=0.01, segs=1, name='header')
    # blueprints + a paper order list + a clipboard
    for (x, y, w, h, rot) in ((-0.5, Y0 + 0.72, 0.5, 0.36, 2), (0.08, Y0 + 0.78, 0.44, 0.32, -3), (0.55, Y0 + 0.62, 0.42, 0.5, 4),
                              (-0.45, Y0 + 0.28, 0.48, 0.34, -2), (0.12, Y0 + 0.3, 0.42, 0.36, 3)):
        sheet(L, x, y, w, h, 0.03, mat='Blueprint' if rng.random() < 0.7 else 'BlueprintDark', rot=rot, rng=rng)
    sheet(L, 0.62, Y0 + 0.18, 0.26, 0.3, 0.03, mat='Paper', rot=-6, lines=False)
    for k in range(6):
        L.box((0.18, 0.008, 0.003), at=(0.62, Y0 + 0.25 - k * 0.04, 0.036), rot=(0, 0, -6), mat='TimberDark', bevel=0.0, segs=1, name='writing')
    # little roof
    for s in (-1, 1):
        K.beam(L, (s * (W / 2 + 0.06), 2.25, 0.0), (s * (W / 2 + 0.06), 2.25, 0.45), 0.08, 0.08, mat='TimberDark', name='rafter')
    L.box((W + 0.5, 0.06, 0.78), at=(0, 2.33, 0.18), rot=(-14, 0, 0), mat='Shingle', bevel=0.01, segs=1, name='roof')
    for k in range(5):
        L.box((W + 0.52, 0.025, 0.06), at=(0, 2.3 + k * 0.0, 0.5 - k * 0.15), rot=(-14, 0, 0), mat='TimberDark', bevel=0.0, segs=1, name='shingle_line')
    # lantern from the eave
    K.hanging_lantern(L, -W / 2 + 0.05, 2.22, 0.42, glass='Emissive_Window', chain=0.16, s=0.8)
    # at its foot: a crate of rolled blueprints, a toolbox, a mallet
    K.crate(L, 0.78, 0.55, s=0.42, yaw=0.3, mat='Timber', trim='TimberDark')
    for k in range(5):
        a = k * 0.6
        L.cyl(0.035, 0.5, at=(0.72 + math.cos(a) * 0.07, 0.62, 0.55 + math.sin(a) * 0.07), axis='y', rot=(8 * math.cos(a), 0, 8 * math.sin(a)),
              mat='Blueprint' if k % 2 else 'Paper', segs=8, name='roll')
    L.box((0.42, 0.16, 0.2), at=(-0.7, 0.08, 0.5), rot=(0, -0.3, 0), mat='Toolbox', bevel=0.02, segs=1, name='toolbox')
    L.torus(0.07, 0.012, at=(-0.7, 0.19, 0.5), axis='z', arc=180, rot=(0, -17, 0), mat='IronBlack', segs=8, ring=3, name='handle')
    L.cyl(0.02, 0.38, at=(-0.35, 0.03, 0.7), axis='x', rot=(0, 30, 0), mat='Timber', segs=6, name='mallet_haft')
    L.cyl(0.06, 0.14, at=(-0.18, 0.06, 0.6), axis='z', rot=(0, 30, 0), mat='TimberDark', segs=8, name='mallet_head')
    K.finish_building(L, bake=True, bake_size=512)
