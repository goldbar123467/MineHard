// BEDROCK VAULT — sanity check of assets/models/*.glb against docs/MODELS.md (no dependencies).
//   node tools/blender/check_glbs.mjs [file.glb ...]
// Reports per model: triangles (budget 5000), file size (≤ 300 KB), bounds vs the spec box, materials,
// glowing materials named Emissive_*, extensions used, and that the root has no stray transform.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// spec boxes + slack are read from tools/blender/spec.py (the single source; mirror of docs/MODELS.md)
const SPEC = {}; const SLACK = {};
{
  const py = fs.readFileSync(path.join(root, 'tools/blender/spec.py'), 'utf8');
  const num = '(-?[0-9.]+)';
  const re = new RegExp(`'([a-z0-9_]+)':\\s*dict\\(pivot='[a-z]+',\\s*box=\\(\\(${num},\\s*${num},\\s*${num}\\),\\s*\\(${num},\\s*${num},\\s*${num}\\)\\)(?:,\\s*slack=\\{([^}]*)\\})?`, 'g');
  for (const m of py.matchAll(re)) {
    SPEC[m[1]] = [[+m[2], +m[3], +m[4]], [+m[5], +m[6], +m[7]]];
    if (m[8]) { SLACK[m[1]] = {}; for (const kv of m[8].matchAll(/'([xyz])':\s*(-?[0-9.]+)/g)) SLACK[m[1]][kv[1]] = +kv[2]; }
  }
}
// articulated models: child nodes keep their joint transforms (the game rotates them); see docs/MODELS.md
const VISTA = (name) => name.startsWith('vista_');   // whole-zone background sets (tools/blender/vistas.py): own budgets, no box
const ARTICULATED = (name) => /^(vista_|monster_|npc_|crew_|townsfolk_)/.test(name) || ['gem_polisher', 'capsule_machine', 'capsule', 'building_lift', 'ore_bin', 'piston_base', 'drill_base', 'laser_base', 'laser_head', 'crusher_base', 'crusher_head', 'sifter_base', 'resonator_base', 'blaster_base', 'magnet_base', 'vent_fan', 'grand_tumbler', 'ore_elevator', 'holiday_tree', 'pickaxe_charms', 'cave_fish', 'fishing_rod', 'construction_site'].includes(name);

// minimal TRS → 4x4 (column-major, like glTF)
function trs(n) {
  if (n.matrix) return n.matrix.slice();
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1];
  const [sx, sy, sz] = n.scale || [1, 1, 1];
  const [tx, ty, tz] = n.translation || [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * sx, (2 * (x * y + z * w)) * sx, (2 * (x * z - y * w)) * sx, 0,
    (2 * (x * y - z * w)) * sy, (1 - 2 * (x * x + z * z)) * sy, (2 * (y * z + x * w)) * sy, 0,
    (2 * (x * z + y * w)) * sz, (2 * (y * z - x * w)) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1];
}
function mul(a, b) { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; }
function apply(m, p) { return [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]); }

function readGLB(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB');
  const jl = b.readUInt32LE(12);
  return { json: JSON.parse(b.subarray(20, 20 + jl).toString()), bytes: b.length };
}

const files = process.argv.slice(2).length ? process.argv.slice(2)
  : fs.readdirSync(path.join(root, 'assets/models')).filter((f) => f.endsWith('.glb')).map((f) => path.join(root, 'assets/models', f));
