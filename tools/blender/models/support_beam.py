# support_beam — timber mine frame. Origin = floor center, 3.2 × 3.6 × 0.35: two posts + cross beam + knee braces.
import math


def build(L):
    PX = 1.43
    # stone footings
    for x in (-PX, PX):
        L.ico(0.26, at=(x, 0.06, 0), scale=(0.62, 0.5, 0.62), mat='Rock', sub=1, jitter=0.12, seed=int(x * 10) + 30,
              flat_bottom=-0.06, name='footing')
    # posts
    for x in (-PX, PX):
        L.box((0.32, 3.3, 0.3), at=(x, 1.65, 0), mat='Wood', bevel=0.03, segs=2, uv=0.9, grain=1, name='post')
    # cap beam
    L.box((3.2, 0.32, 0.34), at=(0, 3.44, 0), mat='Wood', bevel=0.03, segs=2, uv=0.9, grain=0, name='beam')
    # knee braces
    bl = 0.95
    for sx in (-1, 1):
        cx = sx * (PX - 0.16 - bl * math.cos(math.radians(45)) / 2 + 0.03)
        cy = 3.28 - bl * math.sin(math.radians(45)) / 2 + 0.03
        L.box((bl, 0.16, 0.2), at=(cx, cy, 0), rot=(0, 0, -45 * sx), mat='WoodDark', bevel=0.02, segs=2, uv=0.9, grain=0,
              name='brace')
    # iron joint plates front + back with bolts
    for sx in (-1, 1):
        for sz in (-1, 1):
            z = sz * 0.17
            L.box((0.34, 0.5, 0.02), at=(sx * PX, 3.3, z), mat='Iron', bevel=0.006, segs=1, name='plate')
            for (dx, dy) in ((-0.1, 0.15), (0.1, 0.15), (-0.1, -0.15), (0.1, -0.15), (0.0, 0.0)):
                L.cyl(0.024, 0.02, at=(sx * PX + dx, 3.3 + dy, z + sz * 0.015), axis='z', mat='SteelDark', segs=6,
                      smooth=False, name='bolt')
        # straps at the post foot
        L.box((0.36, 0.12, 0.34), at=(sx * PX, 0.32, 0), mat='Iron', bevel=0.01, segs=1, name='strap')
        for sz in (-1, 1):
            L.rivet((sx * PX, 0.32, sz * 0.17), 'z' if sz > 0 else '-z', r=0.02, mat='IronBlack')
    # hanging hook under the beam center (for lanterns)
    L.box((0.18, 0.02, 0.36), at=(0, 3.27, 0), mat='Iron', bevel=0.005, segs=1, name='hook_plate')
    pts = [(0, 3.26, 0)] + [(math.sin(a) * 0.04, 3.17 - (1 - math.cos(a)) * 0.04 - 0.0, 0) for a in
                            [math.pi * k / 8 for k in range(0, 9)]]
    pts = [(0, 3.26, 0), (0, 3.18, 0)] + [(0.04 * math.sin(math.pi * k / 8), 3.14 - 0.04 * math.cos(math.pi * k / 8), 0)
                                           for k in range(1, 12)]
    L.tube(pts, 0.008, mat='IronBlack', segs=6, name='hook')
