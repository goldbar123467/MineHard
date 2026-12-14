# weapon_void_hammer — epic. Origin = grip, haft along +Y (-0.10 → ~0.72), massive head at the top (0.72 → 0.95):
# striking faces toward +/-Z with glowing violet cores, obsidian block bound in black iron, violet runes on the
# sides (Emissive_Void), violet-glowing haft rings, leather grip, faceted pommel.
import math
import propkit as K
import gearkit as G

HY = 0.835   # head center


def build(L):
    K.mats(L)
    L.lathe([(0.0, -0.1), (0.022, -0.096), (0.032, -0.075), (0.026, -0.055), (0.0, -0.05)], mat='Obsidian', segs=6,
            smooth=False, name='pommel')
    L.cyl(0.033, 0.006, at=(0, -0.075, 0), mat='Emissive_Void', segs=6, name='pommel_ring')
    L.lathe([(0.0, -0.055), (0.021, -0.055), (0.021, 0.5), (0.024, 0.72), (0.0, 0.72)], mat='IronBlack', segs=10,
            name='haft')
    G.grip(L, -0.05, 0.16, 0.0245, mat='LeatherViolet', wrap='IronBlack', turns=5)
    for y in (0.24, 0.4, 0.56):
        L.cyl(0.028, 0.014, at=(0, y, 0), mat='Obsidian', segs=10, bevel=0.003, bsegs=1, name='ring')
        L.cyl(0.0285, 0.005, at=(0, y, 0), mat='Emissive_Void', segs=10, name='ring_glow')
    L.lathe([(0.024, 0.66), (0.05, 0.705), (0.05, 0.72), (0.0, 0.72)], mat='IronBlack', segs=8, name='socket')
    # head block
    L.box((0.22, 0.21, 0.24), at=(0, HY, 0), mat='Obsidian', bevel=0.02, segs=2, name='head')
    for y in (HY - 0.085, HY + 0.085):
        L.box((0.235, 0.03, 0.255), at=(0, y, 0), mat='IronBlack', bevel=0.008, segs=1, name='band')
    # striking faces: octagonal caps with violet cores
    for s in (1, -1):
        L.cyl(0.1, 0.05, at=(0, HY, s * 0.135), axis='z', mat='IronBlack', segs=8, bevel=0.012, bsegs=1, smooth=False,
              name='face')
        L.cyl(0.055, 0.012, at=(0, HY, s * 0.158), axis='z', mat='Emissive_Void', segs=8, smooth=False, name='core')
    # rune plates on the sides
    for sx in (-1, 1):
        L.box((0.012, 0.1, 0.15), at=(sx * 0.112, HY, 0), mat='IronBlack', bevel=0.004, segs=1, name='plate')
        x = sx * 0.119
        L.tube([(x, HY + 0.042, 0.0), (x, HY, 0.05), (x, HY - 0.042, 0.0), (x, HY, -0.05)], 0.0045, mat='Emissive_Void',
               segs=4, closed_loop=True, name='rune')
        L.cyl(0.014, 0.006, at=(x, HY, 0), axis='x', mat='Emissive_Void', segs=6, name='rune_eye')
        for z in (-0.062, 0.062):
            L.tube([(x, HY, z), (x, HY, z * 1.12)], 0.004, mat='Emissive_Void', segs=4, name='rune')
        for y in (HY - 0.085, HY + 0.085):
            for z in (-0.09, 0.09):
                L.rivet((sx * 0.118, y, z), 'x' if sx > 0 else '-x', r=0.009, h=0.006, mat='SteelDark')
    # crown spike on top
    L.lathe([(0.03, HY + 0.1), (0.022, HY + 0.12), (0.0, 0.95)], mat='IronBlack', segs=6, smooth=False, name='crown')
