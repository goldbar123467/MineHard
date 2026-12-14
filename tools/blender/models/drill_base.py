# drill_base — rotary drill machine root. Origin = floor center, 1.2 × 1.5 × 1.3, front (+Z) faces the rock.
# The procedural shaft leaves the gearbox collar at (0, 1.0, ~0.62); drill_bit spins on its end.
import math
import machine_common as MC


def build(L):
    Y = MC.TOOL_Y
    MC.skid(L)
    # chassis block
    L.box((0.96, 0.42, 1.02), at=(0, 0.33, -0.04), mat='PaintDrill', bevel=0.035, segs=2, uv=1.6, name='chassis')
    L.box((0.97, 0.1, 0.05), at=(0, 0.42, 0.475), mat='Hazard', bevel=0.008, segs=1, uv=3.5, name='hz_front')
    for x in (-0.485, 0.485):
        L.box((0.02, 0.24, 0.6), at=(x, 0.33, -0.1), mat='IronBlack', bevel=0.005, segs=1, name='vent')
        for k in range(5):
            L.box((0.03, 0.02, 0.56), at=(x * 1.01, 0.25 + k * 0.04, -0.1), mat='SteelDark', bevel=0, name='slat')
    # motor pylons
    for z in (-0.3, 0.15):
        L.box((0.5, 0.22, 0.14), at=(0, 0.62, z), mat='IronBlack', bevel=0.015, segs=1, name='pylon')
    # motor with cooling fins
    L.cyl(0.27, 0.78, at=(0, Y, -0.13), axis='z', mat='PaintDrill', segs=20, bevel=0.02, bsegs=1, name='motor')
    for k in range(7):
        L.cyl(0.31, 0.025, at=(0, Y, -0.43 + k * 0.075), axis='z', mat='SteelDark', segs=20, name='fin')
    # rear cap with fan grille
    L.cyl(0.25, 0.05, at=(0, Y, -0.545), axis='z', mat='IronBlack', segs=20, bevel=0.01, bsegs=1, name='rear')
    for i in range(6):
        L.box((0.42, 0.025, 0.02), at=(0, Y, -0.575), rot=(0, 0, i * 30), mat='SteelDark', bevel=0, name='grille')
    L.cyl(0.06, 0.04, at=(0, Y, -0.58), axis='z', mat='Brass', segs=12, name='hub')
    # gearbox at the front
    L.box((0.56, 0.56, 0.24), at=(0, Y, 0.37), mat='Iron', bevel=0.04, segs=2, uv=2, name='gearbox')
    L.box((0.58, 0.1, 0.26), at=(0, Y + 0.2, 0.37), mat='Hazard', bevel=0.02, segs=1, uv=3.5, name='gear_hz')
    for x in (-0.24, 0.24):
        for y in (-0.24, 0.24):
            L.rivet((x, Y + y, 0.49), 'z', r=0.02, mat='Brass')
    MC.port(L, 0.49, r=0.15)
    # exhaust stacks at the back corners
    for x in (-0.34, 0.34):
        L.cyl(0.05, 0.95, at=(x, 0.98, -0.47), axis='y', mat='IronBlack', segs=12, name='stack')
        L.cyl(0.068, 0.07, at=(x, 1.465, -0.47), axis='y', mat='Copper', segs=12, bevel=0.01, bsegs=1, name='stack_cap')
        L.cyl(0.06, 0.04, at=(x, 0.75, -0.47), axis='y', mat='Brass', segs=12, name='stack_band')
    # fuel tank on top of the motor
    L.cyl(0.11, 0.5, at=(0, Y + 0.36, -0.15), axis='z', mat='PaintRed', segs=16, bevel=0.03, name='tank')
    for z in (-0.33, 0.03):
        L.box((0.24, 0.05, 0.04), at=(0, Y + 0.3, z), mat='IronBlack', bevel=0.008, segs=1, name='tank_strap')
    L.cyl(0.035, 0.05, at=(0.0, Y + 0.48, -0.25), axis='y', mat='Brass', segs=10, name='tank_cap')
    # power cable from the chassis to the motor
    L.tube([(0.36, 0.5, 0.2), (0.4, 0.7, 0.24), (0.3, 0.95, 0.24), (0.25, Y + 0.12, 0.16)], 0.03, mat='Rubber', segs=8,
           name='cable')
    MC.lamp(L, (-0.3, 0.54, 0.3))
    MC.lamp(L, (0.3, 0.54, 0.3))
