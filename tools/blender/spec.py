# BEDROCK VAULT — model part spec (mirror of docs/MODELS.md), shared by build.py, fix_pivot.py and checks.
#
# All numbers are in glTF / Three.js space: meters, +Y up, FRONT = +Z.
#   box   = expected bounding box (min, max) — the viewer draws it, check_glbs.mjs compares against it
#   pivot = where the origin sits (fix_pivot.py uses it to re-origin third-party models)
#     floor   : x/z center of the bbox, y = bbox min           (stands on the floor)
#     top     : x/z center, y = bbox max                        (hangs from its hook)
#     back    : x/y center, z = bbox min                        (tool heads: back face at the shaft)
#     hinge   : x center, y = bbox min, z = bbox min            (chest lid: back-bottom edge)
#     grip    : x/z center, y = bbox min                        (pickaxe: bottom of the handle)
#     center  : bbox center                                     (laser turret pivot, approximate)
#   slack = extra tolerance per axis for deliberate overhangs (e.g. the lid's hasp hangs over the base)

SPEC = {
    'pickaxe':         dict(pivot='grip',  box=((-0.06, 0.0, -0.31), (0.06, 0.90, 0.31))),
    'chest_base':      dict(pivot='floor', box=((-0.65, 0.0, -0.45), (0.65, 0.75, 0.45))),
    'chest_lid':       dict(pivot='hinge', box=((-0.65, 0.0, 0.0), (0.65, 0.35, 0.90)), slack={'y': 0.13}),
    'forge':           dict(pivot='floor', box=((-1.30, 0.0, -0.80), (1.30, 2.80, 0.80))),
    'shop_counter':    dict(pivot='floor', box=((-1.40, 0.0, -0.65), (1.40, 2.60, 0.65))),
    'pad':             dict(pivot='floor', box=((-1.15, 0.0, -1.15), (1.15, 0.12, 1.15))),
    'piston_base':     dict(pivot='floor', box=((-0.60, 0.0, -0.65), (0.60, 1.60, 0.65))),
    'piston_head':     dict(pivot='back',  box=((-0.25, -0.25, 0.0), (0.25, 0.25, 0.45))),
    'drill_base':      dict(pivot='floor', box=((-0.60, 0.0, -0.65), (0.60, 1.50, 0.65))),
    'drill_bit':       dict(pivot='back',  box=((-0.28, -0.28, 0.0), (0.28, 0.28, 0.90))),
    'laser_base':      dict(pivot='floor', box=((-0.50, 0.0, -0.50), (0.50, 1.00, 0.50))),
    'laser_head':      dict(pivot='center', box=((-0.30, -0.25, -0.36), (0.30, 0.25, 0.90))),
    'lantern':         dict(pivot='top',   box=((-0.125, -0.45, -0.125), (0.125, 0.0, 0.125))),
    'crate':           dict(pivot='floor', box=((-0.45, 0.0, -0.45), (0.45, 0.90, 0.45))),
    'barrel':          dict(pivot='floor', box=((-0.30, 0.0, -0.30), (0.30, 0.90, 0.30))),
    'support_beam':    dict(pivot='floor', box=((-1.60, 0.0, -0.175), (1.60, 3.60, 0.175))),
    'minecart':        dict(pivot='floor', box=((-0.50, 0.0, -0.70), (0.50, 0.90, 0.70))),
    'crystal_cluster': dict(pivot='floor', box=((-0.40, 0.0, -0.40), (0.40, 1.00, 0.40))),
    'fuser_base':      dict(pivot='floor', box=((-1.10, 0.0, -1.10), (1.10, 2.60, 1.10))),
    'fuser_ring':      dict(pivot='center', box=((-0.54, -0.45, -0.54), (0.54, 0.45, 0.54))),
}

ORDER = list(SPEC.keys())
TRI_BUDGET = 5000
