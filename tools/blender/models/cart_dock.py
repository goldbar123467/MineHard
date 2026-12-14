# cart_dock — origin = floor centre, 1.6 × 1.8 × 3.2. A gem loading dock: a track stub along Z (rails exactly like
# rail_straight: x = ±T.RX, rail top 0.122; the +Z end at z = +1.6), a timber gantry carrying a planked hopper full of
# glowing gems (Emissive_Gem, tinted) with a brass spout over the parked cart, a gate lever, a lantern, and a buffer
# stop at −Z. Park a minecart (y = 0.11) centred at z = −0.45: the spout mouth is at (0, 1.12, −0.45).
import math
import random
import townkit as T

HZ = -0.45      # hopper / parked cart centre (z)
HY = 1.38       # hopper bottom


def build(L):
    T.mats(L)
    rng = random.Random(9)
    # ---- track stub
    z = 1.4
    while z > -1.5:
        T.sleeper_with_plates(L, rng.uniform(-0.015, 0.015), z, yaw=rng.uniform(-1.2, 1.2), rails=(-T.RX, T.RX))
        z -= 0.4
    for x in (-T.RX, T.RX):
        T.rail(L, [(x, -1.25), (x, 1.6)], tans=[(0.0, 1.0), (0.0, 1.0)])
    # ---- buffer stop at −Z (beam front face at z ≈ −1.14, the cart's bumper height)
    BY, BZ = 0.45, -1.3
    for x in (-T.RX, T.RX):
        L.box((0.12, 0.5, 0.12), at=(x, T.TIE_TOP + 0.25, BZ), mat='TimberDark', bevel=0.014, segs=1, name='bpost')
        L.box((0.1, 0.5, 0.1), at=(x, 0.26, BZ - 0.15), rot=(-35, 0, 0), mat='TimberDark', bevel=0.012, segs=1, name='bbrace')
    L.box((1.2, 0.18, 0.14), at=(0, BY, BZ + 0.09), mat='PaintRed', bevel=0.018, segs=1, name='bbeam')
    for x in (-0.54, 0.54):
        L.box((0.1, 0.185, 0.145), at=(x, BY, BZ + 0.09), mat='PaintCream', bevel=0.018, segs=1, name='bband')
    for x in (-0.22, 0.22):
        L.cyl(0.03, 0.06, at=(x, BY, BZ + 0.19), axis='z', mat='SteelDark', segs=8, name='brod')
        L.cyl(0.075, 0.03, at=(x, BY, BZ + 0.235), axis='z', mat='Brass', segs=12, name='bhead')
    # ---- gantry: four posts outside the cart's width, two cross beams, knee braces
    PX = 0.71
    for x in (-PX, PX):
        for zz in (HZ - 0.55, HZ + 0.55):
            L.box((0.12, HY + 0.08, 0.12), at=(x, (HY + 0.08) / 2, zz), mat='TimberDark', bevel=0.015, segs=1, name='gpost')
            L.box((0.16, 0.05, 0.16), at=(x, 0.025, zz), mat='IronBlack', bevel=0.006, segs=1, name='gshoe')
        L.box((0.13, 0.14, 1.32), at=(x, HY + 0.12, HZ), mat='Timber', bevel=0.015, segs=1, name='gbeam')
        for s in (-1, 1):
            L.box((0.08, 0.34, 0.08), at=(x, HY - 0.08, HZ + s * 0.42), rot=(s * 45, 0, 0), mat='Timber', bevel=0.01,
                  segs=1, name='gknee')
    for zz in (HZ - 0.3, HZ + 0.3):
        L.box((1.54, 0.12, 0.12), at=(0, HY + 0.12, zz), mat='Timber', bevel=0.015, segs=1, name='gcross')
    # ---- hopper: an inverted, planked pyramid with brass bands, full of glowing gems
    TOP, BOT = 1.78, HY + 0.1
    tw, td = 0.5, 0.46        # top half sizes
    bw, bd = 0.2, 0.18        # bottom half sizes
    secs = []
    for (w, d, y) in ((bw, bd, BOT), (tw, td, TOP)):
        secs.append([(-w, y, -d + HZ), (w, y, -d + HZ), (w, y, d + HZ), (-w, y, d + HZ)])
    L.loft(secs, mat='Timber', cap=False, smooth=False, name='hopper')
    inner = [[(x * 0.9, y + 0.005, (z - HZ) * 0.9 + HZ) for x, y, z in s] for s in secs]
    L.loft(inner, mat='TimberDark', cap=False, smooth=False, name='hopper_in')
    for t in (0.3, 0.75, 1.0):
        w, d, y = bw + (tw - bw) * t, bd + (td - bd) * t, BOT + (TOP - BOT) * t
        pts = [(-w - 0.012, y, -d - 0.012 + HZ), (w + 0.012, y, -d - 0.012 + HZ), (w + 0.012, y, d + 0.012 + HZ),
               (-w - 0.012, y, d + 0.012 + HZ)]
        L.tube(pts + [pts[0]], 0.016 if t < 1 else 0.022, mat='Brass', segs=5, caps=False, name='hband')
    # plank seams (dark battens down each face)
    for s in (-1, 1):
        for f in (-0.5, 0.0, 0.5):
            p0 = (f * bw, BOT, HZ + s * (bd + 0.008))
            p1 = (f * tw, TOP - 0.01, HZ + s * (td + 0.008))
            L.tube([p0, p1], 0.008, mat='TimberDark', segs=4, name='batten')
    # gem fill: a lumpy bed + crystals poking out
    L.box((2 * tw * 0.88, 0.04, 2 * td * 0.88), at=(0, TOP - 0.07, HZ), mat='TimberDark', bevel=0, name='fill_bed')
    for k in range(11):
        x = rng.uniform(-0.36, 0.36)
        zz = HZ + rng.uniform(-0.32, 0.32)
        T.chunk(L, (x, TOP - 0.05, zz), rng.uniform(0.04, 0.07), seed=200 + k, mat='Emissive_Gem', squash=1.0, sub=0,
                name='gem')
    # spout: a short brass chute angled down toward the cart, with a gate
    L.loft([[(-0.12, BOT + 0.01, HZ - 0.1), (0.12, BOT + 0.01, HZ - 0.1), (0.12, BOT + 0.01, HZ + 0.1),
             (-0.12, BOT + 0.01, HZ + 0.1)],
            [(-0.1, 1.12, HZ - 0.08), (0.1, 1.12, HZ - 0.08), (0.1, 1.12, HZ + 0.08), (-0.1, 1.12, HZ + 0.08)]],
           mat='Brass', cap=False, smooth=False, name='spout')
    L.box((0.24, 0.03, 0.22), at=(0, 1.13, HZ), mat='Copper', bevel=0.006, segs=1, name='spout_lip')
    L.box((0.26, 0.1, 0.02), at=(0, 1.32, HZ + 0.13), mat='IronBlack', bevel=0.004, segs=1, name='gate')
    # gate lever on the right front post
    L.cyl(0.03, 0.05, at=(PX - 0.085, 1.0, HZ + 0.55), axis='x', mat='Brass', segs=10, name='lever_hub')
    L.box((0.03, 0.4, 0.03), at=(PX - 0.1, 1.15, HZ + 0.6), rot=(25, 0, 0), mat='IronBlack', bevel=0.004, segs=1,
          name='lever')
    L.sphere(0.045, at=(PX - 0.1, 1.33, HZ + 0.685), mat='PaintRed', segs=10, rings=6, name='lever_knob')
    # lantern on a bracket at the back left post + a brass plate on the front cross beam
    L.box((0.04, 0.04, 0.24), at=(-PX, HY - 0.05, HZ - 0.55 - 0.13), mat='IronBlack', bevel=0, name='lamp_arm')
    T.lantern(L, (-PX, HY - 0.07, HZ - 0.55 - 0.24), s=1.1, name='lamp')
    L.box((0.42, 0.09, 0.012), at=(0, HY + 0.12, HZ + 0.366), mat='Brass', bevel=0.004, segs=1, name='plate')
    for x in (-0.18, 0.18):
        L.rivet((x, HY + 0.12, 0.372 + HZ), 'z', r=0.01, mat='IronBlack')
