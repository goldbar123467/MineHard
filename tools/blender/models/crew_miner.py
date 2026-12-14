# crew_miner — Hiring Hall crew role "Miner": a stocky young miner with a soot-smudged face, a gap-toothed grin and a
# too-big rust-orange helmet (pushed back, brass headlamp), rolled sleeves, suspenders, patched trousers, big boots and
# a pickaxe strapped diagonally across his back (the pick head pokes up over his left shoulder = the role silhouette).
# Accent (material Crew_Accent, tinted by rarity in game): the neckerchief + the helmet band.
# Origin = floor center, ~0.84 × 1.75 × 0.6, front +Z. Articulated (see character_common.Rig):
#   crew_miner (root) → body  pivot (0, 0, 0)          whole figure incl. legs + pickaxe on the back
#                        ├ head   pivot (0, 1.19, 0.02)   neck (look = rotation.y, nod = rotation.x), helmet moves with it
#                        ├ arm_l  pivot (0.27, 1.1, 0)     shoulder (l = +X = his left)
#                        └ arm_r  pivot (-0.27, 1.1, 0)    raise forward = negative rotation.x
#
# The top half of this file is the CREW KIT shared by npc_pip.py and crew_*.py (faces, boots, straps, bands, arms):
# other scripts do `import crew_miner as K`.
import math
from contextlib import contextmanager
from mathutils import Vector, Matrix, Euler
import character_common as C


# =============================================================================================== crew kit
def kit_mats(L):
    C.common_mats(L)
    C.material(L, 'Crew_Accent', '#a9b4bf', 0.0, 0.7)      # tinted by rarity in game: keep it flat (no texture)
    C.material(L, 'EyeShine', '#ffffff', 0.0, 0.2)
    C.material(L, 'Mouth', '#4a1c1a', 0.0, 0.55)
    C.material(L, 'Teeth', '#f2ece0', 0.0, 0.35)
    C.material(L, 'Tongue', '#c45a5a', 0.0, 0.5)
    C.material(L, 'Blush', '#e88f7c', 0.0, 0.6)
    C.material(L, 'BootBrown', '#4a2f1c', 0.0, 0.6)
    C.material(L, 'Sole', '#241912', 0.0, 0.8)
    C.material(L, 'BeltLeather', '#4f301b', 0.0, 0.65)
    C.material(L, 'WoodFlat', '#8a5a33', 0.0, 0.75)
    C.material(L, 'WoodDarkFlat', '#5a3a22', 0.0, 0.8)


@contextmanager
def frame(L, at=(0, 0, 0), rot=(0, 0, 0)):
    """Parts made inside the block are authored in a local frame, then moved by (at, rot) (authoring space)."""
    before = {o.as_pointer() for o in L.all_parts()}
    yield
    M = L.TO_BLENDER @ Matrix.LocRotScale(Vector(at), Euler([r * L.D2R for r in rot], 'XYZ'), None) \
        @ L.TO_BLENDER.inverted()
    for o in L.all_parts():
        if o.as_pointer() not in before:
            o.matrix_world = M @ o.matrix_world


def surf_z(c, rad, x, y, off=0.0):
    """z on the FRONT of an ellipsoid (center c, radii rad) at (x, y), pushed out by off."""
    dx = (x - c[0]) / rad[0]
    dy = (y - c[1]) / rad[1]
    return c[2] + rad[2] * math.sqrt(max(0.0, 1 - dx * dx - dy * dy)) + off


def body_z(prof, x, y, off=0.0, back=False):
    """z on the front (or back) of an ell_loft body profile at (x, y)."""
    rx = C.interp(prof, y, 0)
    rz = C.interp(prof, y, 2)
    dz = C.interp(prof, y, 3) if len(prof[0]) > 3 else 0.0
    q = math.sqrt(max(0.0, 1 - (x / max(rx, 1e-4)) ** 2))
    return dz + (-1 if back else 1) * (rz * q + off)


