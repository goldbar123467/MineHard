# pickaxe_copper — common tier. Same convention as `pickaxe`: origin = grip point at the bottom of the handle,
# handle along +Y (0.9), head across the top along Z: pick point toward +Z, chisel toward -Z (head ~0.62).
# Polished copper head with steel-capped tips, brass bands, honey wood + leather grip.
import gearkit as G

HY = 0.80


def build(L):
    G.pick_handle(L, 0.9, wood='Wood', grip='Leather', wrap='Leather', ferrule='Copper')
    # eye collar
    L.box((0.1, 0.152, 0.138), at=(0, HY, 0), mat='Copper', bevel=0.018, name='eye')
    for y in (HY - 0.064, HY + 0.064):
        L.box((0.108, 0.02, 0.146), at=(0, y, 0), mat='Brass', bevel=0.005, segs=1, name='band')
    for x in (-0.05, 0.05):
        for z in (-0.036, 0.036):
            L.rivet((x, HY, z), '-x' if x < 0 else 'x', r=0.012, h=0.009, mat='Brass')
    L.box((0.075, 0.012, 0.085), at=(0, HY + 0.073, 0), mat='IronBlack', bevel=0.003, segs=1, name='cap')

    def pick(t):
        return G.hexsec(HY - 0.068 * t ** 1.8, 0.06 + t * 0.255, 0.046 * (1 - t) ** 0.9 + 0.003, 0.062 * (1 - t) ** 1.1 + 0.003)
    G.loft_arm(L, pick, [0, 0.22, 0.44, 0.66], 'Copper', 'pick_copper')
    G.loft_arm(L, pick, [0.66, 0.8, 0.92, 1.0], 'Steel', 'pick_steel')
    L.box((0.104, 0.018, 0.02), at=(0, HY - 0.0, 0.07), mat='Brass', bevel=0.004, segs=1, name='arm_band')

    def chisel(t):
        return G.hexsec(HY - 0.04 * t ** 1.6, -0.06 - t * 0.245, 0.046 + 0.022 * t, 0.062 * (1 - t) ** 1.3 + 0.007)
    G.loft_arm(L, chisel, [0, 0.3, 0.6, 0.72], 'Copper', 'chisel_copper')
    G.loft_arm(L, chisel, [0.72, 0.86, 1.0], 'Steel', 'chisel_steel')
    L.box((0.104, 0.018, 0.02), at=(0, HY, -0.07), mat='Brass', bevel=0.004, segs=1, name='arm_band')
