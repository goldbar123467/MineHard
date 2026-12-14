# monster_wraith — The Deep: a lost miner's shade. Glowing wailing face under a battered hard hat with a ghost
# headlamp, tattered cloak open at the front over a glowing chest, a wispy tail that curls down to the floor
# (it floats), long glowing claws, and a ghost-flame lantern hanging from its left hand.
# Origin = floor center (the tail tip touches y 0), 0.9 × 1.9 × 0.7, front +Z. Articulated (character_common.Rig):
#   wraith (root) → body  pivot (0, 1.1, 0)     chest (sway = rotation.z, the tail swings opposite)
#                     ├ head   pivot (0, 1.47, 0.02)   neck
#                     ├ arm_l  pivot (0.21, 1.38, 0)   shoulder (l = +X = its left, holds the lantern)
#                     └ arm_r  pivot (-0.21, 1.38, 0)  raise forward = negative rotation.x
# Glow = Emissive_Wraith, eyes = Emissive_Eyes.
import math
import bmesh
import character_common as C

NAME = 'monster_wraith'
GLOW = 'Emissive_Wraith'


def mats(L):
    C.material(L, 'WraithCloth', '#2d3549', 0.0, 0.92, tex=('#131824', '#45516c', 51))
    C.material(L, 'HatYellow', '#b89a3a', 0.2, 0.6, tex=('#6e5a22', '#d8b850', 52))


def cloak(L):
    """Open-front cloak: a flared shell from the shoulders down, ragged hem, solidified."""
    gap = 0.42          # radians of the open front (each side)
    nu, nv = 18, 4

    def fn(u, v):
        a = gap + u * (2 * math.pi - 2 * gap)          # 0 = front (+Z)
        y = 1.46 - v * 0.74
        r = 0.16 + 0.2 * v ** 0.8
        if v >= 0.999:                                   # ragged hem
            k = int(round(u * nu))
            y += (0.1 if k % 2 else -0.02) + 0.04 * math.sin(k * 2.3)
            r += 0.03 if k % 2 == 0 else 0.0
        sz = 0.85                                        # a bit flatter front-to-back
        return (r * math.sin(a), y, r * math.cos(a) * sz - 0.02)

    bm = bmesh.new()
    cols = nu + 1
    grid = [[bm.verts.new(fn(i / nu, j / nv)) for i in range(cols)] for j in range(nv + 1)]
    for j in range(nv):
        for i in range(nu):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.018)
    L.uv_box(bm, 2.0)
    L.make_part(bm, 'WraithCloth', recalc=False, name='cloak')


def claws(L, wrist, dirs, s):
    for d in dirs:
        tip = (wrist[0] + d[0], wrist[1] + d[1], wrist[2] + d[2])
        mid = (wrist[0] + d[0] * 0.55 + s * 0.01, wrist[1] + d[1] * 0.5, wrist[2] + d[2] * 0.55 + 0.02)
        L.tube([wrist, mid, tip], 0.02, mat=GLOW, segs=5, radii=[0.022, 0.016, 0.003], name='claw')


def lantern(L, at):
    x, y, z = at       # hook point (in the hand)
    pts = [(x + math.cos(math.pi * k / 8) * 0.06, y - 0.07 + math.sin(math.pi * k / 8) * 0.06, z) for k in range(9)]
    L.tube(pts, 0.006, mat='IronBlack', segs=4, name='bail')
    L.lathe([(0.075, y - 0.1), (0.07, y - 0.085), (0.03, y - 0.05), (0.0, y - 0.045)], at=(x, 0, z), mat='Brass',
            segs=10, name='lantern_cap')
    L.lathe([(0.0, y - 0.25), (0.05, y - 0.25), (0.062, y - 0.2), (0.06, y - 0.15), (0.05, y - 0.105), (0.0, y - 0.105)],
            at=(x, 0, z), mat=GLOW, segs=10, name='lantern_glass')
    for k in range(4):
        a = (k + 0.5) / 4 * 2 * math.pi
        L.box((0.01, 0.15, 0.01), at=(x + math.cos(a) * 0.064, y - 0.18, z + math.sin(a) * 0.064), mat='IronBlack',
              bevel=0, name='lantern_bar')
    L.lathe([(0.0, y - 0.28), (0.07, y - 0.28), (0.075, y - 0.26), (0.06, y - 0.245), (0.0, y - 0.245)], at=(x, 0, z),
            mat='Brass', segs=10, name='lantern_base')