def eye(L, at, r, look=(0, 0, 1), pr=0.6, white='EyeWhite', name='eye'):
    """Cozy cartoon eye: white ball, big dark pupil, a little shine dot."""
    L.sphere(r, at=at, mat=white, segs=8, rings=6, name=name)
    d = Vector(look).normalized()
    p = Vector(at) + d * (r * 0.74)
    L.sphere(r * pr, at=tuple(p), scale=(1, 1.08, 0.5), mat='EyeDark', segs=8, rings=4, name=name + '_pupil')
    L.sphere(r * pr * 0.34, at=(p.x + r * 0.2, p.y + r * 0.24, p.z + r * pr * 0.32), mat='EyeShine', segs=5, rings=3,
             name=name + '_shine')


def lid(L, at, r, mat, angle=0.0, tilt=0.0, name='lid'):
    """Upper eyelid: a skin half-shell over the eye; angle = how far it closes (deg, 0 = just the top half)."""
    L.sphere(r * 1.12, at=at, rot=(-angle, 0, tilt), mat=mat, segs=10, rings=6, hemi=True, name=name)


def eyes(L, c, rad, x, y, r, look=(0, 0, 1), pr=0.6, sink=0.45):
    for s in (-1, 1):
        ex = c[0] + s * x
        eye(L, (ex, y, surf_z(c, rad, ex, y, -r * sink)), r, look=look, pr=pr)


def brow(L, c, rad, x, y, w, h, mat, tilt=10.0, off=0.012, arch=0.0):
    """Bushy brow pair. tilt > 0 = outer ends lower (kind / happy); < 0 = determined."""
    for s in (-1, 1):
        bx = c[0] + s * x
        C.blob(L, (w, h, h * 1.1), at=(bx, y, surf_z(c, rad, bx, y, off)), rot=(-8, s * 18, -s * tilt), mat=mat,
               levels=1, name='brow')


def nose(L, at, r, mat, scale=(1.0, 0.9, 0.85)):
    L.sphere(r, at=at, scale=scale, mat=mat, segs=9, rings=6, name='nose')


def cheeks(L, c, rad, x, y, r, mat='Blush'):
    for s in (-1, 1):
        cx = c[0] + s * x
        L.sphere(r, at=(cx, y, surf_z(c, rad, cx, y, -r * 0.35)), scale=(1.0, 0.75, 0.45), rot=(0, s * 25, 0), mat=mat,
                 segs=7, rings=4, name='cheek')


def ears(L, c, rad, y, size=(0.035, 0.055, 0.03), mat='Skin', dz=0.0):
    for s in (-1, 1):
        C.ellipsoid(L, 1.0, at=(c[0] + s * rad[0] * 0.97, y, c[2] + dz), scale=size, rot=(0, s * -20, 0), mat=mat,
                    segs=7, rings=5, name='ear')


def grin(L, c, rad, y, w, depth, curve=0.02, teeth=True, gap=0.0, tongue=False, off=0.003, nu=8):
    """Open grin patch on the face: flat-ish top edge (corners curl up by `curve`), round bottom `depth` deep."""
    def fn(u, v, inset=0.0, d=depth, ww=w):
        t = -1 + 2 * u
        x = c[0] + t * ww
        top = y + curve * t * t
        bot = top - d * (1 - t * t) - 0.004
        yy = bot + (top - bot) * v
        return (x, yy, surf_z(c, rad, x, yy, off + inset))
    L.surface(lambda u, v: fn(u, v), nu, 3, mat='Mouth', name='mouth')
    if tongue:
        L.surface(lambda u, v: fn(0.25 + 0.5 * u, v * 0.35, 0.002), 4, 1, mat='Tongue', name='tongue')
    if teeth:
        if gap > 0:
            for s in (-1, 1):
                u0 = 0.5 + s * gap
                u1 = 0.5 + s * (gap + 0.17)
                L.surface(lambda u, v, a=min(u0, u1), b=max(u0, u1): fn(a + (b - a) * u, 0.62 + 0.38 * v, 0.003), 2, 1,
                          mat='Teeth', name='tooth')
        else:
            L.surface(lambda u, v: fn(0.12 + 0.76 * u, 0.6 + 0.4 * v, 0.003), 6, 1, mat='Teeth', name='teeth')


