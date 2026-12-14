# tunnel_arch — origin = floor center, 3.4 x 3.8 x 1.6, the opening faces +Z (2.0 wide x 2.85 high).
# Heavy timber set (posts, cap beam, knee braces, black-iron strapping) in front of dressed stone piers with
# quoins and a stone header; a second timber set + plank lagging inside, a dark throat at the back, rails running
# in, two hanging lanterns (Emissive_Glass) and a blank sign board on top (face ≈ 2.0 x 0.46 centred at
# y 3.5, z 0.75) for the game's label.
import math
import random

OW = 1.0      # half opening width (inner faces of the posts)
OH = 2.85     # opening height (underside of the cap beam)


def lantern(L, x, y, z):
    L.cyl(0.006, 0.12, at=(x, y + 0.06, z), axis='y', mat='IronBlack', segs=4, name='chain')
    L.lathe([(0.0, 0.05), (0.07, 0.02), (0.075, 0.0)], at=(x, y - 0.02, z), mat='IronBlack', segs=8, name='lamp_cap')
    L.cyl(0.055, 0.17, at=(x, y - 0.11, z), axis='y', mat='Emissive_Glass', segs=8, name='lamp_glass')
    for k in range(4):
        a = k / 4 * 2 * math.pi + math.pi / 4
        L.box((0.012, 0.18, 0.012), at=(x + math.cos(a) * 0.058, y - 0.11, z + math.sin(a) * 0.058), mat='IronBlack',
              bevel=0, name='lamp_bar')
    L.cyl(0.065, 0.025, at=(x, y - 0.205, z), axis='y', mat='IronBlack', segs=8, name='lamp_base')


