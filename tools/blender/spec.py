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
    'pickaxe':         dict(pivot='grip',  box=((-0.06, -0.08, -0.28), (0.06, 0.91, 0.32))),
    'chest_base':      dict(pivot='floor', box=((-0.65, 0.0, -0.45), (0.65, 0.75, 0.45))),
    'chest_lid':       dict(pivot='hinge', box=((-0.65, 0.0, 0.0), (0.65, 0.35, 0.90)), slack={'y': 0.13}),
    'forge':           dict(pivot='floor', box=((-1.30, 0.0, -0.80), (1.30, 2.80, 0.80))),
    'shop_counter':    dict(pivot='floor', box=((-1.40, 0.0, -0.65), (1.40, 2.60, 0.65))),
    'pad':             dict(pivot='floor', box=((-1.15, 0.0, -1.15), (1.15, 0.12, 1.15))),
    'piston_base':     dict(pivot='floor', box=((-0.62, 0.0, -0.72), (0.68, 1.76, 0.76))),  # v2: flywheel + boiler
    'piston_head':     dict(pivot='back',  box=((-0.25, -0.25, 0.0), (0.25, 0.25, 0.45))),
    'drill_base':      dict(pivot='floor', box=((-0.60, 0.0, -0.68), (0.60, 1.62, 0.70))),
    'drill_bit':       dict(pivot='back',  box=((-0.28, -0.28, 0.0), (0.28, 0.28, 0.90))),
    'laser_base':      dict(pivot='floor', box=((-0.50, 0.0, -0.53), (0.50, 1.36, 0.50))),
    'laser_head':      dict(pivot='center', box=((-0.30, -0.17, -0.34), (0.30, 0.25, 0.90))),
    'crusher_base':    dict(pivot='floor', box=((-0.62, 0.0, -0.68), (0.64, 1.40, 0.76))),
    'crusher_head':    dict(pivot='back',  box=((-0.36, -0.27, 0.0), (0.36, 0.27, 0.52))),
    'sifter_base':     dict(pivot='floor', box=((-0.60, 0.0, -0.66), (0.60, 1.25, 0.66))),
    'sifter_head':     dict(pivot='back',  box=((-0.36, -0.22, 0.0), (0.36, 0.06, 0.30))),
    'magnet_base':     dict(pivot='floor', box=((-0.80, 0.0, -0.80), (0.85, 2.20, 1.45))),
    'blaster_base':    dict(pivot='floor', box=((-0.70, 0.0, -0.60), (0.70, 1.80, 0.85))),
    'resonator_base':  dict(pivot='floor', box=((-0.56, 0.0, -0.46), (0.56, 1.90, 0.80))),
    'grand_tumbler':   dict(pivot='floor', box=((-1.30, 0.0, -0.80), (2.10, 2.65, 1.30))),
    'ore_elevator':    dict(pivot='floor', box=((-1.05, 0.0, -1.55), (1.05, 6.80, 0.95))),
    'holiday_tree':    dict(pivot='floor', box=((-1.0, 0.0, -1.0), (1.0, 2.70, 1.0))),
    'decor_mushrooms': dict(pivot='floor', box=((-0.85, -0.25, -0.70), (0.85, 1.00, 0.75))),
    'workshop_bench':  dict(pivot='floor', box=((-1.10, 0.0, -0.55), (1.10, 2.90, 0.50))),
    'vent_fan':        dict(pivot='center', box=((-0.58, -0.58, -0.16), (0.58, 0.58, 0.18))),
    'lantern':         dict(pivot='top',   box=((-0.125, -0.45, -0.125), (0.125, 0.0, 0.125))),
    'crate':           dict(pivot='floor', box=((-0.45, 0.0, -0.45), (0.45, 0.90, 0.45))),
    'barrel':          dict(pivot='floor', box=((-0.30, 0.0, -0.30), (0.30, 0.90, 0.30))),
    'support_beam':    dict(pivot='floor', box=((-1.60, 0.0, -0.175), (1.60, 3.60, 0.175))),
    'minecart':        dict(pivot='floor', box=((-0.50, 0.0, -0.70), (0.50, 0.90, 0.70))),
    'crystal_cluster': dict(pivot='floor', box=((-0.40, 0.0, -0.40), (0.40, 1.00, 0.40))),
    'fuser_base':      dict(pivot='floor', box=((-1.10, 0.0, -1.10), (1.10, 2.60, 1.10))),
    'fuser_ring':      dict(pivot='center', box=((-0.54, -0.45, -0.54), (0.54, 0.45, 0.54))),
    # ---- expansion: gear (same grip convention as 'pickaxe': origin at the grip, handle +Y, edge/pick toward +Z)
    'pickaxe_copper':    dict(pivot='grip', box=((-0.06, -0.08, -0.28), (0.06, 0.91, 0.32))),
    'pickaxe_cobalt':    dict(pivot='grip', box=((-0.07, -0.08, -0.28), (0.07, 0.93, 0.32))),
    'pickaxe_ember':     dict(pivot='grip', box=((-0.07, -0.08, -0.29), (0.07, 0.98, 0.34))),
    'pickaxe_sunforged': dict(pivot='grip', box=((-0.08, -0.08, -0.31), (0.08, 1.0, 0.36))),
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
    # ==== round 3: Undertown ====
    # ---- characters (articulated like the NPCs: body, head, arm_l, arm_r; floor origin; front +Z)
    'cat_helmet':       dict(pivot='floor', box=((-0.09, -0.01, -0.08), (0.09, 0.07, 0.09))),
    'cat_flowers':      dict(pivot='floor', box=((-0.09, -0.01, -0.09), (0.09, 0.03, 0.09))),
    'cat_crown':        dict(pivot='floor', box=((-0.07, 0.0, -0.07), (0.07, 0.08, 0.07))),
    'npc_cat':          dict(pivot='floor', box=((-0.12, 0.0, -0.36), (0.12, 0.50, 0.36))),
    'npc_pip':          dict(pivot='floor', box=((-0.40, 0.0, -0.30), (0.40, 1.25, 0.30))),
    'crew_miner':       dict(pivot='floor', box=((-0.42, 0.0, -0.30), (0.42, 1.75, 0.30))),
    'crew_hauler':      dict(pivot='floor', box=((-0.40, 0.0, -0.30), (0.40, 1.65, 0.30))),
    'crew_cutter':      dict(pivot='floor', box=((-0.38, 0.0, -0.30), (0.38, 1.65, 0.30))),
    'crew_clerk':       dict(pivot='floor', box=((-0.40, 0.0, -0.30), (0.40, 1.60, 0.30))),
    'crew_guard':       dict(pivot='floor', box=((-0.48, 0.0, -0.32), (0.48, 1.85, 0.32))),
    'townsfolk_baker':  dict(pivot='floor', box=((-0.45, 0.0, -0.32), (0.45, 1.58, 0.36))),
    'townsfolk_lamplighter': dict(pivot='floor', box=((-0.36, 0.0, -0.27), (0.36, 2.72, 0.27))),
    'townsfolk_kid':    dict(pivot='floor', box=((-0.31, 0.0, -0.25), (0.29, 1.18, 0.26))),
    'pickaxe_charms':   dict(pivot='top', box=((-0.02, -0.068, -0.014), (0.02, 0.003, 0.014))),
    'cave_fish':        dict(pivot='center', box=((-0.12, -0.12, -0.26), (0.12, 0.2, 0.22))),
    'fishing_rod':      dict(pivot='grip', box=((-0.05, -0.44, -0.11), (0.03, 1.23, 0.04))),
    'fishing_pond':     dict(pivot='floor', box=((-2.55, -0.05, -1.85), (2.55, 1.5, 2.42))),
    'build_board':      dict(pivot='floor', box=((-1.15, -0.03, -0.34), (1.15, 2.5, 0.85))),
    'construction_site': dict(pivot='floor', box=((-1.35, -0.06, -1.35), (1.35, 2.25, 1.6))),
    # ---- rails: one 2 m grid cell each, floor origin at the CELL CENTER, track gauge 1.0 m, rail tops at y ≈ 0.12
    #   straight: runs along Z (enters at z=-1, leaves at z=+1) · curve: quarter arc from the +Z edge midpoint (0,+1)
    #   to the +X edge midpoint (+1,0), centred on the cell corner (+1,+1), radius 1 · tee: straight along Z plus a
    #   branch to +X · cross: both axes · end: straight half from z=+1 to the centre with a buffer stop at the centre
    'rail_straight':    dict(pivot='floor', box=((-0.75, 0.0, -1.00), (0.75, 0.14, 1.00))),
    'rail_curve':       dict(pivot='floor', box=((-0.25, 0.0, -0.25), (1.00, 0.14, 1.00)), slack={'x': 0.3, 'z': 0.3}),
    'rail_tee':         dict(pivot='floor', box=((-0.75, 0.0, -1.00), (1.00, 0.14, 1.00))),
    'rail_cross':       dict(pivot='floor', box=((-1.00, 0.0, -1.00), (1.00, 0.14, 1.00))),
    'rail_end':         dict(pivot='floor', box=((-0.75, 0.0, -0.45), (0.75, 0.80, 1.00))),
    'station_platform': dict(pivot='floor', box=((-1.00, 0.0, -0.60), (1.00, 2.80, 0.60))), # wooden platform + lamp + sign post
    'ore_load':         dict(pivot='floor', box=((-0.40, 0.0, -0.55), (0.40, 0.35, 0.55))), # ore heap that sits in the minecart tub (material 'Ore' is tinted)
    'cart_dock':        dict(pivot='floor', box=((-0.80, 0.0, -1.60), (0.80, 1.80, 1.60))), # gem loading dock: track stub + chute + buffer
    # ---- business props
    'capsule_machine':  dict(pivot='floor', box=((-0.60, 0.0, -0.50), (0.60, 2.20, 0.50))), # children: crank (spins about X), globe, chute
    'capsule':          dict(pivot='center', box=((-0.15, -0.15, -0.15), (0.15, 0.15, 0.15))), # children: capsule_top, capsule_bottom (split at y=0)
    'contract_board':   dict(pivot='floor', box=((-1.00, 0.0, -0.20), (1.00, 2.20, 0.20))),
    'ledger_desk':      dict(pivot='floor', box=((-0.80, 0.0, -0.45), (0.80, 1.20, 0.45))),
    'ore_bin':          dict(pivot='floor', box=((-0.70, 0.0, -0.70), (0.70, 1.00, 0.70))), # child ore_fill (the heap; scaled in Y by stock)
    'depot_scale':      dict(pivot='floor', box=((-0.60, 0.0, -0.50), (0.60, 1.60, 0.50))),
    'gem_shelf':        dict(pivot='floor', box=((-1.20, 0.0, -0.30), (1.20, 2.20, 0.30))), # 4 shelves × 5 slots for gem jars
    'gem_jar':          dict(pivot='floor', box=((-0.12, 0.0, -0.12), (0.12, 0.32, 0.12))), # glass jar; contents use Emissive_Gem (tinted)
    'lamp_post':        dict(pivot='floor', box=((-0.25, 0.0, -0.25), (0.65, 3.30, 0.25))),  # flower basket on +X
    'town_bench':       dict(pivot='floor', box=((-0.90, 0.0, -0.35), (0.90, 0.90, 0.35))),
    'town_fountain':    dict(pivot='floor', box=((-1.40, 0.0, -1.40), (1.40, 2.40, 1.40))),
    'town_sign':        dict(pivot='floor', box=((-1.75, 0.0, -0.50), (1.75, 3.30, 0.50))),
    # ---- buildings (facades with a shallow interior; door + counter at the front centre; blank sign board at the
    #   top of the front for the game's painted name; warm windows use Emissive_Window)
    'building_lift':    dict(pivot='floor', box=((-4.00, 0.0, -3.50), (4.00, 7.50, 3.50))), # headframe over the shaft; child `cage` (moves in Y)
    'building_depot':   dict(pivot='floor', box=((-4.50, 0.0, -3.50), (4.50, 6.00, 3.50))),
    'building_shed':    dict(pivot='floor', box=((-4.60, 0.0, -3.65), (4.60, 6.50, 3.70))), # open front: a cart bay
    'building_bunkhouse': dict(pivot='floor', box=((-4.50, 0.0, -3.50), (4.50, 6.00, 3.50))),
    'building_hall':    dict(pivot='floor', box=((-4.50, 0.0, -3.50), (4.50, 6.50, 3.50))),
    'building_vault':   dict(pivot='floor', box=((-5.30, 0.0, -3.75), (5.30, 7.60, 3.90))), # open front: shelves visible inside
    'building_office':  dict(pivot='floor', box=((-4.50, 0.0, -3.50), (4.50, 6.50, 3.50))),
    # ---- ore (src/rock/oreModels.js takes the geometry only and tints it; procedural fallbacks when missing)
    'ore_crystal':      dict(pivot='floor', box=((-0.70, -0.10, -0.78), (0.88, 1.00, 0.83))), # NORMALISED vein crystal: base at origin, +Y, height 1 (instanced, scaled in game)
    'ore_chunk':        dict(pivot='center', box=((-0.50, -0.45, -0.41), (0.50, 0.45, 0.41))), # debris ore lump: Rock + Emissive_Ore crystals
    'ore_cluster':      dict(pivot='center', box=((-0.51, -0.57, -0.45), (0.51, 0.57, 0.45))), # jackpot druse for epic+ splits: Rock + Emissive_Ore
}

ORDER = list(SPEC.keys())
TRI_BUDGET = 5000   # buildings may use up to 9000
STATIONS = ('workshop_bench', 'grand_tumbler', 'ore_elevator', 'holiday_tree', 'fishing_pond', 'build_board', 'construction_site')   # walk-up stations with a 512² bake
MACHINE_BASES = ('piston_base', 'drill_base', 'laser_base', 'crusher_base', 'sifter_base', 'resonator_base', 'blaster_base', 'magnet_base')   # hero assets: ~4 hidden level groups each


def tri_budget(name):
    """Triangle budget per model: buildings 9000, machine bodies 8000 (their lv2..lv5 parts are hidden until
    upgraded), everything else TRI_BUDGET."""
    if name.startswith('building_'):
        return 9000
    if name in STATIONS:
        return 6500
    return 8000 if name in MACHINE_BASES else TRI_BUDGET
