// BEDROCK VAULT — word-level diff + number highlighting for card text. OWNER: agent 3 (cards & forge).
//
//   tokenize(text)        → ['Every', ' ', 'swing', …]  (words and the whitespace between them)
//   isNumberToken(word)   → true for "+60%", "×3", "5th", "15%", "2" (trailing punctuation ignored)
//   diffWords(a, b)       → { a: [{ t, changed }], b: [{ t, changed }] }  LCS on words; whitespace never "changes"

export function tokenize(text) { return String(text).split(/(\s+)/).filter((t) => t.length); }

const NUM_RE = /^[+×x−-]?\d+(?:\.\d+)?(?:%|st|nd|rd|th)?$/;
export function isNumberToken(word) {
  const w = String(word).replace(/[.,;:!)]+$/, '').replace(/^\(/, '');
  return NUM_RE.test(w);
}

/** Comparison key: ignores trailing punctuation and a plural "s" ("spot." ≡ "spots."), so only real changes light up. */
const key = (t) => t.replace(/[.,;:!]+$/, '').replace(/(\D)s$/, '$1');

export function diffWords(a, b) {
  const A = tokenize(a), B = tokenize(b);
  const KA = A.map(key), KB = B.map(key);
  const n = A.length, m = B.length;
  // LCS table (texts are short: < 40 tokens)
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      L[i][j] = KA[i] === KB[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    }
  }
  const ra = A.map((t) => ({ t, changed: true }));
  const rb = B.map((t) => ({ t, changed: true }));
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (KA[i] === KB[j]) { ra[i].changed = false; rb[j].changed = false; i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  for (const r of [ra, rb]) for (const tok of r) if (/^\s+$/.test(tok.t)) tok.changed = false;
  // whitespace between two changed words reads as part of the change
  for (const r of [ra, rb]) {
    for (let k = 1; k < r.length - 1; k++) if (/^\s+$/.test(r[k].t) && r[k - 1].changed && r[k + 1].changed) r[k].changed = true;
  }
  return { a: ra, b: rb };
}
