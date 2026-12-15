# laser_head — Laser Cutter v2 head: a plum-and-brass telescope. Origin = the pivot (yaw + pitch happen here),
# barrel along +Z to the lens at ~0.85. Sits at (0, 1.25, 0) on laser_base, trunnions in the yoke arms; the beam is
# procedural.
#   hub with brass trunnion caps · plum main tube with brass bands · rear heat-sink fins round a glowing core · a
#   steel focus tube with glow slits · a flared brass lens hood around the lens + a focusing crystal · a sight scope.
#   Moving child: `coils` — three copper rings on brass rods round the focus tube; the game spins it about Z (the
#   barrel axis) faster as the laser charges.
import math
import buildkit as K

MATS_EXTRA = {
    'PaintPlum':      ('#5c3266', 0.0, 0.5, None, 0),
    'Steel':          ('#8d949b', 0.6, 0.35, None, 0),
    'SteelDark':      ('#5a6068', 0.55, 0.45, None, 0),
    'Emissive_Energy': ('#ffb8f4', 0.0, 0.25, '#ff4ae0', 2.0),
    'Emissive_Lens':  ('#fff2ff', 0.0, 0.1, '#ffb0f4', 3.0),
}


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    # hub + trunnions
    L.cyl(0.095, 0.5, at=(0, 0, 0), axis='x', mat='IronBlack', segs=16, name='hub')
    for sx in (-1, 1):
        L.cyl(0.058, 0.03, at=(sx * 0.25, 0, 0), axis='x', mat='Brass', segs=14, name='trunnion')
        L.torus(0.098, 0.012, at=(sx * 0.15, 0, 0), axis='x', mat='Brass', segs=16, ring=3, name='hub_ring')
    # main tube
    L.cyl(0.135, 0.52, at=(0, 0, 0.06), axis='z', mat='PaintPlum', segs=20, name='tube')
    for z in (-0.17, 0.12, 0.29):
        L.torus(0.137, 0.014, at=(0, 0, z), axis='z', mat='Brass', segs=20, ring=3, name='band')
    for k in range(6):          # rivet ring
        a = (k + 0.5) / 6 * 2 * math.pi
        L.rivet((math.cos(a) * 0.135, math.sin(a) * 0.135, 0.205), (math.cos(a), math.sin(a), 0), r=0.012,
                mat='Brass')
    # rear cap + heat-sink fins + glowing core
    L.lathe([(0.135, -0.2), (0.12, -0.235), (0.07, -0.26)], axis='z', mat='Brass', segs=20, name='rear_cap')
    for k in range(6):
        a = k / 6 * 2 * math.pi
        d = (math.cos(a), math.sin(a), 0)
        t = (-math.sin(a), math.cos(a), 0)
        K.obox(L, (d[0] * 0.1, d[1] * 0.1, -0.27), (d[0] * 0.05, d[1] * 0.05, 0), (t[0] * 0.006, t[1] * 0.006, 0),
               (0, 0, 0.04), 'SteelDark', name='fin')
    L.cyl(0.04, 0.06, at=(0, 0, -0.28), axis='z', mat='Emissive_Energy', segs=10, name='rear_core')
    # neck + focus tube with glow slits
    L.lathe([(0.12, 0.32), (0.09, 0.36)], axis='z', mat='IronBlack', segs=18, name='neck')
    L.cyl(0.072, 0.38, at=(0, 0, 0.55), axis='z', mat='Steel', segs=16, name='focus')
    for a in (0, 120, 240):
        r = math.radians(a + 60)
        K.obox(L, (math.cos(r) * 0.073, math.sin(r) * 0.073, 0.55), (math.cos(r) * 0.004, math.sin(r) * 0.004, 0),
               (-math.sin(r) * 0.01, math.cos(r) * 0.01, 0), (0, 0, 0.15), 'Emissive_Energy', name='slit')
    # lens hood (flared, open), lens + focusing crystal
    L.lathe([(0.074, 0.72), (0.1, 0.745), (0.122, 0.84), (0.116, 0.875), (0.098, 0.875), (0.084, 0.81)], axis='z',
            mat='Brass', segs=20, name='hood')
    L.cyl(0.08, 0.01, at=(0, 0, 0.815), axis='z', mat='Emissive_Lens', segs=18, name='lens')
    L.sphere(0.026, at=(0, 0, 0.845), scale=(1, 1, 1.5), mat='Emissive_Energy', segs=4, rings=2, smooth=False,
             name='focus_crystal')
    # sight scope on top
    for z in (0.0, 0.2):
        L.box((0.03, 0.06, 0.03), at=(0, 0.16, z), mat='IronBlack', bevel=0, name='scope_bracket')
    L.cyl(0.026, 0.3, at=(0, 0.2, 0.1), axis='z', mat='Brass', segs=10, name='scope')
    L.cyl(0.032, 0.03, at=(0, 0.2, 0.26), axis='z', mat='Brass', segs=10, name='scope_bell')
    L.cyl(0.022, 0.006, at=(0, 0.2, 0.277), axis='z', mat='Emissive_Lens', segs=10, name='scope_glass')
    L.cyl(0.02, 0.04, at=(0, 0.2, -0.07), axis='z', mat='IronBlack', segs=8, name='scope_eye')
    # spinning coil cage
    for z in (0.43, 0.54, 0.65):
        L.torus(0.102, 0.014, at=(0, 0, z), axis='z', mat='Copper', segs=18, ring=4, name='coils_ring')
    for k in range(3):
        a = math.radians(90 + k * 120)
        L.cyl(0.008, 0.27, at=(math.cos(a) * 0.102, math.sin(a) * 0.102, 0.54), axis='z', mat='Brass', segs=5,
              name='coils_rod')
        L.sphere(0.014, at=(math.cos(a) * 0.102, math.sin(a) * 0.102, 0.54), mat='Emissive_Energy', segs=6, rings=3,
                 name='coils_bead')

    K.finish_building(L, bake=True, bake_size=512, children={'coils_': ('coils', (0, 0, 0))})
