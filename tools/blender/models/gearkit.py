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


# ------------------------------------------------------------------------------------------------- forged pick head v2
def _rsec(w, h, n=14, p=3.2):
    """Rounded-octagon cross-section (superellipse, exponent p) as unit (cx, cy) pairs scaled by w, h."""
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n
        c, s = math.cos(a), math.sin(a)
        out.append((w * math.copysign(abs(c) ** (2 / p), c), h * math.copysign(abs(s) ** (2 / p), s)))
    return out


def forged_head(L, hy, pick=0.31, chisel=0.27, droop_p=0.085, droop_c=0.05, eye_w=0.052, eye_h=0.078,
                arm_w=0.042, arm_h=0.056, chisel_w=0.088, body='Iron', tip='Steel', tip_from=0.62, steps=9, name='head'):
    """One continuous forged pickaxe head along a crescent spine in the YZ plane: the eye boss at z=0 (y=hy), the
    pick arm tapering to a drooping point toward +Z, the chisel arm flattening into a wide blade toward -Z.
    Cross-sections are rounded octagons framed perpendicular to the spine (X = the flat sides). Two material zones
    per arm: `body` up to `tip_from` of the arm, then polished `tip`. Returns the spine function for ornaments."""
    from mathutils import Vector as V

    def spine(s):   # s in [-1, 1]: -1 chisel tip, 0 eye, +1 pick tip
        if s >= 0:
            return V((0.0, hy - droop_p * s ** 1.8, pick * s))
        return V((0.0, hy - droop_c * (-s) ** 1.6, chisel * s))

    def frame(s):
        e = 1e-3
        t = (spine(min(1, s + e)) - spine(max(-1, s - e))).normalized()
        n = V((0.0, t.z, -t.y))        # in-plane normal, pointing up at the eye
        if n.y < 0:
            n = -n
        return n

    def dims(s):
        a = abs(s)
        eye = max(0.0, 1 - a / 0.2) ** 2                  # boss blend near the eye
        if s >= 0:
            t = max(0.0, (a - 0.12) / 0.88)
            w = arm_w * (1 - t) ** 0.85 + 0.0025
            h = arm_h * (1 - t) ** 1.05 + 0.0025
        else:
            t = max(0.0, (a - 0.12) / 0.88)
            w = arm_w + (chisel_w - arm_w) * t ** 1.3
            h = arm_h * (1 - t) ** 1.25 + 0.006
        return w + (eye_w - w) * eye, h + (eye_h - h) * eye

    def section(s):
        c = spine(s)
        n = frame(s)
        w, h = dims(s)
        x = V((1.0, 0.0, 0.0))
        return [tuple(c + x * cx + n * cy) for (cx, cy) in _rsec(w, h)]

    def run(s0, s1, k):
        return [section(s0 + (s1 - s0) * i / k) for i in range(k + 1)]

    # pick arm: body then tip; chisel arm: body then edge (sections shared at the seams)
    L.loft(run(0.0, tip_from, steps), mat=body, angle=50, name=f'{name}_pick')
    L.loft(run(tip_from, 1.0, max(4, steps // 2)), mat=tip, angle=50, name=f'{name}_pick_tip')
    L.loft(run(0.0, -tip_from, steps), mat=body, angle=50, name=f'{name}_chisel')
    L.loft(run(-tip_from, -1.0, max(4, steps // 2)), mat=tip, angle=50, name=f'{name}_chisel_edge')
    return spine, frame, dims


def along(spine, frame, dims, s, side=0.0, up=0.0):
    """A point on/around the head surface at spine position s: side = fraction of the half-width along X (+-1 = the
    flank), up = fraction of the half-height along the section normal (+-1 = top / underside)."""
    from mathutils import Vector as V
    c, n = spine(s), frame(s)
    w, h = dims(s)
    return tuple(c + V((1, 0, 0)) * (w * side) + n * (h * up))


def arm_ring(L, spine, frame, dims, s, mat, grow=0.006, thick=0.012, name='arm_band'):
    """A band hugging the head at spine position s (a short loft slightly larger than the section)."""
    from mathutils import Vector as V
    secs = []
    for ds in (-thick / 0.6, thick / 0.6):
        ss = max(-0.99, min(0.99, s + ds * 0.5))
        c, n = spine(ss), frame(ss)
        w, h = dims(ss)
        secs.append([tuple(c + V((1, 0, 0)) * cx + n * cy) for (cx, cy) in _rsec(w + grow, h + grow)])
    return L.loft(secs, mat=mat, angle=50, name=name)


def haft(L, top, wood='Wood', grip='Leather', wrap='Leather', collar='Brass', knob='Brass', r=0.034, grip_top=0.3,
         turns=6.0, oval=0.82, lanyard='Leather'):
    """Pickaxe haft v2: an oval hickory handle with a gentle hourglass swell and a flared knob, a stitched leather
    grip with a spiral wrap, a brass collar under the head, a knob cap and a little leather lanyard loop."""
    import bpy
    prof = [(0.0, 0.0), (r * 1.28, 0.0), (r * 1.34, 0.014), (r * 1.18, 0.034), (r * 0.94, 0.06), (r * 0.9, grip_top),
            (r * 0.95, top * 0.55), (r * 1.06, top * 0.78), (r * 1.1, top - 0.05), (r * 0.94, top), (0.0, top)]
    h = L.lathe(prof, mat=wood, segs=14, grain_axis=True, uv_tiles=0.5, uv_v=1.2, name='handle')
    h.scale.x = oval
    g = L.cyl(r * 0.96 + 0.002, grip_top - 0.07, at=(0, (grip_top + 0.07) / 2, 0), mat=grip, segs=14, uv_v=4, name='grip')
    g.scale.x = oval
    spiral(L, 0.075, grip_top - 0.01, r * 0.96 + 0.004, turns, wrap, tube_r=0.0045, segs=5, steps_per_turn=12)
    for y in (0.072, grip_top):
        c = L.cyl(r * 0.98 + 0.006, 0.014, at=(0, y, 0), mat=wrap, segs=14, name='grip_end')
        c.scale.x = oval
    L.lathe([(0.0, -0.004), (r * 1.3, -0.004), (r * 1.36, 0.008), (r * 1.2, 0.018), (0.0, 0.018)], mat=knob, segs=14,
            name='knob_cap')
    cl = L.cyl(r * 1.1 + 0.006, 0.03, at=(0, top - 0.105, 0), mat=collar, segs=14, bevel=0.003, bsegs=1, name='collar')
    cl.scale.x = oval
    # lanyard loop through the knob
    pts = [(0.0, 0.01, r * 0.6), (0.0, -0.03, r * 1.2), (0.0, -0.07, 0.0), (0.0, -0.03, -r * 1.2), (0.0, 0.01, -r * 0.6)]
    L.tube(pts, 0.004, mat=lanyard, segs=5, name='lanyard')
