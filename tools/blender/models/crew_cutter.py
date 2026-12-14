# crew_cutter — Hiring Hall crew role "Gem Cutter": a thin, focused gem cutter with messy dark hair, a leather
# headband carrying a brass loupe flipped down over his right eye (the lens shows a big magnified pupil) and a spare
# loupe flipped up on the left, the tip of his tongue poking out in concentration, a sage shirt with rolled sleeves,
# a long canvas apron with a pocket full of little tools (tweezers, hammer, brush, file), a leather tool roll tied at
# the back, a rough glowing gem held up in his left hand and a tiny chisel in his right.
# Accent (material Crew_Accent, tinted by rarity in game): the scarf (knot + tails) + the apron hem.
# Origin = floor center, ~0.76 × 1.62 × 0.6, front +Z. Articulated (see character_common.Rig):
#   crew_cutter (root) → body  pivot (0, 0, 0)          whole figure incl. legs, apron + tool roll
#                         ├ head   pivot (0, 1.2, 0.02)   neck (look = rotation.y, nod = rotation.x); loupes move with it
#                         ├ arm_l  pivot (0.2, 1.11, 0)    shoulder (l = +X = his left), holds the gem
#                         └ arm_r  pivot (-0.2, 1.11, 0)   raise forward = negative rotation.x, holds the chisel
import math
import character_common as C
import crew_miner as K

NAME = 'crew_cutter'
TORSO = [  # (rx, y, rz, dz)
    (0.15, 0.64, 0.12, 0.0), (0.17, 0.75, 0.13, 0.01), (0.18, 0.88, 0.135, 0.015), (0.185, 1.0, 0.13, 0.012),
    (0.175, 1.09, 0.12, 0.0), (0.14, 1.16, 0.1, -0.005), (0.07, 1.21, 0.055, 0.0)]
HC = (0.0, 1.395, 0.03)
HR = (0.14, 0.168, 0.14)


def mats(L):
    K.kit_mats(L)
    C.material(L, 'SkinTan', '#c98c63', 0.0, 0.6)
    C.material(L, 'NoseTan', '#bf7a58', 0.0, 0.5)
    C.material(L, 'HairInk', '#2e2420', 0.0, 0.8)
    C.material(L, 'ShirtSage', '#7d9a7b', 0.0, 0.85)
    C.material(L, 'TrouserPlum', '#4a3e52', 0.0, 0.9)
    C.material(L, 'Apron', '#c29d6a', 0.0, 0.85)
    C.material(L, 'ApronDark', '#8a6a44', 0.0, 0.85)


def apron(L):
    C.front_panel(L, TORSO, 0.4, 1.1, 1.08, 0.52, off=0.016, nu=8, nv=5, mat='Apron', below=0.66, thick=0.01,
                  name='apron')
    C.front_panel(L, TORSO, 0.4, 0.45, 1.1, 1.1, off=0.022, nu=8, nv=1, mat='Crew_Accent', below=0.66, thick=0.008,
                  name='apron_hem')
    K.band(L, TORSO, 0.71, 0.745, off=0.02, mat='ApronDark', segs=14, name='apron_tie')
    for s in (-1, 1):   # neck strap
        L.tube([(s * 0.085, 1.09, 0.12), (s * 0.07, 1.16, 0.06), (s * 0.05, 1.2, -0.03)], 0.012, mat='ApronDark',
               segs=4, name='apron_strap')
    # big front pocket with little tools sticking out
    pz = K.body_z(TORSO, 0, 0.82, 0.03)
    L.box((0.2, 0.13, 0.02), at=(0, 0.8, pz), rot=(-6, 0, 0), mat='ApronDark', bevel=0.006, segs=1, name='pocket')
    L.box((0.004, 0.13, 0.022), at=(0, 0.8, pz + 0.002), rot=(-6, 0, 0), mat='Apron', bevel=0.0, segs=1,
          name='pocket_seam')
    L.cyl(0.006, 0.12, at=(-0.07, 0.885, pz - 0.01), axis='y', rot=(0, 0, 8), mat='Steel', segs=4, name='tweezers')
    L.cyl(0.006, 0.12, at=(-0.058, 0.885, pz - 0.01), axis='y', rot=(0, 0, 4), mat='Steel', segs=4, name='tweezers')
    L.cyl(0.011, 0.12, at=(-0.02, 0.885, pz - 0.012), axis='y', rot=(0, 0, -4), mat='WoodFlat', segs=6, name='hammer')
    L.box((0.05, 0.022, 0.022), at=(-0.022, 0.95, pz - 0.012), rot=(0, 0, -4), mat='SteelDark', bevel=0.004, segs=1,
          name='hammer_head')
    L.cyl(0.012, 0.11, at=(0.03, 0.88, pz - 0.012), axis='y', rot=(0, 0, -10), mat='WoodDarkFlat', segs=6,
          name='brush')
    L.cyl(0.018, 0.035, at=(0.036, 0.945, pz - 0.012), axis='y', r2=0.024, rot=(0, 0, -10), mat='HairInk', segs=6,
          name='bristles')
    L.box((0.016, 0.13, 0.006), at=(0.072, 0.89, pz - 0.01), rot=(0, 0, -14), mat='SteelDark', bevel=0.0, segs=1,
          name='file')


