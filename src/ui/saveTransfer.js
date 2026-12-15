// BEDROCK VAULT — "Save File" panel: take your vault to another computer (school Chromebooks first). OWNER: lead.
//
//   ctx.saveFile.open()    the panel (title screen menu → Save File, pause menu → Save file)
// Take it with you:  Download save file (→ the Downloads folder) · Email it to yourself (downloads the file and opens
//                    your mail app with a ready message: you add your own address) · Copy save code (one line of
//                    text to paste anywhere: an email, a Google Doc, Classroom)
// Bring it here:     Load from file · paste a save code → a preview of that vault → "Load this vault" (the vault on
//                    this computer is kept as a backup, and "Restore the previous vault" swaps it back).
// Its own modal (above the title screen and the pause menu); keys typed into it never reach the game.

import { el, injectStyle } from './dom.js';
import { exportFile, exportCode, readAny, install, backupInfo, restoreBackup, quickSummary } from '../core/saveFile.js';

const CSS = `
.bvsf-wrap { position: fixed; inset: 0; z-index: 9000; display: flex; align-items: center; justify-content: center; background: rgba(6,5,4,0.72);
  backdrop-filter: blur(3px); font-family: var(--bv-font, system-ui, sans-serif); color: var(--bv-text, #efe6d8); }
.bvsf { width: min(720px, calc(100vw - 32px)); max-height: calc(100vh - 40px); overflow: auto; padding: 22px 24px 18px; border-radius: 16px;
  background: linear-gradient(180deg, #2a211a, #1b1511); border: 1px solid rgba(255,179,71,0.35); box-shadow: 0 18px 60px rgba(0,0,0,0.6); }
.bvsf h2 { margin: 0; font-size: 22px; letter-spacing: .06em; color: #ffb347; text-transform: uppercase; }
.bvsf .lead { margin: 4px 0 14px; font-size: 13.5px; color: #c9b9a4; }
.bvsf h3 { margin: 16px 0 8px; font-size: 13px; letter-spacing: .08em; text-transform: uppercase; color: #e9d7b8; }
.bvsf .row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.bvsf .act { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 12px 13px; border-radius: 12px; text-align: left; cursor: pointer;
  border: 1px solid rgba(255,179,71,0.35); background: rgba(255,179,71,0.08); color: inherit; font: inherit; }
.bvsf .act:hover { background: rgba(255,179,71,0.18); }
.bvsf .act:focus-visible { outline: 2px solid #ffb347; outline-offset: 2px; }
.bvsf .act b { font-size: 15px; color: #ffd27a; }
.bvsf .act span { font-size: 12px; color: #bfae98; line-height: 1.35; }
.bvsf .act .ic { font-size: 20px; line-height: 1; }
.bvsf textarea { width: 100%; box-sizing: border-box; min-height: 64px; resize: vertical; padding: 9px 10px; border-radius: 10px; font: 12px/1.4 ui-monospace, Menlo, monospace;
  background: rgba(0,0,0,0.35); color: #efe6d8; border: 1px solid rgba(255,255,255,0.14); }
.bvsf .paste { display: flex; gap: 10px; align-items: flex-start; margin-top: 10px; }
.bvsf .paste textarea { flex: 1; }
.bvsf .msg { margin-top: 12px; padding: 10px 12px; border-radius: 10px; font-size: 13px; line-height: 1.45; display: none; }
.bvsf .msg.on { display: block; }
.bvsf .msg.ok { background: rgba(90,200,120,0.12); border: 1px solid rgba(90,200,120,0.4); color: #bff0c8; }
.bvsf .msg.bad { background: rgba(230,80,70,0.12); border: 1px solid rgba(230,80,70,0.45); color: #ffc4bd; }
.bvsf .preview { margin-top: 12px; padding: 12px 14px; border-radius: 12px; border: 1px solid #ffb347; background: rgba(255,179,71,0.1); display: none; }
.bvsf .preview.on { display: block; }
.bvsf .preview .t { font-weight: 800; color: #ffd27a; font-size: 15px; }
.bvsf .preview .s { font-size: 13px; color: #e2d3bd; margin: 4px 0 8px; }
.bvsf .preview .w { font-size: 12px; color: #c9b9a4; margin-bottom: 10px; }
.bvsf .foot { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: 16px; font-size: 12px; color: #9d8e7b; }
.bvsf .linkbtn { background: none; border: 0; color: #ffb347; font: inherit; font-size: 12px; text-decoration: underline; cursor: pointer; padding: 0; }
.bvsf .codebox { display: none; margin-top: 10px; }
.bvsf .codebox.on { display: block; }
@media (max-width: 560px) { .bvsf .row { grid-template-columns: 1fr; } }
`;

