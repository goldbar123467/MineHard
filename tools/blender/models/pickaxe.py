# pickaxe — Iron Pickaxe (the starter), v2. Origin = grip point at the bottom of the handle; handle along +Y (0.9);
# head across the top along Z: pick point toward +Z, chisel toward -Z (head ~0.58).
# One continuous forged head on a crescent spine (gearkit.forged_head): dark forged iron with polished steel tips,
# brass bands where the arms leave the eye boss, rivets, the handle's end grain + a steel wedge on top. Oval hickory
# haft with a flared knob, stitched leather grip + spiral wrap, brass collar, knob cap and a leather lanyard.
import propkit as K
import gearkit as G

HY = 0.82


def build(L):
    K.mats(L)
    G.haft(L, 0.9, wood='Wood', grip='Leather', wrap='Leather', collar='Brass', knob='IronBlack')
    spine, frame, dims = G.forged_head(L, HY, body='Iron', tip='Steel')
    G.arm_ring(L, spine, frame, dims, 0.2, 'Brass', name='band')
    G.arm_ring(L, spine, frame, dims, -0.2, 'Brass', name='band')
    # end grain of the haft + a steel wedge showing through the top of the eye
    L.cyl(0.026, 0.006, at=(0, HY + 0.077, 0), axis='y', mat='Wood', segs=12, name='endgrain')
    L.box((0.005, 0.005, 0.044), at=(0, HY + 0.081, 0), mat='IronBlack', bevel=0, name='wedge')
    for sx in (-1, 1):
        for z in (-0.026, 0.026):
            L.rivet((sx * 0.051, HY - 0.012, z), 'x' if sx > 0 else '-x', r=0.009, h=0.006, mat='Brass')
