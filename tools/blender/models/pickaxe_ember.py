# pickaxe_ember — epic tier. `pickaxe` convention (grip origin, handle +Y, head along Z, pick tip +Z).
# Blackened, rust-flecked head that "never cools": molten seams + white-hot pick tip and chisel edge
# (Emissive_Ember), ember slits in the collar, a swept horn on top, red leather grip, iron-shod butt.
import math
import propkit as K
import gearkit as G

HY = 0.83


def build(L):
    K.mats(L)
    G.pick_handle(L, 0.925, wood='WoodDark', grip='LeatherRed', wrap='IronBlack', ferrule='IronBlack', turns=6, wrap_segs=4, steps=8)
    L.lathe([(0.0, 0.0), (0.044, 0.0), (0.048, 0.02), (0.04, 0.045), (0.0, 0.045)], mat='Blackened', segs=10,
            name='butt')
    L.cyl(0.02, 0.006, at=(0, 0.0, 0), mat='Emissive_Ember', segs=8, name='butt_glow')
    # collar
    L.box((0.108, 0.17, 0.15), at=(0, HY, 0), mat='Blackened', bevel=0.02, name='eye')
    for y in (HY - 0.074, HY + 0.074):
        L.box((0.116, 0.022, 0.158), at=(0, y, 0), mat='IronBlack', bevel=0.006, segs=1, name='band')
    for sx in (-1, 1):
        for z in (-0.028, 0.028):
            L.box((0.006, 0.08, 0.012), at=(sx * 0.054, HY, z), mat='Emissive_Ember', bevel=0.002, segs=1, name='slit')
        for y in (HY - 0.05, HY + 0.05):
            L.rivet((sx * 0.054, y, 0), 'x' if sx > 0 else '-x', r=0.011, h=0.008, mat='IronBlack')
    # swept horn on top (toward -Z) + cap
    L.box((0.07, 0.014, 0.09), at=(0, HY + 0.09, 0), mat='IronBlack', bevel=0.004, segs=1, name='cap')
    hs = []
    for i in range(5):
        t = i / 4
        cy = HY + 0.095 + 0.008 + t * 0.045
        cz = -0.01 - t * t * 0.055
        r = 0.024 * (1 - t) + 0.002
        hs.append([(r * math.cos(a), cy, cz + r * math.sin(a)) for a in [k / 6 * 2 * math.pi for k in range(6)]])
    L.loft(hs, mat='Blackened', angle=35, name='horn')

    def pick(t):
        return G.hexsec(HY - 0.1 * t ** 1.6, 0.064 + t * 0.272, 0.05 * (1 - t) ** 0.85 + 0.002, 0.07 * (1 - t) ** 1.0 + 0.002)
    G.loft_arm(L, pick, [0, 0.2, 0.4, 0.6, 0.74], 'Blackened', 'pick')
    G.loft_arm(L, pick, [0.74, 0.88, 1.0], 'Emissive_Ember', 'pick_tip')
    # molten seam along both flanks of the pick
    for sx in (-1, 1):
        seam = []
        for i in range(7):
            t = 0.1 + 0.62 * i / 6
            s = pick(t)
            seam.append((sx * s[0][0] * 0.98, s[0][1] + 0.004 * math.sin(i * 2.1), s[0][2]))
        L.tube(seam, 0.0055, mat='Emissive_Ember', segs=4, name='seam')

    def chisel(t):
        return G.hexsec(HY - 0.05 * t ** 1.5, -0.064 - t * 0.262, 0.05 + 0.03 * t, 0.07 * (1 - t) ** 1.25 + 0.006)
    G.loft_arm(L, chisel, [0, 0.3, 0.6, 0.8], 'Blackened', 'chisel')
    G.loft_arm(L, chisel, [0.8, 0.9, 1.0], 'Emissive_Ember', 'chisel_edge')
    # jagged teeth on top of the chisel
    for k, z in enumerate((-0.12, -0.17, -0.22)):
        s = chisel((-z - 0.064) / 0.262)
        y = s[1][1]
        L.prism([(0.012, 0.0), (-0.012, 0.0), (0.004, 0.026 - k * 0.004)], 0.03 - k * 0.004, at=(0, y - 0.003, z),
                plane='zy', mat='Blackened', name='tooth')
    for z in (0.08, -0.08):
        L.box((0.114, 0.022, 0.02), at=(0, HY - 0.003, z), mat='IronBlack', bevel=0.004, segs=1, name='arm_band')