def smile(L, c, rad, y, w, curve, r=0.008, mat='Mouth', off=0.002, n=7):
    """Closed smile: a curved cord along the face, corners up by `curve`."""
    pts, radii = [], []
    for i in range(n):
        t = -1 + 2 * i / (n - 1)
        x = c[0] + t * w
        yy = y + curve * t * t
        pts.append((x, yy, surf_z(c, rad, x, yy, off)))
        radii.append(r * (1 - 0.45 * t * t))
    L.tube(pts, r, mat=mat, segs=6, radii=radii, name='smile')


def boot(L, x, z=0.04, w=0.17, h=0.14, d=0.28, mat='BootBrown', sole='Sole', cuff=False, toe=None, lite=False):
    """Chunky rounded work boot standing on y = 0 (toe toward +Z). lite = ellipsoid shell (~100 tris less)."""
    if lite:
        C.ellipsoid(L, 1.0, at=(x, h * 0.5 + 0.02, z), scale=(w * 0.55, h * 0.62, d * 0.55), mat=mat, segs=10,
                    rings=6, name='boot')
    else:
        C.blob(L, (w, h * 1.15, d), at=(x, h * 0.55 + 0.012, z), mat=mat, levels=2, taper=(0.92, 0.8), name='boot')
    C.blob(L, (w * 1.02, 0.05, d * 1.0), at=(x, 0.022, z), mat=sole, levels=1, name='sole')
    if toe:
        C.ellipsoid(L, 1.0, at=(x, h * 0.4, z + d * 0.3), scale=(w * 0.42, h * 0.32, d * 0.2), mat=toe, segs=10,
                    rings=6, name='toecap')
    if cuff:
        L.torus(w * 0.42, 0.022, at=(x, h + 0.01, z - d * 0.12), axis='y', mat=mat, segs=10, ring=3, name='boot_cuff')


def band(L, prof, y0, y1, off=0.014, mat='BeltLeather', segs=18, bulge=0.004, name='band'):
    """Elliptic band hugging an ell_loft body between y0 and y1 (belts, sashes, waistcoats...)."""
    secs = []
    for k, y in enumerate((y0, (y0 + y1) / 2, y1)):
        o = off + (bulge if k == 1 else 0.0)
        rx, rz, dz = C.interp(prof, y, 0) + o, C.interp(prof, y, 2) + o, C.interp(prof, y, 3)
        secs.append([(rx * math.sin(2 * math.pi * i / segs), y, dz + rz * math.cos(2 * math.pi * i / segs))
                     for i in range(segs)])
    return L.loft(secs, mat=mat, cap=False, name=name)   # open ends: they sit on the body


def strap(L, prof, y0, y1, angle, width=0.06, off=0.016, mat='BeltLeather', thick=0.0, nv=4, name='strap'):
    """Vertical strap following the body; angle = where it sits around the body (0 front, pi back, + toward +X)."""
    r = C.interp(prof, (y0 + y1) / 2, 0)
    ha = width / 2 / max(r, 0.05)
    return C.front_panel(L, prof, y0, y1, ha, ha, off=off, nu=2, nv=nv, mat=mat, thick=thick, center=angle, name=name)


def on_front(L, prof, x, y, off=0.0):
    return (x, y, body_z(prof, x, y, off))


