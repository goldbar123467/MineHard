# lamp_post — Undertown street lamp (3.3 m). Origin = floor centre, front = +Z.
# Cast-iron Victorian lamp: stepped octagonal plinth, fluted post with brass collar rings, a scrolled bracket
# holding a hanging flower basket, and a four-pane lantern head (warm glass, brass frame, peaked iron cap, finial).
# Baked (bakekit) — the glass stays its own glowing material.
import math
import buildkit as K


def build(L):
    K.mats(L)
    # plinth: two octagonal steps + a moulded foot
    L.cyl(0.24, 0.12, at=(0, 0.06, 0), axis='y', mat='StoneWarm', segs=8, name='step')
    L.cyl(0.19, 0.1, at=(0, 0.17, 0), axis='y', mat='StoneDark', segs=8, name='step')
    L.lathe([(0.15, 0.0), (0.15, 0.06), (0.1, 0.16), (0.085, 0.3), (0.075, 0.34)], at=(0, 0.22, 0), mat='IronBlack', segs=12,
            name='foot')
    # fluted post with brass rings
    H = 2.55
    L.cyl(0.055, H - 0.56, at=(0, 0.56 + (H - 0.56) / 2, 0), axis='y', mat='IronBlack', segs=10, name='post')
    for k in range(6):
        a = k / 6 * 2 * math.pi
        L.box((0.018, H - 0.75, 0.018), at=(math.sin(a) * 0.055, 0.6 + (H - 0.75) / 2, math.cos(a) * 0.055),
              mat='IronBlack', bevel=0, name='flute')
    for y in (0.62, 1.4, H - 0.05):
        L.cyl(0.075, 0.05, at=(0, y, 0), axis='y', mat='Brass', segs=12, name='collar')
    # scrolled bracket + hanging flower basket (toward +X)
    K.beam(L, (0.04, 2.15, 0), (0.48, 2.15, 0), 0.04, 0.04, mat='IronBlack', name='arm')
    L.torus(0.12, 0.018, at=(0.2, 2.03, 0), axis='z', arc=270, mat='IronBlack', segs=12, ring=4, name='scroll')
    L.cyl(0.008, 0.18, at=(0.44, 2.06, 0), axis='y', mat='IronBlack', segs=4, name='chain')
    L.lathe([(0.0, 0.0), (0.14, 0.02), (0.17, 0.13), (0.16, 0.16)], at=(0.44, 1.82, 0), mat='TimberDark', segs=12, name='basket')
    for k in range(9):
        a = k / 9 * 2 * math.pi
        r = 0.1 if k % 3 else 0.04
        L.ico(0.065, at=(0.44 + math.cos(a) * r, 2.0 + (0.02 if k % 2 else 0), math.sin(a) * r), mat='Leaf', sub=1,
              jitter=0.15, seed=k, name='leafball')
        if k % 2 == 0:
            L.sphere(0.03, at=(0.44 + math.cos(a) * r * 1.3, 2.04, math.sin(a) * r * 1.3), mat='Bloom', segs=6, rings=4,
                     name='flower')
    # lantern head: brass base ring, 4 glass panes in a brass frame, peaked cap + finial
    Y0 = H + 0.05
    L.cyl(0.13, 0.05, at=(0, Y0 + 0.02, 0), axis='y', mat='Brass', segs=8, rot=(0, 22.5, 0), name='head_base')
    L.box((0.18, 0.3, 0.18), at=(0, Y0 + 0.2, 0), mat='Emissive_Window', bevel=0, name='glass')
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.box((0.025, 0.34, 0.025), at=(sx * 0.1, Y0 + 0.2, sz * 0.1), mat='Brass', bevel=0, name='frame')
    for y in (Y0 + 0.04, Y0 + 0.36):
        L.box((0.22, 0.025, 0.22), at=(0, y, 0), mat='Brass', bevel=0, name='frame_ring')
    L.cyl(0.17, 0.2, at=(0, Y0 + 0.47, 0), axis='y', r2=0.03, mat='IronBlack', segs=4, rot=(0, 45, 0), smooth=False, name='cap')
    L.sphere(0.035, at=(0, Y0 + 0.6, 0), mat='Brass', segs=8, rings=5, name='finial')
    L.torus(0.035, 0.008, at=(0, Y0 + 0.66, 0), axis='z', mat='IronBlack', segs=8, ring=3, name='ring')
    K.finish_building(L, bake=True, bake_size=512)