let fails = 0;
for (const f of files) {
  const name = path.basename(f, '.glb');
  const { json, bytes } = readGLB(f);
  const issues = [];
  let tris = 0;
  const min = [Infinity, Infinity, Infinity]; const max = [-Infinity, -Infinity, -Infinity];
  const art = ARTICULATED(name);
  const scene = json.scenes?.[json.scene ?? 0];
  const visit = (ni, parent, depth) => {
    const node = json.nodes[ni];
    const hasT = node.translation || node.rotation || node.scale || node.matrix;
    if (hasT && (!art || depth === 0)) issues.push(`node "${node.name}" has a transform`);
    if (art && node.rotation && Math.abs(node.rotation[3]) < 0.9999) issues.push(`joint "${node.name}" has a rest rotation`);
    const m = mul(parent, trs(node));
    if (node.mesh !== undefined) {
      for (const p of json.meshes[node.mesh].primitives) {
        const pos = json.accessors[p.attributes.POSITION];
        // world-space bounds from the 8 corners of the local accessor box
        for (let c = 0; c < 8; c++) {
          const w = apply(m, [c & 1 ? pos.max[0] : pos.min[0], c & 2 ? pos.max[1] : pos.min[1], c & 4 ? pos.max[2] : pos.min[2]]);
          for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], w[i]); max[i] = Math.max(max[i], w[i]); }
        }
        tris += (p.indices !== undefined ? json.accessors[p.indices].count : pos.count) / 3;
        if (p.extensions?.KHR_draco_mesh_compression) issues.push('Draco compressed (assets.js has no DRACOLoader)');
      }
    }
    for (const c of node.children || []) visit(c, m, depth + 1);
  };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const ni of scene?.nodes || json.nodes.map((_, i) => i)) visit(ni, I, 0);
  if (art) issues.push(...[]);
  const mats = (json.materials || []).map((m) => m.name);
  for (const m of json.materials || []) {
    const e = m.emissiveFactor && Math.max(...m.emissiveFactor) > 0.01;
    if (e && !m.name.startsWith('Emissive_')) issues.push(`glowing material "${m.name}" not named Emissive_*`);
  }
  const machine = /^(piston|drill|laser|crusher|sifter|resonator|blaster|magnet)_base$/.test(name); // hero assets with hidden lv2..lv5 groups
  const station = /^(workshop_bench|grand_tumbler|ore_elevator|holiday_tree|fishing_pond|build_board|construction_site)$/.test(name); // walk-up stations: one 512² baked lighting texture
  const budget = VISTA(name) ? 50000 : name.startsWith('building_') ? 9000 : machine ? 8000 : station ? 6500 : 5000;
  if (tris > budget) issues.push(`${Math.round(tris)} triangles > ${budget}`);
  const draws = json.nodes.reduce((a, n) => a + (n.mesh !== undefined ? json.meshes[n.mesh].primitives.length : 0), 0);
  const kb = VISTA(name) ? 2300 : name.startsWith('building_') ? 720 : machine || station ? 480 : 300; // baked: 1024² (buildings) / 512² (machines) lighting texture
  if (bytes > kb * 1024) issues.push(`${(bytes / 1024).toFixed(0)} KB > ${kb} KB`);
  const spec = SPEC[name];
  if (spec) {
    'xyz'.split('').forEach((ax, i) => {
      const span = spec[1][i] - spec[0][i];
      const tol = Math.max(0.06, span * 0.08) + (SLACK[name]?.[ax] || 0);
      if (Math.abs(min[i] - spec[0][i]) > tol || Math.abs(max[i] - spec[1][i]) > tol) {
        issues.push(`${ax} ${min[i].toFixed(2)}..${max[i].toFixed(2)} vs spec ${spec[0][i]}..${spec[1][i]}`);
      }
    });
  } else if (!VISTA(name)) issues.push('not in docs/MODELS.md');
  const ok = issues.length === 0;
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(26)} ${String(Math.round(tris)).padStart(5)} tris ${String(Math.round(bytes / 1024)).padStart(4)} KB  ` +
    `${String(draws).padStart(3)} draws  min [${min.map((v) => v.toFixed(2)).join(', ')}] max [${max.map((v) => v.toFixed(2)).join(', ')}]  ${mats.filter((m) => m.startsWith('Emissive_')).join(' ')}` +
    (ok ? '' : `\n     ${issues.join('\n     ')}`));
  if (json.extensionsUsed?.length) console.log(`     extensions: ${json.extensionsUsed.join(', ')}`);
}
process.exit(fails ? 1 : 0);