def arm(L, s, sh, elbow, wrist, r=(0.09, 0.08, 0.07, 0.06), sleeve='Cloth', fore='Skin', cuff=None,
        cuff_r=None, shoulder=True, segs=10, bulge=0.0):
    """Shoulder ball + upper arm (sleeve) + forearm (fore), optional rolled cuff at the elbow."""
    if shoulder:
        L.sphere(r[0] * 1.02, at=sh, mat=sleeve, segs=8, rings=6, name='shoulder')
    C.limb(L, sh, elbow, r[0], r[1], mat=sleeve, segs=segs, steps=1, name='upper_arm')
    if cuff:
        e = Vector(elbow)
        d = (Vector(wrist) - e).normalized()
        q = e + d * 0.012
        L.torus(cuff_r or r[1] * 1.05, 0.026, at=tuple(q), axis='y', rot=_axis_rot(d), mat=cuff, segs=10, ring=3,
                name='cuff')
    C.limb(L, elbow, wrist, r[2], r[3], mat=fore, segs=segs, steps=2 if bulge else 1, bulge=bulge, name='forearm')


def _axis_rot(d):
    """Euler (deg, XYZ) turning +Y onto direction d (for rings around a limb)."""
    q = Vector((0, 1, 0)).rotation_difference(Vector(d).normalized())
    e = q.to_euler('XYZ')
    return (math.degrees(e.x), math.degrees(e.y), math.degrees(e.z))


def hand(L, at, s, size, mat, rot=(0, 0, 0), lite=False):
    """Chunky mitten hand (character_common.mitten); lite = ellipsoid palm + thumb (~120 tris less)."""
    if not lite:
        C.mitten(L, at, s, size=size, mat=mat, rot=rot)
        return
    x, y, z = at
    C.ellipsoid(L, 1.0, at=at, rot=rot, scale=(size * 0.42, size * 0.55, size * 0.33), mat=mat, segs=10, rings=6,
                name='hand')
    C.ellipsoid(L, 1.0, at=(x - s * size * 0.32, y + size * 0.05, z + size * 0.3), scale=(size * 0.2, size * 0.32, size * 0.2),
                rot=(30, 0, s * 25), mat=mat, segs=6, rings=4, name='hand_thumb')


# =============================================================================================== the miner
NAME = 'crew_miner'
TORSO = [  # (rx, y, rz, dz)
    (0.19, 0.56, 0.15, 0.0), (0.245, 0.66, 0.185, 0.015), (0.27, 0.8, 0.2, 0.03), (0.285, 0.95, 0.205, 0.03),
    (0.275, 1.06, 0.19, 0.012), (0.21, 1.14, 0.15, -0.005), (0.1, 1.2, 0.085, 0.0)]
HC = (0.0, 1.37, 0.035)          # head center
HR = (0.165, 0.17, 0.16)         # head radii


def mats(L):
    kit_mats(L)
    C.material(L, 'Skin', '#d99a74', 0.0, 0.6)
    C.material(L, 'SkinNose', '#d4846a', 0.0, 0.5)
    C.material(L, 'SootSmudge', '#5a4a44', 0.0, 0.9)
    C.material(L, 'ShirtDusty', '#5f82a0', 0.0, 0.85)
    C.material(L, 'Trousers', '#6e5238', 0.0, 0.9)
    C.material(L, 'Patch', '#a08058', 0.0, 0.9)
    C.material(L, 'HelmetRust', '#c7602e', 0.15, 0.5)
    C.material(L, 'HairBrown', '#5a3820', 0.0, 0.85)


