# pickaxe_copper — common tier, v2. `pickaxe` convention (grip origin, handle +Y, head along Z, pick tip +Z).
# A polished copper forged head (gearkit.forged_head) with steel-capped tips, brass bands and rivets; honey haft,
# leather grip, copper collar.
import propkit as K
import gearkit as G

HY = 0.82


def build(L):
    K.mats(L)
    G.haft(L, 0.9, wood='Wood', grip='Leather', wrap='Leather', collar='Copper', knob='Copper')
    spine, frame, dims = G.forged_head(L, HY, body='Copper', tip='Steel', arm_w=0.044, arm_h=0.058, eye_w=0.054)
    for s in (0.2, -0.2, 0.42):
        G.arm_ring(L, spine, frame, dims, s, 'Brass', name='band')
    L.cyl(0.026, 0.006, at=(0, HY + 0.077, 0), axis='y', mat='Wood', segs=12, name='endgrain')
    L.box((0.005, 0.005, 0.044), at=(0, HY + 0.081, 0), mat='IronBlack', bevel=0, name='wedge')
    for sx in (-1, 1):
        for z in (-0.026, 0.026):
            L.rivet((sx * 0.053, HY - 0.012, z), 'x' if sx > 0 else '-x', r=0.009, h=0.006, mat='Brass')
