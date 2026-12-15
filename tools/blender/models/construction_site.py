# construction_site — where a station will stand (src/world/buildBoard.js): a roped-off square of stakes, a chalk
# outline, lumber and iron waiting in piles, a sawhorse, a crate and a blank sign board on a stake (the game paints the
# station's name on it). A child object `scaffold` (poles, cross braces and a plank deck) is shown only while Larry's crew
# is building. Origin = floor centre, ~2.8 × 2.0 × 2.8 (scaled per station in game); the sign faces +Z.
import math
import random
import buildkit as K

MATS_EXTRA = {
    'Rope':      ('#b89a6a', 0.0, 0.95, None, 0),
    'Chalk':     ('#e8dfc8', 0.0, 0.95, None, 0),
    'IronBlack': ('#2a2624', 0.6, 0.5, None, 0),
    'Steel':     ('#8f9aa6', 0.7, 0.4, None, 0),
    'FlagRed':   ('#c8443a', 0.0, 0.7, None, 0),
}
R = 1.25


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    rng = random.Random(5)
    corners = [(-R, -R), (R, -R), (R, R), (-R, R)]
    # stakes + rope between them (sagging)
    for (x, z) in corners:
        K.beam(L, (x, -0.05, z), (x, 0.62, z), 0.07, 0.07, mat='Timber', name='stake')
        L.box((0.09, 0.05, 0.09), at=(x, 0.63, z), mat='TimberDark', bevel=0.0, segs=1, name='stake_cap')
    for i in range(4):
        (x0, z0), (x1, z1) = corners[i], corners[(i + 1) % 4]
        if i == 2:   # leave the front open with a little gap for the sign
            pts = [(x0, 0.52, z0), (x0 * 0.55 + x1 * 0.45 + 0.0, 0.44, z0 * 0.55 + z1 * 0.45)]
            L.tube(pts, 0.012, mat='Rope', segs=4, name='rope')
            continue
        pts = []
        for k in range(7):
            t = k / 6
            pts.append((x0 + (x1 - x0) * t, 0.52 - math.sin(t * math.pi) * 0.1, z0 + (z1 - z0) * t))
        L.tube(pts, 0.012, mat='Rope', segs=4, name='rope')
        # little red flags on the rope
        for t in (0.33, 0.66):
            fx, fz = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t
            L.box((0.09, 0.08, 0.005), at=(fx, 0.44, fz), rot=(0, math.degrees(math.atan2(x1 - x0, z1 - z0)) + 90, 0), mat='FlagRed', bevel=0.0, segs=1, name='flag')
    # chalk outline + cross on the floor
    for i in range(4):
        (x0, z0), (x1, z1) = corners[i], corners[(i + 1) % 4]
        L.box((abs(x1 - x0) * 0.86 + 0.04 if x0 != x1 else 0.04, 0.004, abs(z1 - z0) * 0.86 + 0.04 if z0 != z1 else 0.04),
              at=((x0 + x1) / 2 * 0.86, 0.006, (z0 + z1) / 2 * 0.86), mat='Chalk', bevel=0.0, segs=1, name='chalk')
    for a in (45, -45):
        L.box((R * 2.0, 0.004, 0.04), at=(0, 0.006, 0), rot=(0, a, 0), mat='Chalk', bevel=0.0, segs=1, name='chalk_x')
    # lumber pile + iron bars + a crate + a sawhorse
    for k in range(5):
        L.box((1.1, 0.07, 0.16), at=(-0.45, 0.04 + k * 0.072, -0.55 + (k % 2) * 0.03), rot=(0, 8 + rng.uniform(-4, 4), 0), mat='Timber', bevel=0.008, segs=1, name='plank')
    for k in range(3):
        L.cyl(0.03, 0.9, at=(0.55, 0.035 + k * 0.05, -0.62 + k * 0.07), axis='x', rot=(0, -10, 0), mat='Steel', segs=6, name='bar')
    K.crate(L, 0.62, 0.35, s=0.45, yaw=0.5, mat='Timber', trim='TimberDark')
    for s in (-1, 1):
        K.beam(L, (-0.75 + s * 0.28, 0.0, 0.3 - 0.12), (-0.75 + s * 0.28, 0.5, 0.3), 0.04, 0.04, mat='TimberDark', name='horse_leg')
        K.beam(L, (-0.75 + s * 0.28, 0.0, 0.3 + 0.12), (-0.75 + s * 0.28, 0.5, 0.3), 0.04, 0.04, mat='TimberDark', name='horse_leg')
    L.box((0.75, 0.07, 0.1), at=(-0.75, 0.52, 0.3), mat='Timber', bevel=0.008, segs=1, name='horse_top')
    # sign board on a stake at the front (blank: the game paints the station name)
    K.beam(L, (0.0, -0.05, R + 0.18), (0.0, 1.2, R + 0.18), 0.07, 0.07, mat='Timber', name='sign_post')
    L.box((0.92, 0.5, 0.04), at=(0.0, 1.12, R + 0.22), mat='SignBoard', bevel=0.012, segs=1, name='sign_board')
    # the scaffold (child object: shown while building)
    for (x, z) in ((-0.95, -0.95), (0.95, -0.95), (0.95, 0.95), (-0.95, 0.95)):
        L.cyl(0.035, 2.2, at=(x, 1.1, z), axis='y', mat='Steel', segs=6, name='scaffold_pole')
    for y in (0.9, 1.8):
        for i in range(4):
            (x0, z0) = [(-0.95, -0.95), (0.95, -0.95), (0.95, 0.95), (-0.95, 0.95)][i]
            (x1, z1) = [(-0.95, -0.95), (0.95, -0.95), (0.95, 0.95), (-0.95, 0.95)][(i + 1) % 4]
            L.tube([(x0, y, z0), (x1, y, z1)], 0.022, mat='Steel', segs=5, name='scaffold_bar')
        for k in range(4):
            L.box((1.9, 0.04, 0.2), at=(0, y + 0.03, -0.6 + k * 0.4), mat='Timber', bevel=0.005, segs=1, name='scaffold_deck')
    L.tube([(-0.95, 0.1, -0.95), (0.95, 1.8, -0.95)], 0.018, mat='Steel', segs=5, name='scaffold_brace')
    L.tube([(0.95, 0.1, 0.95), (-0.95, 1.8, 0.95)], 0.018, mat='Steel', segs=5, name='scaffold_brace')
    K.finish_building(L, bake=True, bake_size=512, children={'scaffold_': ('scaffold', (0.0, 0.0, 0.0))})
