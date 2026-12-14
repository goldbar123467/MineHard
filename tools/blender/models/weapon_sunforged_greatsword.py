# weapon_sunforged_greatsword — legendary. Origin = grip (upper hand), blade along +Y to y≈1.35, long two-hand grip
# and pommel below (y≈-0.25). Edges face +/-Z. White-steel blade with gold edges and a glowing sun fuller
# (Emissive_Sun), winged gold guard with a blazing sun disc, white leather grip with gold wire, sun-stone pommel.
import math
import propkit as K
import gearkit as G


def build(L):
    K.mats(L)
    L.lathe([(0.0, -0.25), (0.02, -0.248), (0.036, -0.232), (0.038, -0.215), (0.03, -0.198), (0.016, -0.188),
             (0.0, -0.188)], mat='Gold', segs=10, name='pommel')
    for sx in (-1, 1):
        L.cyl(0.018, 0.01, at=(sx * 0.034, -0.218, 0), axis='x', mat='Emissive_Sun', segs=8, name='pommel_stone')
    G.grip(L, -0.19, 0.1, 0.021, mat='LeatherWhite', wrap='Gold', turns=8)
    L.cyl(0.026, 0.016, at=(0, 0.104, 0), mat='Gold', segs=10, bevel=0.004, bsegs=1, name='collar')
    # winged guard: quillons along +/-Z sweeping up
    for s in (1, -1):
        pts = [(0.0, 0.122, s * 0.03), (0.0, 0.122, s * 0.075), (0.0, 0.132, s * 0.115), (0.0, 0.158, s * 0.145)]
        L.tube(pts, 0.016, mat='Gold', segs=6, radii=[0.024, 0.02, 0.016, 0.011], name='quillon')
        L.sphere(0.017, at=(0.0, 0.165, s * 0.148), mat='Gold', segs=8, rings=6, name='quillon_ball')
        L.sphere(0.009, at=(0.0, 0.178, s * 0.15), mat='Emissive_Sun', segs=6, rings=4, name='quillon_glow')
        L.prism([(0.0, 0.0), (0.03, 0.0), (0.0, -0.05)], 0.016, at=(0, 0.11, s * 0.03), rot=(0, 0 if s > 0 else 180, 0),
                plane='zy', mat='Gold', name='langet')
    L.box((0.05, 0.06, 0.07), at=(0, 0.125, 0), mat='Gold', bevel=0.012, segs=1, name='guard_block')
    for sx in (-1, 1):
        L.cyl(0.032, 0.008, at=(sx * 0.027, 0.13, 0), axis='x', mat='Gold', segs=12, name='sun_plate')
        L.cyl(0.021, 0.01, at=(sx * 0.031, 0.13, 0), axis='x', mat='Emissive_Sun', segs=10, name='sun_disc')
        for k in range(8):
            a = k / 8 * 2 * math.pi
            ln = 0.024 if k % 2 == 0 else 0.016
            L.prism([(-0.006, 0.0), (0.006, 0.0), (0.0, ln)], 0.006, at=(sx * 0.026, 0.13 + math.cos(a) * 0.03, math.sin(a) * 0.03),
                    rot=(-math.degrees(a), 0, 0), plane='zy', mat='Gold', name='ray')
    # ricasso sleeve + blade
    L.box((0.032, 0.06, 0.1), at=(0, 0.185, 0), mat='Gold', bevel=0.008, segs=1, name='ricasso')
    G.blade(L, 0.155, 1.35, 0.058, 0.012, tip=0.22, core='Silver', edge='Gold', edge_frac=0.26, taper=0.84,
            fuller='Emissive_Sun', fuller_w=0.012)