def arm(L, s):
    sh = (s * 0.21, 1.38, 0.0)
    if s > 0:   # left: hangs down holding the lantern
        elbow, wrist = (s * 0.3, 1.14, 0.06), (s * 0.35, 0.9, 0.12)
    else:       # right: reaching forward, claws out
        elbow, wrist = (s * 0.3, 1.16, 0.08), (s * 0.36, 1.0, 0.21)
    L.sphere(0.075, at=sh, mat='WraithCloth', segs=10, rings=6, name='shoulder')
    C.limb(L, sh, elbow, 0.06, 0.055, mat='WraithCloth', segs=8, steps=1, name='upper_sleeve')
    # bell sleeve, flared and ragged-looking
    L.sphere(0.058, at=elbow, mat='WraithCloth', segs=8, rings=5, name='elbow')
    L.lathe([(0.05, 0.0), (0.065, 0.12), (0.1, 0.24), (0.085, 0.26)], at=elbow,
            rot=_aim_rot(elbow, wrist), mat='WraithCloth', segs=8, name='sleeve')
    # glowing hand + claws
    hand = (wrist[0] + (wrist[0] - elbow[0]) * 0.25, wrist[1] + (wrist[1] - elbow[1]) * 0.25,
            wrist[2] + (wrist[2] - elbow[2]) * 0.25)
    L.sphere(0.045, at=hand, scale=(0.9, 1.1, 0.8), mat=GLOW, segs=8, rings=6, name='hand')
    if s > 0:
        claws(L, hand, [(0.04, -0.06, 0.06), (0.0, -0.08, 0.07), (-0.04, -0.06, 0.06), (-0.05, 0.0, 0.05)], s)
        lantern(L, (hand[0], hand[1] - 0.02, hand[2] + 0.03))
    else:
        claws(L, hand, [(0.02, -0.03, 0.12), (-0.01, -0.06, 0.12), (-0.04, -0.07, 0.09), (0.05, -0.05, 0.06)], s)


def _hat(x, y, z, base=(0, 1.69, 0.02), rot=(-6, 0, 5)):
    """Point on the tilted hard hat (offset from the hat's base center, rotated with the hat)."""
    from mathutils import Vector, Euler
    p = Vector(base) + Euler([math.radians(a) for a in rot], 'XYZ').to_matrix() @ Vector((x, y, z))
    return tuple(p)