const fmtInt = (n) => Math.floor(n || 0).toLocaleString('en-US');
const fmtTime = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}h ${m}m` : `${m}m`; };
const describe = (S) => `Day ${S.day} · ${fmtInt(S.gold)} gold · ${fmtInt(S.shards)} ore shards · ${S.tier > 1 ? `Tier ${S.tier} · ` : ''}Layer ${S.layer} · ${S.machines} machine${S.machines === 1 ? '' : 's'} · ${S.gems} gems · ${fmtTime(S.playTime)} played`;
const when = (iso) => { try { const d = new Date(iso); return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); } catch { return ''; } };

export function create(ctx) {
  injectStyle('bv-savefile', CSS);
  const KEY = ctx.data?.SAVE_KEY || 'bedrock-vault-save-v1';
  let wrap = null, keyGuard = null;

  function close() {
    if (!wrap) return;
    wrap.remove(); wrap = null;
    if (keyGuard) { window.removeEventListener('keydown', keyGuard, true); window.removeEventListener('keyup', keyGuard, true); keyGuard = null; }
  }

  function download(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = el('a', { href: url, download: name, style: { display: 'none' } });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function open() {
    if (wrap) return;
    try { ctx.save?.saveNow?.(); } catch { /* still exportable from memory */ }
    const msg = el('div.msg');
    const say = (text, ok = true) => { msg.className = `msg on ${ok ? 'ok' : 'bad'}`; msg.textContent = text; };
    const codeArea = el('textarea', { readOnly: true, 'aria-label': 'Your save code', 'data-test': 'save-code-out' });
    const codeBox = el('div.codebox', el('div', { style: { fontSize: '12px', color: '#bfae98', marginBottom: '6px' } }, 'Your save code — select it all and copy it (Ctrl+C) if copying didn\'t work:'), codeArea);
    let code = null;
    const getCode = async () => (code ||= await exportCode(ctx.state));

    // ---- take it with you
    const btnDownload = el('button.act', { type: 'button', 'data-test': 'save-download', onclick: () => {
      try {
        const f = exportFile(ctx.state);
        download(f.name, f.text);
        say(`Saved “${f.name}” to your Downloads folder. On a Chromebook: Files app → Downloads. Bring it to the other computer (email, Google Drive or a USB stick) and choose “Load from file” there.`);
        ctx.events?.emit?.('save:exported', { how: 'file' });
      } catch (err) { say(`Couldn't make the file: ${err.message || err}`, false); }
    } }, el('span.ic', '⬇'), el('b', 'Download save file'), el('span', 'A small .json file in your Downloads folder.'));

    const btnEmail = el('button.act', { type: 'button', 'data-test': 'save-email', onclick: async () => {
      try {
        const f = exportFile(ctx.state);
        download(f.name, f.text);
        const c = await getCode();
        const S = quickSummary(ctx.state);
        const inline = c.length <= 1800;   // long mailto links get cut off by some mail apps: then the file carries it
        const body = [
          'My BEDROCK VAULT save', describe(S), '',
          'To load it on another computer: open BEDROCK VAULT → Save File → Load from file and pick the attached file',
          inline ? '— or paste this whole save code into "Paste a save code":' : `(${f.name}, in the Downloads folder — attach it to this email).`,
          ...(inline ? ['', c] : []),
        ].join('\n');
        const href = `mailto:?subject=${encodeURIComponent(`BEDROCK VAULT save — Day ${S.day}`)}&body=${encodeURIComponent(body)}`;
        const a = el('a', { href, style: { display: 'none' } }); document.body.appendChild(a); a.click(); a.remove();
        say(inline
          ? 'Your mail app should open with a message ready — type your own email address and send it. The save code is in the message, and the file is in Downloads if you want to attach it too.'
          : `Your mail app should open with a message ready — type your own email address, attach “${f.name}” from your Downloads folder, and send it. (No mail app? Use “Download save file” and attach it in Gmail yourself.)`);
        ctx.events?.emit?.('save:exported', { how: 'email' });
      } catch (err) { say(`Couldn't prepare the email: ${err.message || err}`, false); }
    } }, el('span.ic', '✉'), el('b', 'Email it to yourself'), el('span', 'Downloads the file and opens a ready-to-send email.'));

    const btnCopy = el('button.act', { type: 'button', 'data-test': 'save-copy', onclick: async () => {
      try {
        const c = await getCode();
        codeArea.value = c;
        let copied = false;
        try { await navigator.clipboard.writeText(c); copied = true; } catch { /* school policies can block the clipboard */ }
        if (!copied) { codeBox.classList.add('on'); codeArea.focus(); codeArea.select(); }
        say(copied
          ? `Save code copied (${fmtInt(c.length)} characters). Paste it into an email to yourself, a Google Doc or Classroom — then on the other computer choose “Paste a save code”.`
          : 'Your browser didn\'t let the game copy — the code is selected below: press Ctrl+C to copy it.', copied);
        ctx.events?.emit?.('save:exported', { how: 'code' });
      } catch (err) { say(`Couldn't make the code: ${err.message || err}`, false); }
    } }, el('span.ic', '⧉'), el('b', 'Copy save code'), el('span', 'One line of text — paste it in an email or a doc.'));

    // ---- bring it here
    const preview = el('div.preview', { 'data-test': 'save-preview' });
    let pending = null;
    async function stage(text, from) {
      preview.classList.remove('on'); pending = null;
      try {
        const { save, saved } = await readAny(text);
        pending = save;
        const S = quickSummary(save);
        preview.innerHTML = '';
        preview.append(
          el('div.t', 'Load this vault?'),
          el('div.s', describe(S), saved ? ` · saved ${when(saved)}` : ''),
          el('div.w', 'It replaces the vault on this computer. Yours is kept as a backup, so you can switch back.'),
          el('div', { style: { display: 'flex', gap: '10px' } },
            el('button.bv-btn.good', { type: 'button', 'data-test': 'save-load-confirm', onclick: commit }, 'Load this vault'),
            el('button.bv-btn', { type: 'button', onclick: () => { preview.classList.remove('on'); pending = null; msg.className = 'msg'; } }, 'Cancel')));
        preview.classList.add('on');
        say(`Read the save ${from}. Check it's the right vault, then press “Load this vault”.`);
      } catch (err) { say(err.message || String(err), false); }
    }
    function commit() {
      if (!pending) return;
      try {
        ctx.save?.suspend?.();          // nothing may write the old vault back over it while the page reloads
        install(pending, KEY);
        say('Loaded! Restarting the game with your vault…');
        ctx.events?.emit?.('save:imported', {});
        setTimeout(() => location.reload(), 500);
      } catch (err) { say(`Couldn't load it here: ${err.message || err} (is storage turned off for this site?)`, false); }
    }
    const fileIn = el('input', { type: 'file', accept: '.json,.txt,.bvsave,application/json,text/plain', style: { display: 'none' }, 'data-test': 'save-file-input',
      onchange: async () => {
        const f = fileIn.files?.[0];
        if (!f) return;
        if (f.size > 8e6) { say('That file is far too big to be a save.', false); return; }
        await stage(await f.text(), `from “${f.name}”`);
        fileIn.value = '';
      } });
    const btnLoad = el('button.act', { type: 'button', 'data-test': 'save-load-file', onclick: () => fileIn.click() },
      el('span.ic', '📂'), el('b', 'Load from file'), el('span', 'Pick the save file (look in Downloads, or save the email attachment first).'));
    const pasteArea = el('textarea', { placeholder: 'Paste a save code here (it starts with BV1.)', 'aria-label': 'Paste a save code', 'data-test': 'save-paste' });
    const btnPaste = el('button.bv-btn', { type: 'button', 'data-test': 'save-paste-load', onclick: () => stage(pasteArea.value, 'from the code') }, 'Load code');

    // ---- restore the previous vault
    const bk = backupInfo(KEY);
    const restore = bk ? el('button.linkbtn', { type: 'button', 'data-test': 'save-restore', onclick: () => {
      if (!restore.dataset.armed) { restore.dataset.armed = '1'; restore.textContent = 'Click again to swap back to the previous vault'; return; }
      ctx.save?.suspend?.();
      if (restoreBackup(KEY)) { say('Swapped back — restarting…'); setTimeout(() => location.reload(), 400); }
    } }, `Restore the previous vault (${describe(bk.summary).split(' · ').slice(0, 3).join(' · ')})`) : null;

    const panel = el('div.bvsf', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Save file' },
      el('h2', 'Save File'),
      el('div.lead', 'Your vault lives in this browser. Take it to another computer — a school Chromebook, home, a friend\'s — and carry on where you left off.'),
      el('h3', 'Take it with you'),
      el('div.row', btnDownload, btnEmail, btnCopy),
      codeBox,
      el('h3', 'Bring a vault here'),
      el('div.row', { style: { gridTemplateColumns: '1fr 2fr' } }, btnLoad,
        el('div', el('div.paste', pasteArea, btnPaste))),
      fileIn, preview, msg,
      el('div.foot', restore || el('span', 'Tip: download a fresh copy now and then — clearing the browser\'s data clears the vault too.'),
        el('button.bv-btn', { type: 'button', 'data-test': 'save-close', onclick: close }, 'Close')));
    wrap = el('div.bvsf-wrap', { 'data-test': 'save-panel', onmousedown: (e) => { if (e.target === wrap) close(); } }, panel);
    document.body.appendChild(wrap);
    // the title screen and the game listen for keys on window: keep them out while this is open (typing still works)
    keyGuard = (e) => {
      if (e.type === 'keydown' && e.key === 'Escape') { e.preventDefault(); close(); }
      e.stopPropagation();
    };
    window.addEventListener('keydown', keyGuard, true);
    window.addEventListener('keyup', keyGuard, true);
    btnDownload.focus();
  }

  return { open, close, isOpen: () => !!wrap };
}
