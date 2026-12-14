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
    # ---- expansion: gear (same grip convention as 'pickaxe': origin at the grip, handle +Y, edge/pick toward +Z)
    'pickaxe_copper':    dict(pivot='grip', box=((-0.06, 0.0, -0.31), (0.06, 0.90, 0.31))),
    'pickaxe_cobalt':    dict(pivot='grip', box=((-0.06, 0.0, -0.33), (0.06, 0.92, 0.33))),
    'pickaxe_ember':     dict(pivot='grip', box=((-0.07, 0.0, -0.34), (0.07, 0.94, 0.34))),
    'pickaxe_sunforged': dict(pivot='grip', box=((-0.08, 0.0, -0.36), (0.08, 0.96, 0.36))),
    # swords: the edges face ±Z (like the axes), so the blade width and crossguard run along Z
    'weapon_rusty_shortsword':     dict(pivot='grip', box=((-0.03, -0.12, -0.09), (0.03, 0.85, 0.09)), slack={'x': 0.04}),
    'weapon_miner_hatchet':        dict(pivot='grip', box=((-0.03, -0.08, -0.08), (0.03, 0.70, 0.22))),
    'weapon_cobalt_blade':         dict(pivot='grip', box=((-0.03, -0.14, -0.10), (0.03, 0.95, 0.10)), slack={'x': 0.04}),
    'weapon_ember_axe':            dict(pivot='grip', box=((-0.04, -0.10, -0.12), (0.04, 0.95, 0.32))),
    'weapon_void_hammer':          dict(pivot='grip', box=((-0.14, -0.10, -0.16), (0.14, 0.95, 0.16))),
    'weapon_sunforged_greatsword': dict(pivot='grip', box=((-0.04, -0.25, -0.16), (0.04, 1.35, 0.16)), slack={'x': 0.05}),
    # ---- gems (tinted in game: glowing faces use Emissive_Gem)
    'gem_raw':          dict(pivot='center', box=((-0.07, -0.06, -0.07), (0.07, 0.06, 0.07))),
    'gem_cut_round':    dict(pivot='center', box=((-0.05, -0.04, -0.05), (0.05, 0.04, 0.05))),
    'gem_cut_oval':     dict(pivot='center', box=((-0.04, -0.04, -0.06), (0.04, 0.04, 0.06))),
    'gem_cut_pear':     dict(pivot='center', box=((-0.04, -0.04, -0.065), (0.04, 0.04, 0.065))),
    'gem_cut_emerald':  dict(pivot='center', box=((-0.045, -0.035, -0.06), (0.045, 0.035, 0.06))),
    'gem_cut_marquise': dict(pivot='center', box=((-0.035, -0.035, -0.07), (0.035, 0.035, 0.07))),
    # ---- characters: separate child objects with exact names, each origin at its joint (the game animates them)
    'monster_crawler':  dict(pivot='floor', box=((-0.45, 0.0, -0.55), (0.45, 0.60, 0.55))),
    'monster_brute':    dict(pivot='floor', box=((-0.70, 0.0, -0.50), (0.70, 2.30, 0.50))),
    'monster_wraith':   dict(pivot='floor', box=((-0.45, 0.0, -0.35), (0.45, 1.90, 0.35))),
    'npc_jeweler':      dict(pivot='floor', box=((-0.40, 0.0, -0.30), (0.40, 1.60, 0.30))),
    'npc_collector':    dict(pivot='floor', box=((-0.40, 0.0, -0.30), (0.40, 1.75, 0.30))),
    'npc_trader':       dict(pivot='floor', box=((-0.40, 0.0, -0.30), (0.40, 1.45, 0.30))),
    # ---- rooms + props
    'tunnel_arch':      dict(pivot='floor', box=((-1.70, 0.0, -0.80), (1.70, 3.80, 0.80))),
    'arena_pillar':     dict(pivot='floor', box=((-0.60, 0.0, -0.60), (0.60, 4.00, 0.60))),
    'arena_barricade':  dict(pivot='floor', box=((-1.20, 0.0, -0.25), (1.20, 1.20, 0.25))),
    'spawn_hole':       dict(pivot='floor', box=((-0.80, -0.05, -0.80), (0.80, 0.25, 0.80))),
    'brazier':          dict(pivot='floor', box=((-0.30, 0.0, -0.30), (0.30, 1.40, 0.30))),
    'gem_polisher':     dict(pivot='floor', box=((-0.70, 0.0, -0.50), (0.70, 1.60, 0.50))),
    'gem_workbench':    dict(pivot='floor', box=((-1.00, 0.0, -0.45), (1.00, 1.00, 0.45))),
    'gem_crate':        dict(pivot='floor', box=((-0.35, 0.0, -0.35), (0.35, 0.75, 0.35))),
    'market_stall':     dict(pivot='floor', box=((-1.30, 0.0, -0.70), (1.30, 2.80, 0.70))),
    'gem_display':      dict(pivot='floor', box=((-0.60, 0.0, -0.30), (0.60, 1.10, 0.30))),
}

ORDER = list(SPEC.keys())
TRI_BUDGET = 5000
