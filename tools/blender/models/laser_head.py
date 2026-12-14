# laser_head — turret head. Origin = the turret's pivot center (yaw + pitch happen here); barrel along +Z, ~0.9
# long. Placed at (0, 1.25, 0) on laser_base. The beam itself is procedural.
import math


def build(L):
    # armored ball
    L.sphere(0.235, scale=(1.0, 0.92, 1.0), mat='PaintLaser', segs=20, rings=12, name='ball')
    L.torus(0.235, 0.022, axis='y', mat='Brass', segs=24, ring=6, name='equator')
    # side trunnions
    for x in (-1, 1):
        L.cyl(0.11, 0.06, at=(x * 0.235, 0, 0), axis='x', mat='SteelDark', segs=16, bevel=0.01, name='trunnion')
        L.cyl(0.06, 0.03, at=(x * 0.275, 0, 0), axis='x', mat='Emissive_Energy', segs=12, name='trunnion_glow')
    # top sensor + armour visor
    L.box((0.2, 0.05, 0.16), at=(0, 0.215, 0.05), mat='SteelDark', bevel=0.015, segs=1, name='visor')
    L.cyl(0.028, 0.02, at=(0.0, 0.215, 0.135), axis='z', mat='Emissive_Lens', segs=10, name='sensor')
    # barrel
    L.cyl(0.11, 0.14, at=(0, 0, 0.24), axis='z', r2=0.085, mat='IronBlack', segs=16, bevel=0.01, name='barrel_root')
    L.cyl(0.07, 0.52, at=(0, 0, 0.55), axis='z', mat='SteelDark', segs=16, name='barrel')
    for k, z in enumerate((0.37, 0.45, 0.53, 0.61, 0.69)):
        L.cyl(0.098, 0.03, at=(0, 0, z), axis='z', mat='Copper', segs=16, bevel=0.006, name='coil')
    # energy slits along the barrel top/bottom
    for y in (-0.072, 0.072):
        L.box((0.02, 0.012, 0.36), at=(0, y, 0.53), mat='Emissive_Energy', bevel=0, name='slit')
    # muzzle + lens
    L.lathe([(0.075, 0.78), (0.11, 0.8), (0.12, 0.86), (0.1, 0.9), (0.06, 0.9)], axis='z', mat='Iron', segs=16,
            name='muzzle')
    L.cyl(0.062, 0.02, at=(0, 0, 0.892), axis='z', mat='Emissive_Lens', segs=16, name='lens')
    # rear heat sink fins
    for k in range(5):
        L.box((0.26, 0.018, 0.13), at=(0, -0.1 + k * 0.05, -0.27), mat='SteelDark', bevel=0.004, segs=1, name='fin')
    L.box((0.08, 0.22, 0.12), at=(0, 0, -0.25), mat='IronBlack', bevel=0.01, segs=1, name='fin_spine')
    L.cyl(0.035, 0.05, at=(0, 0, -0.33), axis='z', mat='Emissive_Energy', segs=8, name='rear_core')
