# barrel — origin = floor center, 0.6 diameter × 0.9. Bulged staves, recessed lid, four iron hoops, brass tap.
import math


def body_r(y):
    return 0.262 + 0.038 * math.sin(math.pi * y / 0.9)


def build(L):
    prof = [(0.0, 0.045), (0.235, 0.045), (0.24, 0.02), (0.258, 0.0)]
    for k in range(1, 10):
        y = 0.9 * k / 10
        prof.append((body_r(y), y))
    prof += [(0.258, 0.9), (0.24, 0.88), (0.235, 0.855), (0.0, 0.855)]
    L.lathe(prof, mat='WoodPlank', segs=20, grain_axis=True, uv_tiles=4, uv_v=1.1, angle=50, name='staves')
    for y in (0.07, 0.25, 0.65, 0.83):
        r = body_r(y) + 0.008
        L.cyl(r, 0.045, at=(0, y, 0), axis='y', mat='Iron', segs=20, bevel=0.006, name='hoop')
        for k in range(4):
            a = (k + 0.5) / 4 * 2 * math.pi
            L.rivet((math.cos(a) * (r + 0.0), y, math.sin(a) * (r + 0.0)), (math.cos(a), 0, math.sin(a)), r=0.01,
                    h=0.008, mat='IronBlack')
    # lid planks seam + handle
    L.box((0.46, 0.02, 0.05), at=(0, 0.862, 0), mat='WoodDark', bevel=0.005, segs=1, grain=0, name='lid_batten')
    # tap on the front (+Z)
    L.cyl(0.035, 0.05, at=(0, 0.2, body_r(0.2) + 0.02), axis='z', mat='Brass', segs=10, bevel=0.005, name='tap')
    L.cyl(0.014, 0.08, at=(0, 0.17, body_r(0.2) + 0.045), axis='y', mat='Brass', segs=8, name='spout')
    L.box((0.06, 0.015, 0.015), at=(0, 0.235, body_r(0.2) + 0.045), mat='Brass', bevel=0.003, segs=1, name='tap_key')