def pick_on_back(L):
    a = Vector((-0.2, 0.62, -0.25))
    b = Vector((0.2, 1.47, -0.27))
    d = (b - a).normalized()
    L.tube([tuple(a), tuple(a.lerp(b, 0.5)), tuple(b + d * 0.03)], 0.024, mat='WoodFlat', segs=8,
           radii=[0.022, 0.025, 0.026], name='pick_handle')
    L.sphere(0.03, at=tuple(a - d * 0.01), mat='WoodDarkFlat', segs=6, rings=4, name='pick_knob')
    # head: curved steel bar across the top of the handle, points slightly down (toward the handle's foot)
    perp = Vector((d.y, -d.x, 0.0))
    pts, radii = [], []
    for i in range(7):
        t = -1 + 2 * i / 6
        p = b + perp * (t * 0.27) - d * (0.06 * t * t) + Vector((0, 0, -0.005))
        pts.append(tuple(p))
        radii.append(0.042 * (1 - 0.82 * abs(t) ** 1.4) + 0.004)
    L.tube(pts, 0.04, mat='SteelDark', segs=8, radii=radii, name='pick_head')
    L.box((0.075, 0.08, 0.07), at=tuple(b), rot=(0, 0, math.degrees(math.atan2(d.y, d.x)) - 90), mat='IronBlack',
          bevel=0.01, segs=1, name='pick_eye')
    # leather loops holding it to the suspenders
    for t in (0.28, 0.7):
        p = a.lerp(b, t)
        L.torus(0.034, 0.011, at=tuple(p), axis='y', rot=_axis_rot(d), mat='BeltLeather', segs=8, ring=3,
                name='pick_loop')


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    with rig.joint('body', pivot=(0, 0, 0)):
        for s in (-1, 1):
            boot(L, s * 0.125, z=0.04, w=0.18, h=0.15, d=0.29)
            C.limb(L, (s * 0.12, 0.14, 0.01), (s * 0.13, 0.62, 0.0), 0.088, 0.11, mat='Trousers', segs=10, steps=2,
                   bulge=0.06, name='leg')
            L.torus(0.088, 0.02, at=(s * 0.12, 0.17, 0.01), axis='y', mat='Trousers', segs=8, ring=3, name='roll')
            L.box((0.085, 0.085, 0.02), at=(s * 0.125, 0.37, 0.098), rot=(-4, 0, s * 8), mat='Patch', bevel=0.012,
                  segs=1, name='knee_patch')
        C.ell_loft(L, TORSO, segs=16, mat='ShirtDusty', name='torso')
        band(L, TORSO, 0.53, 0.68, off=0.012, mat='Trousers', bulge=0.006, name='hips')
        band(L, TORSO, 0.64, 0.7, off=0.022, mat='BeltLeather', name='belt')
        L.box((0.075, 0.06, 0.02), at=on_front(L, TORSO, 0, 0.67, 0.032), mat='Brass', bevel=0.006, segs=1,
              name='buckle')
        C.ellipsoid(L, 1.0, at=(-0.27, 0.6, 0.06), scale=(0.05, 0.07, 0.07), mat='BeltLeather', segs=8, rings=6,
                    name='pouch')
        # suspenders front + back
        for s in (-1, 1):
            strap(L, TORSO, 0.68, 1.13, s * 0.42, width=0.05, off=0.014, name='suspender')
            strap(L, TORSO, 0.68, 1.13, math.pi - s * 0.4, width=0.05, off=0.014, nv=3, name='suspender_back')
            L.sphere(0.014, at=on_front(L, TORSO, s * 0.11, 0.71, 0.03), mat='Brass', segs=6, rings=4, name='button')
        # neckerchief (accent): knot ring + triangle down the chest
        C.front_panel(L, TORSO, 0.97, 1.15, 0.03, 0.66, off=0.02, nu=6, nv=3, mat='Crew_Accent', thick=0.012,
                      name='kerchief')
        C.ellipsoid(L, 1.0, at=(0.0, 1.13, 0.17), scale=(0.035, 0.03, 0.03), mat='Crew_Accent', segs=8, rings=5,
                    name='kerchief_knot')
        pick_on_back(L)
    with rig.joint('head', pivot=(0, 1.19, 0.02), parent='body'):
        C.ellipsoid(L, 1.0, at=HC, scale=HR, mat='Skin', segs=14, rings=9, name='skull')
        C.ellipsoid(L, 1.0, at=(0, 1.29, 0.06), scale=(0.13, 0.08, 0.12), mat='Skin', segs=10, rings=6, name='jaw')
        ears(L, HC, HR, 1.36, size=(0.04, 0.058, 0.032), mat='Skin')
        eyes(L, HC, HR, 0.066, 1.39, 0.033, pr=0.62)
        brow(L, HC, HR, 0.07, 1.44, 0.065, 0.022, 'HairBrown', tilt=8)
        nose(L, (0, 1.355, surf_z(HC, HR, 0, 1.355, 0.012)), 0.042, 'SkinNose')
        cheeks(L, HC, HR, 0.105, 1.335, 0.03)
        grin(L, HC, HR, 1.305, 0.06, 0.038, curve=0.014, teeth=True, gap=0.03, tongue=True)
        # soot smudges
        for (x, y, sc) in ((0.1, 1.31, 0.026), (-0.12, 1.405, 0.018)):
            L.sphere(sc, at=(x, y, surf_z(HC, HR, x, y, -sc * 0.3)), scale=(1.3, 0.7, 0.4), rot=(0, x * 160, 20),
                     mat='SootSmudge', segs=6, rings=4, name='soot')
        # hair poking out under the helmet
        for (x, y, z, sx) in ((0.13, 1.42, -0.06, 0.06), (-0.13, 1.42, -0.06, 0.06), (-0.08, 1.475, 0.13, 0.05)):
            C.blob(L, (sx, 0.06, 0.07), at=(x, y, z), rot=(20, x * 200, 0), mat='HairBrown', levels=1, name='hair')
        # too-big helmet pushed back: dome, brim, accent band, ridge, brass headlamp
        with frame(L, (0, 1.44, -0.01), (-12, 0, 0)):
            L.lathe([(0.206, 0.0), (0.206, 0.03), (0.197, 0.1), (0.172, 0.165), (0.125, 0.212), (0.065, 0.238),
                     (0.0, 0.245)], mat='HelmetRust', segs=16, name='helmet')
            L.lathe([(0.19, -0.012), (0.25, -0.004), (0.258, 0.008), (0.2, 0.018)], mat='HelmetRust', segs=16,
                    name='brim')
            L.torus(0.203, 0.024, at=(0, 0.05, 0), axis='y', mat='Crew_Accent', segs=16, ring=3,
                    scale_minor=(0.5, 1.4), name='helmet_band')
            L.torus(0.236, 0.014, at=(0, 0.0, 0), axis='x', arc=130, rot=(25, 0, 0), mat='HelmetRust', segs=10,
                    ring=4, name='ridge')
            # headlamp: bracket + brass can + glowing lens
            L.box((0.05, 0.07, 0.03), at=(0, 0.1, 0.2), rot=(-20, 0, 0), mat='Brass', bevel=0.008, segs=1,
                  name='lamp_bracket')
            L.cyl(0.042, 0.065, at=(0, 0.11, 0.235), axis='z', mat='Brass', segs=12, name='lamp')
            L.torus(0.042, 0.009, at=(0, 0.11, 0.268), axis='z', mat='Brass', segs=10, ring=3, name='lamp_rim')
            L.cyl(0.035, 0.008, at=(0, 0.11, 0.268), axis='z', mat='Emissive_Glass', segs=10, name='lamp_lens')
    for nm, s in (('arm_l', 1), ('arm_r', -1)):
        sh = (s * 0.27, 1.1, 0.0)
        with rig.joint(nm, pivot=sh, parent='body'):
            elbow = (s * 0.345, 0.86, 0.0)
            wrist = (s * 0.37, 0.67, 0.07)
            arm(L, s, sh, elbow, wrist, r=(0.095, 0.085, 0.075, 0.064), sleeve='ShirtDusty', fore='Skin',
                cuff='ShirtDusty', cuff_r=0.08)
            hand(L, (s * 0.375, 0.61, 0.09), s, 0.13, 'Skin', rot=(-15, 0, 0))
    rig.install()

