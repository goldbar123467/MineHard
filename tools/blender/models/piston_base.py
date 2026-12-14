# piston_base — steam hammer machine root. Origin = floor center, 1.2 × 1.6 × 1.3, front (+Z) faces the rock.
# The procedural shaft leaves the front collar at (0, 1.0, ~0.62); piston_head rides on its end.
import math
import machine_common as MC


def build(L):
    Y = MC.TOOL_Y
    MC.skid(L)
    # A-frame side plates (painted), with hazard-striped front edges
    prof = [(-0.52, 0.12), (0.46, 0.12), (0.36, 0.62), (0.3, 1.3), (-0.28, 1.3), (-0.42, 0.62)]
    for x in (-0.43, 0.43):
        L.prism(prof, 0.07, at=(x, 0, 0), plane='zy', mat='PaintPiston', bevel=0.02, segs=2, uv=1.5, name='plate')
        L.box((0.08, 0.45, 0.05), at=(x, 0.37, 0.43), rot=(-11, 0, 0), mat='Hazard', bevel=0.006, segs=1, uv=3.5, name='plate_hz')
        for (z, y) in ((-0.45, 0.2), (0.38, 0.2), (0.25, 1.22), (-0.22, 1.22), (0.33, 0.7), (-0.37, 0.7)):
            L.rivet((x + (0.036 if x > 0 else -0.036), y, z), 'x' if x > 0 else '-x', r=0.02, mat='Brass')
    # cross braces between the plates
    for (y, z) in ((0.25, -0.38), (0.25, 0.3), (1.26, -0.22)):
        L.box((0.8, 0.08, 0.08), at=(0, y, z), mat='IronBlack', bevel=0.012, segs=1, name='brace')
    # cylinder saddles
    for z in (-0.18, 0.22):
        L.box((0.8, 0.12, 0.14), at=(0, Y - 0.3, z), mat='IronBlack', bevel=0.015, segs=1, name='saddle')
    # main steam cylinder along Z
    L.cyl(0.25, 0.86, at=(0, Y, 0.0), axis='z', mat='SteelDark', segs=20, name='cyl')
    for z, r in ((-0.42, 0.29), (0.42, 0.3), (0.0, 0.275)):
        L.cyl(r, 0.07, at=(0, Y, z), axis='z', mat='Brass', segs=20, bevel=0.012, bsegs=1, name='flange')
    for i in range(8):
        a = i / 8 * 2 * math.pi + 0.4
        L.rivet((math.cos(a) * 0.27, Y + math.sin(a) * 0.27, 0.455), 'z', r=0.016, mat='IronBlack')
        L.rivet((math.cos(a) * 0.26, Y + math.sin(a) * 0.26, -0.455), '-z', r=0.016, mat='IronBlack')
    MC.port(L, 0.455, r=0.14)
    # boiler tank at the back
    BZ = -0.47
    L.cyl(0.17, 0.62, at=(0, 0.5, BZ), axis='y', mat='PaintPiston', segs=20, bevel=0.015, uv_tiles=1, name='boiler')
    for y in (0.25, 0.72):
        L.cyl(0.18, 0.04, at=(0, y, BZ), axis='y', mat='Brass', segs=20, name='boiler_band')
    # steam pipe: boiler → top of the cylinder (copper)
    pts = [(0.12, 0.78, BZ + 0.08), (0.12, 0.95, BZ + 0.1), (0.12, 1.28, -0.3), (0.12, 1.32, -0.1), (0.12, Y + 0.23, 0.05)]
    L.tube(pts, 0.035, mat='Copper', segs=8, name='pipe')
    L.cyl(0.05, 0.05, at=(0.12, Y + 0.25, 0.05), axis='y', mat='Brass', segs=10, name='pipe_coupler')
    # valve + wheel on the pipe
    L.torus(0.07, 0.012, at=(0.12, 1.36, -0.25), axis='y', mat='PaintRed', segs=14, ring=5, name='valve')
    L.cyl(0.02, 0.08, at=(0.12, 1.32, -0.25), axis='y', mat='SteelDark', segs=6, name='valve_stem')
    # exhaust stack up to 1.6
    L.cyl(0.055, 0.5, at=(-0.18, 1.32, -0.36), axis='y', mat='IronBlack', segs=12, name='stack')
    L.cyl(0.075, 0.06, at=(-0.18, 1.57, -0.36), axis='y', mat='IronBlack', segs=12, bevel=0.01, bsegs=1, name='stack_cap')
    L.cyl(0.065, 0.04, at=(-0.18, 1.1, -0.36), axis='y', mat='Brass', segs=12, name='stack_band')
    pts = [(-0.18, 1.08, -0.36), (-0.18, 1.0, -0.38), (-0.06, 0.82, BZ + 0.1)]
    L.tube(pts, 0.04, mat='IronBlack', segs=8, name='stack_pipe')
    # pressure gauge on the right plate
    gx = 0.475
    L.cyl(0.09, 0.04, at=(gx + 0.02, 0.98, -0.12), axis='x', mat='Brass', segs=16, bevel=0.008, bsegs=1, name='gauge')
    L.cyl(0.072, 0.01, at=(gx + 0.042, 0.98, -0.12), axis='x', mat='GaugeFace', segs=18, name='gauge_face')
    L.box((0.006, 0.06, 0.008), at=(gx + 0.05, 0.995, -0.11), rot=(35, 0, 0), mat='PaintRed', bevel=0, name='needle')
    # warning lamp on top of the frame
    MC.lamp(L, (0.25, 1.3, -0.22))
    # hazard band around the front of the cylinder
    L.cyl(0.255, 0.08, at=(0, Y, 0.3), axis='z', mat='Hazard', segs=20, uv_tiles=6, uv_v=3.5, name='cyl_hz')
