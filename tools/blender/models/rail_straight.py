# rail_straight — one 2 m track cell along Z, origin = cell centre on the floor. Rails at x = ±T.RX (0.4: see
# townkit GAUGE), five timber sleepers (z = 0, ±0.4, ±0.8: 0.4 m apart across every cell edge), iron tie plates + spike
# heads, rails with a bright steel head (rail top y = 0.122). The rail ends are cut exactly at z = ±1 so every tile
# (curve, tee, cross, end) joins seamlessly. Kept tiny (the game merges hundreds of these).
import random
import townkit as T


def build(L):
    T.mats(L)
    rng = random.Random(3)
    for z in (-0.8, -0.4, 0.0, 0.4, 0.8):
        T.sleeper_with_plates(L, rng.uniform(-0.02, 0.02), z, yaw=rng.uniform(-1.5, 1.5), rails=(-T.RX, T.RX))
    for x in (-T.RX, T.RX):
        T.rail(L, [(x, -1.0), (x, 1.0)], tans=[(0.0, 1.0), (0.0, 1.0)])
