# lantern — origin = the hanging hook at the top; hangs down −Y. 0.25 × 0.45 × 0.25. Glass = Emissive_Glass.
import math


def build(L):
    # hook ring (top at y=0)
    L.torus(0.022, 0.006, at=(0, -0.028, 0), axis='z', mat='IronBlack', segs=12, ring=6, name='hook')
    L.cyl(0.012, 0.03, at=(0, -0.06, 0), axis='y', mat='IronBlack', segs=8, name='hook_stem')
    # cap
    L.lathe([(0.105, -0.17), (0.11, -0.155), (0.085, -0.13), (0.04, -0.085), (0.022, -0.07), (0.0, -0.07)], mat='Brass',
            segs=16, name='cap')
    L.cyl(0.03, 0.02, at=(0, -0.08, 0), axis='y', mat='IronBlack', segs=10, name='vent')
    # bail handle
    pts = []
    for k in range(13):
        a = math.pi * k / 12
        pts.append((math.cos(a) * 0.1, -0.155 + math.sin(a) * 0.075, 0))
    L.tube(pts, 0.005, mat='IronBlack', segs=5, name='bail')
    # glass
    L.lathe([(0.0, -0.34), (0.068, -0.34), (0.082, -0.3), (0.085, -0.25), (0.08, -0.2), (0.07, -0.17), (0.0, -0.17)],
            mat='Emissive_Glass', segs=16, name='glass')
    # cage
    for k in range(4):
        a = (k + 0.5) / 4 * 2 * math.pi
        L.box((0.014, 0.2, 0.014), at=(math.cos(a) * 0.09, -0.255, math.sin(a) * 0.09), rot=(0, -math.degrees(a), 0),
              mat='IronBlack', bevel=0.003, segs=1, name='bar')
    for y in (-0.2, -0.3):
        L.torus(0.087, 0.006, at=(0, y, 0), axis='y', mat='IronBlack', segs=16, ring=5, name='cage_ring')
    # base
    L.lathe([(0.0, -0.45), (0.09, -0.45), (0.11, -0.43), (0.11, -0.39), (0.095, -0.37), (0.08, -0.34), (0.0, -0.34)],
            mat='Brass', segs=16, name='base')
    L.cyl(0.04, 0.03, at=(0, -0.36, 0), axis='y', mat='IronBlack', segs=10, name='burner')
