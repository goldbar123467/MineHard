# weapon_ember_axe — epic. Origin = grip, haft along +Y (-0.10 → 0.95), big crescent head at the top with its
# white-hot edge toward +Z (z≈0.32) and a back spike toward -Z. Blackened steel with molten cracks + glowing edge
# (Emissive_Ember), iron langets, red leather grip, spiked iron butt.
import math
import propkit as K
import gearkit as G


def sec(z, t, yb, yt, bow=0.0):
    """Section of the axe blade at depth z: bottom / middle / top points; `bow` pushes the middle toward +Z
    (convex crescent edge) and pulls the corners back."""
    ym = (yb + yt) / 2
    return [(t, yb, z - bow), (t, ym, z + bow * 0.4), (t, yt, z - bow), (-t, yt, z - bow), (-t, ym, z + bow * 0.4),
            (-t, yb, z - bow)]


def build(L):
    K.mats(L)
    L.lathe([(0.0, -0.1), (0.008, -0.1), (0.024, -0.07), (0.024, -0.055), (0.02, -0.05), (0.0, -0.05)],
            mat='Blackened', segs=8, smooth=False, name='butt_spike')
    L.lathe([(0.0, -0.05), (0.02, -0.05), (0.02, 0.5), (0.022, 0.8), (0.02, 0.95), (0.0, 0.95)], mat='WoodDark',
            segs=10, grain_axis=True, uv_tiles=0.5, uv_v=1.2, name='haft')
    G.grip(L, -0.045, 0.16, 0.0225, mat='LeatherRed', wrap='IronBlack', turns=5.5)
    for sx in (-1, 1):
        L.box((0.006, 0.2, 0.016), at=(sx * 0.022, 0.6, 0), mat='Blackened', bevel=0.002, segs=1, name='langet')
        for y in (0.52, 0.6, 0.68):
            L.rivet((sx * 0.025, y, 0), 'x' if sx > 0 else '-x', r=0.006, h=0.004, mat='IronBlack')
    # head
    s = [
        sec(-0.035, 0.036, 0.72, 0.86),
        sec(0.03, 0.034, 0.72, 0.86),
        sec(0.09, 0.02, 0.7, 0.875, 0.004),
        sec(0.16, 0.014, 0.655, 0.905, 0.012),
        sec(0.225, 0.009, 0.62, 0.93, 0.026),
        sec(0.262, 0.005, 0.608, 0.94, 0.036),
    ]
    L.loft(s, mat='Blackened', angle=30, name='head')
    L.loft([s[-1], sec(0.285, 0.0015, 0.603, 0.945, 0.04)], mat='Emissive_Ember', angle=30, smooth=False, name='edge')
    L.box((0.078, 0.02, 0.074), at=(0, 0.87, 0), mat='IronBlack', bevel=0.005, segs=1, name='eye_top')
    L.box((0.078, 0.02, 0.074), at=(0, 0.71, 0), mat='IronBlack', bevel=0.005, segs=1, name='eye_bot')
    # back spike
    L.lathe([(0.03, 0.0), (0.024, 0.03), (0.0, 0.085)], at=(0, 0.79, -0.035), axis='y', rot=(-90, 0, 0), mat='Blackened',
            segs=6, smooth=False, name='spike')
    # molten cracks across both faces of the blade
    for sx in (-1, 1):
        for k, (pts) in enumerate((
            [(0.05, 0.79), (0.1, 0.8), (0.14, 0.775), (0.19, 0.79), (0.23, 0.78)],
            [(0.1, 0.73), (0.15, 0.71), (0.2, 0.68)],
            [(0.11, 0.85), (0.16, 0.87), (0.2, 0.9)],
        )):
            p3 = []
            for z, y in pts:
                tt = 0.034 - (z - 0.03) / (0.262 - 0.03) * (0.034 - 0.005)
                p3.append((sx * (max(tt, 0.005) + 0.0005), y, z))
            L.tube(p3, 0.004, mat='Emissive_Ember', segs=4, name='crack')
    L.cyl(0.024, 0.02, at=(0, 0.955, 0), mat='Blackened', segs=8, bevel=0.004, bsegs=1, name='cap')
