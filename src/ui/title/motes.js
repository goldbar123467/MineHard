// BEDROCK VAULT — title screen dust motes + fireflies on a cheap 2D canvas (no WebGL pass). OWNER: title agent.
//
//   const motes = createMotes(canvas, { dust, flies, scale, every })
//   motes.update(dt, t)   draw (every `every`-th call — Low tier draws at 30 fps)
//   motes.resize()
// Sprites are pre-rendered once; positions live in typed arrays (no per-frame allocations).

function glowSprite(size, inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const rg = g.createRadialGradient(r, r, 0, r, r, r);
  rg.addColorStop(0, inner); rg.addColorStop(0.28, outer); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, size, size);
  return c;
}

export function createMotes(canvas, { dust = 34, flies = 9, scale = 0.5, every = 1 } = {}) {
  const g = canvas.getContext('2d');
  const N = dust + flies;
  const x = new Float32Array(N), y = new Float32Array(N), vx = new Float32Array(N), vy = new Float32Array(N);
  const ph = new Float32Array(N), sz = new Float32Array(N), sp = new Float32Array(N);
  const dustImg = glowSprite(32, 'rgba(255,244,226,0.95)', 'rgba(255,214,170,0.35)');
  const flyImg = glowSprite(64, 'rgba(255,250,220,1)', 'rgba(255,170,60,0.55)');
  const tealImg = glowSprite(64, 'rgba(230,255,250,1)', 'rgba(80,220,255,0.45)');
  let W = 1, H = 1, frame = 0;

  function seed(i, anywhere) {
    const fly = i >= dust;
    x[i] = Math.random() * W;
    y[i] = anywhere ? Math.random() * H : H + 10;
    vx[i] = (Math.random() - 0.5) * (fly ? 14 : 6) * scale;
    vy[i] = -(fly ? 4 + Math.random() * 8 : 3 + Math.random() * 9) * scale;
    ph[i] = Math.random() * 100;
    sz[i] = (fly ? 18 + Math.random() * 16 : 3 + Math.random() * 6) * scale * 2;
    sp[i] = 0.4 + Math.random() * 1.2;
  }

  function resize() {
    W = Math.max(1, Math.round(innerWidth * scale));
    H = Math.max(1, Math.round(innerHeight * scale));
    canvas.width = W; canvas.height = H;
  }
  resize();
  for (let i = 0; i < N; i++) seed(i, true);

  function update(dt, t) {
    if ((frame++ % every) !== 0) return;
    const step = dt * every;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < N; i++) {
      const fly = i >= dust;
      const p = ph[i];
      x[i] += (vx[i] + Math.sin(t * 0.6 * sp[i] + p) * (fly ? 9 : 4) * scale) * step;
      y[i] += (vy[i] + Math.cos(t * 0.45 * sp[i] + p * 1.3) * (fly ? 6 : 2) * scale) * step;
      if (y[i] < -20 || x[i] < -30 || x[i] > W + 30) seed(i, false);
      let a;
      if (fly) {
        const b = 0.5 + 0.5 * Math.sin(t * sp[i] * 1.7 + p);
        a = 0.15 + 0.85 * b * b;
      } else {
        // dust catches the light only in the middle of the screen (where the rock's key light is)
        const cx = x[i] / W - 0.6, cy = y[i] / H - 0.45;
        a = (0.25 + 0.55 * Math.max(0, 1 - (cx * cx + cy * cy) * 3.2)) * (0.6 + 0.4 * Math.sin(t * sp[i] + p));
      }
      g.globalAlpha = a;
      const s = sz[i];
      g.drawImage(fly ? ((i & 3) === 0 ? tealImg : flyImg) : dustImg, x[i] - s / 2, y[i] - s / 2, s, s);
    }
    g.globalAlpha = 1;
  }

  function clear() { g.clearRect(0, 0, W, H); }

  return { update, resize, clear };
}
