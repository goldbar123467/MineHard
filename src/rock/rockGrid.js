// BEDROCK VAULT — uniform-grid ray acceleration for the giant rock. OWNER: agent 2.
// Exact ray/triangle hits against the live (dented) mesh in a few microseconds, so machines can aim
// every frame and the HUD may raycast freely. Triangles are binned by their bounding box padded by the
// maximum dent depth, so dents never invalidate the grid.

const EPS = 1e-7;

/** Time-sliceable grid build: yields between chunks of triangles, returns the TriGrid. */
export function* triGridJob(geometry, opts) {
  const g = new TriGrid(null);
  yield* g.build(geometry, opts);
  return g;
}

export class TriGrid {
  constructor(geometry, opts) {
    if (!geometry) return;
    const it = this.build(geometry, opts);
    while (!it.next().done) { /* run to completion */ }
  }

  *build(geometry, { cell = 0.5, pad = 0.3 } = {}) {
    this.geometry = geometry;
    const P = geometry.attributes.position.array;
    const I = geometry.index.array;
    const triCount = I.length / 3;
    const bb = geometry.boundingBox;
    this.min = [bb.min.x - pad - 0.01, bb.min.y - pad - 0.01, bb.min.z - pad - 0.01];
    const max = [bb.max.x + pad + 0.01, bb.max.y + pad + 0.01, bb.max.z + pad + 0.01];
    this.cell = cell;
    this.dims = [0, 1, 2].map((a) => Math.max(1, Math.ceil((max[a] - this.min[a]) / cell)));
    this.max = [0, 1, 2].map((a) => this.min[a] + this.dims[a] * cell);
    const [nx, ny, nz] = this.dims;
    const cells = nx * ny * nz;
    const counts = new Uint32Array(cells + 1);
    const ranges = new Int32Array(triCount * 6);
    const ci = (v, a) => Math.min(this.dims[a] - 1, Math.max(0, Math.floor((v - this.min[a]) / cell)));
    for (let t = 0; t < triCount; t++) {
      if ((t & 4095) === 4095) yield;
      const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
      for (let ax = 0; ax < 3; ax++) {
        const lo = Math.min(P[a + ax], P[b + ax], P[c + ax]) - pad, hi = Math.max(P[a + ax], P[b + ax], P[c + ax]) + pad;
        ranges[t * 6 + ax * 2] = ci(lo, ax); ranges[t * 6 + ax * 2 + 1] = ci(hi, ax);
      }
      for (let z = ranges[t * 6 + 4]; z <= ranges[t * 6 + 5]; z++)
        for (let y = ranges[t * 6 + 2]; y <= ranges[t * 6 + 3]; y++)
          for (let x = ranges[t * 6]; x <= ranges[t * 6 + 1]; x++) counts[(z * ny + y) * nx + x + 1]++;
    }
    for (let i = 1; i <= cells; i++) counts[i] += counts[i - 1];
    const fill = counts.slice(0, cells);
    const tris = new Uint32Array(counts[cells]);
    yield;
    for (let t = 0; t < triCount; t++) {
      if ((t & 4095) === 4095) yield;
      for (let z = ranges[t * 6 + 4]; z <= ranges[t * 6 + 5]; z++)
        for (let y = ranges[t * 6 + 2]; y <= ranges[t * 6 + 3]; y++)
          for (let x = ranges[t * 6]; x <= ranges[t * 6 + 1]; x++) tris[fill[(z * ny + y) * nx + x]++] = t;
    }
    this.offsets = counts;
    this.tris = tris;
    this.stamp = new Uint32Array(triCount);
    this.stampId = 1;
  }

