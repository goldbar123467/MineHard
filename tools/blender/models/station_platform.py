# station_platform — origin = floor centre, 2.0 × 2.8 × 1.2. A cosy timber platform (deck top y = 0.32) that sits
# BESIDE a track cell: the TRACK SIDE is the front (+Z) — yellow safety edge along it. A step at the back (−Z), an
# iron lamp post with a hanging lantern (back left, Emissive_Lamp), and a BLANK sign board on two posts (back right)
# facing +Z (the game paints the station name on its cream face: x 0.08..0.82, y 1.52..1.92, z = −0.345),
# plus a crate, a potted fern and a little brass bell.
import math
import townkit as T
import buildkit as K

DY = 0.32       # deck top


def build(L):
    T.mats(L)
    # ---- deck: planks along X, alternating tones
    zs = [-0.38 + k * 0.163 for k in range(6)]
    for k, z in enumerate(zs):
        L.box((1.98, 0.05, 0.15), at=(0, DY - 0.025, z), mat='TimberLight' if k % 2 else 'Timber', bevel=0.01, segs=1,
              name='plank')
    L.box((2.0, 0.025, 0.09), at=(0, DY - 0.0125, 0.555), mat='PaintYellow', bevel=0.008, segs=1, name='edge')
    # ---- frame: fascia boards + corner posts + joists
    L.box((2.0, DY - 0.05, 0.05), at=(0, (DY - 0.05) / 2, 0.575), mat='TimberDark', bevel=0.01, segs=1, name='fascia')
    L.box((2.0, DY - 0.05, 0.05), at=(0, (DY - 0.05) / 2, -0.435), mat='TimberDark', bevel=0.01, segs=1, name='fascia')
    for x in (-0.975, 0.975):
        L.box((0.05, DY - 0.05, 1.0), at=(x, (DY - 0.05) / 2, 0.07), mat='TimberDark', bevel=0.01, segs=1, name='fascia')
        for z in (-0.43, 0.57):
            L.box((0.1, DY + 0.02, 0.1), at=(x * 0.98, (DY + 0.02) / 2, z * 0.98), mat='TimberDark', bevel=0.015, segs=1,
                  name='corner')
            L.box((0.11, 0.02, 0.11), at=(x * 0.98, DY + 0.02, z * 0.98), mat='Brass', bevel=0.004, segs=1, name='cap')
    for x in (-0.5, 0.0, 0.5):
        L.box((0.04, 0.12, 0.04), at=(x, 0.17, 0.6), mat='IronBlack', bevel=0, name='bolt_plate')
    # back step
    L.box((0.9, 0.16, 0.17), at=(0.05, 0.08, -0.515), mat='Timber', bevel=0.012, segs=1, name='step')
    L.box((0.92, 0.03, 0.19), at=(0.05, 0.165, -0.515), mat='TimberLight', bevel=0.008, segs=1, name='step_top')
    # ---- lamp post (back left) with a curled arm + hanging lantern
    PX, PZ = -0.82, -0.3
    L.cyl(0.11, 0.08, at=(PX, DY + 0.04, PZ), axis='y', mat='IronBlack', segs=10, name='post_foot')
    L.cyl(0.07, 0.12, at=(PX, DY + 0.14, PZ), axis='y', r2=0.045, mat='IronBlack', segs=10, name='post_foot')
    L.cyl(0.035, 2.3, at=(PX, DY + 1.3, PZ), axis='y', mat='IronBlack', segs=8, name='post')
    for y in (DY + 0.45, 2.3):
        L.cyl(0.048, 0.05, at=(PX, y, PZ), axis='y', mat='Brass', segs=10, name='post_ring')
    L.sphere(0.06, at=(PX, 2.69, PZ), mat='Brass', segs=10, rings=6, name='finial')
    L.cyl(0.035, 0.08, at=(PX, 2.77, PZ), axis='y', r2=0.0, mat='Brass', segs=8, name='finial_tip')
    arm = [(PX, 2.5, PZ), (PX + 0.15, 2.56, PZ + 0.02), (PX + 0.32, 2.55, PZ + 0.05), (PX + 0.42, 2.5, PZ + 0.06)]
    L.tube(arm, 0.018, mat='IronBlack', segs=6, name='arm')
    L.tube([(PX + 0.05, 2.38, PZ), (PX + 0.12, 2.47, PZ + 0.01), (PX + 0.22, 2.54, PZ + 0.03)], 0.012, mat='IronBlack',
           segs=5, name='arm_brace')
    T.lantern(L, (PX + 0.42, 2.48, PZ + 0.06), s=1.25, name='lamp')
    # station bell on the post
    L.box((0.16, 0.03, 0.03), at=(PX + 0.08, 1.62, PZ), mat='IronBlack', bevel=0, name='bell_arm')
    L.lathe([(0.0, -0.11), (0.07, -0.11), (0.065, -0.09), (0.045, -0.04), (0.03, 0.0), (0.0, 0.0)],
            at=(PX + 0.15, 1.6, PZ), mat='Brass', segs=12, name='bell')
    L.sphere(0.016, at=(PX + 0.15, 1.475, PZ), mat='IronBlack', segs=6, rings=4, name='bell_clapper')
    # ---- sign board (back right): two posts, blank cream board facing +Z, a little roof
    SX0, SX1, SZ = 0.0, 0.9, -0.39
    for x in (SX0, SX1):
        L.box((0.09, 2.08 - DY, 0.09), at=(x, (2.08 + DY) / 2, SZ), mat='TimberDark', bevel=0.012, segs=1, name='sign_post')
        L.box((0.12, 0.08, 0.12), at=(x, DY + 0.04, SZ), mat='Brass', bevel=0.006, segs=1, name='sign_shoe')
    L.box((0.86, 0.52, 0.05), at=((SX0 + SX1) / 2, 1.72, SZ + 0.02), mat='TimberDark', bevel=0.014, segs=1, name='sign_frame')
    L.box((0.74, 0.4, 0.01), at=((SX0 + SX1) / 2, 1.72, SZ + 0.05), mat='PaintCream', bevel=0, name='sign_face')
    for x in (SX0 + 0.05, SX1 - 0.05):
        for y in (1.5, 1.94):
            L.rivet((x, y, SZ + 0.045), 'z', r=0.014, mat='Brass')
    for s in (-1, 1):
        L.box((0.56, 0.035, 0.3), at=((SX0 + SX1) / 2 + s * 0.24, 2.13, SZ + 0.02), rot=(0, 0, -s * 24), mat='PaintGreen',
              bevel=0.008, segs=1, name='sign_roof')
    L.cyl(0.03, 0.3, at=((SX0 + SX1) / 2, 2.245, SZ + 0.02), axis='z', mat='TimberDark', segs=6, name='sign_ridge')
    # ---- cosy bits: crate, potted fern
    L.box((0.34, 0.3, 0.32), at=(-0.62, DY + 0.15, -0.2), rot=(0, 12, 0), mat='Timber', bevel=0.015, segs=1, name='crate')
    for y in (DY + 0.05, DY + 0.25):
        L.box((0.35, 0.035, 0.33), at=(-0.62, y, -0.2), rot=(0, 12, 0), mat='TimberDark', bevel=0.006, segs=1,
              name='crate_band')
    L.lathe([(0.0, 0.0), (0.1, 0.0), (0.13, 0.2), (0.14, 0.2), (0.14, 0.23), (0.0, 0.23)], at=(0.5, DY, -0.22),
            mat='PaintRed', segs=10, name='pot')
    L.cyl(0.125, 0.02, at=(0.5, DY + 0.215, -0.22), axis='y', mat='TimberDark', segs=10, name='soil')
    for k in range(7):
        a = k / 7 * 360
        L.box((0.06, 0.012, 0.3), at=(0.5 + 0.1 * math.sin(a * L.D2R), DY + 0.34, -0.22 + 0.1 * math.cos(a * L.D2R)),
              rot=(-38, a, 0), mat='Leaf', bevel=0, name='frond')
    K.finish_building(L, bake=True, bake_size=512)   # sign_face → child `sign`; baked lighting
