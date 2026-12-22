#!/usr/bin/env node
// BEDROCK VAULT — automated playtest. OWNER: agent 6 (integration & playtest).
//
//   node tests/playtest.mjs [--url URL] [--port 5186] [--headed] [--fast] [--build] [--seed N]
//                           [--accuracy 0.85] [--efficiency 0.92] [--max-game-min 120] [--max-wall-min 25] [--no-core]
//
// Starts `node server.mjs <port>` (unless --url), opens Chromium (SwiftShader WebGL) on ?fresh and plays the
// required path like a player: mine → open chest → equip → commission the Sell Counter at Larry's Build Board → break
// layer 2 while the crew builds → reload + verify the save → keep playing (build the Forge and the Machine Workshop,
// equip best, upgrade, sell spares, buy pads / machines / levels) until the Crystal Core is breached. UI is driven by
// clicking real buttons through the documented data-test hooks; a missing hook falls back to ctx.actions and is recorded
// as a finding (at the Build Board, where everything starts, it fails the run).
// Game time is advanced only by debug.step() (background time scale 0 by default) so timings are
// deterministic game-seconds; wall time is reported too.
// Output: playtest-output/report.json, report.md, *.png. Exit code 1 if any assertion failed, 2 on a crash.
//
//   --config tests/balance-proposal.json   play with proposed numbers (src/core/data.js is rewritten as it is served)
//   --shim-hooks  harness self-test: tag the skeleton's buttons with the documented hooks to exercise real clicks
//   --build   run `node scripts/build.mjs`, open dist/bedrock-vault.html via file:// and verify it boots,
//             starts, breaks the first layer and opens the chest without errors (report-build.*).

import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  normalizeData, bestLoadout, planUpgrade, planMachine, duplicateCards, cardSellValue, computeMods,
  layerDef, loadoutScore, DEFAULT_PLAYER, fmtTime,
} from './lib/model.mjs';
import { installBot } from './lib/page-bot.mjs';
import { hookShim } from './lib/hook-shim.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'playtest-output');

// ------------------------------------------------------------------------------------------------ args
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i !== -1 && argv[i + 1] != null ? argv[i + 1] : d; };
if (flag('help') || flag('h')) {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 20).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(0);
}
const ARGS = {
  url: opt('url', null),
  port: Number(opt('port', 5186)),
  headed: flag('headed'),
  fast: flag('fast'),
  build: flag('build'),
  seed: Number(opt('seed', 1)),
  accuracy: Number(opt('accuracy', DEFAULT_PLAYER.accuracy)),
  efficiency: Number(opt('efficiency', DEFAULT_PLAYER.efficiency)),
  maxGameMin: Number(opt('max-game-min', 120)),
  maxWallMin: Number(opt('max-wall-min', 25)),
  noCore: flag('no-core'),
  bgTimeScale: Number(opt('bg-timescale', 0)),
  verbose: flag('verbose') || flag('v'),
  renderAll: flag('render-all'),
  shimHooks: flag('shim-hooks'),
  config: opt('config', null),
};
const PLAYER = { ...DEFAULT_PLAYER, accuracy: ARGS.accuracy, efficiency: ARGS.efficiency };
/** What the bot's strategy assumes: like a player, it learns how many weak-spot hits it really lands. */
const STRAT = { ...PLAYER };
function adaptAccuracy(b, c) {
  if (!b || !c || b.weakEligible < 30) return;
  const landed = c.weakHits / b.weakEligible;
  STRAT.accuracy = Math.max(0.05, Math.min(PLAYER.accuracy, landed * 1.1));
}
const VIEWPORT = ARGS.fast ? { width: 960, height: 540 } : { width: 1280, height: 720 };
const CHUNK = ARGS.headed && !ARGS.fast ? 0.6 : 15; // game-seconds of mining per page.evaluate

// ------------------------------------------------------------------------------------------------ report
const report = {
  meta: { mode: ARGS.build ? 'build' : 'dev', args: ARGS, startedAt: new Date().toISOString(), viewport: VIEWPORT, node: process.version },
  result: 'running',
  assertions: [], findings: [], hooks: {}, steps: [], milestones: {}, layers: [], timeline: [],
  console: { errors: [], warnings: [] }, pageErrors: [], network: [], screenshots: [], reloads: [], bot: {}, objectives: [],
};
let failures = 0;
let phaseName = 'init';
let page = null, browser = null, server = null;
let D = null; // normalized data from the page
let playWall0 = null;
let shotN = 0;
const allLog = [];
let lastCounters = null, lastBot = null;
const wallNow = () => (playWall0 ? (Date.now() - playWall0) / 1000 : 0);

