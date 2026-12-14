# rail_cross — one 2 m track cell: two straight tracks crossing (along Z and along X), rails at ±RX like
# rail_straight, ends exactly on the cell edges. The crossing sits on a planked timber deck with iron crossing plates;
# the outer sleepers (0.2 m from each edge) match rail_straight's rhythm across the joins.
import townkit as T


def build(L):
    T.mats(L)
    for z in (-0.8, 0.8):
        T.sleeper_with_plates(L, 0.0, z, yaw=0.0, rails=(-T.RX, T.RX))
    for x in (-0.8, 0.8):
        T.sleeper_with_plates(L, x, 0.0, yaw=90.0, rails=(-T.RX, T.RX))
    # planked deck under the crossing (planks along X, like sleepers)
    for k in range(5):
        z = -0.53 + k * 0.265
        T.tie(L, 0.0, z, 0.0, length=1.3, width=0.24, mat='TimberTie' if k % 2 else 'TimberDark', name='deck')
    for x in (-T.RX, T.RX):
        for z in (-T.RX, T.RX):
            L.box((0.2, 0.01, 0.2), at=(x, T.TIE_TOP + 0.004, z), mat='IronBlack', bevel=0, name='frog_plate')
    for x in (-T.RX, T.RX):
        T.rail(L, [(x, -1.0), (x, 1.0)], tans=[(0.0, 1.0), (0.0, 1.0)])
    for z in (-T.RX, T.RX):
        T.rail(L, [(-1.0, z), (1.0, z)], tans=[(1.0, 0.0), (1.0, 0.0)])
