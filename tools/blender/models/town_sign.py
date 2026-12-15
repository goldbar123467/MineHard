# town_sign — "Welcome to Undertown" sign by the entrance (3 m). Origin = floor centre, front = +Z.
# Two carved timber posts on stone footings under a little moss-shingle roof; the blank board hangs between them
# (child `sign`: the game paints the welcome board on it). Lanterns on the posts, a pickaxe crest on the ridge,
# flower boxes at the feet. Baked (bakekit).
import buildkit as K

W = 2.7


def build(L):
    K.mats(L)
    for sx in (-1, 1):
        x = sx * W / 2
        L.box((0.36, 0.3, 0.36), at=(x, 0.15, 0), mat='StoneWarm', bevel=0.03, segs=1, name='footing')
        L.box((0.18, 2.3, 0.18), at=(x, 1.3, 0), mat='Timber', bevel=0.02, segs=1, name='post')
        for y in (0.62, 2.0):
            L.box((0.22, 0.06, 0.22), at=(x, y, 0), mat='TimberDark', bevel=0, name='post_band')
        K.wall_lantern(L, x + sx * 0.02, 1.55, 0.1)
        K.flower_box(L, x, 0.3, 0.3, 0.5, seed=4 + sx)
    L.box((W + 0.3, 0.16, 0.2), at=(0, 2.42, 0), mat='TimberDark', bevel=0.02, segs=1, name='beam')
    for sx in (-1, 1):
        K.beam(L, (sx * (W / 2 - 0.05), 2.05, 0), (sx * (W / 2 - 0.45), 2.38, 0), 0.08, 0.08, mat='TimberDark', name='brace')
    K.gable_roof(L, 0, 0, 'x', W + 0.2, 0.56, 2.5, 0.34, 'RoofMoss', ov=0.08, gable_ov=0.06, courses=2, t=0.05)
    for sx in (-1, 1):   # carved finials on the post tops (poke through the roof)
        L.lathe([(0.0, 0.0), (0.09, 0.02), (0.1, 0.08), (0.05, 0.16), (0.07, 0.22), (0.0, 0.32)], at=(sx * W / 2, 2.78, 0),
                mat='Brass', segs=10, name='finial')
    # the hanging board (blank face → child `sign`)
    for sx in (-1, 1):
        L.cyl(0.01, 0.2, at=(sx * 0.95, 2.24, 0.05), axis='y', mat='IronBlack', segs=4, name='chain')
    c, sz = K.sign_board(L, 0, 1.65, 0.09, 2.4, 0.86)
    K.report_sign('town_sign', c, sz)
    K.finish_building(L, bake=True, bake_size=512)