function log(...a) { console.log(`[playtest ${wallNow().toFixed(1).padStart(6)}s] ${phaseName.padEnd(14)}`, ...a); }
function assert(ok, msg, details) {
  report.assertions.push({ ok: !!ok, msg, phase: phaseName, details: details ?? undefined });
  if (!ok) { failures++; log(`ASSERT FAIL: ${msg}`, details != null ? JSON.stringify(details).slice(0, 300) : ''); }
  return !!ok;
}
const findingKeys = new Set();
function finding(severity, area, text, details) {
  const key = `${severity}|${area}|${text}`;
  if (findingKeys.has(key)) return;
  findingKeys.add(key);
  report.findings.push({ severity, area, text, phase: phaseName, details });
  log(`finding [${severity}/${area}] ${text}`);
}
function hookSeen(pattern, label, found) {
  const h = report.hooks[pattern] ||= { label, found: 0, missing: 0, fallbacks: 0, noEffect: 0 };
  if (found) h.found++; else h.missing++;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const firstLine = (s) => String(s || '').split('\n')[0].slice(0, 200);

// ------------------------------------------------------------------------------------------------ server
function probe(url) {
  return new Promise((res) => {
    const req = http.get(url, (r) => { let body = ''; r.on('data', (d) => { body += d; }); r.on('end', () => res({ status: r.statusCode, body })); });
    req.on('error', () => res(null));
    req.setTimeout(1500, () => { req.destroy(); res(null); });
  });
}
async function startServer(port) {
  const url = `http://localhost:${port}/`;
  const existing = await probe(url);
  if (existing) {
    const local = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const mainRemote = await probe(`${url}src/main.js`);
    const mainLocal = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8');
    if (existing.body === local && mainRemote?.body === mainLocal) { log(`reusing the server already on port ${port}`); return { proc: null, url }; }
    throw new Error(`port ${port} is already in use by a server that does not serve this checkout — stop it or pass --port N`);
  }
  const proc = spawn(process.execPath, ['server.mjs', String(port)], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  proc.stderr.on('data', (d) => { stderr += d; });
  proc.stdout.on('data', () => {});
  for (let i = 0; i < 100; i++) {
    if (proc.exitCode != null) throw new Error(`server.mjs exited (${proc.exitCode}): ${stderr.trim()}`);
    if (await probe(url)) return { proc, url };
    await sleep(100);
  }
  proc.kill();
  throw new Error(`server.mjs did not answer on ${url} within 10 s`);
}

// ------------------------------------------------------------------------------------------------ browser
async function launch() {
  let pw;
  try { pw = require('playwright'); } catch (err) {
    throw new Error(`cannot load playwright (${firstLine(err.message)}). Install it globally (npm i -g playwright) or set NODE_PATH.`);
  }
  browser = await pw.chromium.launch({
    headless: !ARGS.headed,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  });
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  // Seed Math.random so chest drops / crits are reproducible for a given --seed (same sequence after reloads).
  await context.addInitScript((seed) => {
    let s = (seed * 9301 + 49297) >>> 0 || 1;
    Math.random = () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, ARGS.seed);
  if (ARGS.shimHooks) await context.addInitScript(hookShim); // self-test: tag skeleton buttons with data-test hooks
  if (ARGS.config) await routeDataConfig(context, JSON.parse(fs.readFileSync(path.resolve(ARGS.config), 'utf8')));
  page = await context.newPage();
  const seenErr = new Map();
  page.on('console', (msg) => {
    const type = msg.type();
    const text = msg.text();
    if (/GL Driver Message|GPU stall due to ReadPixels|Automatic fallback to software WebGL/i.test(text)) return;
    if (type !== 'error' && type !== 'warning') return;
    const key = `${type}|${text}`;
    if (seenErr.has(key)) { seenErr.get(key).count++; return; }
    const entry = { type, text: text.slice(0, 600), phase: phaseName, wall: wallNow(), count: 1 };
    seenErr.set(key, entry);
    (type === 'error' ? report.console.errors : report.console.warnings).push(entry);
    log(`console.${type}: ${text.slice(0, 200)}`);
  });
  page.on('pageerror', (err) => {
    report.pageErrors.push({ message: err.message, stack: (err.stack || '').split('\n').slice(0, 6).join('\n'), phase: phaseName, wall: wallNow() });
    log(`PAGE ERROR: ${err.message}`);
  });
  page.on('requestfailed', (r) => { if (!r.url().startsWith('data:')) report.network.push({ url: r.url(), failure: r.failure()?.errorText, phase: phaseName }); });
  page.on('response', (r) => { if (r.status() >= 400) report.network.push({ url: r.url(), status: r.status(), phase: phaseName }); });
  page.on('dialog', async (d) => { finding('warn', 'ui', `native ${d.type()}() dialog shown: "${d.message().slice(0, 80)}" (accepted)`); await d.accept().catch(() => {}); });
}

/**
 * Serve src/core/data.js with a balance proposal applied: top-level primitives (TIER_HP_MULT, …) are rewritten in the
 * source; objects (LAYERS, MACHINES, FIRST_CHEST, …) are deep-merged by code appended to the module, so every module
 * (and save hydration after a reload) sees the proposed numbers from the start.
 */
async function routeDataConfig(context, cfg) {
  const clean = JSON.parse(JSON.stringify(cfg, (k, v) => (k.startsWith('//') || k === 'notes' ? undefined : v)));
  await context.route(/\/src\/core\/data\.js(\?.*)?$/, async (route) => {
    const res = await route.fetch();
    let src = await res.text();
    const objects = {};
    for (const [k, v] of Object.entries(clean)) {
      if (v && typeof v === 'object') { objects[k] = v; continue; }
      const re = new RegExp(`export const ${k} = [^;]+;`);
      if (!re.test(src)) { finding('warn', 'harness', `--config: no primitive export ${k} in data.js`); continue; }
      src = src.replace(re, `export const ${k} = ${JSON.stringify(v)};`);
    }
    const names = Object.keys(objects).filter((k) => new RegExp(`export const ${k}\\b`).test(src));
    src += `\n;(() => { const cfg = ${JSON.stringify(objects)};
  const merge = (t, s) => { for (const [k, v] of Object.entries(s)) { if (v && typeof v === 'object' && t[k] && typeof t[k] === 'object') merge(t[k], v); else t[k] = v; } };
  ${names.map((n) => `merge(${n}, cfg[${JSON.stringify(n)}]);`).join(' ')} })();\n`;
    await route.fulfill({ response: res, body: src, headers: { ...res.headers(), 'content-type': 'text/javascript; charset=utf-8' } });
  });
  report.meta.config = { file: ARGS.config, applied: clean };
}

// ------------------------------------------------------------------------------------------------ page helpers
const pt = (method, ...args) => page.evaluate(([m, a]) => window.__pt[m](...a), [method, args]);
const gameT = () => page.evaluate(() => window.__bv.state.stats.playTime);
const currentPanel = () => page.evaluate(() => {
  const ui = window.__bv.ctx.ui;
  return (ui.currentPanel && ui.currentPanel()?.id) || (ui.isPanelOpen && ui.isPanelOpen() ? '?' : null);
});
const snap = () => pt('snapshot');

async function waitForBv(timeout = 30000) {
  try {
    await page.waitForFunction(() => window.__bv && window.__bv.debug && window.__bv.ctx && window.__bv.ctx.ui, null, { timeout });
  } catch {
    throw new Error(`window.__bv debug API did not appear within ${timeout / 1000}s (boot failure?)`);
  }
}
async function install() {
  const r = await page.evaluate(installBot, { seed: ARGS.seed + installNo + 1, skipRender: !(ARGS.renderAll || ARGS.headed) });
  installNo++;
  return r;
}
async function startGame() {
  await page.evaluate((s) => { window.__bv.debug.start(); window.__bv.debug.setTimeScale(s); }, ARGS.bgTimeScale);
  const r = await install();
  await pt('step', 1 / 60);
  return r;
}

/** Advance game time while letting wall-clock driven UI (CSS / setTimeout) progress too. */
async function dwell(gameSec, wallMs = null) {
  await pt('step', gameSec);
  const w = wallMs ?? (ARGS.headed && !ARGS.fast ? Math.min(600, gameSec * 1000) : 0);
  if (w > 0) await page.waitForTimeout(w);
}
async function waitPanel(id, { game = 8, wall = 15000 } = {}) {
  const t0 = Date.now();
  let g = 0, cur = null;
  for (;;) {
    cur = await currentPanel();
    if (cur === id) return true;
    if (g >= game || Date.now() - t0 > wall) return false;
    await pt('step', 0.1); g += 0.1;
    await page.waitForTimeout(25);
  }
}
async function waitNoPanel({ game = 3, wall = 6000 } = {}) {
  const t0 = Date.now();
  let g = 0;
  for (;;) {
    if (!(await currentPanel())) return true;
    if (g >= game || Date.now() - t0 > wall) return false;
    await pt('step', 0.1); g += 0.1;
    await page.waitForTimeout(25);
  }
}
async function shot(name, { fastToo = false } = {}) {
  if (ARGS.fast && !fastToo) return;
  shotN++;
  const file = `${String(shotN).padStart(2, '0')}-${name}.png`;
  try {
    await page.waitForTimeout(ARGS.fast ? 60 : 260); // CSS transitions (panel rise, card flips)
    await page.evaluate(() => { window.__pt?.setRender(true); window.__bv.debug.step(1 / 60); });
    await page.screenshot({ path: path.join(OUT, file) });
    await page.evaluate((skip) => { if (skip) window.__pt?.setRender(false); }, !(ARGS.renderAll || ARGS.headed));
    report.screenshots.push({ file, name, phase: phaseName, game: await gameT().catch(() => null), wall: wallNow() });
  } catch (err) { finding('warn', 'harness', `screenshot ${name} failed: ${firstLine(err.message)}`); }
}

// ------------------------------------------------------------------------------------------------ UI actions
/** Wait (wall ms) for a visible data-test element; game time advances at most `maxGame` s meanwhile. */
async function findHook(hook, waitMs, maxGame = 0.6) {
  const loc = page.locator(`[data-test="${hook}"] >> visible=true`);
  const deadline = Date.now() + waitMs;
  let g = 0;
  for (;;) {
    if (await loc.count()) return loc.first();
    if (Date.now() >= deadline) return null;
    if (g < maxGame) { await pt('step', 0.05); g += 0.05; }
    await page.waitForTimeout(50);
  }
}
async function hookExists(hook) { return (await page.locator(`[data-test="${hook}"] >> visible=true`).count()) > 0; }
const hookWait = (pattern, first = 900) => (report.hooks[pattern]?.found ? 2500 : report.hooks[pattern]?.missing ? 0 : first);
async function confirmIfAsked() {
  const loc = page.locator('[data-test="confirm-yes"] >> visible=true');
  for (let i = 0; i < 4; i++) {
    if (await loc.count()) { await loc.first().click({ timeout: 2000 }).catch(() => {}); hookSeen('confirm-yes', 'confirm dialog', true); return true; }
    await page.waitForTimeout(40);
  }
  return false;
}
/**
 * Click a data-test hook like a player; verify the effect in state; otherwise fall back to ctx.actions.
 * verify: check spec for __pt.check; fallback: [actionName, args].
 */
async function uiAction({ hook, pattern, label, verify, fallback, waitMs }) {
  const h = report.hooks[pattern];
  const wait = waitMs ?? (h?.found ? 2500 : h?.missing ? 0 : 900);
  let via = null, reason;
  const el = hook ? await findHook(hook, wait) : null;
  if (hook) hookSeen(pattern, label, !!el);
  if (el) {
    try {
      for (let i = 0; i < 20 && (await el.isDisabled().catch(() => false)); i++) { await pt('step', 0.1); await page.waitForTimeout(50); }
      if (await el.isDisabled().catch(() => false)) finding('warn', 'ui', `[data-test="${hook}"] (${label}) stayed disabled`);
      await el.scrollIntoViewIfNeeded({ timeout: 1500 }).catch(() => {});
      await el.click({ timeout: 4000 });
      await confirmIfAsked();
      await dwell(PLAYER.clickSec * 0.5, ARGS.fast ? 0 : 60);
      if (await pt('check', verify)) via = 'ui';
      else {
        report.hooks[pattern].noEffect++;
        finding('bug', 'ui', `clicking [data-test="${pattern}"] (${label}) did not change state as expected — used the actions fallback`);
      }
    } catch (err) {
      finding('warn', 'ui', `could not click [data-test="${pattern}"] (${label}): ${firstLine(err.message)}`);
    }
  }
  if (!via) {
    if (hook) report.hooks[pattern].fallbacks++;
    const r = await pt('act', fallback[0], fallback[1] || []);
    reason = r?.reason;
    await dwell(PLAYER.clickSec * 0.5, 0);
    via = (await pt('check', verify)) ? 'fallback' : 'failed';
  } else {
    await dwell(PLAYER.clickSec * 0.5, 0);
  }
  const gNow = await gameT();
  report.steps.push({ phase: phaseName, label, hook: pattern, via, reason, game: gNow, wall: wallNow() });
  if (ARGS.verbose) log(`${via.padEnd(8)} ${label} @${gNow.toFixed(1)}s`);
  return { via, reason };
}
async function pressKey(key) { await page.keyboard.press(key); await pt('step', 1 / 30); }
async function closePanelLikePlayer(label) {
  if (!(await currentPanel())) return true;
  await pressKey('Escape');
  if (await waitNoPanel({ game: 1, wall: 2500 })) return true;
  finding('warn', 'ui', `Escape did not close the ${label} panel — used ctx.ui.closePanel()`);
  await pt('act', 'closePanel', []);
  return waitNoPanel();
}

/** Walk to a station and press E; ensure the expected panel opens (fallback: open directly). */
async function openStation(kind, panelId, label, pad) {
  const a = await pt('interactWith', kind, pad ?? 0);
  if (!a.ok) finding('bug', 'interact', `could not focus the ${label} with the interact system (focus: ${a.focus ?? 'none'}; tried ${a.tries.map((t) => `${t.d}m→${t.focus ?? '∅'}`).join(', ')})`);
  else if (a.focus !== a.expected) finding('info', 'interact', `interact focus id for ${label} is "${a.focus}" (expected "${a.expected}")`);
  if (panelId == null) return a;
  if (a.triggered && (await waitPanel(panelId, { game: 4, wall: 8000 }))) { await dwell(PLAYER.menuOpenSec); return { ...a, via: 'E' }; }
  const cur = await currentPanel();
  if (cur && cur !== panelId) {
    finding('bug', 'ui', `pressing E at the ${label} opened panel "${cur}" instead of "${panelId}"`);
    await closePanelLikePlayer(cur);
  }
  finding('bug', 'interact', `E at the ${label} did not open the "${panelId}" panel — opened it directly`);
  await pt('act', 'openStation', [kind, pad ?? 0]);
  const ok = await waitPanel(panelId, { game: 3, wall: 6000 });
  assert(ok, `${label} panel "${panelId}" opens`, { current: await currentPanel() });
  await dwell(PLAYER.menuOpenSec);
  return { ...a, via: ok ? 'direct' : 'failed' };
}

// ------------------------------------------------------------------------------------------------ recording
let installNo = -1;
const installRecords = []; // per bot install (reloads reinstall the bot): that install's layer records
async function drain() {
  const d = await pt('drain');
  for (const e of d.log) allLog.push({ ...e, wallRel: playWall0 ? (e.wall - playWall0) / 1000 : null });
  if (installNo >= 0) installRecords[installNo] = d.layers;
  lastCounters = d.counters; lastBot = d.bot;
  adaptAccuracy(d.bot, d.counters);
  return d;
}
/** Merge layer records across reloads: a layer interrupted by a reload continues in the next install. */
function mergedLayers() {
  const map = new Map();
  for (const recs of installRecords) {
    for (const L of recs || []) {
      const prev = map.get(L.key);
      const dealt = Object.values(L.dmg).reduce((a, b) => a + b, 0);
      if (!prev) { map.set(L.key, JSON.parse(JSON.stringify(L))); continue; }
      if (prev.breakT != null) continue; // already finished before the reload (e.g. chest waiting)
      if (!dealt && L.breakT == null) continue;
      for (const k of Object.keys(L.dmg)) prev.dmg[k] = (prev.dmg[k] || 0) + L.dmg[k];
      prev.swings += L.swings; prev.weakHits += L.weakHits; prev.crits += L.crits; prev.strikes += L.strikes;
      prev.breakT = L.breakT; prev.resumed = true;
      if (prev.firstHitT == null) prev.firstHitT = L.firstHitT;
    }
  }
  return [...map.values()];
}
async function healthCheck(label) {
  const h = await pt('health');
  if (h.bad.length) assert(false, `no NaN/Infinity in state (${label})`, h.bad);
  if (h.words.length) finding('bug', 'hud', `UI text shows ${h.words.join(', ')} (${label})`, h.textSample);
  return h;
}
async function objectiveCheck(expectKeyPrefix, label) {
  const h = await pt('health');
  const key = h.objective?.key ?? null;
  report.objectives.push({ label, expected: expectKeyPrefix, key, text: h.objectiveText ?? h.objective?.t ?? null, game: await gameT() });
  if (!h.objective && !h.objectiveText) { finding('warn', 'objectives', 'no objective available (ctx.objectives.current() / #bv-objective missing)'); return; }
  if (!h.objectiveText && !h.objective?.t) finding('bug', 'objectives', `objective text is empty (${label})`);
  // 'visit-*' objectives (explore a tunnel room) may come first once the core loop is learned
  if (expectKeyPrefix && key != null && !String(key).startsWith(expectKeyPrefix) && !(expectKeyPrefix === 'deeper' && String(key).startsWith('visit-'))) {
    finding('warn', 'objectives', `objective after "${label}" is "${key}" (${h.objective?.t}) — expected "${expectKeyPrefix}…"`);
  }
}

// ------------------------------------------------------------------------------------------------ caps
function capsExceeded(t) {
  if (t > ARGS.maxGameMin * 60) return `game time cap (${ARGS.maxGameMin} min) reached`;
  if (wallNow() > ARGS.maxWallMin * 60) return `wall time cap (${ARGS.maxWallMin} min) reached`;
  return null;
}

// ------------------------------------------------------------------------------------------------ mining
/** Like the sim: every chunk (15 s) of mining, go spend shards / gold if something useful is affordable. */
async function midLayerTrip() {
  const s = await snap();
  if (s.state.rock.phase !== 'intact' || s.state.rock.hp < s.state.rock.maxHp * 0.25) return false;
  const station = planStation(s);
  const up = canForge(s) && planUpgrade(D, s.state.cards, s.state.machines, s.state.shards, STRAT, layerHpOf(s));
  const mach = isBuilt(s, 'workshop') && (s.state.machineStock.length > 0 || planPad(s) != null || nextMachine(s, s.state.gold));
  if (!station && !up && !mach) return false;
  const prev = phaseName;
  phaseName = `${prev}:trip`;
  if (station) await boardVisit('mid-layer');
  if (up) { await forgeVisit('mid-layer'); await equipBest('after a mid-layer upgrade'); }
  if (mach) await padsVisit('mid-layer');
  phaseName = prev;
  return true;
}

async function mineUntil({ untilHpFrac = -1, label = 'mine', maxGame = 3600, onChunk, midTrips = false } = {}) {
  const t0 = await gameT();
  let last = null;
  for (;;) {
    const r = await pt('mine', { maxSeconds: CHUNK, untilHpFrac, accuracy: PLAYER.accuracy, efficiency: PLAYER.efficiency });
    last = r;
    await drain();
    if (ARGS.verbose) log(`mine ${label}: ${r.swings} swings, ${r.gameSeconds.toFixed(1)} game-s, stop=${r.stop}, hp ${Math.round(r.hp)}/${r.maxHp}`);
    if (ARGS.headed && !ARGS.fast) await page.waitForTimeout(16);
    const t = await gameT();
    if (onChunk) await onChunk(r, t);
    if (r.stop === 'broken' || r.stop === 'hpFrac') break;
    if (r.stop.startsWith('panel:')) {
      finding('warn', 'ui', `a panel (${r.stop.slice(6)}) was open while mining (${label}) — closed it`);
      await closePanelLikePlayer(r.stop.slice(6));
    }
    if (r.swings === 0 && r.stop === 'time') finding('bug', 'combat', `${CHUNK}s of mining without a single swing (${label}) — rock never damageable?`);
    if (midTrips && r.stop === 'time') await midLayerTrip();
    const cap = capsExceeded(t);
    if (cap) throw new CapError(cap);
    if (t - t0 > maxGame) throw new Error(`${label}: rock not broken after ${maxGame}s of mining (hp ${r.hp}/${r.maxHp})`);
    await healthCheck(label);
  }
  return last;
}
class CapError extends Error {}

// ------------------------------------------------------------------------------------------------ strategy glue
function layerHpOf(s) { return layerDef(D, s.state.rock.tier, s.state.rock.layer).hp; }
function cardName(id) { return D.CARDS[id]?.name || id; }

// ---- Larry's Build Board: the stations of the core loop, in the order the tutorial (and balance-sim.mjs) builds them
const CORE_STATIONS = ['shop', 'forge', 'workshop'];
const stationDef = (id) => D.STATIONS.find((x) => x.id === id);
const isBuilt = (s, id) => !!s.state.stations?.[id]?.built;
const spareCards = (s) => s.state.cards.filter((c) => !s.state.equipped.includes(c.uid)).sort((a, b) => cardSellValue(D, a) - cardSellValue(D, b));
/** Pads that can take a machine now: pad 0 comes with the Workshop, the others are bought at their stakes. */
function freePads(s) {
  if (!isBuilt(s, 'workshop')) return [];
  const used = new Set(s.state.machines.map((m) => m.pad)), bought = s.state.padsBuilt || [];
  return D.LAYOUT.pads.map((p, i) => ({ ...p, i })).filter((p) => (!p.cost || bought.includes(p.i)) && !used.has(p.i));
}
/** The next core station, if it can be commissioned now (selling spare cards for the gold counts once there is a counter). */
function planStation(s) {
  if (s.state.stationBuild) return null;
  const id = CORE_STATIONS.find((x) => !isBuilt(s, x));
  if (!id) return null;
  const { shards = 0, gold = 0 } = stationDef(id).cost;
  const spare = isBuilt(s, 'shop') ? spareCards(s).reduce((a, c) => a + cardSellValue(D, c), 0) : 0;
  return s.state.shards >= shards && s.state.gold + spare >= gold ? { id, gold } : null;
}
/** Forge upgrades wait while shards are being saved for a station — except the first one, like the tutorial asks. */
function canForge(s) {
  return isBuilt(s, 'forge') && (s.state.stats.upgrades === 0 || CORE_STATIONS.every((x) => isBuilt(s, x) || s.state.stationBuild?.id === x));
}
/** Commission the next station at the Build Board if possible. `at`: walk up to that unbuilt station instead of the board. */
async function boardVisit(why, { at = 'board' } = {}) {
  let s = await snap();
  const plan = planStation(s);
  if (!plan) return false;
  if (s.state.gold < plan.gold) {
    await shopVisit({ raise: plan.gold, why: `gold for the ${stationDef(plan.id).name}` });
    s = await snap();
  }
  const name = stationDef(plan.id).name;
  const label = at === 'board' ? 'Build Board' : `unbuilt ${name}`;
  const opened = await openStation(at, 'buildboard', label);
  assert(opened.via === 'E', `E at the ${label} opens the Build Board`, { via: opened.via, focus: opened.focus });
  if (!report.screenshots.some((x) => x.name === 'larrys-board')) await shot('larrys-board');
  const r = await uiAction({ hook: `build-${plan.id}`, pattern: 'build-<station>', label: `build the ${name} (${why})`, verify: { type: 'building', id: plan.id }, fallback: ['buildStation', [plan.id]] });
  assert(r.via === 'ui', `the Build button starts building the ${name}`, { via: r.via, reason: r.reason });
  await closePanelLikePlayer('buildboard');
  return true;
}

async function equipLoadout(targetUids, why) {
  let s = await snap();
  const eq = s.state.equipped.filter((u) => u != null);
  const missing = targetUids.filter((u) => !eq.includes(u));
  if (!missing.length) return;
  // open inventory with Tab, like a player
  await pressKey('Tab');
  if (!(await waitPanel('cards', { game: 1.5, wall: 3000 }))) {
    finding('bug', 'ui', 'Tab did not open the "cards" inventory panel — opened it via ctx.cards.openInventory()');
    await pt('act', 'openInventory', []);
    assert(await waitPanel('cards', { game: 2, wall: 4000 }), 'inventory panel "cards" opens');
  }
  await dwell(PLAYER.menuOpenSec);
  if (!report.screenshots.some((x) => x.name === 'inventory')) await shot('inventory');
  s = await snap();
  const freeSlots = s.state.equipped.filter((u) => u == null).length;
  const toRemove = s.state.equipped.filter((u) => u != null && !targetUids.includes(u));
  for (const uid of toRemove.slice(0, Math.max(0, missing.length - freeSlots))) {
    const c = s.state.cards.find((x) => x.uid === uid);
    await uiAction({ hook: `unequip-${uid}`, pattern: 'unequip-<uid>', label: `unequip ${cardName(c?.id)}`, verify: { type: 'notEquipped', uid }, fallback: ['unequipCard', [uid]] });
  }
  for (const uid of missing) {
    const c = s.state.cards.find((x) => x.uid === uid);
    const r = await uiAction({ hook: `equip-${uid}`, pattern: 'equip-<uid>', label: `equip ${cardName(c?.id)} (${why})`, verify: { type: 'equipped', uid }, fallback: ['equipCard', [uid]] });
    assert(r.via !== 'failed', `equip ${cardName(c?.id)}`, r.reason);
  }
  await closePanelLikePlayer('cards');
}

async function equipBest(why) {
  const s = await snap();
  const best = bestLoadout(D, s.state.cards, s.state.machines, STRAT, layerHpOf(s));
  const cur = s.state.equipped.filter((u) => u != null);
  const curScore = loadoutScore(D, computeMods(D, s.state.cards, cur), s.state.machines, STRAT, layerHpOf(s));
  if (best.score <= curScore * 1.005) return false;
  await equipLoadout(best.uids, why);
  return true;
}

async function forgeVisit(why) {
  let s = await snap();
  if (!canForge(s)) return 0;
  let plan = planUpgrade(D, s.state.cards, s.state.machines, s.state.shards, STRAT, layerHpOf(s));
  if (!plan) return 0;
  await openStation('forge', 'forge', 'Forge');
  if (!report.screenshots.some((x) => x.name === 'forge')) await shot('forge');
  let n = 0;
  while (plan && n < 8 && canForge(s)) {
    const { uid, level } = plan;
    const verify = { type: 'level', uid, level: level + 1 };
    const label = `forge ${cardName(plan.id)} → L${level + 1} (${why})`;
    const COMBO = 'forge-upgrade-<uid> | forge-select-<uid> + forge-upgrade';
    let r;
    const perCard = await findHook(`forge-upgrade-${uid}`, hookWait('forge-upgrade-<uid>', report.hooks[COMBO]?.missing ? 0 : 900));
    if (perCard) {
      r = await uiAction({ hook: `forge-upgrade-${uid}`, pattern: 'forge-upgrade-<uid>', label, verify, fallback: ['upgradeCard', [uid]], waitMs: 0 });
    } else {
      const sel = await findHook(`forge-select-${uid}`, 0);
      if (sel) {
        hookSeen('forge-select-<uid>', 'forge: select card', true);
        await sel.click({ timeout: 3000 }).catch((e) => finding('warn', 'ui', `forge-select click failed: ${firstLine(e.message)}`));
        await dwell(0.4, 60);
        r = await uiAction({ hook: 'forge-upgrade', pattern: 'forge-upgrade', label, verify, fallback: ['upgradeCard', [uid]] });
      } else {
        hookSeen(COMBO, 'forge: upgrade a card', false);
        report.hooks[COMBO].fallbacks++;
        r = await uiAction({ hook: null, pattern: COMBO, label, verify, fallback: ['upgradeCard', [uid]] });
      }
    }
    assert(r.via !== 'failed', `upgrade ${cardName(plan.id)} to L${level + 1}`, r.reason);
    n++;
    s = await snap();
    plan = planUpgrade(D, s.state.cards, s.state.machines, s.state.shards, STRAT, layerHpOf(s));
  }
  await closePanelLikePlayer('forge');
  return n;
}

/** Sell cards at the counter (dupes first via sell-dupes), then spares until `raise` gold / the price of `buyType` is there. */
async function shopVisit({ requireSale = false, buyType = null, raise = 0, why = '' } = {}) {
  await openStation('shop', 'shop', 'Sell Counter');
  if (!report.screenshots.some((x) => x.name === 'shop')) await shot('shop');
  let s = await snap();
  let sold = 0;
  const dupes = duplicateCards(s.state.cards, s.state.equipped);
  if (dupes.length) {
    const verify = { type: 'dupesSold', count: s.state.cards.length - dupes.length, ids: [...new Set(s.state.cards.map((c) => c.id))], equipped: s.state.equipped.filter((u) => u != null) };
    const r = await uiAction({ hook: 'sell-dupes', pattern: 'sell-dupes', label: `sell ${dupes.length} duplicate(s)`, verify, fallback: ['sellDuplicates', []] });
    assert(r.via !== 'failed', 'sell duplicates', r.reason);
    sold += dupes.length;
  }
  const sellOne = async (c, note) => {
    const r = await uiAction({ hook: `sell-${c.uid}`, pattern: 'sell-<uid>', label: `sell ${cardName(c.id)} L${c.level} (${note})`, verify: { type: 'gone', uid: c.uid }, fallback: ['sellCard', [c.uid]] });
    assert(r.via !== 'failed', `sell ${cardName(c.id)}`, r.reason);
    sold++;
  };
  const cost = Math.max(raise, buyType ? D.MACHINES[buyType].cost : 0);
  s = await snap();
  // spares: unequipped cards, cheapest-to-lose first (commons, low level)
  const spares = () => spareCards(s);
  if (requireSale && sold === 0 && spares().length) { await sellOne(spares()[0], 'spare'); s = await snap(); }
  while (s.state.gold < cost && spares().length) { await sellOne(spares()[0], why); s = await snap(); }
  if (buyType) {
    if (s.state.gold >= cost) {
      // beta: machines are bought at the Machine Workshop (K) — "Buy & place" drops it straight onto a free pad
      await closePanelLikePlayer('shop');
      await pressKey('KeyK');
      const wsOk = await waitPanel('workshop', { game: 2, wall: 4000 });
      if (!wsOk) finding('bug', 'ui', 'K did not open the Machine Workshop');
      if (wsOk) await uiAction({ hook: `workshop-tab-${buyType}`, pattern: 'workshop-tab-<type>', label: `Workshop: ${D.MACHINES[buyType].name} tab`, verify: { type: 'panel', id: 'workshop' }, fallback: ['noop', []] });
      const pad = freePads(await snap())[0]?.i;
      const r = await uiAction({ hook: wsOk ? `workshop-buy-${buyType}` : null, pattern: 'workshop-buy-<type>', label: `buy & place ${D.MACHINES[buyType].name} (${why})`, verify: { type: 'onPad', pad, mtype: buyType }, fallback: ['buyAndPlace', [buyType, pad]] });
      assert(r.via !== 'failed', `buy ${D.MACHINES[buyType].name}`, r.reason);
    } else {
      finding('balance', 'economy', `could not afford a ${D.MACHINES[buyType].name} (${cost}g) even after selling spares (gold ${s.state.gold})`);
    }
  }
  await closePanelLikePlayer('shop');
  return sold;
}

function nearestFreePad(s) {
  return freePads(s).map((p) => ({ i: p.i, d: Math.hypot(p.x - s.pos.x, p.z - s.pos.z) })).sort((a, b) => a.d - b.d)[0]?.i ?? null;
}
/** Every pad taken: the next build site worth buying (same rule as balance-sim.mjs: keep some gold for the machine). */
function planPad(s) {
  if (!isBuilt(s, 'workshop') || freePads(s).length) return null;
  const depth = s.state.rock.tier * D.LAYERS.length - D.LAYERS.length + s.state.rock.layer, bought = s.state.padsBuilt || [];
  const i = D.LAYOUT.pads.findIndex((p, k) => p.cost && !bought.includes(k) && (p.unlockDepth || 0) <= depth);
  return i >= 0 && s.state.gold >= D.LAYOUT.pads[i].cost * 1.6 ? i : null;
}
function nextMachine(s, maxCost) {
  return planMachine(D, { machines: s.state.machines, tier: s.state.rock.tier, layer: s.state.rock.layer, mods: s.mods || computeMods(D, s.state.cards, s.state.equipped), freePads: freePads(s).length, maxCost, typeLevels: s.state.machineLevels });
}
/** Buy a machine pad at its stakes (E, no panel). */
async function buildPad(pad, why) {
  const a = await pt('interactWith', 'pad', pad);
  let via = 'E';
  if (!(await pt('check', { type: 'padBuilt', pad }))) {
    finding('bug', 'interact', `E at build site ${pad} did not build the pad (focus ${a.focus ?? 'none'})`);
    via = 'fallback';
    await pt('act', 'buildPad', [pad]);
  }
  const ok = await pt('check', { type: 'padBuilt', pad });
  report.steps.push({ phase: phaseName, label: `build machine pad ${pad} (${why})`, hook: '(E on stakes)', via: ok ? via : 'failed', game: await gameT() });
  return assert(ok, `machine pad ${pad} is built`);
}

/** Place everything in stock on the nearest free pads (E on the pad; pad panel → pad-place-<type>). */
async function placeStock(why) {
  for (let guard = 0; guard < 4; guard++) {
    const s = await snap();
    if (!s.state.machineStock.length) return;
    const pad = nearestFreePad(s);
    if (pad == null) { finding('balance', 'economy', 'machine in stock but no free pad'); return; }
    const type = s.state.machineStock[0];
    const a = await pt('interactWith', 'pad', pad);
    await dwell(0.3, 60);
    let s2 = await snap();
    if (s2.state.machines.some((m) => m.pad === pad)) {
      report.steps.push({ phase: phaseName, label: `place ${D.MACHINES[type].name} on pad ${pad} (${why})`, hook: '(E on pad)', via: 'E', game: s2.t });
      continue;
    }
    if (!a.triggered) finding('bug', 'interact', `could not use machine pad ${pad} with E (focus ${a.focus ?? 'none'})`);
    let open = await currentPanel();
    if (open !== 'pad' && a.triggered) { if (await waitPanel('pad', { game: 2, wall: 4000 })) open = 'pad'; }
    if (open === 'pad') {
      await dwell(PLAYER.menuOpenSec);
      if (!report.screenshots.some((x) => x.name === 'pad-panel')) await shot('pad-panel');
    }
    const r = await uiAction({ hook: open === 'pad' ? `pad-place-${type}` : null, pattern: 'pad-place-<type>', label: `place ${D.MACHINES[type].name} on pad ${pad} (${why})`, verify: { type: 'onPad', pad, mtype: type }, fallback: ['placeMachine', [type, pad]] });
    if (open !== 'pad') { hookSeen('pad-place-<type>', 'pad: place machine', false); report.hooks['pad-place-<type>'].fallbacks++; }
    assert(r.via !== 'failed', `place ${D.MACHINES[type].name} on pad ${pad}`, r.reason);
    s2 = await snap();
    if (await currentPanel()) await closePanelLikePlayer('machines');
  }
}

/** Buy new pads / machines / upgrades while affordable (best dps per gold first). */
async function padsVisit(why) {
  for (let guard = 0; guard < 6; guard++) {
    await placeStock(why);
    let s = await snap();
    if (!isBuilt(s, 'workshop')) return;
    const site = planPad(s);
    if (site != null) { if (!(await buildPad(site, why))) return; s = await snap(); }
    const plan = nextMachine(s, s.state.gold);
    if (!plan) return;
    if (plan.kind === 'buy') {
      const pad = nearestFreePad(s);
      const a = await pt('interactWith', 'pad', pad);
      const ok = a.triggered && (await waitPanel('pad', { game: 2, wall: 4000 }));
      if (!ok) { finding('bug', 'interact', `E on empty pad ${pad} did not open the "pad" panel`); }
      else await dwell(PLAYER.menuOpenSec);
      if (ok && !report.screenshots.some((x) => x.name === 'pad-panel')) await shot('pad-panel');
      // beta: an empty pad sends you to the Machine Workshop, which buys straight onto that pad
      let wsOpen = false;
      if (ok) {
        const o = await uiAction({ hook: `pad-open-workshop-${pad}`, pattern: 'pad-open-workshop-<pad>', label: `open the Workshop from pad ${pad}`, verify: { type: 'panel', id: 'workshop' }, fallback: ['noop', []] });
        wsOpen = o.via === 'ui';
        if (wsOpen) await uiAction({ hook: `workshop-tab-${plan.type}`, pattern: 'workshop-tab-<type>', label: `Workshop: ${D.MACHINES[plan.type].name} tab`, verify: { type: 'panel', id: 'workshop' }, fallback: ['noop', []] });
      }
      const r = await uiAction({ hook: wsOpen ? `workshop-buy-${plan.type}` : null, pattern: 'workshop-buy-<type>', label: `buy & place ${D.MACHINES[plan.type].name} on pad ${pad} (${why})`, verify: { type: 'onPad', pad, mtype: plan.type }, fallback: ['buyAndPlace', [plan.type, pad]] });
      if (!wsOpen) { hookSeen('workshop-buy-<type>', 'workshop: buy & place', false); report.hooks['workshop-buy-<type>'].fallbacks++; }
      assert(r.via !== 'failed', `buy & place ${D.MACHINES[plan.type].name}`, r.reason);
    } else {
      // beta: machines level per TYPE, only in the Machine Workshop (K)
      await pressKey('KeyK');
      const ok = await waitPanel('workshop', { game: 2, wall: 4000 });
      if (!ok) finding('bug', 'ui', 'K did not open the Machine Workshop');
      else await dwell(PLAYER.menuOpenSec);
      if (ok) await uiAction({ hook: `workshop-tab-${plan.type}`, pattern: 'workshop-tab-<type>', label: `Workshop: ${D.MACHINES[plan.type].name} tab`, verify: { type: 'panel', id: 'workshop' }, fallback: ['noop', []] });
      const r = await uiAction({ hook: ok ? `workshop-levelup-${plan.type}` : null, pattern: 'workshop-levelup-<type>', label: `level ${D.MACHINES[plan.type].name}s → Lv ${plan.to} (${why})`, verify: { type: 'typeLevel', mtype: plan.type, level: plan.to }, fallback: ['levelUpMachineType', [plan.type]] });
      if (!ok) { hookSeen('workshop-levelup-<type>', 'workshop: level up', false); report.hooks['workshop-levelup-<type>'].fallbacks++; }
      assert(r.via !== 'failed', `level up ${D.MACHINES[plan.type].name}`, r.reason);
    }
    if (await currentPanel()) await closePanelLikePlayer('pad');
  }
}

/** Open the waiting chest, watch the reveal, then collect (→ next layer). Returns the chest:open payload. */
let sawFlips = false;
async function openAndCollectChest({ screenshotName = null, equipFromChest = null } = {}) {
  const before = await snap();
  assert(before.state.rock.phase === 'broken' && before.state.chest, 'a chest is waiting after the break', { phase: before.state.rock.phase });
  const a = await pt('interactWith', 'chest');
  if (!a.triggered) {
    finding('bug', 'interact', `could not open the chest with E (focus ${a.focus ?? 'none'}) — used progression.openChest()`);
    await pt('act', 'openStation', ['chest']);
  }
  let ok = await waitPanel('chest', { game: 6, wall: 12000 });
  if (!ok) {
    const cur = await currentPanel();
    assert(false, 'chest reveal panel "chest" opens after E', { current: cur, phase: (await snap()).state.rock.phase });
    if (!cur) return null;
  }
  const s1 = await snap();
  assert(s1.state.stats.chestsOpened === before.state.stats.chestsOpened + 1, 'chest rewards granted on open', { chestsOpened: s1.state.stats.chestsOpened });
  // watch the reveal: card flips (event-driven via update(), CSS or timers) — a player reads the cards
  const flips0 = (await drain()).counters.flips;
  let g = 0;
  for (; g < 4; g += 0.1) {
    await pt('step', 0.1);
    if (!ARGS.fast) await page.waitForTimeout(30);
    const c = (await drain()).counters.flips;
    if (c - flips0 >= (before.state.chest?.cards?.length || 1)) break;
    if (!sawFlips && c === flips0 && g >= 1.0) break; // this build never emits card:flip — don't wait for it
  }
  if ((await drain()).counters.flips > flips0) sawFlips = true;
  if (g < PLAYER.revealSec) await dwell(PLAYER.revealSec - g);
  if (screenshotName) await shot(screenshotName, { fastToo: true });
  if (equipFromChest) {
    for (const uid of equipFromChest) {
      if (await page.evaluate((u) => window.__bv.ctx.actions.isEquipped(u), uid)) { hookSeen('chest-equip-<uid>', 'chest: equip card (auto-equipped)', true); }
      else if (await hookExists(`chest-equip-${uid}`)) {
        const c = s1.state.cards.find((x) => x.uid === uid);
        await uiAction({ hook: `chest-equip-${uid}`, pattern: 'chest-equip-<uid>', label: `equip ${cardName(c?.id)} from the chest`, verify: { type: 'equipped', uid }, fallback: ['equipCard', [uid]] });
      } else hookSeen('chest-equip-<uid>', 'chest: equip card', false);
    }
  }
  const r = await uiAction({ hook: 'chest-collect', pattern: 'chest-collect', label: 'collect chest & dig deeper', verify: { type: 'noPanel' }, fallback: ['closePanel', []], waitMs: report.hooks['chest-collect']?.missing ? 0 : 2500 });
  assert(r.via !== 'failed', 'chest panel closes on collect', r.reason);
  await dwell(0.2, 0);
  const s2 = await snap();
  assert(s2.state.rock.phase === 'intact', 'next layer exposed after collecting the chest', { phase: s2.state.rock.phase, layer: s2.state.rock.layer });
  return { before, after: s1, collected: s2 };
}

// ------------------------------------------------------------------------------------------------ reload check
function diffSaves(a, b) {
  const diffs = [];
  const eq = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  const cmp = (label, x, y, tol = 0) => {
    if (tol && typeof x === 'number' && typeof y === 'number') { if (Math.abs(x - y) > tol) diffs.push({ field: label, before: x, after: y }); }
    else if (!eq(x, y)) diffs.push({ field: label, before: x, after: y });
  };
  cmp('gold', a.gold, b.gold);
  cmp('shards', a.shards, b.shards, 1e-6);
  const cards = (s) => [...s.cards].sort((p, q) => p.uid - q.uid).map((c) => ({ uid: c.uid, id: c.id, level: c.level }));
  cmp('cards (uid/id/level)', cards(a), cards(b));
  cmp('equipped', a.equipped, b.equipped);
  const mach = (s) => [...s.machines].sort((p, q) => p.uid - q.uid).map((m) => ({ uid: m.uid, type: m.type, level: m.level, pad: m.pad }));
  cmp('machines', mach(a), mach(b));
  cmp('machineStock', a.machineStock, b.machineStock);
  cmp('padsBuilt', a.padsBuilt || [], b.padsBuilt || []);
  // the crew keeps building during the reload, so a running build may have finished
  const stations = (s) => [...new Set([...Object.keys(s.stations || {}).filter((k) => s.stations[k]?.built), ...(s.stationBuild ? [s.stationBuild.id] : [])])].sort();
  cmp('stations (built or being built)', stations(a), stations(b));
  if (b.stationBuild) cmp('stationBuild.until', a.stationBuild?.until, b.stationBuild.until, 5000);
  cmp('rock.tier', a.rock.tier, b.rock.tier);
  cmp('rock.layer', a.rock.layer, b.rock.layer);
  cmp('rock.phase', a.rock.phase, b.rock.phase);
  cmp('rock.hp', a.rock.hp, b.rock.hp, 1e-6);
  cmp('rock.maxHp', a.rock.maxHp, b.rock.maxHp);
  cmp('chest', a.chest, b.chest);
  cmp('nextUid', a.nextUid, b.nextUid);
  cmp('stats.layersBroken', a.stats.layersBroken, b.stats.layersBroken);
  cmp('stats.chestsOpened', a.stats.chestsOpened, b.stats.chestsOpened);
  cmp('stats.playTime', a.stats.playTime, b.stats.playTime, 1.0);
  return diffs;
}
async function reloadAndVerify(label, baseUrl) {
  const prevPhase = phaseName;
  phaseName = `reload:${label}`;
  await drain();
  const before = await page.evaluate(() => {
    window.__bv.debug.setTimeScale(0); // freeze the background loop so nothing changes before unload
    return { snap: window.__bv.debug.snapshot(), mods: { ...window.__bv.ctx.cards.getModifiers() } };
  });
  const w0 = Date.now();
  await page.goto(baseUrl, { waitUntil: 'load' });
  await waitForBv();
  await page.waitForTimeout(150);
  const after = await page.evaluate(() => ({
    snap: window.__bv.debug.snapshot(),
    mods: { ...window.__bv.ctx.cards.getModifiers() },
    started: window.__bv.ctx.ui.isStarted ? window.__bv.ctx.ui.isStarted() : null,
    title: (document.getElementById('bv-ui') || document.body).innerText.slice(0, 300),
  }));
  const diffs = diffSaves(before.snap, after.snap);
  if (JSON.stringify(before.mods) !== JSON.stringify(after.mods)) diffs.push({ field: 'card modifiers (derived)', before: before.mods, after: after.mods });
  const rec = { label, diffs, game: before.snap.stats.playTime, reloadMs: Date.now() - w0, rock: before.snap.rock, gold: before.snap.gold, cards: before.snap.cards.length, machines: before.snap.machines.length };
  report.reloads.push(rec);
  assert(diffs.length === 0, `save survives a reload identically (${label})`, diffs);
  if (after.started) finding('warn', 'ui', 'after a reload the game was already started (no title / continue screen)');
  if (!/continue/i.test(after.title)) finding('info', 'ui', 'title screen after reload does not say "Continue"', after.title.slice(0, 120));
  await shot(`reload-${label}-title`);
  await startGame();
  await drain();
  phaseName = prevPhase;
  return rec;
}

// ------------------------------------------------------------------------------------------------ the playthrough
async function playthrough(baseUrl) {
  const freshUrl = baseUrl + (baseUrl.includes('?') ? '&' : '?') + 'fresh';
  phaseName = 'boot';
  const w0 = Date.now();
  await page.goto(freshUrl, { waitUntil: 'load' });
  await waitForBv();
  report.meta.bootMs = Date.now() - w0;
  D = normalizeData(await page.evaluate(() => {
    const d = window.__bv.data;
    const pick = {};
    for (const k of ['PLAYER', 'LAYERS', 'CARDS', 'RARITIES', 'MACHINES', 'MACHINE_ORDER', 'FIRST_CHEST', 'VEINS_PER_LAYER', 'VEIN_SHATTER_THRESHOLD', 'TIER_HP_MULT', 'EQUIP_SLOTS', 'MAX_CARD_LEVEL', 'MAX_MACHINE_LEVEL', 'LEVEL_VALUE_MULT', 'LAYOUT', 'STATIONS']) pick[k] = d[k];
    return JSON.parse(JSON.stringify(pick));
  }));
  report.meta.layers = D.LAYERS.map((l) => ({ key: l.key, name: l.name, hp: l.hp }));
  await page.waitForTimeout(300);
  const pre = await page.evaluate(() => ({
    started: window.__bv.ctx.ui.isStarted ? window.__bv.ctx.ui.isStarted() : null,
    text: (document.getElementById('bv-ui') || document.body).innerText.slice(0, 300),
    fresh: window.__bv.state.stats.layersBroken === 0 && window.__bv.state.gold === 0 && window.__bv.state.cards.length === 0,
  }));
  assert(pre.fresh, '?fresh starts from an empty save');
  assert(pre.started === false || pre.started == null, 'title screen shown before starting');
  await shot('title', { fastToo: true });

  phaseName = 'start';
  const inst = await startGame();
  playWall0 = Date.now();
  report.meta.weakSpotApi = inst.hasWeakApi;
  if (!inst.hasWeakApi) finding('info', 'rock', 'ctx.rock.getWeakSpots() not available — bot finds weak spots by ray-scanning the rock (raycast().weakSpot)');
  assert(await page.evaluate(() => window.__bv.ctx.ui.inputActive()), 'input active after debug.start()');
  await pt('viewpoint', 'rock');
  await shot('spawn', { fastToo: true });
  await objectiveCheck('mine', 'start');
  await healthCheck('start');

  // ---------------------------------------------------------------- layer 1: mine with the starter pickaxe
  phaseName = 'layer1';
  await mineUntil({ untilHpFrac: 0.5, label: 'layer 1 to 50%' });
  await shot('mid-damage');
  await mineUntil({ label: 'layer 1', maxGame: 300 });
  let s = await snap();
  assert(s.state.rock.phase === 'broken', 'layer 1 breaks', { phase: s.state.rock.phase, hp: s.state.rock.hp });
  assert(JSON.stringify(s.state.chest?.cards?.map((c) => c.id)) === JSON.stringify(D.FIRST_CHEST.cards.map((c) => c.id)), 'first chest holds the fixed FIRST_CHEST cards', s.state.chest);
  await objectiveCheck('chest', 'layer 1 broken');
  await pt('viewpoint', 'chest');
  await shot('split-chest', { fastToo: true });

  // ---------------------------------------------------------------- chest → equip
  phaseName = 'first-chest';
  const plan0 = bestLoadout(D, [...s.state.cards, ...s.state.chest.cards.map((c, i) => ({ ...c, uid: s.state.nextUid + i }))], [], STRAT, layerDef(D, 1, 1).hp);
  const c1 = await openAndCollectChest({ screenshotName: 'card-reveal', equipFromChest: plan0.uids.slice(0, 1) });
  assert(c1 && c1.after.state.cards.length === D.FIRST_CHEST.cards.length, `first chest grants ${D.FIRST_CHEST.cards.length} cards`, c1?.after.state.cards);
  assert(c1 && c1.after.state.gold === D.FIRST_CHEST.gold, `first chest grants ${D.FIRST_CHEST.gold} gold`, c1?.after.state.gold);
  await objectiveCheck(c1?.collected.state.stats.firstEquipAt == null ? 'equip' : 'build-shop', 'first chest collected');

  phaseName = 'equip';
  s = await snap();
  const lo = bestLoadout(D, s.state.cards, s.state.machines, STRAT, layerHpOf(s));
  await equipLoadout(lo.uids, 'best loadout');
  s = await snap();
  assert(s.state.equipped.filter((u) => u != null).length >= 1, 'at least one card equipped', s.state.equipped);
  await objectiveCheck('build-shop', 'equipped');
  await healthCheck('equipped');

  // ---------------------------------------------------------------- the Build Board: nothing but the rock at first
  phaseName = 'build-board';
  s = await snap();
  assert(CORE_STATIONS.every((id) => !isBuilt(s, id)), 'a new game starts without stations', s.state.stations);
  // walk up to where the Sell Counter will stand: it has to send us to the Build Board
  const started = await boardVisit('first station', { at: 'shop' });
  if (!assert(started, 'the Sell Counter is affordable after the first chest', { shards: s.state.shards, gold: s.state.gold })) return;
  assert((await snap()).state.stationBuild?.id === 'shop', 'the Sell Counter takes time to build', (await snap()).state.stations);
  await healthCheck('building');

  // ---------------------------------------------------------------- layer 2: mine on while the crew builds
  phaseName = 'layer2';
  await pt('viewpoint', 'rock');
  await dwell(0.9, 0); // rock rise
  await shot('layer-2');
  await mineUntil({ label: 'layer 2', maxGame: 1800, midTrips: true });
  await drain();
  s = await snap();
  assert(s.state.rock.phase === 'broken' && s.state.rock.layer === 1, 'layer 2 breaks', s.state.rock);
  assert(isBuilt(s, 'shop'), 'the Sell Counter is built while mining layer 2', s.state.stationBuild);
  await pt('viewpoint', 'chest');
  await shot('layer-2-broken');

  // ---------------------------------------------------------------- reload #1 (chest waiting)
  await reloadAndVerify('chest-waiting', baseUrl);

  if (ARGS.noCore) return;

  // ---------------------------------------------------------------- continue to the Crystal Core
  phaseName = 'to-core';
  let reload2Done = false;
  let coreShot = false;
  for (let guard = 0; guard < 40; guard++) {
    s = await snap();
    if (s.state.stats.tierCompleteAt != null && s.state.rock.phase !== 'broken') break;
    if (s.state.rock.phase === 'broken') {
      const L = layerDef(D, s.state.rock.tier, s.state.rock.layer);
      const isCore = !!L.isCore;
      const res = await openAndCollectChest({ screenshotName: isCore ? 'core-chest' : null });
      if (isCore && res) {
        const gotHeart = res.after.state.cards.some((c) => c.id === 'heart_of_vault');
        assert(gotHeart, 'core chest grants Heart of the Vault', res.after.state.chest);
        await objectiveCheck('deeper', 'core chest collected');
        await pt('viewpoint', 'rock'); await dwell(1, 0);
        await shot('tier-2');
        break;
      }
      phaseName = `manage-L${s.state.rock.layer + 2}`;
      await manage();
      continue;
    }
    // intact: mine this layer
    const L = layerDef(D, s.state.rock.tier, s.state.rock.layer);
    phaseName = `layer${s.state.rock.layer + 1}${s.state.rock.tier > 1 ? `-t${s.state.rock.tier}` : ''}`;
    await pt('viewpoint', 'rock');
    await dwell(0.9, 0);
    if (L.isCore && !coreShot) { coreShot = true; await shot('crystal-core', { fastToo: true }); }
    else await shot(`layer-${s.state.rock.layer + 1}`);
    if (!reload2Done && s.state.rock.layer === 2) {
      await mineUntil({ untilHpFrac: 0.5, label: `layer ${s.state.rock.layer + 1} to 50%`, midTrips: true });
      await reloadAndVerify('mid-layer', baseUrl);
      reload2Done = true;
      const st0 = (await drain()).counters.strikes;
      await mineUntil({ label: `layer ${s.state.rock.layer + 1} (after reload)`, maxGame: ARGS.maxGameMin * 60, midTrips: true });
      const st1 = (await drain()).counters.strikes;
      if ((await snap()).state.machines.length) assert(st1 > st0, 'machines keep working after a reload', { strikes: st1 - st0 });
    } else {
      await mineUntil({ label: `layer ${s.state.rock.layer + 1}`, maxGame: ARGS.maxGameMin * 60, midTrips: true });
    }
    await drain();
    s = await snap();
    if (L.isCore) {
      phaseName = 'core-breached';
      assert(s.state.stats.tierCompleteAt != null, 'Crystal Core breach sets stats.tierCompleteAt');
      await objectiveCheck('chest', 'core breached');
      await pt('viewpoint', 'chest');
      await shot('core-breached', { fastToo: true });
    } else {
      await pt('viewpoint', 'chest');
      await shot(`layer-${s.state.rock.layer + 1}-broken`);
    }
  }
  s = await snap();
  for (const id of CORE_STATIONS) assert(isBuilt(s, id), `the ${stationDef(id).name} was built`, s.state.stationBuild);
  assert(s.state.stats.upgrades >= 1, 'a card was upgraded at the forge');
  assert(s.state.stats.cardsSold >= 1, 'a spare card was sold at the counter');
  assert(s.state.machines.length >= 1, 'a machine was bought and placed on a pad', { gold: s.state.gold, stock: s.state.machineStock });
  const worked = mergedLayers().reduce((a, L) => ({ strikes: a.strikes + L.strikes, damage: a.damage + L.dmg.machine }), { strikes: 0, damage: 0 });
  assert(worked.strikes > 0 && worked.damage > 0, 'machines struck the rock and damaged it', worked);
  assert(s.state.stats.tierCompleteAt != null, 'Crystal Core breached (tier 1 complete)', { rock: s.state.rock, playTime: s.state.stats.playTime });
}

async function manage() {
  await boardVisit('next station');
  await equipBest('new cards');
  const ups = await forgeVisit('spend shards');
  if (ups) await equipBest('after upgrades');
  const s = await snap();
  if (!isBuilt(s, 'shop')) return;
  const dupes = duplicateCards(s.state.cards, s.state.equipped);
  const firstSale = s.state.stats.cardsSold === 0 && spareCards(s).length > 0;   // the tutorial's "sell a spare card"
  // would selling spares unlock the best machine plan?
  const best = isBuilt(s, 'workshop') ? nextMachine(s) : null;
  const spareValue = spareCards(s).reduce((a, c) => a + cardSellValue(D, c), 0);
  const needGold = best && best.cost > s.state.gold && best.cost <= s.state.gold + spareValue;
  if (dupes.length || needGold || firstSale) {
    await shopVisit({ requireSale: firstSale, buyType: needGold && best.kind === 'buy' ? best.type : null, raise: needGold ? best.cost : 0, why: needGold ? `gold for ${D.MACHINES[best.type].name}` : 'manage' });
  }
  await padsVisit('manage');
  await equipBest('machines changed');
}

// ------------------------------------------------------------------------------------------------ build mode
async function buildCheck() {
  phaseName = 'build';
  const t0 = Date.now();
  const r = spawnSync(process.execPath, ['scripts/build.mjs'], { cwd: ROOT, encoding: 'utf8' });
  report.meta.buildMs = Date.now() - t0;
  report.meta.buildOutput = (r.stdout || '').trim();
  if (!assert(r.status === 0, 'npm run build succeeds', firstLine(r.stderr) || r.status)) return;
  const file = path.join(ROOT, 'dist/bedrock-vault.html');
  if (!assert(fs.existsSync(file), 'dist/bedrock-vault.html exists')) return;
  report.meta.buildBytes = fs.statSync(file).size;
  const url = pathToFileURL(file).href;
  report.meta.url = url;
  const w0 = Date.now();
  await page.goto(`${url}?fresh`, { waitUntil: 'load' });
  await waitForBv();
  report.meta.bootMs = Date.now() - w0;
  D = normalizeData(await page.evaluate(() => JSON.parse(JSON.stringify({ PLAYER: window.__bv.data.PLAYER, LAYERS: window.__bv.data.LAYERS, CARDS: window.__bv.data.CARDS, RARITIES: window.__bv.data.RARITIES, MACHINES: window.__bv.data.MACHINES, FIRST_CHEST: window.__bv.data.FIRST_CHEST, LAYOUT: window.__bv.data.LAYOUT }))));
  await page.waitForTimeout(300);
  await shot('build-title', { fastToo: true });
  phaseName = 'build-play';
  await startGame();
  playWall0 = Date.now();
  await pt('viewpoint', 'rock');
  await shot('build-spawn', { fastToo: true });
  await mineUntil({ label: 'build layer 1', maxGame: 300 });
  const s = await snap();
  assert(s.state.rock.phase === 'broken', 'built game: first layer breaks', s.state.rock);
  const c = await openAndCollectChest({ screenshotName: 'build-card-reveal' });
  assert(!!c, 'built game: chest opens and collects');
  await healthCheck('build');
}

// ------------------------------------------------------------------------------------------------ report rendering
function computeMilestones() {
  const first = (ev, pred = () => true) => allLog.find((e) => e.ev === ev && pred(e));
  const M = report.milestones;
  const put = (k, e, note) => { if (e) M[k] = { game: round1(e.t), wall: e.wallRel != null ? round1(e.wallRel) : null, ...(note ? { note } : {}) }; };
  const swing = first('player:swing');
  put('firstSwing', swing);
  put('firstHit', first('rock:hit'));
  const brk = first('rock:break');
  put('firstBreak', brk);
  if (swing && brk) M.firstSwingToBreak = round1(brk.t - swing.t);
  const open = first('chest:open');
  put('firstChestOpen', open);
  put('chestPanelOpen', first('ui:panelOpen', (e) => e.p.id === 'chest'));
  if (open) {
    const flips = allLog.filter((e) => e.ev === 'card:flip' && e.t >= open.t - 0.01);
    const n = D.FIRST_CHEST.cards.length;
    if (flips.length >= n) put('firstCardsFlipped', flips[n - 1]);
    else {
      put('firstCardsFlipped', first('ui:panelOpen', (e) => e.p.id === 'chest'), 'no card:flip events — using chest panel open');
      finding('info', 'chest', 'no card:flip events emitted during the chest reveal (audio hook missing?)');
    }
  }
  put('firstEquip', first('card:equipped'));
  put('firstUpgrade', first('card:upgraded'));
  put('firstSell', first('card:sold'));
  for (const id of CORE_STATIONS) put(`${id}Built`, first('station:built', (e) => e.p.id === id));
  put('firstMachineBought', first('machine:bought'));
  put('firstMachinePlaced', first('machine:placed'));
  put('layer2Break', first('rock:break', (e) => e.p.layerIndex === 1 && (e.p.tier ?? 1) === 1));
  put('coreBreach', first('tier:complete'));
  M.timeline = allLog.filter((e) => !['ui:panelClose', 'rock:vein', 'save:loaded'].includes(e.ev)).map((e) => ({ ev: e.ev, game: round1(e.t), wall: e.wallRel != null ? round1(e.wallRel) : null, p: e.p }));
}
const round1 = (x) => (x == null ? null : Math.round(x * 10) / 10);

/** Design targets (docs/COZY_TYCOON_REWORK.md §3.8: the first core takes about an hour) — keep in sync with TARGETS in tests/balance-sim.mjs. */
const PACING = { cardsFlipped: 60, upgradeAfterChest: 600, firstPiston: 20 * 60, layers: [null, [180, 480], [600, 1500], [1200, 2700]], core: [45 * 60, 75 * 60], coreMachineShare: [45, 75] };
function pacingFindings() {
  const M = report.milestones;
  const g = (k) => M[k]?.game;
  if (g('firstCardsFlipped') != null && g('firstCardsFlipped') > PACING.cardsFlipped) finding('balance', 'pacing', `first chest cards flipped at ${g('firstCardsFlipped')}s (target ≤ ${PACING.cardsFlipped} s)`);
  if (g('firstUpgrade') != null && g('firstChestOpen') != null && g('firstUpgrade') - g('firstChestOpen') > PACING.upgradeAfterChest) finding('balance', 'pacing', `first upgrade ${round1(g('firstUpgrade') - g('firstChestOpen'))}s after the first chest (target ≤ ${PACING.upgradeAfterChest} s)`);
  if (g('firstMachinePlaced') != null && g('firstMachinePlaced') > PACING.firstPiston * 1.1) finding('balance', 'pacing', `first machine placed at ${fmtTime(g('firstMachinePlaced'))} (target ≈ ${fmtTime(PACING.firstPiston)})`);
  const core = g('coreBreach');
  if (core != null && (core < PACING.core[0] || core > PACING.core[1])) finding('balance', 'pacing', `Crystal Core breached at ${fmtTime(core)} game time (target ${fmtTime(PACING.core[0])}–${fmtTime(PACING.core[1])}) — see tests/balance-sim.mjs`);
  for (const L of report.layers) {
    if (L.tier !== 1 || L.duration == null) continue;
    const tg = PACING.layers[L.layer];
    if (tg && (L.duration < tg[0] * 0.9 || L.duration > tg[1] * 1.1)) finding('balance', 'pacing', `${L.name} took ${fmtTime(L.duration)} (target ${fmtTime(tg[0])}–${fmtTime(tg[1])})`);
    if (L.layer === D.LAYERS.length - 1 && L.machineShare != null && (L.machineShare < PACING.coreMachineShare[0] || L.machineShare > PACING.coreMachineShare[1])) finding('balance', 'machines', `machines dealt ${L.machineShare}% of the Crystal Core (target ${PACING.coreMachineShare[0]}–${PACING.coreMachineShare[1]}%)`);
  }
  const b = report.bot?.bot;
  if (b && b.weakIntended >= 10) {
    const taken = b.weakIntended - b.weakTooFar - b.weakNoneKnown;
    report.milestones.weakSpots = { eligibleSwings: b.weakEligible, intended: b.weakIntended, taken, tooFar: b.weakTooFar, noneVisible: b.weakNoneKnown, avgWalkPerWeakSwing: taken ? round1(b.weakWalk / taken) : null };
    if (taken / b.weakIntended < 0.6) finding('balance', 'rock', `only ${Math.round((100 * taken) / b.weakIntended)}% of intended weak-spot swings were worth taking (${b.weakTooFar} too far to walk to, ${b.weakNoneKnown} with no spot visible) — weak spots relocate too far from the player`);
    if (taken && b.weakWalk / taken > 1.5) finding('balance', 'rock', `players walk ${round1(b.weakWalk / taken)} m per weak-spot hit on average — consider relocating spots near the player's current position`);
  }
  const fin = report.final?.state;
  if (fin && report.milestones.coreBreach && fin.shards > 150) finding('balance', 'economy', `${fin.shards} ore shards unspent at the end of tier 1 (nothing useful left to upgrade for the equipped loadout)`);
}

function finalizeLayers() {
  const names = Object.fromEntries((D?.LAYERS || []).map((l, i) => [i, l.name]));
  report.layers = mergedLayers().filter((L) => L.breakT != null || L.dmg.player + L.dmg.machine > 0).map((L) => {
    const total = Object.values(L.dmg).reduce((a, b) => a + b, 0);
    const start = L.layer === 0 && L.tier === 1 ? (report.milestones.firstSwing?.game ?? L.startT) : L.startT;
    return {
      key: L.key, tier: L.tier, layer: L.layer, name: (names[L.layer] || L.key) + (L.tier > 1 ? ` ${['', 'I', 'II', 'III', 'IV'][L.tier] || L.tier}` : ''),
      maxHp: L.maxHp, start: round1(start), break: round1(L.breakT), duration: L.breakT != null ? round1(L.breakT - start) : null,
      dmg: Object.fromEntries(Object.entries(L.dmg).map(([k, v]) => [k, Math.round(v)])),
      machineShare: L.maxHp ? Math.round((L.dmg.machine / L.maxHp) * 1000) / 10 : null,
      totalDealt: Math.round(total), swings: L.swings, weakHits: L.weakHits, strikes: L.strikes, resumed: !!L.resumed,
    };
  });
}

function renderMd() {
  const R = report;
  const lines = [];
  const M = R.milestones;
  const ok = R.result === 'pass';
  lines.push(`# Bedrock Vault playtest — ${ok ? 'PASS' : R.result.toUpperCase()}`, '');
  lines.push(`- mode: **${R.meta.mode}**  url: \`${R.meta.url || ''}\`  seed: ${R.meta.args.seed}  accuracy: ${R.meta.args.accuracy}  efficiency: ${R.meta.args.efficiency}${R.meta.args.fast ? '  (--fast)' : ''}`);
  lines.push(`- assertions: ${R.assertions.filter((a) => a.ok).length} passed, **${R.assertions.filter((a) => !a.ok).length} failed**; findings: ${R.findings.length}; console errors: ${R.console.errors.length}; page errors: ${R.pageErrors.length}`);
  lines.push(`- game time played: ${fmtTime(R.meta.gameTime)}; harness wall time: ${fmtTime(R.meta.wallTime)}; boot: ${R.meta.bootMs ?? '—'} ms`);
  if (R.crash) lines.push(`- **CRASH:** ${R.crash}`);
  lines.push('');
  if (R.meta.mode === 'dev') {
    lines.push('## Timeline (game-seconds from the title screen click; wall = harness seconds)', '', '| milestone | game | wall | note |', '|---|---:|---:|---|');
    const rows = [
      ['first swing', 'firstSwing'], ['first hit', 'firstHit'], ['first break (layer 1)', 'firstBreak'], ['first chest opened', 'firstChestOpen'],
      ['chest panel open', 'chestPanelOpen'], ['first chest cards flipped', 'firstCardsFlipped'], ['first equip', 'firstEquip'], ['first upgrade', 'firstUpgrade'],
      ['Sell Counter built', 'shopBuilt'], ['Forge built', 'forgeBuilt'], ['Machine Workshop built', 'workshopBuilt'], ['first sell', 'firstSell'], ['first machine bought', 'firstMachineBought'], ['first machine placed', 'firstMachinePlaced'],
      ['layer 2 broken', 'layer2Break'], ['Crystal Core breached', 'coreBreach'],
    ];
    for (const [label, k] of rows) lines.push(`| ${label} | ${M[k] ? fmtTime(M[k].game) : '—'} | ${M[k]?.wall != null ? M[k].wall.toFixed(1) + ' s' : '—'} | ${M[k]?.note || ''} |`);
    lines.push('', `First swing → first break: **${M.firstSwingToBreak != null ? M.firstSwingToBreak + ' s' : '—'}**.`, '');
  }
  if (R.layers.length) {
    lines.push('## Layers', '', '| layer | HP | start | break | duration | player | echo | vein | machine | machine % | swings | weak hits | strikes |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
    for (const L of R.layers) lines.push(`| ${L.name}${L.resumed ? ' (reloaded)' : ''} | ${L.maxHp} | ${fmtTime(L.start)} | ${fmtTime(L.break)} | ${fmtTime(L.duration)} | ${L.dmg.player} | ${L.dmg.echo} | ${L.dmg.vein} | ${L.dmg.machine} | ${L.machineShare ?? '—'} | ${L.swings} | ${L.weakHits} | ${L.strikes} |`);
    lines.push('');
  }
  if (R.reloads.length) {
    lines.push('## Save / reload', '');
    for (const r of R.reloads) lines.push(`- **${r.label}** at ${fmtTime(r.game)} (layer ${r.rock.layer + 1}, ${r.rock.phase}, hp ${Math.round(r.rock.hp)}, ${r.cards} cards, ${r.machines} machines, ${r.gold}g): ${r.diffs.length ? `**${r.diffs.length} differences** — ${r.diffs.map((d) => d.field).join(', ')}` : 'identical ✓'}`);
    lines.push('');
  }
  const failed = R.assertions.filter((a) => !a.ok);
  lines.push('## Assertions', '');
  if (!failed.length) lines.push(`All ${R.assertions.length} assertions passed.`);
  for (const a of failed) lines.push(`- ✗ [${a.phase}] ${a.msg}${a.details != null ? ` — \`${JSON.stringify(a.details).slice(0, 240)}\`` : ''}`);
  lines.push('');
  lines.push('## Findings', '');
  const order = { bug: 0, balance: 1, warn: 2, info: 3 };
  for (const f of [...R.findings].sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9))) lines.push(`- **${f.severity}** · ${f.area} · ${f.text} _(${f.phase})_`);
  if (!R.findings.length) lines.push('None.');
  lines.push('');
  const hooks = Object.entries(R.hooks);
  if (hooks.length) {
    lines.push('## data-test hooks', '', '| hook | used for | found | missing | fallbacks | no effect |', '|---|---|---:|---:|---:|---:|');
    for (const [k, h] of hooks.sort()) lines.push(`| \`${k}\` | ${h.label} | ${h.found} | ${h.missing}${h.missing && !h.found ? ' ⚠' : ''} | ${h.fallbacks} | ${h.noEffect} |`);
    lines.push('');
  }
  const viaCount = R.steps.reduce((a, s) => ((a[s.via] = (a[s.via] || 0) + 1), a), {});
  lines.push(`UI actions: ${Object.entries(viaCount).map(([k, v]) => `${v} via ${k}`).join(', ') || 'none'}.`, '');
  if (R.objectives.length) {
    lines.push('## Objective tracker', '', '| after | expected | key | text |', '|---|---|---|---|');
    for (const o of R.objectives) lines.push(`| ${o.label} | ${o.expected || '—'} | ${o.key ?? '—'} | ${(o.text || '').replace(/\n/g, ' / ').slice(0, 90)} |`);
    lines.push('');
  }
  lines.push('## Console', '');
  if (!R.console.errors.length && !R.console.warnings.length && !R.pageErrors.length) lines.push('Clean (GL driver noise ignored).');
  for (const e of R.pageErrors) lines.push(`- **pageerror** [${e.phase}] ${e.message}`);
  for (const e of R.console.errors) lines.push(`- **error** ×${e.count} [${e.phase}] ${e.text.slice(0, 200)}`);
  for (const e of R.console.warnings) lines.push(`- warning ×${e.count} [${e.phase}] ${e.text.slice(0, 200)}`);
  for (const n of R.network.slice(0, 10)) lines.push(`- network ${n.status || n.failure} ${n.url}`);
  lines.push('');
  if (R.bot && Object.keys(R.bot).length) {
    const b = R.bot;
    lines.push('## Bot', '', `swings ${b.counters?.swings ?? '—'}, player hits ${b.counters?.playerHits ?? '—'}, weak hits ${b.counters?.weakHits ?? '—'}, crits ${b.counters?.crits ?? '—'}, echoes ${b.counters?.echoes ?? '—'}, misses ${b.counters?.misses ?? '—'}, machine strikes ${b.counters?.strikes ?? '—'}; aimed weak ${b.bot?.weakAimed ?? '—'} / front ${b.bot?.frontAimed ?? '—'}; walked ${Math.round(b.bot?.walkDist ?? 0)} m (${Math.round(b.bot?.walkTime ?? 0)} s); weak-spot scans ${b.bot?.scans ?? 0} (${b.bot?.scans ? Math.round(b.bot.scanMs / b.bot.scans) : 0} ms avg).`, '');
  }
  lines.push('## Screenshots', '');
  for (const s of R.screenshots) lines.push(`- \`${s.file}\` — ${s.name} (${s.phase}, game ${fmtTime(s.game)})`);
  lines.push('');
  return lines.join('\n');
}

function writeReports() {
  fs.mkdirSync(OUT, { recursive: true });
  const base = ARGS.build ? 'report-build' : 'report';
  fs.writeFileSync(path.join(OUT, `${base}.json`), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(OUT, `${base}.md`), renderMd());
  return path.join(OUT, `${base}.md`);
}

// ------------------------------------------------------------------------------------------------ main
async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (/\.png$/.test(f) && (ARGS.build ? f.includes('build') : !f.includes('build'))) fs.unlinkSync(path.join(OUT, f));
  let baseUrl = null;
  if (!ARGS.build) {
    if (ARGS.url) baseUrl = ARGS.url.replace(/[?#].*$/, '');
    else { server = await startServer(ARGS.port); baseUrl = server.url; }
    report.meta.url = baseUrl;
  }
  await launch();
  const wStart = Date.now();
  let crashed = null;
  try {
    if (ARGS.build) await buildCheck();
    else await playthrough(baseUrl);
  } catch (err) {
    if (err instanceof CapError) assert(false, `Crystal Core breached before the caps (${err.message})`);
    else { crashed = err; report.crash = `${err.message}`; report.crashStack = err.stack; assert(false, `playthrough ran to completion (crashed in ${phaseName}: ${firstLine(err.message)})`); }
    await shot('failure', { fastToo: true }).catch(() => {});
  }
  try { await drain(); } catch { /* page gone */ }
  try {
    const h = await pt('health');
    report.final = { gold: h.gold, objective: h.objective, objectiveText: h.objectiveText };
    const s = await snap();
    report.final.state = { gold: s.state.gold, shards: Math.floor(s.state.shards), cards: s.state.cards.map((c) => `${c.id}:L${c.level}`), equipped: s.state.equipped, machines: s.state.machines.map((m) => `${m.type}:L${m.level}@${m.pad}`), rock: s.state.rock, stats: s.state.stats };
    report.meta.gameTime = s.state.stats.playTime;
  } catch { /* ignore */ }
  report.meta.wallTime = (Date.now() - wStart) / 1000;
  report.bot = { counters: lastCounters, bot: lastBot };
  computeMilestones();
  finalizeLayers();
  if (!ARGS.build) pacingFindings();
  assert(report.pageErrors.length === 0, 'no uncaught page errors', report.pageErrors.map((e) => e.message));
  assert(report.console.errors.length === 0, 'no console errors', report.console.errors.map((e) => e.text.slice(0, 160)));
  const missing = Object.entries(report.hooks).filter(([, h]) => h.missing && !h.found).map(([k]) => k);
  if (missing.length) finding('warn', 'hooks', `missing data-test hooks (fell back to ctx.actions): ${missing.join(', ')}`);
  report.result = crashed ? 'crash' : failures ? 'fail' : 'pass';
  const md = writeReports();
  console.log(`\n${report.result.toUpperCase()} — ${report.assertions.length - failures}/${report.assertions.length} assertions, ${report.findings.length} findings. Report: ${path.relative(process.cwd(), md)}`);
  const M = report.milestones;
  if (!ARGS.build) console.log(`first break ${fmtTime(M.firstBreak?.game)} · cards flipped ${fmtTime(M.firstCardsFlipped?.game)} · first upgrade ${fmtTime(M.firstUpgrade?.game)} · first machine ${fmtTime(M.firstMachinePlaced?.game)} · layer 2 ${fmtTime(M.layer2Break?.game)} · core ${fmtTime(M.coreBreach?.game)}`);
  return crashed ? 2 : failures ? 1 : 0;
}

let code = 2;
try { code = await main(); } catch (err) {
  console.error('[playtest] fatal:', err.stack || err.message);
  report.result = 'crash'; report.crash = err.message;
  try { writeReports(); } catch { /* ignore */ }
} finally {
  await browser?.close().catch(() => {});
  server?.proc?.kill();
}
process.exit(code);