def build(L):
    rng = random.Random(4)
    # ---- stone piers + header (behind the timber, z -0.8 .. 0.45)
    PZ0, PZ1 = -0.8, 0.45
    pd, pz = PZ1 - PZ0, (PZ0 + PZ1) / 2
    for s in (-1, 1):
        L.box((0.6, 3.2, pd), at=(s * 1.4, 1.6, pz), mat='Stone', bevel=0.03, segs=1, uv=1.1, name='pier')
        # quoins on the outer front corner
        for i in range(6):
            w = 0.5 if i % 2 == 0 else 0.34
            L.box((w, 0.44, 0.1), at=(s * (1.7 - w / 2 + 0.01), 0.27 + i * 0.5, PZ1 + 0.03), mat='Rock', bevel=0.03,
                  segs=1, uv=1.4, name='quoin')
        # plinth stone
        L.box((0.66, 0.3, pd + 0.06), at=(s * 1.38, 0.15, pz + 0.02), mat='Rock', bevel=0.03, segs=1, uv=1.4, name='footing')
    L.box((3.4, 0.55, pd), at=(0, 3.2 + 0.0, pz), mat='Stone', bevel=0.03, segs=1, uv=1.1, name='header')
    L.box((3.44, 0.1, pd + 0.06), at=(0, 3.5, pz + 0.02), mat='Rock', bevel=0.02, segs=1, uv=1.4, name='cornice')
    # dark throat: side walls of the passage + back
    for s in (-1, 1):
        L.box((0.04, OH + 0.1, 1.4), at=(s * (OW + 0.1), (OH + 0.1) / 2, -0.1), mat='Rock', bevel=0, uv=1.2, name='wall')
    L.box((2.3, OH + 0.1, 0.04), at=(0, (OH + 0.1) / 2, -0.76), mat='Soot', bevel=0, name='throat')
    # ---- timber sets
    for z, post, beam, mat in ((0.6, 0.28, 0.32, 'WoodDark'), (-0.55, 0.22, 0.26, 'WoodDark')):
        for s in (-1, 1):
            L.box((post, OH, post), at=(s * (OW + post / 2), OH / 2, z), mat=mat, bevel=0.02, segs=1, uv=1.2, grain=1,
                  name='post')
        L.box((2 * OW + 2 * post + 0.24, beam, beam + 0.02), at=(0, OH + beam / 2, z), mat=mat, bevel=0.02, segs=1, uv=1.2,
              grain=0, name='cap')
    # knee braces (front set)
    for s in (-1, 1):
        L.box((0.16, 0.62, 0.16), at=(s * (OW - 0.2), OH - 0.2, 0.6), rot=(0, 0, s * 45), mat='WoodDark', bevel=0.015,
              segs=1, uv=1.2, grain=1, name='brace')
    # iron strapping + bolts at the front joints
    FZ = 0.6 + 0.15
    for s in (-1, 1):
        L.box((0.3, 0.07, 0.02), at=(s * (OW + 0.1), OH + 0.06, FZ), mat='IronBlack', bevel=0.006, segs=1, name='strap')
        L.box((0.07, 0.36, 0.02), at=(s * (OW + 0.14), OH - 0.12, FZ), mat='IronBlack', bevel=0.006, segs=1, name='strap')
        for y in (OH - 0.25, OH - 0.05, OH + 0.06):
            L.rivet((s * (OW + 0.14), y, FZ + 0.01), 'z', r=0.022, mat='Iron')
        for y in (0.5, 1.6):
            L.box((0.32, 0.06, 0.02), at=(s * (OW + 0.14), y, FZ), mat='IronBlack', bevel=0.006, segs=1, name='band')
            L.rivet((s * (OW + 0.14), y, FZ + 0.01), 'z', r=0.02, mat='Iron')
    # lagging boards across the roof of the passage
    for k in range(7):
        x = -OW + 0.15 + k * (2 * OW - 0.3) / 6
        L.box((0.24, 0.05, 1.1), at=(x, OH + 0.03, 0.02), rot=(rng.uniform(-1.5, 1.5), 0, 0), mat='WoodPlankDark', bevel=0.01,
              segs=1, uv=1.5, grain=2, name='lagging')
    # rails running in
    for z in (-0.6, -0.25, 0.1, 0.45):
        L.box((1.2, 0.05, 0.14), at=(0, 0.025, z), rot=(0, rng.uniform(-4, 4), 0), mat='WoodDark', bevel=0.01, segs=1,
              grain=0, name='sleeper')
    for x in (-0.38, 0.38):
        L.box((0.05, 0.06, 1.55), at=(x, 0.08, -0.02), mat='Iron', bevel=0.008, segs=1, name='rail')
    # rubble at the pier feet
    for k in range(8):
        s = -1 if k % 2 else 1
        L.ico(rng.uniform(0.07, 0.13), at=(s * rng.uniform(1.15, 1.6), 0.04, rng.uniform(0.55, 0.75)), scale=(1, 0.6, 1),
              mat='Rock', sub=1, jitter=0.25, seed=k, flat_bottom=-0.04, name='rubble')
    # lanterns hanging from iron arms on the front posts
    for s in (-1, 1):
        x = s * (OW + 0.14)
        L.box((0.04, 0.04, 0.12), at=(x, 2.3, 0.79), mat='IronBlack', bevel=0.006, segs=1, name='arm')
        L.box((0.04, 0.12, 0.04), at=(x, 2.25, 0.75), mat='IronBlack', bevel=0.006, segs=1, name='arm_plate')
        lantern(L, x, 2.24, 0.835)
    # sign board on the cap beam
    SY, SZ = 3.5, 0.68
    L.box((2.1, 0.52, 0.07), at=(0, SY, SZ), mat='WoodPlankDark', bevel=0.02, segs=2, uv=1.2, grain=0, name='sign')
    for s in (-1, 1):
        L.box((0.05, 0.56, 0.08), at=(s * 1.06, SY, SZ + 0.005), mat='IronBlack', bevel=0.008, segs=1, name='sign_edge')
        L.box((0.08, 0.36, 0.08), at=(s * 0.7, 3.12 + 0.18, SZ - 0.06), mat='IronBlack', bevel=0.01, segs=1, name='sign_post')
        for y in (SY - 0.18, SY + 0.18):
            L.rivet((s * 0.98, y, SZ + 0.035), 'z', r=0.018, mat='Brass')
    for y in (SY - 0.25, SY + 0.25):
        L.box((2.14, 0.035, 0.08), at=(0, y, SZ + 0.005), mat='IronBlack', bevel=0.006, segs=1, name='sign_trim')