  /**
   * Nearest hit along a local-space ray. Returns { t, tri, nx, ny, nz } (face normal, unnormalized → normalized) or null.
   */
  raycast(ox, oy, oz, dx, dy, dz, maxDist) {
    const { min, max, cell, dims } = this;
    // clip to the grid box
    let t0 = 0, t1 = maxDist;
    const o = [ox, oy, oz], d = [dx, dy, dz];
    for (let a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-12) { if (o[a] < min[a] || o[a] > max[a]) return null; continue; }
      let ta = (min[a] - o[a]) / d[a], tb = (max[a] - o[a]) / d[a];
      if (ta > tb) { const s = ta; ta = tb; tb = s; }
      if (ta > t0) t0 = ta;
      if (tb < t1) t1 = tb;
      if (t0 > t1) return null;
    }
    const P = this.geometry.attributes.position.array;
    const I = this.geometry.index.array;
    const stamp = this.stamp;
    const sid = ++this.stampId;
    if (sid > 4e9) { stamp.fill(0); this.stampId = 1; }

    const start = [ox + dx * t0, oy + dy * t0, oz + dz * t0];
    const c = [0, 0, 0], step = [0, 0, 0], tMax = [0, 0, 0], tDelta = [0, 0, 0];
    for (let a = 0; a < 3; a++) {
      c[a] = Math.min(dims[a] - 1, Math.max(0, Math.floor((start[a] - min[a]) / cell)));
      if (d[a] > 0) { step[a] = 1; tMax[a] = t0 + ((min[a] + (c[a] + 1) * cell) - start[a]) / d[a]; tDelta[a] = cell / d[a]; }
      else if (d[a] < 0) { step[a] = -1; tMax[a] = t0 + ((min[a] + c[a] * cell) - start[a]) / d[a]; tDelta[a] = -cell / d[a]; }
      else { step[a] = 0; tMax[a] = Infinity; tDelta[a] = Infinity; }
    }
    let best = Infinity, bestTri = -1, bnx = 0, bny = 0, bnz = 0;
    const nx = dims[0], ny = dims[1];
    for (let guard = 0; guard < 512; guard++) {
      const cellIdx = (c[2] * ny + c[1]) * nx + c[0];
      const s = this.offsets[cellIdx], e = this.offsets[cellIdx + 1];
      for (let k = s; k < e; k++) {
        const t = this.tris[k];
        if (stamp[t] === sid) continue;
        stamp[t] = sid;
        const ia = I[t * 3] * 3, ib = I[t * 3 + 1] * 3, ic = I[t * 3 + 2] * 3;
        const ax = P[ia], ay = P[ia + 1], az = P[ia + 2];
        const e1x = P[ib] - ax, e1y = P[ib + 1] - ay, e1z = P[ib + 2] - az;
        const e2x = P[ic] - ax, e2y = P[ic + 1] - ay, e2z = P[ic + 2] - az;
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < EPS) continue;
        const inv = 1 / det;
        const tx = ox - ax, ty = oy - ay, tz = oz - az;
        const u = (tx * px + ty * py + tz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
        const v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const tt = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (tt < 0 || tt > maxDist || tt >= best) continue;
        best = tt; bestTri = t;
        bnx = e1y * e2z - e1z * e2y; bny = e1z * e2x - e1x * e2z; bnz = e1x * e2y - e1y * e2x;
      }
      // advance to the next cell; stop once the best hit lies before it
      let a = 0;
      if (tMax[1] < tMax[a]) a = 1;
      if (tMax[2] < tMax[a]) a = 2;
      if (best <= tMax[a] || tMax[a] > t1) break;
      c[a] += step[a];
      if (c[a] < 0 || c[a] >= dims[a]) break;
      tMax[a] += tDelta[a];
    }
    if (bestTri < 0) return null;
    const l = Math.hypot(bnx, bny, bnz) || 1;
    bnx /= l; bny /= l; bnz /= l;
    if (bnx * dx + bny * dy + bnz * dz > 0) { bnx = -bnx; bny = -bny; bnz = -bnz; }
    return { t: best, tri: bestTri, nx: bnx, ny: bny, nz: bnz };
  }
}
