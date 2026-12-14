# pickaxe_sunforged — legendary tier. `pickaxe` convention (grip origin, handle +Y, head along Z, pick tip +Z).
# Gold head with a blazing sun disc on each side of the collar (Emissive_Sun + rays), sun-white glowing pick
# tip and flared crescent chisel edge, a three-ray crest on top, white leather grip with gold wire, gold pommel.
import math
import propkit as K
import gearkit as G

HY = 0.84


def build(L):
    K.mats(L)
    G.pick_handle(L, 0.935, wood='WoodDark', grip='LeatherWhite', wrap='Gold', ferrule='Gold', turns=7, wrap_segs=4, steps=8,
                  ferrules=(0.06, 0.3, 0.72))
    L.lathe([(0.0, 0.0), (0.04, 0.0), (0.05, 0.016), (0.046, 0.04), (0.038, 0.05), (0.0, 0.05)], mat='Gold', segs=12,
            name='pommel')
    L.cyl(0.022, 0.006, at=(0, 0.0, 0), mat='Emissive_Sun', segs=10, name='pommel_gem')
    # collar
    L.box((0.11, 0.176, 0.154), at=(0, HY, 0), mat='Gold', bevel=0.022, name='eye')
    for y in (HY - 0.078, HY + 0.078):
        L.box((0.118, 0.022, 0.162), at=(0, y, 0), mat='WoodDark', bevel=0.006, segs=1, name='band')
    for sx in (-1, 1):
        L.cyl(0.05, 0.01, at=(sx * 0.058, HY, 0), axis='x', mat='Gold', segs=16, bevel=0.003, bsegs=1, name='sun_plate')
        L.cyl(0.032, 0.014, at=(sx * 0.063, HY, 0), axis='x', mat='Emissive_Sun', segs=12, name='sun_disc')
        for k in range(8):
            a = k / 8 * 2 * math.pi + math.pi / 8
            ln = 0.03 if k % 2 else 0.02
            L.prism([(-0.008, 0.0), (0.008, 0.0), (0.0, ln)], 0.008, at=(sx * 0.06, HY + math.cos(a) * 0.044, math.sin(a) * 0.044),
                    rot=(-math.degrees(a), 0, 0), plane='zy', mat='Gold', name='ray')
    # crest: three rays fanning up from the cap
    L.box((0.07, 0.014, 0.09), at=(0, HY + 0.094, 0), mat='Gold', bevel=0.004, segs=1, name='cap')
    for k, (ang, ln) in enumerate(((-30, 0.034), (0, 0.05), (30, 0.034))):
        L.prism([(-0.016, 0.0), (0.016, 0.0), (0.0, ln)], 0.016, at=(0, HY + 0.1, 0), rot=(ang, 0, 0), plane='zy',
                mat='Gold' if k != 1 else 'Emissive_Sun', name='crest')

    def pick(t):
        return G.hexsec(HY - 0.1 * t ** 1.6, 0.066 + t * 0.29, 0.052 * (1 - t) ** 0.85 + 0.002, 0.072 * (1 - t) ** 1.0 + 0.002)
    G.loft_arm(L, pick, [0, 0.2, 0.4, 0.6, 0.72], 'Gold', 'pick')
    G.loft_arm(L, pick, [0.72, 0.86, 1.0], 'Emissive_Sun', 'pick_tip')
    ridge = []
    for i in range(8):
        t = 0.06 + 0.66 * i / 7
        s = pick(t)
        ridge.append((0.0, s[1][1] + 0.001, s[0][2]))
    L.tube(ridge, 0.006, mat='Emissive_Sun', segs=5, name='ridge')

    def chisel(t):
        return G.hexsec(HY - 0.03 * t ** 1.5, -0.066 - t * 0.284, 0.052 + 0.03 * t, 0.072 * (1 - t) ** 1.2 + 0.006)
    G.loft_arm(L, chisel, [0, 0.3, 0.6, 0.78], 'Gold', 'chisel')
    # flared crescent edge
    def crescent(t):
        z = -0.066 - (0.78 + 0.22 * t) * 0.284
        hh = 0.072 * (1 - 0.78) ** 1.2 + 0.006 + 0.05 * t ** 1.2
        cy = HY - 0.03 * 0.78 ** 1.5 - 0.01 * t
        hw = (0.052 + 0.03 * 0.78) * (1 - 0.75 * t)
        return G.hexsec(cy, z, hw, hh)
    L.loft([crescent(t) for t in (0, 0.4, 0.75, 1.0)], mat='Emissive_Sun', angle=35, name='crescent')
    for z in (0.08, -0.08):
        L.box((0.118, 0.024, 0.02), at=(0, HY - 0.004, z), mat='WoodDark', bevel=0.004, segs=1, name='arm_band')
        L.box((0.12, 0.01, 0.024), at=(0, HY - 0.004, z), mat='Gold', bevel=0.002, segs=1, name='arm_band_gold')
