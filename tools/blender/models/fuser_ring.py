# fuser_ring — the Card Fuser's spinning gyroscope around the orb. Origin = its center; the game spins it.
# Outer brass ring with rune studs + a tilted inner ring, joined by two pins.
import math


def build(L):
    L.torus(0.5, 0.03, at=(0, 0, 0), axis='y', mat='Brass', segs=48, ring=8, scale_minor=(1.0, 1.6), name='outer')
    for k in range(8):
        a = k / 8 * 2 * math.pi
        L.box((0.07, 0.07, 0.05), at=(math.sin(a) * 0.5, 0, math.cos(a) * 0.5), rot=(0, math.degrees(a), 45), mat='Emissive_Rune',
              bevel=0.008, segs=1, name='stud')
    L.torus(0.42, 0.02, at=(0, 0, 0), axis='x', mat='Copper', segs=40, ring=6, name='inner')
    for sz in (-1, 1):
        L.cyl(0.014, 0.12, at=(0, 0, sz * 0.46), axis='z', mat='Brass', segs=8, name='pin')
