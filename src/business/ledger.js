// BEDROCK VAULT — the Company Office ledger: every gold:changed { delta, source } is booked as income or expense.
// OWNER: business agent.
//
//   state.business.today  = { income: {src: g}, expense: {src: g}, rep, sold: {oreId: g}, soldN: {oreId: n}, made, spilled }
//   state.business.ledger = [{ day, income, expense, rep, sold, soldN, made, spilled, profit }]   (last LEDGER_DAYS days)
//   state.business.totals = { income: {src: g}, expense: {src: g} }                                (lifetime)
// Sources that are normally costs (machines, track, carts, …) book a positive delta as a refund (it lowers the cost).
// A negative delta from an income source (dying in The Deep) is booked as an expense of that source.

export const LEDGER_DAYS = 14;
const KEEP_DAYS = 30;

/** Every gold source the game uses → label, colour, chart group. */
export const SOURCES = {
  ore:       { label: 'Ore sales',        color: '#e0893a', group: 'ore' },
  idle:      { label: 'While you were away', color: '#ffc46b', group: 'ore' },
  contracts: { label: 'Contracts',        color: '#ffd25e', group: 'contracts' },
  chests:    { label: 'Vault chests',     color: '#c9a0ff', group: 'mining' },
  cards:     { label: 'Card sales',       color: '#8fb8ff', group: 'mining' },
  gear:      { label: 'Gear sales',       color: '#a9b4bf', group: 'mining' },
  gems:      { label: 'Gem sales',        color: '#ff7ac8', group: 'gems' },
  deep:      { label: 'The Deep',         color: '#ff8a6a', group: 'deep' },
  crew:      { label: 'Crew bonuses',     color: '#6ee3c4', group: 'other' },
  machines:  { label: 'Machines',         color: '#7fd4ff', group: 'invest', cost: true },
  polishing: { label: 'Polishing Works',  color: '#ff9fd8', group: 'invest', cost: true },
  track:     { label: 'Track',            color: '#c2a27a', group: 'invest', cost: true },
  carts:     { label: 'Carts',            color: '#d9b26a', group: 'invest', cost: true },
  storage:   { label: 'Storage upgrades', color: '#b9c98a', group: 'invest', cost: true },
  wages:     { label: 'Crew wages',       color: '#ff9a6b', group: 'running', cost: true },
  upkeep:    { label: 'Cart upkeep',      color: '#e07a5a', group: 'running', cost: true },
  tickets:   { label: 'Crew Tickets',     color: '#c77dff', group: 'tickets', cost: true },
  other:     { label: 'Other',            color: '#8d8478', group: 'other' },
};
export function sourceInfo(src) {
  if (SOURCES[src]) return SOURCES[src];
  const label = String(src || 'other').replace(/^\w/, (c) => c.toUpperCase());
  let h = 0; for (const ch of String(src)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (SOURCES[src] = { label, color: `hsl(${h % 360} 45% 62%)`, group: 'other' });
}
/** Chart groups: income stacks up, expenses stack down. */
export const INCOME_GROUPS = [
  { id: 'ore', label: 'Ore', color: '#e0893a' },
  { id: 'contracts', label: 'Contracts', color: '#ffd25e' },
  { id: 'mining', label: 'Chests & sales', color: '#b59cf0' },
  { id: 'gems', label: 'Gems', color: '#ff7ac8' },
  { id: 'deep', label: 'The Deep', color: '#ff8a6a' },
  { id: 'other', label: 'Other', color: '#8d8478' },
];
export const EXPENSE_GROUPS = [
  { id: 'running', label: 'Wages & upkeep', color: '#e07a5a' },
  { id: 'invest', label: 'Investments', color: '#6f9fbf' },
  { id: 'tickets', label: 'Tickets', color: '#9a6ad0' },
  { id: 'deep', label: 'Deep losses', color: '#b0504a' },
  { id: 'other', label: 'Other costs', color: '#7a7268' },
];
const INC_IDS = new Set(INCOME_GROUPS.map((g) => g.id));
const EXP_IDS = new Set(EXPENSE_GROUPS.map((g) => g.id));
export function incomeGroup(src) { const g = sourceInfo(src).group; return INC_IDS.has(g) ? g : 'other'; }
export function expenseGroup(src) { const g = sourceInfo(src).group; return EXP_IDS.has(g) ? g : 'other'; }

export function blankDay() { return { income: {}, expense: {}, rep: 0, sold: {}, soldN: {}, made: 0, spilled: 0, machineShards: 0 }; }
export const sum = (o) => { let s = 0; for (const k in o) s += o[k] || 0; return s; };

export function createLedger(ctx) {
  const { state, events } = ctx;
  const B = () => state.business;

  function add(o, k, v) { o[k] = (o[k] || 0) + v; }

  function book(delta, source) {
    if (!delta || !Number.isFinite(delta)) return;
    const src = source || 'other';
    const info = sourceInfo(src);
    const T = B().today, L = B().totals;
    if (delta > 0) {
      if (info.cost) {
        // a refund (e.g. removing track): lower today's cost; anything beyond it counts as income
        const back = Math.min(delta, T.expense[src] || 0);
        if (back > 0) { T.expense[src] -= back; L.expense[src] = Math.max(0, (L.expense[src] || 0) - back); }
        if (delta - back > 0) { add(T.income, src, delta - back); add(L.income, src, delta - back); }
      } else { add(T.income, src, delta); add(L.income, src, delta); }
    } else { add(T.expense, src, -delta); add(L.expense, src, -delta); }
  }

  events.on('gold:changed', (e) => book(e.delta, e.source));

  /** Close the books for `day`: push today's entry, start a fresh page. Returns the entry. */
  function closeDay(day) {
    const T = B().today;
    const entry = { day, ...T, profit: Math.round(sum(T.income) - sum(T.expense)) };
    B().ledger.push(entry);
    if (B().ledger.length > KEEP_DAYS) B().ledger.splice(0, B().ledger.length - KEEP_DAYS);
    B().today = blankDay();
    return entry;
  }

  return { book, closeDay };
}

// ------------------------------------------------------------------------------------------ chart
/** Stacked income (up) / expense (down) bars per day + a profit line. Draws into a small canvas (only while the
 *  Ledger tab is open). days = [{ day, income, expense, partial? }] oldest → newest. */
export function drawLedgerChart(canvas, days) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = canvas.clientWidth || 640, H = canvas.clientHeight || 190;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const padL = 44, padR = 10, padT = 10, padB = 22;
  const cw = W - padL - padR, ch = H - padT - padB;
  // grouped stacks
  const rows = days.map((d) => {
    const inc = {}, exp = {};
    for (const s in d.income) { const v = d.income[s]; if (v > 0) { const gr = incomeGroup(s); inc[gr] = (inc[gr] || 0) + v; } }
    for (const s in d.expense) { const v = d.expense[s]; if (v > 0) { const gr = expenseGroup(s); exp[gr] = (exp[gr] || 0) + v; } }
    return { day: d.day, partial: d.partial, inc, exp, ti: sum(inc), te: sum(exp) };
  });
  let maxUp = 10, maxDn = 0;
  for (const r of rows) { maxUp = Math.max(maxUp, r.ti); maxDn = Math.max(maxDn, r.te); }
  maxDn = Math.max(maxDn, maxUp * 0.12);
  const nice = (v) => { const p = Math.pow(10, Math.floor(Math.log10(v))); const m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };
  const top = nice(maxUp), bot = nice(maxDn);
  const y0 = padT + ch * (top / (top + bot));
  const sy = ch / (top + bot);
  // grid
  g.font = '11px system-ui, sans-serif';
  g.textAlign = 'right'; g.textBaseline = 'middle';
  g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 1;
  for (const v of [top, top / 2, -bot]) {
    const y = Math.round(y0 - v * sy) + 0.5;
    g.beginPath(); g.moveTo(padL, y); g.lineTo(W - padR, y); g.stroke();
    g.fillStyle = '#8f8476'; g.fillText(`${v < 0 ? '−' : ''}${fmtK(Math.abs(v))}`, padL - 6, y);
  }
  g.strokeStyle = 'rgba(255,255,255,0.28)';
  g.beginPath(); g.moveTo(padL, Math.round(y0) + 0.5); g.lineTo(W - padR, Math.round(y0) + 0.5); g.stroke();
  g.fillStyle = '#8f8476'; g.fillText('0', padL - 6, y0);
  // bars
  const n = Math.max(rows.length, 7);
  const slot = cw / n;
  const bw = Math.max(6, Math.min(30, slot * 0.62));
  const x0 = padL + (n - rows.length) * slot; // newest on the right
  g.textAlign = 'center'; g.textBaseline = 'top';
  rows.forEach((r, i) => {
    const cx = x0 + slot * (i + 0.5);
    const bx = Math.round(cx - bw / 2);
    g.globalAlpha = r.partial ? 0.55 : 1;
    let y = y0;
    for (const grp of INCOME_GROUPS) {
      const v = r.inc[grp.id]; if (!(v > 0)) continue;
      const h = v * sy; g.fillStyle = grp.color; g.fillRect(bx, y - h, bw, h); y -= h;
    }
    y = y0;
    for (const grp of EXPENSE_GROUPS) {
      const v = r.exp[grp.id]; if (!(v > 0)) continue;
      const h = v * sy; g.fillStyle = grp.color; g.fillRect(bx, y, bw, h); y += h;
    }
    g.globalAlpha = 1;
    if (r.partial) { g.strokeStyle = 'rgba(255,210,94,0.7)'; g.setLineDash([3, 3]); g.strokeRect(bx - 1.5, y0 - r.ti * sy - 1.5, bw + 3, (r.ti + r.te) * sy + 3); g.setLineDash([]); }
    g.fillStyle = r.partial ? '#ffd25e' : '#a89c8d';
    g.fillText(r.partial ? 'today' : `D${r.day}`, cx, H - padB + 6);
  });
  // profit line
  g.strokeStyle = '#6ee39a'; g.lineWidth = 2; g.lineJoin = 'round';
  g.beginPath();
  rows.forEach((r, i) => { const x = x0 + slot * (i + 0.5), y = y0 - (r.ti - r.te) * sy; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  g.stroke();
  rows.forEach((r, i) => {
    const x = x0 + slot * (i + 0.5), y = y0 - (r.ti - r.te) * sy;
    g.fillStyle = r.ti - r.te >= 0 ? '#6ee39a' : '#ff6b5a';
    g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#121010'; g.lineWidth = 1.5; g.stroke();
  });
}

export function fmtK(v) {
  if (v >= 10000) return `${Math.round(v / 1000)}k`;
  if (v >= 1000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return `${Math.round(v)}`;
}

/** Tiny price sparkline (last `n` samples) into a small canvas. */
export function drawSparkline(canvas, hist, color, n = 24) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = canvas.clientWidth || 96, H = canvas.clientHeight || 26;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  if (!hist || hist.length < 2) return;
  const start = Math.max(0, hist.length - n);
  let lo = Infinity, hi = -Infinity;
  for (let i = start; i < hist.length; i++) { const v = hist[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
  if (hi - lo < 1e-6) { hi += 0.5; lo -= 0.5; }
  const pad = 3;
  const cnt = hist.length - start;
  const px = (i) => pad + ((i - start) / (cnt - 1)) * (W - pad * 2);
  const py = (v) => H - pad - ((v - lo) / (hi - lo)) * (H - pad * 2);
  // soft fill
  g.beginPath();
  g.moveTo(px(start), H);
  for (let i = start; i < hist.length; i++) g.lineTo(px(i), py(hist[i]));
  g.lineTo(px(hist.length - 1), H);
  g.closePath();
  g.globalAlpha = 0.16; g.fillStyle = color; g.fill(); g.globalAlpha = 1;
  g.beginPath();
  for (let i = start; i < hist.length; i++) { if (i === start) g.moveTo(px(i), py(hist[i])); else g.lineTo(px(i), py(hist[i])); }
  g.strokeStyle = color; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke();
  const lx = px(hist.length - 1), ly = py(hist[hist.length - 1]);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(lx, ly, 2.2, 0, Math.PI * 2); g.fill();
}
