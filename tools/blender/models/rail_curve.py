# rail_curve — one 2 m track cell: a quarter arc from the +Z edge midpoint (0, +1) to the +X edge midpoint (+1, 0),
# centred on the cell corner (+1, +1), centre-line radius 1 (rails at radius 1 ± T.RX). Origin = cell
# centre on the floor. The rail ends are cut exactly on the cell edges, perpendicular to the track, at the same
# offsets as rail_straight (x = ±RX at z = +1, z = ±RX at x = +1), so curves and straights join seamlessly.
# Four radial sleepers, the outer ones 0.2 m (along the centre line) from the cell edges like rail_straight's.
import math
import townkit as T

C = (1.0, 1.0)      # arc centre (cell corner)
SEGS = 16


def build(L):
    T.mats(L)
    # centre-line arc length = pi/2; sleepers at 0.2 from both ends, evenly spaced in between
    arc_len = math.pi / 2
    n = 4
    for k in range(n):
        s = 0.2 + (arc_len - 0.4) * k / (n - 1)
        a = math.pi + s
        x, z = C[0] + math.cos(a), C[1] + math.sin(a)
        T.sleeper_with_plates(L, x, z, yaw=-math.degrees(a), rails=(-T.RX, T.RX))
    for r in (1 - T.RX, 1 + T.RX):
        pts, tans = T.arc(C[0], C[1], r, math.pi, 1.5 * math.pi, SEGS)
        pts[0] = (C[0] - r, 1.0)        # snap the ends exactly onto the cell edges
        pts[-1] = (1.0, C[1] - r)
        tans[0], tans[-1] = (0.0, -1.0), (1.0, 0.0)
        T.rail(L, pts, tans)
