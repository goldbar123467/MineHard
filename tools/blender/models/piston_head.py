# piston_head — hammer head at the end of the procedural shaft. Origin = back face center (where the shaft
# meets it); 0.5 × 0.5 × 0.45; striking face toward +Z.
BAKE = {'size': 512}   # baked lighting (bakekit) — drawn unlit in game
import math


def sq(z, h, r=None):
    return [(h, h, z), (-h, h, z), (-h, -h, z), (h, -h, z)]


def build(L):
    # shaft socket + back plate
    L.cyl(0.085, 0.06, at=(0, 0, 0.03), axis='z', mat='SteelDark', segs=16, bevel=0.008, name='socket')
    L.cyl(0.11, 0.025, at=(0, 0, 0.06), axis='z', mat='Brass', segs=16, bevel=0.006, name='socket_ring')
    L.box((0.42, 0.42, 0.05), at=(0, 0, 0.085), mat='IronBlack', bevel=0.012, segs=1, name='backplate')
    for x in (-0.16, 0.16):
        for y in (-0.16, 0.16):
            L.cyl(0.026, 0.03, at=(x, y, 0.06), axis='z', mat='SteelDark', segs=6, smooth=False, name='bolt')
    # painted body with a hazard band
    L.box((0.5, 0.5, 0.25), at=(0, 0, 0.235), mat='PaintPiston', bevel=0.035, segs=2, uv=2, name='body')
    L.box((0.506, 0.506, 0.075), at=(0, 0, 0.235), mat='Hazard', bevel=0.02, segs=2, uv=3.5, name='hz')
    # brass corner guards
    for x in (-1, 1):
        for y in (-1, 1):
            L.box((0.07, 0.07, 0.27), at=(x * 0.225, y * 0.225, 0.235), mat='Brass', bevel=0.02, segs=2, name='guard')
    for s in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        for z in (0.15, 0.32):
            p = (s[0] * 0.253, s[1] * 0.253, z)
            L.rivet(p, (s[0], s[1], 0), r=0.016, mat='IronBlack')
    # hardened striking face (chamfered block)
    L.loft([sq(0.355, 0.215), sq(0.405, 0.215), sq(0.432, 0.2), sq(0.45, 0.175)], mat='Steel', angle=30, name='face')
    L.loft([sq(0.449, 0.175), sq(0.451, 0.12)], mat='SteelDark', angle=30, name='face_wear')