def tool_roll(L):
    """Leather tool roll tied across the back at the apron strings."""
    L.cyl(0.064, 0.3, at=(0, 0.79, -0.185), axis='x', mat='ApronDark', segs=10, name='tool_roll')
    L.lathe([(0.0, 0.0), (0.04, 0.0), (0.064, 0.006), (0.0, 0.006)], at=(0.15, 0.79, -0.185), axis='x',
            mat='BeltLeather', segs=10, name='roll_end')
    for x in (-0.08, 0.08):
        L.torus(0.067, 0.008, at=(x, 0.79, -0.185), axis='x', mat='BeltLeather', segs=10, ring=3, name='roll_strap')
    for x in (-0.03, 0.02):   # handles poking out of the open end
        L.cyl(0.008, 0.06, at=(-0.17, 0.8 + x * 0.6, -0.185 + x), axis='x', mat='WoodFlat', segs=5, name='roll_tool')


def face(L):
    C.ellipsoid(L, 1.0, at=HC, scale=HR, mat='SkinTan', segs=12, rings=9, name='skull')
    C.ellipsoid(L, 1.0, at=(0, 1.275, 0.055), scale=(0.095, 0.075, 0.09), mat='SkinTan', segs=10, rings=5,
                name='chin')
    for s in (-1, 1):
        C.ellipsoid(L, 1.0, at=(s * HR[0] * 0.97, 1.39, HC[2]), scale=(0.03, 0.05, 0.026), rot=(0, s * -20, 0),
                    mat='SkinTan', segs=6, rings=4, name='ear')
    # left eye: squinting (lid half down); right eye: behind the loupe
    ex, ey = 0.056, 1.415
    lz = K.surf_z(HC, HR, ex, ey, -0.012)
    K.eye(L, (ex, ey, lz), 0.028, pr=0.62)
    K.lid(L, (ex, ey, lz), 0.028, 'SkinTan', angle=-28, tilt=-8)
    K.brow(L, HC, HR, 0.06, 1.46, 0.055, 0.016, 'HairInk', tilt=-14, off=0.008)
    # long pointy nose
    nz = K.surf_z(HC, HR, 0, 1.39, 0.0)
    C.limb(L, (0, 1.41, nz - 0.01), (0, 1.36, nz + 0.05), 0.026, 0.02, mat='NoseTan', segs=8, steps=1, name='nose')
    L.sphere(0.022, at=(0, 1.36, nz + 0.05), mat='NoseTan', segs=8, rings=5, name='nose_tip')
    K.smile(L, HC, HR, 1.315, 0.04, 0.008, r=0.0075)
    L.sphere(0.016, at=(0.035, 1.312, K.surf_z(HC, HR, 0.035, 1.312, 0.004)), scale=(1, 0.7, 0.8), mat='Tongue', segs=6,
             rings=4, name='tongue')
    # messy hair: back cap + spiky tufts on top
    L.sphere(1.0, at=(0, 1.4, 0.015), rot=(-115, 0, 0), scale=(0.148, 0.178, 0.15), mat='HairInk', segs=12, rings=6,
             hemi=True, name='hair')
    for (x, z, ax, az, h) in ((0.0, 0.02, -20, 0, 0.12), (-0.07, -0.02, -5, 30, 0.1), (0.07, -0.01, -10, -35, 0.11),
                              (0.03, 0.09, 35, -10, 0.09), (-0.04, -0.09, -40, 15, 0.1)):
        y = 1.52 + 0.02 * (1 - abs(x) * 6)
        L.cyl(0.05, h, at=(x, y, z), axis='y', r2=0.004, rot=(ax, 0, az), mat='HairInk', segs=6, name='tuft')
    # headband + loupes
    L.torus(0.146, 0.013, at=(0, 1.462, 0.03), axis='y', rot=(8, 0, -6), mat='BeltLeather', segs=14, ring=4,
            scale_minor=(0.6, 1.6), name='headband')
    rx, ry = -ex, ey
    rz = K.surf_z(HC, HR, rx, ry, 0.0)
    with K.frame(L, (rx, ry, rz), (0, -8, 0)):
        L.cyl(0.036, 0.075, at=(0, 0, 0.035), axis='z', r2=0.04, mat='Brass', segs=10, name='loupe')
        L.torus(0.04, 0.008, at=(0, 0, 0.073), axis='z', mat='Brass', segs=10, ring=3, name='loupe_rim')
        L.cyl(0.034, 0.006, at=(0, 0, 0.072), axis='z', mat='Lens', segs=10, name='loupe_lens')
        L.sphere(0.02, at=(0.002, 0.002, 0.075), scale=(1, 1.1, 0.35), mat='EyeDark', segs=8, rings=4,
                 name='magnified_pupil')
        L.sphere(0.007, at=(0.01, 0.012, 0.079), mat='EyeShine', segs=5, rings=3, name='magnified_shine')
        L.box((0.016, 0.06, 0.012), at=(-0.022, 0.045, 0.01), rot=(0, 0, 30), mat='Brass', bevel=0.0, segs=1,
              name='loupe_arm')
    # spare loupe flipped up on the left side of the band
    with K.frame(L, (0.1, 1.5, 0.1), (-70, 20, -20)):
        L.cyl(0.026, 0.05, axis='z', r2=0.03, mat='Brass', segs=8, name='loupe2')
        L.cyl(0.026, 0.006, at=(0, 0, 0.026), axis='z', mat='Lens', segs=8, name='loupe2_lens')


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    with rig.joint('body', pivot=(0, 0, 0)):
        for s in (-1, 1):
            K.boot(L, s * 0.095, z=0.04, w=0.13, h=0.11, d=0.24, lite=True)
            C.limb(L, (s * 0.09, 0.08, 0.01), (s * 0.1, 0.68, 0.0), 0.062, 0.085, mat='TrouserPlum', segs=10, steps=1,
                   name='leg')
        C.ell_loft(L, TORSO, segs=16, mat='ShirtSage', name='torso')
        K.band(L, TORSO, 0.6, 0.7, off=0.01, mat='TrouserPlum', name='hips')
        apron(L)
        tool_roll(L)
        # scarf (accent): ring + knot + two tails over the right of the bib
        L.torus(0.082, 0.034, at=(0, 1.17, 0.0), axis='y', rot=(-8, 0, 0), mat='Crew_Accent', segs=12, ring=4,
                scale_minor=(1.0, 0.9), name='scarf')
        C.ellipsoid(L, 1.0, at=(-0.05, 1.13, 0.1), scale=(0.035, 0.035, 0.03), mat='Crew_Accent', segs=7, rings=5,
                    name='scarf_knot')
        L.box((0.048, 0.19, 0.014), at=(-0.075, 1.03, 0.142), rot=(-12, 0, -8), mat='Crew_Accent', bevel=0.006, segs=1,
              name='scarf_tail')
        L.box((0.044, 0.14, 0.014), at=(-0.03, 1.05, 0.15), rot=(-14, 0, 10), mat='Crew_Accent', bevel=0.006, segs=1,
              name='scarf_tail')
    with rig.joint('head', pivot=(0, 1.2, 0.02), parent='body'):
        face(L)
    for nm, s in (('arm_l', 1), ('arm_r', -1)):
        sh = (s * 0.2, 1.11, 0.0)
        with rig.joint(nm, pivot=sh, parent='body'):
            if s > 0:   # holding a rough gem up at chest height to inspect it
                elbow, wrist, hnd, hrot = (0.265, 0.89, 0.02), (0.235, 0.84, 0.19), (0.225, 0.85, 0.235), (-80, 0, 15)
            else:       # tiny chisel in the hanging hand
                elbow, wrist, hnd, hrot = (-0.265, 0.88, 0.0), (-0.28, 0.7, 0.07), (-0.285, 0.64, 0.09), (-15, 0, 0)
            K.arm(L, s, sh, elbow, wrist, r=(0.068, 0.062, 0.052, 0.046), sleeve='ShirtSage', fore='SkinTan',
                  cuff='ShirtSage', cuff_r=0.062)
            K.hand(L, hnd, s, 0.11, 'SkinTan', rot=hrot)
            if s > 0:
                L.ico(0.04, at=(0.215, 0.905, 0.26), scale=(0.9, 1.25, 0.9), mat='Emissive_Gem', sub=1, jitter=0.18,
                      seed=5, name='gem')
            else:
                L.cyl(0.007, 0.13, at=(-0.3, 0.6, 0.14), axis='z', rot=(30, 0, 0), mat='Steel', segs=5, name='chisel')
                L.cyl(0.014, 0.06, at=(-0.29, 0.645, 0.075), axis='z', rot=(30, 0, 0), mat='WoodFlat', segs=6,
                      name='chisel_grip')
    rig.install()
