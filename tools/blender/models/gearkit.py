# gearkit — shared parts for the expansion pickaxes + weapons (not a model itself). Authoring space = glTF:
# origin at the grip, handle along +Y, pick tip / cutting edge toward +Z, thin axis = X.
import math


def hexsec(cy, z, hw, hh):
    """Pick-arm cross-section (hexagon in the XY plane at depth z)."""
    return [(hw, cy, z), (hw * 0.55, cy + hh, z), (-hw * 0.55, cy + hh, z),
            (-hw, cy, z), (-hw * 0.55, cy - hh, z), (hw * 0.55, cy - hh, z)]


def spiral(L, y0, y1, r, turns, mat, tube_r=0.0055, segs=5, steps_per_turn=10, name='wrap'):
    pts = []
    n = int(turns * steps_per_turn)
    for i in range(n + 1):
        t = i / n
        a = t * turns * 2 * math.pi
        pts.append((r * math.cos(a), y0 + (y1 - y0) * t, r * math.sin(a)))
    return L.tube(pts, tube_r, mat=mat, segs=segs, name=name)


def pick_handle(L, top, wood='Wood', grip='Leather', wrap='Leather', ferrule='Brass', r=0.036, grip_top=0.3,
                ferrules=(0.052, 0.3, 0.70), turns=5.5, wrap_segs=5, steps=10):
    """Pickaxe haft from y=0 (grip origin = bottom) to `top`, with grip + spiral wrap + ferrules."""
    L.lathe([(0.0, 0.0), (r * 0.92, 0.0), (r * 1.25, 0.012), (r * 1.25, 0.03), (r * 0.97, 0.045), (r * 0.92, grip_top),
             (r, 0.62 * top / 0.9), (r * 1.06, 0.74 * top / 0.9), (r * 1.06, top - 0.03), (r * 0.86, top), (0.0, top)],
            mat=wood, segs=12, grain_axis=True, uv_tiles=0.5, uv_v=1.2, name='handle')
    L.cyl(r + 0.0015, grip_top - 0.05, at=(0, (grip_top + 0.05) / 2, 0), mat=grip, segs=12, uv_v=4, name='grip')
    spiral(L, 0.06, grip_top - 0.01, r + 0.0025, turns, wrap, segs=wrap_segs, steps_per_turn=steps)
    for y in ferrules:
        L.cyl(r + 0.006, 0.018, at=(0, y, 0), mat=ferrule, segs=12, bevel=0.004, bsegs=1, name='ferrule')


def loft_arm(L, fn, ts, mat, name):
    return L.loft([fn(t) for t in ts], mat=mat, angle=35, name=name)


# ------------------------------------------------------------------------------------------------- blades
def blade(L, y0, y1, w, t, tip=0.16, core='Steel', edge=None, edge_frac=0.32, taper=0.88, fuller=None,
          fuller_w=0.012, name='blade'):
    """Double-edged blade along +Y from y0 to y1, edges toward +/-Z (half-width w), thin along X (half-thickness t).
    With `edge`, the outer `edge_frac` of each side is a separate (e.g. glowing) material."""
    ys = [y0, y0 + (y1 - y0) * 0.5, y1 - tip, y1 - tip * 0.45, y1]
    ws = [w, w * (1 + taper) / 2, w * taper, w * taper * 0.5, 0.0]

    def core_sec(y, ww):
        if edge:
            c, e = ww * (1 - edge_frac), t * 0.62
            return [(e, y, c), (t, y, c * 0.5), (t, y, -c * 0.5), (e, y, -c), (-e, y, -c), (-t, y, -c * 0.5),
                    (-t, y, c * 0.5), (-e, y, c)]
        return [(0.0, y, ww), (t, y, ww * 0.45), (t, y, -ww * 0.45), (0.0, y, -ww), (-t, y, -ww * 0.45),
                (-t, y, ww * 0.45)]
    secs = [core_sec(y, ww) for y, ww in zip(ys[:-1], ws[:-1])]
    secs.append([(p[0] * 0.1, y1, p[2]) for p in core_sec(y1, ws[-2] * 0.06)])
    L.loft(secs, mat=core, angle=30, name=name)
    if edge:
        for s in (1, -1):
            es = []
            for y, ww in zip(ys, ws):
                c = ww * (1 - edge_frac)
                th = t * 0.62
                es.append([(0.0, y, s * ww), (th, y, s * c), (-th, y, s * c)])
            es[-1] = [(0.0, y1, 0.0), (0.0005, y1 - 0.002, 0.0), (-0.0005, y1 - 0.002, 0.0)]
            L.loft(es, mat=edge, angle=30, smooth=False, name=name + '_edge')
    if fuller:
        L.box((t * 2 + 0.004, (y1 - y0) * 0.62, fuller_w), at=(0, y0 + (y1 - y0) * 0.36, 0), mat=fuller, bevel=0.002,
              segs=1, name='fuller')


def grip(L, y0, y1, r, mat='Leather', wrap=None, turns=4.0, segs=10):
    L.cyl(r, y1 - y0, at=(0, (y0 + y1) / 2, 0), mat=mat, segs=segs, uv_v=4, name='grip')
    if wrap:
        spiral(L, y0 + 0.01, y1 - 0.01, r + 0.002, turns, wrap, tube_r=0.0045, segs=4, steps_per_turn=8)
