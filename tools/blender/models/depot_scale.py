# depot_scale — origin = floor centre, 1.2 × 1.6 × 1.0. The Ore Depot's platform scale: an iron-framed weighing
# platform with a planked deck (top y ≈ 0.17, x ±0.45, z −0.08..0.44 is free for the game's ore sack / crate), a green
# column at the back with brass bands, a big round dial facing +Z (cream face, brass bezel, red needle) and a rack of
# brass counterweights.
import math
import townkit as T

DY = 0.17
DIAL = (0.0, 1.3, -0.3)
DR = 0.23


def build(L):
    T.mats(L)
    # ---- platform
    L.box((1.08, 0.12, 0.92), at=(0, 0.06, 0.0), mat='IronBlack', bevel=0.02, segs=1, name='base')
    L.box((1.0, 0.05, 0.84), at=(0, 0.125, 0.0), mat='PaintGreen', bevel=0.012, segs=1, name='frame')
    for k in range(5):
        z = -0.32 + k * 0.165
        L.box((0.92, 0.03, 0.15), at=(0, DY - 0.015 + 0.0, z), mat='TimberLight' if k % 2 else 'Timber', bevel=0.008, segs=1,
              name='deck')
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.box((0.1, 0.03, 0.1), at=(sx * 0.5, DY - 0.01, sz * 0.42), mat='Brass', bevel=0.008, segs=1, name='corner')
    L.box((0.5, 0.05, 0.03), at=(0, 0.06, 0.465), mat='Brass', bevel=0.008, segs=1, name='kick_plate')
    # ---- column at the back
    L.box((0.28, 0.08, 0.22), at=(0, DY + 0.04, DIAL[2]), mat='IronBlack', bevel=0.015, segs=1, name='col_foot')
    L.cyl(0.09, 0.12, at=(0, DY + 0.14, DIAL[2]), axis='y', r2=0.06, mat='PaintGreen', segs=12, name='col_flare')
    L.cyl(0.055, DIAL[1] - DR - DY - 0.18, at=(0, (DIAL[1] - DR + DY + 0.18) / 2, DIAL[2]), axis='y', mat='PaintGreen', segs=12,
          name='column')
    for y in (DY + 0.22, 0.62, DIAL[1] - DR - 0.04):
        L.cyl(0.07, 0.035, at=(0, y, DIAL[2]), axis='y', mat='Brass', segs=12, name='col_band')
    # ---- dial head
    cx, cy, cz = DIAL
    L.cyl(DR + 0.03, 0.12, at=(cx, cy, cz), axis='z', mat='PaintGreen', segs=24, name='dial_case')
    L.torus(DR + 0.02, 0.025, at=(cx, cy, cz + 0.06), axis='z', mat='Brass', segs=24, ring=6, name='bezel')
    L.cyl(DR, 0.01, at=(cx, cy, cz + 0.06), axis='z', mat='GaugeFace', segs=24, name='face')
    for k in range(13):
        a = math.radians(-120 + k * 20)
        rr = DR * 0.82
        L.box((0.01, 0.05 if k % 3 == 0 else 0.03, 0.004), at=(cx + math.sin(a) * rr, cy + math.cos(a) * rr, cz + 0.067),
              rot=(0, 0, -math.degrees(a)), mat='Ink', bevel=0, name='tick')
    a = math.radians(35)
    L.box((0.014, DR * 0.78, 0.006), at=(cx + math.sin(a) * DR * 0.36, cy + math.cos(a) * DR * 0.36, cz + 0.072),
          rot=(0, 0, -35), mat='PaintRed', bevel=0, name='needle')
    L.cyl(0.025, 0.02, at=(cx, cy, cz + 0.075), axis='z', mat='Brass', segs=10, name='needle_hub')
    L.box((0.18, 0.05, 0.006), at=(cx, cy - DR * 0.45, cz + 0.068), mat='Brass', bevel=0, name='maker_plate')
    # crown on top of the dial
    L.lathe([(0.0, 0.0), (0.09, 0.0), (0.08, 0.03), (0.04, 0.06), (0.0, 0.06)], at=(cx, cy + DR + 0.02, cz), mat='Brass',
            segs=12, name='crown')
    L.sphere(0.03, at=(cx, cy + DR + 0.1, cz), mat='Brass', segs=8, rings=5, name='crown_ball')
    L.cyl(0.012, 0.06, at=(cx, cy + DR + 0.15, cz), axis='y', r2=0.0, mat='Brass', segs=6, name='crown_tip')
    # ---- counterweight rack on the column's right
    L.box((0.32, 0.03, 0.04), at=(0.2, 0.86, DIAL[2]), mat='IronBlack', bevel=0.006, segs=1, name='rack_arm')
    for k, (r, h) in enumerate(((0.06, 0.04), (0.05, 0.035), (0.04, 0.03))):
        x = 0.14 + k * 0.1
        L.cyl(0.006, 0.08, at=(x, 0.82, DIAL[2]), axis='y', mat='IronBlack', segs=6, name='hook')
        L.cyl(r, h, at=(x, 0.76 - k * 0.01, DIAL[2]), axis='y', mat='Brass', segs=12, name='weight')
        L.cyl(r * 0.3, h + 0.004, at=(x, 0.76 - k * 0.01, DIAL[2]), axis='y', mat='IronBlack', segs=6, name='weight_hole')
    # a little brass step/handrail on the left
    L.tube([(-0.5, DY, -0.15), (-0.5, 0.95, -0.15), (-0.42, 1.02, -0.2), (-0.1, 1.02, -0.3)], 0.02, mat='Brass', segs=6,
           name='rail')
