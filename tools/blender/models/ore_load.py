# ore_load — origin = the heap's floor centre (base of the load). A heap of faceted ore chunks that fills the
# existing minecart.glb tub: put it at (0, 0.52, 0) in the cart's space — the base and skirt follow the tub's inner
# walls from there (tub inner half-size at y 0.52 ≈ 0.40 × 0.56, widening 0.16 / 0.26 per metre up), the heap rises
# over the rim to ~0.40 (cart y ≈ 0.92, covering the cart's own baked ore). One material, `Ore` (pale; the game
# tints it per ore), flat shaded so the facets read.
import random
import townkit as T

EDGE, PEAK = 0.24, 0.34     # heap height at the tub walls / in the middle (local y)
M = 0.012                   # clearance from the tub walls


def hx(y):
    return 0.401 + 0.1637 * y - M


def hz(y):
    return 0.560 + 0.2573 * y - M


def build(L):
    T.mats(L)
    HX, HZ = hx(EDGE), hz(EDGE)
    T.heap_surface(L, HX, HZ, 0.0, PEAK, EDGE, nx=8, nz=10, seed=5, taper=(HX - hx(0), HZ - hz(0)), rough=0.025,
                   name='heap')
    rng = random.Random(11)
    placed = []
    tries = 0
    while len(placed) < 24 and tries < 2000:
        tries += 1
        r = rng.uniform(0.075, 0.12) if len(placed) < 12 else rng.uniform(0.05, 0.075)
        u = rng.uniform(-0.88, 0.88)
        v = rng.uniform(-0.9, 0.9)
        x, z = u * HX, v * HZ
        if any((x - px) ** 2 + (z - pz) ** 2 < ((r + pr) * 0.62) ** 2 for px, pz, pr in placed):
            continue
        if abs(x) + r * 0.7 > HX or abs(z) + r * 0.7 > HZ:
            continue
        y = T.heap_height(u, v, PEAK, EDGE)
        cy = min(0.385 - r * 0.7 * 1.25, y + r * 0.05)
        placed.append((x, z, r))
        T.chunk(L, (x, cy, z), r, seed=100 + len(placed), mat='Ore', squash=0.7, name='chunk')
    print('ore_load chunks', len(placed))
