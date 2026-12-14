# rail_end — one 2 m track cell: half a straight from the +Z edge (z = +1, ends exactly like rail_straight) to the
# cell centre, closed by a timber buffer stop: two posts on the rail ends, a red-and-cream buffer beam at the
# minecart's bumper height (y ≈ 0.47 with the cart on the rails) with two brass spring buffers facing +Z, raking braces back to a sleeper at
# z ≈ −0.33, and a little red signal lamp on top (Emissive_Signal). Origin = cell centre on the floor.
import townkit as T


def build(L):
    T.mats(L)
    for z in (0.8, 0.4, 0.0):
        T.sleeper_with_plates(L, 0.0, z, yaw=0.0, rails=(-T.RX, T.RX))
    T.tie(L, 0.0, -0.33, 0.0)
    for x in (-T.RX, T.RX):
        T.rail(L, [(x, -0.08), (x, 1.0)], tans=[(0.0, 1.0), (0.0, 1.0)])
    BY = 0.45
    # posts standing on the rail ends + braces
    for x in (-T.RX, T.RX):
        L.box((0.13, 0.52, 0.13), at=(x, T.TIE_TOP + 0.26, -0.02), mat='TimberDark', bevel=0.015, segs=1, name='post')
        L.box((0.11, 0.62, 0.11), at=(x, 0.31, -0.2), rot=(-34, 0, 0), mat='TimberDark', bevel=0.012, segs=1,
              name='brace')
        L.box((0.15, 0.03, 0.15), at=(x, T.TIE_TOP + 0.535, -0.02), mat='IronBlack', bevel=0, name='post_cap')
    # buffer beam: red with cream end bands, iron straps
    L.box((1.34, 0.2, 0.16), at=(0, BY, 0.13), mat='PaintRed', bevel=0.02, segs=1, name='beam')
    for x in (-0.6, 0.6):
        L.box((0.12, 0.205, 0.165), at=(x, BY, 0.13), mat='PaintCream', bevel=0.02, segs=1, name='beam_band')
    for x in (-0.44, 0.44):
        L.box((0.04, 0.215, 0.175), at=(x, BY, 0.13), mat='IronBlack', bevel=0, name='strap')
    for x in (-0.22, 0.22):
        L.cyl(0.07, 0.04, at=(x, BY, 0.23), axis='z', mat='IronBlack', segs=12, name='buffer_mount')
        L.cyl(0.035, 0.08, at=(x, BY, 0.28), axis='z', mat='SteelDark', segs=10, name='buffer_rod')
        L.cyl(0.085, 0.035, at=(x, BY, 0.335), axis='z', mat='Brass', segs=12, name='buffer_head')
    # signal lamp
    L.box((0.06, 0.16, 0.06), at=(0, BY + 0.1 + 0.08, 0.08), mat='IronBlack', bevel=0.008, segs=1, name='lamp_post')
    L.cyl(0.075, 0.1, at=(0, 0.7, 0.08), axis='y', mat='IronBlack', segs=12, name='lamp_body')
    L.cyl(0.05, 0.03, at=(0, 0.7, 0.155), axis='z', mat='Emissive_Signal', segs=12, name='lamp_lens')
    L.cyl(0.062, 0.03, at=(0, 0.7, 0.14), axis='z', mat='Brass', segs=12, name='lamp_rim')
    L.cyl(0.09, 0.025, at=(0, 0.762, 0.08), axis='y', mat='Brass', segs=12, r2=0.03, name='lamp_hood')
    L.sphere(0.022, at=(0, 0.785, 0.08), mat='Brass', segs=8, rings=5, name='lamp_knob')
