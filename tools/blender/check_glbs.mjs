// BEDROCK VAULT — sanity check of assets/models/*.glb against docs/MODELS.md (no dependencies).
//   node tools/blender/check_glbs.mjs [file.glb ...]
// Reports per model: triangles (budget 5000), file size (≤ 300 KB), bounds vs the spec box, materials,
// glowing materials named Emissive_*, extensions used, and that the root has no stray transform.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SPEC = {
  pickaxe: [[-0.06, 0, -0.31], [0.06, 0.9, 0.31]], chest_base: [[-0.65, 0, -0.45], [0.65, 0.75, 0.45]],
  chest_lid: [[-0.65, 0, 0], [0.65, 0.35, 0.9]], forge: [[-1.3, 0, -0.8], [1.3, 2.8, 0.8]],
  shop_counter: [[-1.4, 0, -0.65], [1.4, 2.6, 0.65]], pad: [[-1.15, 0, -1.15], [1.15, 0.12, 1.15]],
  piston_base: [[-0.6, 0, -0.65], [0.6, 1.6, 0.65]], piston_head: [[-0.25, -0.25, 0], [0.25, 0.25, 0.45]],
  drill_base: [[-0.6, 0, -0.65], [0.6, 1.5, 0.65]], drill_bit: [[-0.28, -0.28, 0], [0.28, 0.28, 0.9]],
  laser_base: [[-0.5, 0, -0.5], [0.5, 1, 0.5]], laser_head: [[-0.3, -0.25, -0.36], [0.3, 0.25, 0.9]],
  lantern: [[-0.125, -0.45, -0.125], [0.125, 0, 0.125]], crate: [[-0.45, 0, -0.45], [0.45, 0.9, 0.45]],
  barrel: [[-0.3, 0, -0.3], [0.3, 0.9, 0.3]], support_beam: [[-1.6, 0, -0.175], [1.6, 3.6, 0.175]],
  minecart: [[-0.5, 0, -0.7], [0.5, 0.9, 0.7]], crystal_cluster: [[-0.4, 0, -0.4], [0.4, 1, 0.4]],
};
const SLACK = { chest_lid: { y: 0.13 } };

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
  for (const node of json.nodes) {
    if (node.translation || node.rotation || node.scale || node.matrix) issues.push(`node "${node.name}" has a transform`);
    if (node.mesh === undefined) continue;
    for (const p of json.meshes[node.mesh].primitives) {
      const pos = json.accessors[p.attributes.POSITION];
      for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], pos.min[i]); max[i] = Math.max(max[i], pos.max[i]); }
      tris += (p.indices !== undefined ? json.accessors[p.indices].count : pos.count) / 3;
      if (p.extensions?.KHR_draco_mesh_compression) issues.push('Draco compressed (assets.js has no DRACOLoader)');
    }
  }
  const mats = (json.materials || []).map((m) => m.name);
  for (const m of json.materials || []) {
    const e = m.emissiveFactor && Math.max(...m.emissiveFactor) > 0.01;
    if (e && !m.name.startsWith('Emissive_')) issues.push(`glowing material "${m.name}" not named Emissive_*`);
  }
  if (tris > 5000) issues.push(`${tris} triangles > 5000`);
  if (bytes > 300 * 1024) issues.push(`${(bytes / 1024).toFixed(0)} KB > 300 KB`);
  const spec = SPEC[name];
  if (spec) {
    'xyz'.split('').forEach((ax, i) => {
      const span = spec[1][i] - spec[0][i];
      const tol = Math.max(0.06, span * 0.08) + (SLACK[name]?.[ax] || 0);
      if (Math.abs(min[i] - spec[0][i]) > tol || Math.abs(max[i] - spec[1][i]) > tol) {
        issues.push(`${ax} ${min[i].toFixed(2)}..${max[i].toFixed(2)} vs spec ${spec[0][i]}..${spec[1][i]}`);
      }
    });
  } else issues.push('not in docs/MODELS.md');
  const ok = issues.length === 0;
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(16)} ${String(Math.round(tris)).padStart(5)} tris ${String(Math.round(bytes / 1024)).padStart(4)} KB  ` +
    `min [${min.map((v) => v.toFixed(2)).join(', ')}] max [${max.map((v) => v.toFixed(2)).join(', ')}]  ${mats.filter((m) => m.startsWith('Emissive_')).join(' ')}` +
    (ok ? '' : `\n     ${issues.join('\n     ')}`));
  if (json.extensionsUsed?.length) console.log(`     extensions: ${json.extensionsUsed.join(', ')}`);
}
process.exit(fails ? 1 : 0);