def _aim_rot(a, b):
    """Euler (deg, XYZ) that turns +Y toward the direction a → b (sleeve opens toward the hand)."""
    from mathutils import Vector
    d = (Vector(b) - Vector(a)).normalized()
    q = Vector((0, 1, 0)).rotation_difference(d)
    e = q.to_euler('XYZ')
    return tuple(math.degrees(x) for x in e)


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    with rig.joint('body', pivot=(0, 1.1, 0)):
        # glowing chest under the open cloak
        C.ellipsoid(L, 1.0, at=(0, 1.2, 0.0), scale=(0.15, 0.24, 0.12), mat=GLOW, segs=12, rings=8, name='chest')
        # ribs: dark bars across the glow
        for k in range(3):
            R = 0.155 - k * 0.012
            pts = [(R * math.sin(a), 1.32 - k * 0.075 - 0.03 * math.cos(a), R * math.cos(a) * 0.82)
                   for a in [math.radians(-75 + 150 * i / 8) for i in range(9)]]
            L.tube(pts, 0.013, mat='Soot', segs=4, name='rib')
        cloak(L)
        # cowl around the neck
        L.torus(0.15, 0.05, at=(0, 1.44, -0.01), axis='y', rot=(8, 0, 0), mat='WraithCloth', segs=14, ring=6,
                scale_minor=(1.0, 0.8), name='cowl')
        # wispy tail curling down to the floor
        tail = [(0, 1.02, 0.0), (0.03, 0.86, -0.02), (0.0, 0.68, -0.06), (-0.07, 0.5, -0.1), (-0.06, 0.33, -0.17),
                (0.03, 0.18, -0.23), (0.11, 0.07, -0.22), (0.14, 0.015, -0.13), (0.1, 0.03, -0.06)]
        L.tube(tail, 0.1, mat=GLOW, segs=12, radii=[0.17, 0.2, 0.19, 0.15, 0.11, 0.075, 0.048, 0.028, 0.008],
               name='tail')
        # wisps spiralling off the tail
        for k, (a0, y0, r0) in enumerate(((0.9, 0.78, 0.3), (2.9, 0.66, 0.27), (4.6, 0.52, 0.22))):
            pts, rad = [], []
            for i in range(7):
                t = i / 6
                a = a0 + t * 2.2
                rr = r0 * (1 - 0.35 * t)
                pts.append((rr * math.sin(a) - 0.02 * t, y0 - t * 0.3, rr * math.cos(a) * 0.8 - 0.06 - 0.08 * t))
                rad.append(0.045 * (1 - t) + 0.004)
            L.tube(pts, 0.03, mat=GLOW, segs=6, radii=rad, name='wisp')
        # frayed rope belt
        L.torus(0.165, 0.014, at=(0, 1.03, -0.01), axis='y', mat='Rope', segs=14, ring=4, name='belt')
    with rig.joint('head', pivot=(0, 1.47, 0.02), parent='body'):
        # glowing wailing face
        C.ellipsoid(L, 1.0, at=(0, 1.6, 0.04), scale=(0.13, 0.16, 0.12), mat=GLOW, segs=12, rings=8, name='face')
        for s in (-1, 1):
            C.ellipsoid(L, 1.0, at=(s * 0.05, 1.62, 0.135), scale=(0.038, 0.048, 0.025), rot=(0, 0, s * 15),
                        mat='Soot', segs=8, rings=5, name='socket')
            L.sphere(0.017, at=(s * 0.05, 1.615, 0.152), mat='Emissive_Eyes', segs=8, rings=5, name='eye')
        C.ellipsoid(L, 1.0, at=(0, 1.52, 0.13), scale=(0.035, 0.055, 0.025), mat='Soot', segs=8, rings=5, name='mouth')
        # battered miner's hard hat + ghost headlamp
        hr = (-6, 0, 5)     # knocked askew
        L.lathe([(0.0, 0.16), (0.07, 0.155), (0.12, 0.12), (0.145, 0.06), (0.15, 0.01), (0.15, 0.0), (0.0, 0.0)],
                at=_hat(0, 0, 0), rot=hr, mat='HatYellow', segs=14, name='hat')
        L.cyl(0.19, 0.018, at=_hat(0, 0.0, 0.01), axis='y', rot=hr, mat='HatYellow', segs=16, name='brim')
        L.box((0.02, 0.012, 0.17), at=_hat(0, 0.158, 0.01), rot=hr, mat='HatYellow', bevel=0.004, segs=1, name='ridge')
        L.cyl(0.042, 0.05, at=_hat(0, 0.07, 0.145), axis='z', rot=hr, mat='Brass', segs=10, name='lamp')
        L.cyl(0.034, 0.012, at=_hat(0, 0.072, 0.173), axis='z', rot=hr, mat=GLOW, segs=10, name='lamp_lens')
        # trailing wisps of hair at the back
        for s in (-1, 1):
            L.tube([(s * 0.08, 1.64, -0.06), (s * 0.12, 1.58, -0.14), (s * 0.1, 1.5, -0.22), (s * 0.05, 1.46, -0.28)],
                   0.02, mat=GLOW, segs=5, radii=[0.03, 0.022, 0.012, 0.003], name='hair')
    for nm, s in (('arm_l', 1), ('arm_r', -1)):
        with rig.joint(nm, pivot=(s * 0.21, 1.38, 0.0), parent='body'):
            arm(L, s)
    rig.install()
