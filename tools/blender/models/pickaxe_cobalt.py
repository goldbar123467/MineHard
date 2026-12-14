# pickaxe_cobalt — rare tier. `pickaxe` convention (grip origin, handle +Y, head along Z, pick tip +Z).
# Deep cobalt-blue head with a long hooked pick, glowing ice-blue edges (Emissive_Blade), silver collar with
# a set stone on each side, dark wood + blue leather grip bound with silver wire.
import propkit as K
import gearkit as G

HY = 0.815


def build(L):
    K.mats(L)
    G.pick_handle(L, 0.915, wood='WoodDark', grip='LeatherBlue', wrap='Silver', ferrule='Silver', turns=6.5, wrap_segs=4, steps=8)
    L.cyl(0.042, 0.02, at=(0, 0.01, 0), mat='Silver', segs=12, bevel=0.004, name='butt')
    # collar
    L.box((0.1, 0.16, 0.14), at=(0, HY, 0), mat='CobaltDark', bevel=0.02, name='eye')
    for y in (HY - 0.07, HY + 0.07):
        L.box((0.108, 0.022, 0.148), at=(0, y, 0), mat='Silver', bevel=0.006, segs=1, name='band')
    for sx in (-1, 1):
        L.cyl(0.03, 0.012, at=(sx * 0.052, HY, 0), axis='x', mat='Silver', segs=12, bevel=0.003, name='setting')
        K.brilliant(L, 'round', rx=0.022, rz=0.022, crown=0.008, girdle=0.002, pavilion=0.004, at=(sx * 0.058, HY, 0),
                    rot=(0, 0, -90 * sx), mat='Emissive_Blade', n=8, name='stone')
    L.box((0.07, 0.014, 0.08), at=(0, HY + 0.085, 0), mat='Silver', bevel=0.004, segs=1, name='cap')

    def pick(t):
        return G.hexsec(HY - 0.095 * t ** 1.7, 0.062 + t * 0.268, 0.045 * (1 - t) ** 0.85 + 0.002, 0.064 * (1 - t) ** 1.05 + 0.002)
    G.loft_arm(L, pick, [0, 0.2, 0.4, 0.6, 0.78], 'Cobalt', 'pick')
    G.loft_arm(L, pick, [0.78, 0.9, 1.0], 'Emissive_Blade', 'pick_tip')
    # glowing ridge along the underside of the pick
    ridge = []
    for i in range(8):
        t = 0.08 + 0.7 * i / 7
        s = pick(t)
        ridge.append((0.0, s[4][1] - 0.002, s[0][2]))
    L.tube(ridge, 0.0065, mat='Emissive_Blade', segs=5, name='ridge')

    def chisel(t):
        return G.hexsec(HY - 0.05 * t ** 1.5, -0.062 - t * 0.258, 0.045 + 0.026 * t, 0.064 * (1 - t) ** 1.3 + 0.006)
    G.loft_arm(L, chisel, [0, 0.3, 0.6, 0.8], 'Cobalt', 'chisel')
    G.loft_arm(L, chisel, [0.8, 0.9, 1.0], 'Emissive_Blade', 'chisel_edge')
    for z in (0.075, -0.075):
        L.box((0.106, 0.02, 0.018), at=(0, HY - 0.003, z), mat='Silver', bevel=0.004, segs=1, name='arm_band')
