# ore_crystal — the crystal that crusts every ore vein on the giant rock (instanced ~150× per layer, also the core's
# spikes and the glowing shards that fly off). Replaces the procedural lathe crystal in src/rock/oreModels.js.
# NORMALISED like crystalGeometry(): base at the origin, grows along +Y, height 1, radius ~1 (the game scales each
# instance to ~0.07 × 0.25 m). One main quartz crystal with a rhombic, off-centre termination plus a small twin
# sprouting from its foot, so a vein reads as a crust of real crystals. Material Emissive_Crystal (the game only
# takes the geometry and tints it per rock type). ~70 triangles — it is drawn a lot.
import orekit as O


def build(L):
    O.quartz(L, (0.0, 0.0, 0.0), 1.0, 0.7, tilt=0, yaw=0, mat='Emissive_Crystal', seed=4, base=-0.06, term=0.2,
             lean=0.22, irregular=0.12, taper=0.12, name='crystal')
    # twin: short and stubby, leaning out of the foot
    O.quartz(L, (0.38, 0.12, 0.14), 0.52, 0.38, tilt=26, yaw=90, mat='Emissive_Crystal', seed=9, base=-0.04,
             term=0.24, lean=0.25, irregular=0.15, taper=0.1, mid=False, name='twin')
