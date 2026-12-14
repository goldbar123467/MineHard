# laser_base — laser turret pedestal. Origin = floor center, 1.0 × 1.0 × 1.0. laser_head sits on top with its
# pivot at (0, 1.25, 0): the cradle ring at the top holds the turret ball.
import math


def build(L):
    # octagonal plinth (flat side facing front)
    L.cyl(0.5 / math.cos(math.pi / 8), 0.12, at=(0, 0.06, 0), axis='y', rot=(0, 22.5, 0), mat='IronBlack', segs=8,
          bevel=0.02, smooth=False, name='plinth')
    L.cyl(0.43 / math.cos(math.pi / 8), 0.06, at=(0, 0.15, 0), axis='y', rot=(0, 22.5, 0), mat='Hazard', segs=8,
          bevel=0.01, smooth=False, uv_tiles=8, uv_v=3.5, name='plinth_hz')
    # tapered faceted column
    L.lathe([(0.36, 0.18), (0.36, 0.3), (0.27, 0.62), (0.24, 0.82)], mat='PaintLaser', segs=8, smooth=False,
            rot=(0, 22.5, 0), name='column')
    # glowing conduits up the four diagonal edges
    for k in range(4):
        a = (45 + 90 * k) * math.pi / 180
        r0, r1 = 0.345, 0.245
        y0, y1 = 0.32, 0.8
        pts = [(math.sin(a) * r0, y0, math.cos(a) * r0), (math.sin(a) * (r0 + r1) / 2 * 1.02, (y0 + y1) / 2, math.cos(a) * (r0 + r1) / 2 * 1.02),
               (math.sin(a) * r1, y1, math.cos(a) * r1)]
        L.tube(pts, 0.022, mat='Emissive_Energy', segs=6, name='conduit')
        # capacitor cells at the foot of each conduit
        L.cyl(0.07, 0.2, at=(math.sin(a) * 0.4, 0.28, math.cos(a) * 0.4), axis='y', mat='Copper', segs=12, bevel=0.01,
              name='cell')
        L.cyl(0.074, 0.03, at=(math.sin(a) * 0.4, 0.3, math.cos(a) * 0.4), axis='y', mat='Emissive_Energy', segs=12,
              name='cell_band')
        L.cyl(0.04, 0.03, at=(math.sin(a) * 0.4, 0.395, math.cos(a) * 0.4), axis='y', mat='SteelDark', segs=8,
              name='cell_cap')
    # front access panel + status light
    L.box((0.26, 0.2, 0.03), at=(0, 0.45, 0.315), rot=(-16, 0, 0), mat='SteelDark', bevel=0.01, segs=1, name='panel')
    L.box((0.16, 0.04, 0.02), at=(0, 0.48, 0.335), rot=(-16, 0, 0), mat='Emissive_Indicator', bevel=0, name='status')
    # turntable + cradle ring for the turret ball (ball radius ~0.25 centered at y 1.25)
    L.cyl(0.3, 0.07, at=(0, 0.845, 0), axis='y', mat='SteelDark', segs=24, bevel=0.012, name='turntable')
    L.lathe([(0.2, 0.88), (0.3, 0.88), (0.31, 0.95), (0.29, 1.0), (0.235, 1.0), (0.2, 0.95)], mat='Brass', segs=24,
            name='cradle')
    L.torus(0.3, 0.012, at=(0, 0.915, 0), axis='y', mat='Emissive_Energy', segs=24, ring=5, name='cradle_glow')
    for k in range(8):
        a = k / 8 * 2 * math.pi
        L.rivet((math.sin(a) * 0.31, 0.845, math.cos(a) * 0.31), (math.sin(a), 0, math.cos(a)), r=0.016, mat='Brass')
