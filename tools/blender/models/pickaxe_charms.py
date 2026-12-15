# pickaxe_charms — little trinkets that dangle from the pickaxe on a short leather cord (bought with gem points in the
# Machine Workshop; the worn one swings on a pendulum under the pick head). One joint per charm, every joint's pivot
# at the TOP of its cord (origin) so the game hangs it from the haft and swings it about that point:
#   pickaxe_charms (root) → horseshoe | bell | lantern | heart | star     (all pivots (0, 0, 0); the charm hangs −Y)
# Scale: pickaxe space (the pick is ~1 m long), so a charm is ~4–5 cm tall including ~3 cm of cord.
#   horseshoe  a lucky iron horseshoe, ends up, with brass nail heads
#   bell       Biscuit's brass bell (same as her collar's) with a red ribbon bow
#   lantern    a tiny brass lantern with a glowing amber firefly glass (Emissive_Glass)
#   heart      a faceted crystal heart in a brass cap (Emissive_Heart)
#   star       a chunky golden five-point star (Emissive_StarGold)
import math
import character_common as C

NAME = 'pickaxe_charms'
CORD = 0.03


def mats(L):
    C.common_mats(L)
    C.material(L, 'CharmCord', '#4a2c18', 0.0, 0.75)
    C.material(L, 'CharmIron', '#6f6a66', 0.75, 0.42)
    C.material(L, 'CharmBrass', '#d1a043', 0.85, 0.3)
    C.material(L, 'CharmRibbon', '#c0302e', 0.0, 0.6)
    C.material(L, 'Emissive_Glass', '#ffd9a0', 0.0, 0.2, emit='#ffb347', strength=2.4)
    C.material(L, 'Emissive_Heart', '#ff7aa0', 0.1, 0.08, emit='#ff4f86', strength=1.6)
    C.material(L, 'Emissive_StarGold', '#ffd76a', 0.6, 0.3, emit='#ffbf3a', strength=1.3)


def cord(L, length=CORD):
    """A leather thong from the origin down to −length, with a little ring at the bottom."""
    L.cyl(0.0022, length, at=(0, -length / 2, 0), axis='y', mat='CharmCord', segs=5, name='cord')
    L.torus(0.0042, 0.0012, at=(0, -length - 0.003, 0), axis='z', mat='CharmBrass', segs=8, ring=3, name='jump_ring')
    return -length - 0.007


def horseshoe(L, y):
    cy = y - 0.019
    # a U with the open end UP (keeps the luck in): torus arc round the bottom + two straight legs
    L.torus(0.0145, 0.0042, at=(0, cy, 0), axis='z', rot=(0, 0, 170), arc=200, mat='CharmIron', segs=14, ring=5,
            scale_minor=(1.0, 1.35), name='shoe')
    for s in (-1, 1):
        L.cyl(0.0042, 0.012, at=(s * 0.0145, cy + 0.006, 0), axis='y', mat='CharmIron', segs=6, name='shoe_leg')
        L.sphere(0.0048, at=(s * 0.0145, cy + 0.0125, 0), scale=(1.1, 0.7, 1.3), mat='CharmIron', segs=6, rings=4,
                 name='calk')
        for k in range(3):
            ang = math.radians(-90 + s * (25 + k * 28))
            x, yy = 0.0145 * math.cos(ang), cy + 0.0145 * math.sin(ang)
            L.cyl(0.0016, 0.0016, at=(x, yy, 0.0058), axis='z', mat='CharmBrass', segs=6, name='nail')
    # tie: a thong stretched between the two calks; the cord's ring threads it in the middle
    L.cyl(0.0012, 0.029, at=(0, cy + 0.0135, 0), axis='x', mat='CharmCord', segs=5, name='tie')
    for s in (-1, 1):
        L.tube([(s * 0.002, cy + 0.0135, 0), (s * 0.0012, y - 0.001, 0)], 0.0011, mat='CharmCord', segs=4, name='tie_v')


