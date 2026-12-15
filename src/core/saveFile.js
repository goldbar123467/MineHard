// BEDROCK VAULT — moving a save between computers (school Chromebooks first). OWNER: lead.
//
// Two portable forms of the same save:
//   • a SAVE FILE  — bedrock-vault-save-<date>.json: { game: 'bedrock-vault', format: 1, saved: ISO, summary, save }
//                    (plain JSON so it survives any email / Drive / USB stick round trip)
//   • a SAVE CODE  — one line of text to paste into an email or a doc: "BV1." + base64url(gzip(json)) where the
//                    browser can gzip (CompressionStream, every current Chrome / ChromeOS), else "BV0." + base64url(json)
// Loading accepts either form, or a bare state object (an older export / localStorage dump). A loaded save is
// checked, then written over the local one (which is kept under SAVE_KEY + '-backup') and the page reloads, so every
// module starts from it exactly like a normal load (state.js hydrate fills anything missing).
//
//   exportFile(state)          → { name, text }
//   exportCode(state)          → Promise<string>
//   readAny(text)              → Promise<{ save, saved }>   (throws Error with a player-facing message)
//   install(save, key)         → writes it (backing up the current save) — caller reloads
//   backupInfo(key) / restoreBackup(key)

const GAME = 'bedrock-vault';
const FORMAT = 1;

const stamp = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function toB64url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64url(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/]/g, '');
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function pipe(bytes, Stream, kind) {
  const s = new Blob([bytes]).stream().pipeThrough(new Stream(kind));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

/** A plain copy of the state as it is right now (no live references). */
function snapshot(state) {
  const s = JSON.parse(JSON.stringify(state));
  s.lastSeen = Date.now();
  return s;
}

export function exportFile(state) {
  const save = snapshot(state);
  const body = { game: GAME, format: FORMAT, saved: new Date().toISOString(), summary: quickSummary(save), save };
  return { name: `bedrock-vault-save-${stamp()}.json`, text: JSON.stringify(body) };
}

export async function exportCode(state) {
  const json = JSON.stringify({ game: GAME, format: FORMAT, saved: new Date().toISOString(), save: snapshot(state) });
  const bytes = new TextEncoder().encode(json);
  if (typeof CompressionStream === 'function') {
    try { return `BV1.${toB64url(await pipe(bytes, CompressionStream, 'gzip'))}`; } catch { /* fall through */ }
  }
  return `BV0.${toB64url(bytes)}`;
}

/** Parse whatever the player gave us: a save file's text, a save code, or a bare state object. */
export async function readAny(text) {
  const t = String(text || '').trim();
  if (!t) throw new Error('That looks empty — pick your save file or paste the whole save code.');
  let obj = null;
  const code = t.replace(/\s+/g, '');
  if (/^BV[01]\./.test(code)) {
    try {
      let bytes = fromB64url(code.slice(4));
      if (code[2] === '1') {
        if (typeof DecompressionStream !== 'function') throw new Error('old browser');
        bytes = await pipe(bytes, DecompressionStream, 'gzip');
      }
      obj = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      throw new Error('That save code is incomplete or damaged — copy the whole thing (it starts with "BV1.") and try again.');
    }
  } else {
    try { obj = JSON.parse(t); } catch { throw new Error('That isn\'t a BEDROCK VAULT save file. Pick the .json file you downloaded from the game.'); }
  }
  let save = obj, saved = null;
  if (obj && obj.game === GAME && obj.save) { save = obj.save; saved = obj.saved || null; }
  else if (obj && obj.game && obj.game !== GAME) throw new Error('That file is from a different game.');
  check(save);
  if (!saved && save.lastSeen) saved = new Date(save.lastSeen).toISOString();
  return { save, saved };
}

/** Cheap sanity checks so a random JSON file can't wipe a vault. */
function check(s) {
  const bad = (why) => { throw new Error(`That doesn't look like a BEDROCK VAULT save (${why}).`); };
  if (!s || typeof s !== 'object' || Array.isArray(s)) bad('not a save');
  if (typeof s.gold !== 'number' || !(s.gold >= 0)) bad('no gold');
  if (!s.rock || typeof s.rock !== 'object' || !(s.rock.tier >= 1)) bad('no rock');
  if (s.cards != null && !Array.isArray(s.cards)) bad('cards');
  if (s.machines != null && !Array.isArray(s.machines)) bad('machines');
  if (typeof s.version === 'number' && s.version > 99) bad('version');
  if (!(s.version >= 2)) throw new Error('That save is from before the beta. The beta starts everyone with a fresh vault — start a new game instead.');
}

export function quickSummary(s) {
  const n = (o) => Object.values(o || {}).reduce((a, b) => a + (Number(b) || 0), 0);
  return {
    day: s.day?.n || 1, gold: Math.floor(s.gold || 0), shards: Math.floor(s.shards || 0),
    tier: s.rock?.tier || 1, layer: (s.rock?.layer || 0) + 1, machines: (s.machines || []).length,
    gems: n(s.gems?.raw) + n(s.gems?.polished), crew: s.crew?.members?.length || 0, playTime: Math.floor(s.stats?.playTime || 0),
  };
}

export function install(save, key) {
  const cur = localStorage.getItem(key);
  if (cur) localStorage.setItem(`${key}-backup`, JSON.stringify({ at: Date.now(), save: cur }));
  localStorage.setItem(key, JSON.stringify(save));
}
export function backupInfo(key) {
  try {
    const b = JSON.parse(localStorage.getItem(`${key}-backup`) || 'null');
    if (!b?.save) return null;
    return { at: b.at, summary: quickSummary(JSON.parse(b.save)) };
  } catch { return null; }
}
/** Swap the backup back in (the vault it replaces becomes the new backup, so this can be undone too). */
export function restoreBackup(key) {
  const b = JSON.parse(localStorage.getItem(`${key}-backup`) || 'null');
  if (!b?.save) return false;
  const cur = localStorage.getItem(key);
  localStorage.setItem(key, b.save);
  if (cur) localStorage.setItem(`${key}-backup`, JSON.stringify({ at: Date.now(), save: cur }));
  else localStorage.removeItem(`${key}-backup`);
  return true;
}
