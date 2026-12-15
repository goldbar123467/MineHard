# fishing_rod — the rod you fish Glimmer Pond with (first-person viewmodel, src/world/fishing.js) + its bobber.
# Same grip convention as 'pickaxe': origin at the hand, rod along +Y. A honey bamboo rod with dark node rings, a cork
# grip with a brass butt cap, a brass spinning reel hanging under the rod (−Z), wire line guides and a red-and-cream
# bobber. Articulated (see character_common.Rig):
#   fishing_rod (root) → rod    pivot (0, 0, 0)        butt, grip, reel body, lower section
#                         ├ tip  pivot (0, 0.62, 0)     upper section: bend it (rotation.x) when a fish pulls
#                         └ crank pivot (0, 0.1, -0.075) the reel handle: spin it about X while reeling in
#                        bobber pivot (0, -0.4, 0)      the float (world-scale, ~6 cm): the game clones it onto the water
import math
import character_common as C

NAME = 'fishing_rod'
TIP_Y = 1.22


def mats(L):
    C.material(L, 'Bamboo', '#c9a05a', 0.0, 0.55, tex=('#a87c3c', '#e0bc78', 501))
    C.material(L, 'BambooNode', '#7a5528', 0.0, 0.6)
    C.material(L, 'Cork', '#b98a5c', 0.0, 0.85, tex=('#8f6438', '#d4a878', 502))
    C.material(L, 'RodBrass', '#d1a043', 0.85, 0.3)
    C.material(L, 'RodIron', '#4a4744', 0.7, 0.4)
    C.material(L, 'Wrap', '#7a2a24', 0.0, 0.6)
    C.material(L, 'LineWhite', '#f2efe6', 0.0, 0.5)
    C.material(L, 'BobberRed', '#d23a32', 0.1, 0.35)
    C.material(L, 'BobberCream', '#f4ead6', 0.1, 0.4)


def guide(L, y, r, size):
    """A wire line guide standing off the rod on the reel side (−Z)."""
    L.torus(size, size * 0.18, at=(0, y, -r - size * 1.3), axis='y', mat='RodBrass', segs=8, ring=3, name='guide_ring')
    L.cyl(size * 0.16, size * 1.2, at=(0, y, -r - size * 0.6), axis='z', mat='RodBrass', segs=4, name='guide_foot')
    L.cyl(r * 1.15, 0.016, at=(0, y, 0), axis='y', mat='Wrap', segs=8, name='guide_wrap')


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    with rig.joint('rod', pivot=(0, 0, 0)):
        L.sphere(0.026, at=(0, -0.13, 0), scale=(1, 0.7, 1), mat='RodBrass', segs=10, rings=6, name='butt_cap')
        L.lathe([(0.024, -0.125), (0.027, -0.1), (0.029, 0.0), (0.027, 0.09), (0.02, 0.13)], mat='Cork', segs=12,
                name='grip')
        L.cyl(0.021, 0.07, at=(0, 0.16, 0), axis='y', mat='RodBrass', segs=12, name='reel_seat')
        L.lathe([(0.016, 0.19), (0.014, 0.4), (0.0115, 0.62)], mat='Bamboo', segs=10, name='lower')
        for y in (0.3, 0.5):
            L.torus(0.0155, 0.0035, at=(0, y, 0), axis='y', mat='BambooNode', segs=10, ring=3, name='node')
        guide(L, 0.45, 0.0125, 0.013)
        # spinning reel under the rod: foot, body, spool with line, bail arm
        L.box((0.012, 0.05, 0.02), at=(0, 0.16, -0.028), mat='RodBrass', bevel=0.004, segs=1, name='reel_foot')
        L.cyl(0.03, 0.028, at=(0, 0.11, -0.072), axis='x', mat='RodBrass', segs=14, name='reel_body')
        L.cyl(0.024, 0.032, at=(0.03, 0.11, -0.072), axis='x', mat='LineWhite', segs=14, name='spool')
        L.cyl(0.027, 0.006, at=(0.048, 0.11, -0.072), axis='x', mat='RodBrass', segs=14, name='spool_lip')
        L.torus(0.03, 0.003, at=(0.035, 0.11, -0.072), axis='x', arc=200, mat='RodIron', segs=10, ring=3, name='bail')
    with rig.joint('tip', pivot=(0, 0.62, 0), parent='rod'):
        L.lathe([(0.0115, 0.62), (0.008, 0.9), (0.0045, TIP_Y)], mat='Bamboo', segs=8, name='upper')
        for y in (0.78, 1.0):
            L.torus(0.0095 if y < 0.9 else 0.0065, 0.0028, at=(0, y, 0), axis='y', mat='BambooNode', segs=8, ring=3,
                    name='node')
        guide(L, 0.82, 0.009, 0.01)
        guide(L, 1.06, 0.006, 0.008)
        L.torus(0.006, 0.0018, at=(0, TIP_Y + 0.004, -0.004), axis='x', mat='RodBrass', segs=8, ring=3, name='tip_top')
    with rig.joint('crank', pivot=(-0.016, 0.11, -0.072), parent='rod'):
        L.cyl(0.005, 0.016, at=(-0.022, 0.11, -0.072), axis='x', mat='RodIron', segs=6, name='crank_axle')
        L.box((0.006, 0.045, 0.008), at=(-0.03, 0.09, -0.072), mat='RodBrass', bevel=0.002, segs=1, name='crank_arm')
        L.cyl(0.008, 0.02, at=(-0.042, 0.07, -0.072), axis='x', mat='Cork', segs=8, name='crank_knob')
    with rig.joint('bobber', pivot=(0, -0.4, 0)):
        L.sphere(0.03, at=(0, -0.4, 0), mat='BobberRed', segs=12, rings=8, hemi=False, name='bob_low')
        L.sphere(0.0305, at=(0, -0.4, 0), rot=(180, 0, 0), mat='BobberCream', segs=12, rings=8, hemi=True,
                 name='bob_top')
        L.cyl(0.004, 0.05, at=(0, -0.35, 0), axis='y', mat='BobberRed', segs=6, name='bob_stick')
        L.cyl(0.0045, 0.035, at=(0, -0.46, 0), axis='y', r2=0.002, mat='RodIron', segs=6, name='bob_weight')
    rig.install()