def bell(L, y):
    cy = y - 0.004
    L.lathe([(0.0, cy - 0.003), (0.0055, cy - 0.004), (0.0105, cy - 0.01), (0.0125, cy - 0.018), (0.0122, cy - 0.024),
             (0.009, cy - 0.028), (0.0, cy - 0.029)], mat='CharmBrass', segs=14, name='bell')
    L.torus(0.0122, 0.0013, at=(0, cy - 0.0165, 0), axis='y', mat='CharmBrass', segs=14, ring=3, name='bell_band')
    L.box((0.017, 0.0016, 0.004), at=(0, cy - 0.0255, 0.0), mat='CharmCord', bevel=0.0, segs=1, name='slit')
    L.sphere(0.0022, at=(0, cy - 0.0272, 0.0072), mat='CharmBrass', segs=6, rings=4, name='slit_end')
    # ribbon bow on top
    for s in (-1, 1):
        C.ellipsoid(L, 1.0, at=(s * 0.0068, cy + 0.0005, 0.004), scale=(0.0062, 0.0042, 0.0022), rot=(0, 0, s * 20),
                    mat='CharmRibbon', segs=8, rings=4, name='bow_loop')
        L.box((0.003, 0.009, 0.0012), at=(s * 0.0035, cy - 0.006, 0.0105), rot=(8, 0, s * 18), mat='CharmRibbon',
              bevel=0.0, segs=1, name='bow_tail')
    L.sphere(0.0026, at=(0, cy + 0.0005, 0.0045), mat='CharmRibbon', segs=6, rings=4, name='bow_knot')


def lantern(L, y):
    top = y - 0.002
    L.torus(0.0035, 0.0011, at=(0, top, 0), axis='z', mat='CharmBrass', segs=8, ring=3, name='bail')
    L.lathe([(0.0, top - 0.002), (0.004, top - 0.003), (0.0095, top - 0.008), (0.0095, top - 0.0095)],
            mat='CharmBrass', segs=8, name='cap')
    L.cyl(0.0068, 0.0165, at=(0, top - 0.0185, 0), axis='y', mat='Emissive_Glass', segs=8, name='glass')
    for i in range(4):
        a = i * math.pi / 2 + math.pi / 4
        L.cyl(0.0012, 0.0175, at=(0.0078 * math.cos(a), top - 0.0185, 0.0078 * math.sin(a)), axis='y',
              mat='CharmBrass', segs=4, name='rod')
    L.cyl(0.0092, 0.003, at=(0, top - 0.0285, 0), axis='y', mat='CharmBrass', segs=8, name='base')
    L.sphere(0.0022, at=(0, top - 0.0315, 0), scale=(1, 0.6, 1), mat='CharmBrass', segs=6, rings=3, name='finial')


def heart(L, y):
    cy = y - 0.016
    L.lathe([(0.0, y - 0.0015), (0.0045, y - 0.003), (0.0055, y - 0.006)], mat='CharmBrass', segs=8, name='cap')
    for s in (-1, 1):
        L.sphere(0.0085, at=(s * 0.0062, cy + 0.003, 0), scale=(1.0, 1.0, 0.62), mat='Emissive_Heart', segs=7, rings=5,
                 smooth=False, name='lobe')
    L.cyl(0.0135, 0.016, at=(0, cy - 0.0075, 0), axis='y', r2=0.0005, rot=(180, 0, 0), mat='Emissive_Heart', segs=6,
          name='point')


def star(L, y):
    cy = y - 0.017
    pts = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        r = 0.0145 if i % 2 == 0 else 0.0062
        pts.append((r * math.cos(a), cy + r * math.sin(a)))
    # a pillowy extruded star: front + back faces bulge to a centre point
    def face(zc, sign):
        for i in range(10):
            a, b = pts[i], pts[(i + 1) % 10]
            L.surface(lambda u, v, a=a, b=b: (
                (a[0] + (b[0] - a[0]) * u) * (1 - v), cy + ((a[1] - cy) + (b[1] - a[1]) * u) * (1 - v),
                zc * (1 - v) + sign * 0.0055 * v), 1, 1, mat='Emissive_StarGold', smooth=False, name='star_face')
    face(0.0022, 1)
    face(-0.0022, -1)
    # rim strip joining the two outlines
    for i in range(10):
        a, b = pts[i], pts[(i + 1) % 10]
        L.surface(lambda u, v, a=a, b=b: (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, -0.0022 + 0.0044 * v),
                  1, 1, mat='Emissive_StarGold', smooth=False, name='star_rim')
    L.torus(0.0028, 0.001, at=(0, y - 0.0015, 0), axis='z', mat='CharmBrass', segs=8, ring=3, name='star_ring')


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    for nm, fn in (('horseshoe', horseshoe), ('bell', bell), ('lantern', lantern), ('heart', heart), ('star', star)):
        with rig.joint(nm, pivot=(0, 0, 0)):
            y = cord(L)
            fn(L, y)
    rig.install()
