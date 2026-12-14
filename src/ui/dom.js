// BEDROCK VAULT — DOM helpers shared by every UI module. OWNER: lead.

/** Create an element: el('div.card.rare', { onclick, style: {...}, dataset: {...} }, child1, 'text', ...) */
export function el(spec, props = {}, ...children) {
  const [tag, ...classes] = spec.split('.');
  const node = document.createElement(tag || 'div');
  if (classes.length) node.className = classes.join(' ');
  if (props && typeof props === 'object' && !(props instanceof Node) && !Array.isArray(props)) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'style' && typeof v === 'object') {
        for (const [sk, sv] of Object.entries(v)) {
          if (sv == null) continue;
          if (sk.startsWith('--')) node.style.setProperty(sk, String(sv)); else node.style[sk] = sv;
        }
      }
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else if (k === 'html') node.innerHTML = v;
      else if (k === 'text') node.textContent = v;
      else if (k in node && k !== 'list') node[k] = v;
      else node.setAttribute(k, v === true ? '' : v);
    }
  } else if (props != null) {
    children.unshift(props);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

const injected = new Set();
/** Inject a <style> block once per id. Each module injects its own CSS. */
export function injectStyle(id, css) {
  if (injected.has(id)) { document.getElementById(`style-${id}`).textContent = css; return; }
  injected.add(id);
  const s = document.createElement('style');
  s.id = `style-${id}`;
  s.textContent = css;
  document.head.appendChild(s);
}

export const fmt = {
  int: (n) => Math.floor(n).toLocaleString('en-US'),
  gold: (n) => `${Math.floor(n).toLocaleString('en-US')}g`,
  pct: (x) => `${Math.round(x * 100)}%`,
  num: (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toString(),
};
