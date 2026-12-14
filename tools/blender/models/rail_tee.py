# rail_tee — one 2 m track cell: the straight along Z (rail_straight) plus a wye branch to +X: two quarter arcs
# (radius 1, like rail_curve) from the +Z and −Z edge midpoints to the +X edge midpoint, so a cart can turn either way
# into the branch. The branch rails start as switch points tucked against the main rails (no coplanar overlap). All rail ends sit exactly where rail_straight / rail_curve ends do (x = ±RX at z = ±1,
# z = ±RX at x = +1). Main-line sleepers across Z, one sleeper across X near the branch edge (0.2 m from it).
import math
import townkit as T

SEGS = 10
POINT = 0.15      # the branch rails start as switch points: 0.15 rad into the arc, tucked against the main rails


def build(L):
    T.mats(L)
    for z in (-0.8, -0.4, 0.0, 0.4, 0.8):
        T.sleeper_with_plates(L, 0.0, z, yaw=0.0, rails=(-T.RX, T.RX))
    # branch sleeper at x = 0.8 (long axis along Z): plates under the merging rail pairs (inner + outer arc)
    zi = 1 - math.sqrt((1 - T.RX) ** 2 - 0.2 ** 2)
    zo = math.sqrt((1 + T.RX) ** 2 - 0.2 ** 2) - 1
    T.sleeper_with_plates(L, 0.8, 0.0, yaw=90.0, rails=(-(zi + zo) / 2, (zi + zo) / 2))
    for x in (-T.RX, T.RX):
        T.rail(L, [(x, -1.0), (x, 1.0)], tans=[(0.0, 1.0), (0.0, 1.0)])
    for cz, a0, a1 in ((1.0, math.pi, 1.5 * math.pi), (-1.0, math.pi, 0.5 * math.pi)):
        for r in (1 - T.RX, 1 + T.RX):
            d = POINT if a1 > a0 else -POINT
            pts, tans = T.arc(1.0, cz, r, a0 + d, a1, SEGS)
            sz = 1.0 if cz > 0 else -1.0
            pts[-1] = (1.0, cz - sz * r)       # snap the branch end exactly onto the +X edge
            tans[-1] = (1.0, 0.0)
            T.rail(L, pts, tans, caps=(False, True), name='branch')
