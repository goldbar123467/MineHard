// BEDROCK VAULT — title screen CSS. OWNER: title agent. Uses the shell's CSS variables (--bv-amber, --bv-gold, …).
// Perf rules: no backdrop-filter, no animated filters / box-shadows; the only running animations are opacity /
// transform (compositor-only). Low tier (.lowfx) drops the blend-mode grade and the key-art drift.

export const TITLE_CSS = `
html.bv-title-on #bv-ui > .bv-layer:not([data-layer="title"]):not([data-layer="modal"]):not([data-layer="feedback"]) { visibility: hidden; }
html.bv-title-on #bv-fps { top: 10px; }

#bv-title { position: absolute; inset: 0; pointer-events: none; overflow: hidden; --ts: 1; --serif: Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", "Noto Serif", Tinos, serif;
  font-family: var(--bv-font); color: var(--bv-text); transition: opacity 0.45s ease; }
#bv-title.on { pointer-events: auto; }
#bv-title.gone { opacity: 0; pointer-events: none; }
#bv-title.off { display: none; }
#bv-title button { font-family: inherit; }
#bv-title .bvt-ic { width: 1em; height: 1em; display: block; flex: none; }

/* ---------------------------------------------------------------- backdrop: key art, grade, scrim, grain, veil */
.bvt-keyart { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: opacity 2.8s ease; }
#bv-title:not(.lowfx) .bvt-keyart { animation: bvt-drift 16s ease-out both; }
.bvt-keyart.gone { opacity: 0; }
@keyframes bvt-drift { from { transform: scale(1.08); } to { transform: scale(1.0); } }
.bvt-grade { position: absolute; inset: 0; transition: opacity 1.1s ease;
  background:
    radial-gradient(ellipse 80% 78% at 58% 48%, rgba(0,0,0,0) 38%, rgba(10,6,3,0.5) 72%, rgba(4,2,1,0.9) 100%),
    linear-gradient(180deg, rgba(34,18,6,0.34) 0%, rgba(50,26,8,0.06) 38%, rgba(8,5,2,0.18) 70%, rgba(6,4,2,0.78) 100%); }
.bvt-tint { position: absolute; inset: 0; mix-blend-mode: soft-light; transition: opacity 1.1s ease;
  background: radial-gradient(ellipse 70% 70% at 60% 45%, rgba(255,170,80,0.55), rgba(255,120,40,0.25) 60%, rgba(40,20,60,0.35)); }
.lowfx .bvt-tint { display: none; }
.bvt-scrim { position: absolute; inset: 0; opacity: 0; transition: opacity 0.9s ease;
  background: linear-gradient(90deg, rgba(10,7,4,0.9) 0%, rgba(10,7,4,0.74) calc(300px * var(--ts)), rgba(10,7,4,0.3) calc(560px * var(--ts)), rgba(10,7,4,0) calc(760px * var(--ts))); }
.bvt-grain { position: absolute; inset: 0; opacity: 0.06; background-size: 160px 160px; }
.bvt-motes { position: absolute; inset: 0; width: 100%; height: 100%; transition: opacity 1.2s ease; }
.bvt-veil { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 42%, #24180e 0%, #0b0705 62%, #050302 100%); transition: opacity 1.6s ease; }
#bv-title.ready .bvt-veil { opacity: 0; }
.bvt-fade { position: absolute; inset: 0; background: #060403; opacity: 0; pointer-events: none; transition: opacity 0.35s ease; }

/* ---------------------------------------------------------------- logo (centred on the splash, top-left in the menu) */
.bvt-logo { position: absolute; left: 50%; top: 43%; width: min(640px, 64vw, 92vh); transform: translate(-50%, -62%);
  transition: left 0.85s cubic-bezier(.2,.8,.2,1), top 0.85s cubic-bezier(.2,.8,.2,1), width 0.85s cubic-bezier(.2,.8,.2,1), transform 0.85s cubic-bezier(.2,.8,.2,1), opacity 0.5s; }
.bvt-logo canvas, .bvt-logo img { display: block; width: 100%; height: auto; }
.bvt-tagline { margin-top: -0.4em; text-align: center; font: italic 400 19px/1.3 var(--serif); color: #e9d6b8; letter-spacing: 0.04em;
  text-shadow: 0 2px 10px rgba(0,0,0,0.85), 0 0 1px rgba(0,0,0,0.9); transition: font-size 0.85s, opacity 0.5s; }
.bvt-tagline b { color: var(--bv-amber); font-weight: 400; }
#bv-title.is-menu .bvt-logo { left: calc(40px * var(--ts)); top: calc(20px * var(--ts)); width: calc(430px * var(--ts)); transform: none; }
#bv-title.is-menu .bvt-tagline { font-size: calc(15.5px * var(--ts)); }
#bv-title.is-menu .bvt-scrim { opacity: 1; }

/* ---------------------------------------------------------------- splash: press any key */
.bvt-splash { position: absolute; left: 0; right: 0; top: 72%; text-align: center; transition: opacity 0.45s ease, transform 0.6s ease; }
#bv-title.is-menu .bvt-splash { opacity: 0; transform: translateY(16px); pointer-events: none; }
.bvt-press { display: inline-flex; align-items: center; gap: 18px; font-size: 17px; font-weight: 600; letter-spacing: 0.34em; text-transform: uppercase;
  color: var(--bv-gold); text-shadow: 0 0 16px rgba(255,160,50,0.6), 0 2px 2px rgba(0,0,0,0.8); padding-left: 0.34em; }
.bvt-press::before, .bvt-press::after { content: ''; width: 64px; height: 1px; background: linear-gradient(90deg, rgba(255,179,71,0), var(--bv-amber)); }
.bvt-press::after { transform: scaleX(-1); }
.bvt-pulse { animation: bvt-pulse 2.6s ease-in-out infinite; will-change: opacity; }
@keyframes bvt-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.42; } }
.bvt-splash .bvt-sub { margin-top: 12px; font-size: 13px; letter-spacing: 0.12em; color: var(--bv-muted); text-shadow: 0 1px 3px #000; }
.bvt-splash .bvt-sub b { color: var(--bv-text); font-weight: 600; }
.bvt-loading { display: none; font-size: 13px; letter-spacing: 0.28em; text-transform: uppercase; color: var(--bv-muted); }
.bvt-loading i { display: inline-block; width: 6px; height: 6px; margin: 0 3px; border-radius: 50%; background: var(--bv-amber); animation: bvt-dot 1.2s ease-in-out infinite; will-change: opacity; }
.bvt-loading i:nth-child(2) { animation-delay: 0.2s; } .bvt-loading i:nth-child(3) { animation-delay: 0.4s; }
@keyframes bvt-dot { 0%, 100% { opacity: 0.25; } 50% { opacity: 1; } }
#bv-title:not(.ready) .bvt-loading { display: block; }
#bv-title:not(.ready) .bvt-press, #bv-title:not(.ready) .bvt-splash .bvt-sub { display: none; }

/* ---------------------------------------------------------------- the menu column */
.bvt-col { position: absolute; left: 0; top: 0; width: 440px; transform-origin: 0 0;
  transform: translate(calc(40px * var(--ts)), calc(246px * var(--ts))) scale(var(--ts));
  opacity: 0; visibility: hidden; transition: opacity 0.5s ease 0.15s, visibility 0s linear 0.65s; }
#bv-title.is-menu .bvt-col { opacity: 1; visibility: visible; transition: opacity 0.6s ease 0.35s, visibility 0s; }
#bv-title.is-panel .bvt-col, #bv-title.is-panel .bvt-logo, #bv-title.is-panel .bvt-foot { opacity: 0; pointer-events: none; transition-delay: 0s; }
#bv-title.is-leaving .bvt-col, #bv-title.is-leaving .bvt-logo, #bv-title.is-leaving .bvt-foot { opacity: 0 !important; pointer-events: none; transition: opacity 0.45s ease, left 0.85s, top 0.85s, width 0.85s, transform 0.85s; }
#bv-title.is-leaving .bvt-grade, #bv-title.is-leaving .bvt-tint, #bv-title.is-leaving .bvt-scrim, #bv-title.is-leaving .bvt-motes, #bv-title.is-leaving .bvt-grain { opacity: 0; }
.bvt-page { position: absolute; left: 0; top: 0; width: 100%; opacity: 0; visibility: hidden; transform: translateX(-14px);
  transition: opacity 0.25s ease, transform 0.3s ease, visibility 0s linear 0.3s; }
.bvt-page.cur { opacity: 1; visibility: visible; transform: none; transition: opacity 0.3s ease 0.05s, transform 0.35s cubic-bezier(.2,.8,.2,1) 0.05s, visibility 0s; }
.bvt-col.guard { pointer-events: none; }

/* entrance: items rise in one after another */
#bv-title.is-menu .bvt-page.main.cur > * { animation: bvt-rise 0.55s cubic-bezier(.2,.8,.2,1) both; }
#bv-title.is-menu .bvt-page.main.cur > :nth-child(2) { animation-delay: 0.42s; }
#bv-title.is-menu .bvt-page.main.cur > :nth-child(3) { animation-delay: 0.48s; }
#bv-title.is-menu .bvt-page.main.cur > :nth-child(4) { animation-delay: 0.54s; }
#bv-title.is-menu .bvt-page.main.cur > :nth-child(5) { animation-delay: 0.6s; }
#bv-title.is-menu .bvt-page.main.cur > :nth-child(6) { animation-delay: 0.66s; }
#bv-title.is-menu .bvt-page.main.cur > :nth-child(7) { animation-delay: 0.72s; }
#bv-title.is-menu .bvt-page.main.cur > :first-child { animation-delay: 0.36s; }
#bv-title.settled .bvt-page.main.cur > * { animation: none; }
@keyframes bvt-rise { from { opacity: 0; transform: translateY(10px); } }

/* the primary plaque (Continue / New Game) */
.bvt-plaque { position: relative; display: block; width: 100%; text-align: left; padding: 13px 18px 12px 18px; border-radius: 9px; cursor: pointer; color: var(--bv-text);
  background: linear-gradient(180deg, rgba(70,46,24,0.95), rgba(36,24,14,0.95));
  border: 1px solid rgba(255,190,100,0.42);
  box-shadow: inset 0 1px 0 rgba(255,228,176,0.22), inset 0 -2px 0 rgba(0,0,0,0.35), 0 10px 28px rgba(0,0,0,0.5);
  transition: transform 0.18s cubic-bezier(.2,.8,.2,1), border-color 0.18s, background 0.18s; outline: none; }
.bvt-plaque::before { content: ''; position: absolute; inset: 5px; border-radius: 6px; pointer-events: none;
  background:
    radial-gradient(circle at 3px 3px, #ffe3a0 0 1.2px, #8a5418 1.9px, transparent 2.6px) 0 0 / 100% 100% no-repeat,
    radial-gradient(circle at calc(100% - 3px) 3px, #ffe3a0 0 1.2px, #8a5418 1.9px, transparent 2.6px) 0 0 / 100% 100% no-repeat,
    radial-gradient(circle at 3px calc(100% - 3px), #ffe3a0 0 1.2px, #8a5418 1.9px, transparent 2.6px) 0 0 / 100% 100% no-repeat,
    radial-gradient(circle at calc(100% - 3px) calc(100% - 3px), #ffe3a0 0 1.2px, #8a5418 1.9px, transparent 2.6px) 0 0 / 100% 100% no-repeat; }
.bvt-plaque::after { content: ''; position: absolute; inset: -1px; border-radius: 9px; pointer-events: none; opacity: 0; transition: opacity 0.2s;
  box-shadow: 0 0 0 1px var(--bv-amber), 0 0 26px rgba(255,150,50,0.38), inset 0 0 22px rgba(255,170,70,0.12); }
.bvt-plaque.on { transform: translateX(5px); border-color: rgba(255,200,120,0.8); background: linear-gradient(180deg, rgba(92,60,28,0.97), rgba(48,31,16,0.97)); }
.bvt-plaque.on::after { opacity: 1; }
.bvt-plaque .r1 { display: flex; align-items: center; gap: 10px; }
.bvt-plaque .big { font-size: 25px; font-weight: 800; letter-spacing: 0.15em; text-transform: uppercase; color: var(--bv-gold);
  text-shadow: 0 2px 0 rgba(40,20,4,0.9), 0 0 14px rgba(255,170,60,0.35); }
.bvt-plaque .go { width: 22px; height: 22px; color: var(--bv-gold); filter: drop-shadow(0 2px 0 rgba(40,20,4,0.9)); }
.bvt-plaque .day { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: #f3dcb4;
  padding: 3px 9px; border-radius: 99px; background: rgba(0,0,0,0.28); border: 1px solid rgba(255,190,100,0.25); }
.bvt-plaque .day .bvt-ic { font-size: 14px; }
.bvt-plaque .rock { margin-top: 6px; display: flex; align-items: center; gap: 8px; font-size: 14.5px; color: var(--bv-text); }
.bvt-plaque .rock .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--c); box-shadow: 0 0 8px var(--c); flex: none; }
.bvt-plaque .rock .rar { color: var(--c); font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; }
.bvt-plaque .rock .lay { margin-left: auto; color: var(--bv-muted); font-size: 12.5px; }
.bvt-plaque .blurb { margin-top: 6px; font: italic 14px/1.35 var(--serif); color: #d9c6a6; }
.bvt-chips { display: grid; grid-template-columns: repeat(3, auto); justify-content: space-between; gap: 6px 12px; margin-top: 10px; padding-top: 9px;
  border-top: 1px solid rgba(255,190,100,0.18); font-size: 13.5px; }
.bvt-chip { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.bvt-chip .bvt-ic { font-size: 15px; }
.bvt-chip .k { color: var(--bv-muted); font-size: 12px; }
.bvt-chip.gold b { color: var(--bv-gold); } .bvt-chip.shard b { color: var(--bv-shard); } .bvt-chip.gem b { color: #d9a8ff; }
.bvt-chip b { font-weight: 700; }

/* secondary items */
.bvt-list { margin-top: 12px; display: flex; flex-direction: column; gap: 2px; }
.bvt-item { position: relative; display: flex; align-items: center; gap: 13px; width: 100%; padding: 10px 14px 10px 16px; background: none; border: 0; border-radius: 7px;
  color: var(--bv-text); font-size: 16.5px; font-weight: 650; line-height: 1.2; letter-spacing: 0.2em; text-transform: uppercase; cursor: pointer; text-align: left; outline: none;
  text-shadow: 0 2px 4px rgba(0,0,0,0.85); transition: color 0.15s, transform 0.18s cubic-bezier(.2,.8,.2,1); }
.bvt-item::before { content: ''; position: absolute; inset: 0; border-radius: 7px; pointer-events: none; opacity: 0; transition: opacity 0.15s;
  background: linear-gradient(90deg, rgba(255,179,71,0.24), rgba(255,179,71,0.07) 55%, rgba(255,179,71,0) 90%); box-shadow: inset 3px 0 0 var(--bv-amber); }
.bvt-item .bvt-ic { font-size: 19px; color: var(--bv-amber); opacity: 0.7; transition: opacity 0.15s, transform 0.18s; }
.bvt-item .sub { margin-left: auto; font-size: 12px; font-weight: 500; letter-spacing: 0.04em; text-transform: none; color: var(--bv-muted); opacity: 0; transition: opacity 0.15s; }
.bvt-item.on { color: var(--bv-gold); transform: translateX(6px); }
.bvt-item.on::before { opacity: 1; }
.bvt-item.on .bvt-ic { opacity: 1; transform: scale(1.1); }
.bvt-item.on .sub { opacity: 1; }
.bvt-item.danger { color: #ffc9c0; } .bvt-item.danger .bvt-ic { color: var(--bv-bad); }
.bvt-item.danger.on { color: #ffd9d2; } .bvt-item.danger::before { background: linear-gradient(90deg, rgba(255,107,90,0.28), rgba(255,107,90,0) 85%); box-shadow: inset 3px 0 0 var(--bv-bad); }
.bvt-keys { margin-top: 16px; padding-left: 16px; display: flex; gap: 16px; font-size: 12px; color: var(--bv-muted); text-shadow: 0 1px 3px #000; }
.bvt-keys span { display: inline-flex; align-items: center; gap: 5px; }
.bvt-keys .bv-kbd { font-size: 11px; padding: 0 5px; }

/* sub pages (settings / credits / confirm) */
.bvt-head { display: flex; align-items: baseline; gap: 12px; margin: 2px 0 12px 2px; }
.bvt-head h3 { margin: 0; font-size: 22px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--bv-amber); text-shadow: 0 2px 0 rgba(40,20,4,0.9); }
.bvt-head span { font-size: 12.5px; color: var(--bv-muted); }
.bvt-card { padding: 12px 14px; border-radius: 9px; background: linear-gradient(180deg, rgba(32,23,16,0.92), rgba(20,15,11,0.92)); border: 1px solid var(--bv-line);
  box-shadow: 0 10px 28px rgba(0,0,0,0.45); }
.bvt-set { display: flex; align-items: center; gap: 12px; padding: 8px 10px; border-radius: 7px; min-height: 38px; font-size: 14.5px; color: var(--bv-text); position: relative; cursor: default; }
.bvt-set::before { content: ''; position: absolute; inset: 0; border-radius: 7px; opacity: 0; pointer-events: none; transition: opacity 0.15s; background: rgba(255,179,71,0.12); box-shadow: inset 3px 0 0 var(--bv-amber); }
.bvt-set.on::before { opacity: 1; }
.bvt-set > label { flex: 1; letter-spacing: 0.04em; }
.bvt-set .val { width: 40px; text-align: right; color: var(--bv-muted); font-size: 12.5px; font-variant-numeric: tabular-nums; }
.bvt-set input[type=range] { width: 170px; accent-color: var(--bv-amber); position: relative; }
.bvt-set input[type=checkbox] { width: 18px; height: 18px; accent-color: var(--bv-amber); position: relative; }
.bvt-set select { font: inherit; font-size: 13.5px; max-width: 220px; background: #1c1814; color: var(--bv-text); border: 1px solid var(--bv-line); border-radius: 5px; padding: 5px 8px; position: relative; }
.bvt-set input:focus-visible, .bvt-set select:focus-visible { outline: 2px solid var(--bv-amber); outline-offset: 2px; }
.bvt-note { padding: 0 10px 6px; font-size: 12px; color: var(--bv-muted); }
.bvt-hint { margin: 10px 2px 0; font-size: 12px; color: var(--bv-muted); }
.bvt-credits { font-size: 14px; line-height: 1.5; color: var(--bv-text); max-height: calc(300px); overflow: auto; }
.bvt-news-card { font-size: 13px; line-height: 1.4; color: var(--bv-text); max-height: max(220px, calc(100vh - 420px)); overflow: auto; padding-right: 6px; }
.bvt-news-card h4 { margin: 10px 0 6px; font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: #ffd27a; }
.bvt-news-card h4:first-child { margin-top: 0; }
.bvt-nl { display: flex; flex-direction: column; gap: 7px; }
.bvt-ni { display: grid; grid-template-columns: 30px 1fr; gap: 10px; align-items: start; }
.bvt-ni .k { display: inline-flex; align-items: center; justify-content: center; height: 24px; min-width: 24px; border-radius: 6px;
  background: rgba(255,210,122,0.12); border: 1px solid rgba(255,210,122,0.35); color: #ffe2a8; font-weight: 800; font-size: 12px; }
.bvt-ni b { display: block; font-size: 13.5px; } .bvt-ni span { color: var(--bv-muted); font-size: 12.5px; }
.bvt-credits p { margin: 0 0 8px; }
.bvt-credits .lead { font: italic 16px/1.4 var(--serif); color: #e9d6b8; }
.bvt-credits ul { margin: 0 0 10px; padding-left: 18px; }
.bvt-credits li { margin: 3px 0; }
.bvt-credits li::marker { color: var(--bv-amber); }
.bvt-credits h4 { margin: 10px 0 4px; font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--bv-amber); }
.bvt-credits .lic { font-size: 12.5px; color: var(--bv-muted); }
.bvt-credits .lic b { color: var(--bv-text); font-weight: 600; }
.bvt-confirm p { margin: 0 0 6px; font-size: 14.5px; line-height: 1.45; }
.bvt-confirm p.warn { color: #ffcfc6; }
.bvt-confirm .lose { font-size: 13px; color: var(--bv-muted); }

/* ---------------------------------------------------------------- footer: tip · gazette · version */
.bvt-foot { position: absolute; left: 0; right: 0; bottom: 0; display: flex; align-items: flex-end; gap: 24px; padding: 0 calc(28px * var(--ts)) calc(16px * var(--ts)) calc(56px * var(--ts));
  font-size: 13px; color: var(--bv-text); text-shadow: 0 1px 4px #000; transition: opacity 0.5s ease; opacity: 0; }
#bv-title.is-menu .bvt-foot { opacity: 1; transition-delay: 0.6s; }
.bvt-tip, .bvt-news { display: flex; align-items: center; gap: 10px; min-width: 0; }
.bvt-tip { flex: 0 1 auto; max-width: min(46vw, 560px); }
.bvt-news { margin-left: auto; flex: 0 1 auto; max-width: 44vw; justify-content: flex-end; }
.bvt-badge { flex: none; font-size: 10.5px; font-weight: 700; letter-spacing: 0.2em; text-transform: uppercase; padding: 3px 7px 2px; border-radius: 4px;
  color: #241405; background: linear-gradient(180deg, #ffd98a, #e0a040); box-shadow: 0 1px 0 rgba(0,0,0,0.6); }
.bvt-news .bvt-badge { color: #f3dcb4; background: rgba(0,0,0,0.4); border: 1px solid rgba(255,190,100,0.35); font-family: var(--serif); letter-spacing: 0.08em; text-transform: none; font-style: italic; font-weight: 400; font-size: 12px; }
.bvt-line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: opacity 0.45s ease, transform 0.45s ease; }
.bvt-line.swap { opacity: 0; transform: translateY(4px); }
.bvt-ver { position: absolute; right: calc(28px * var(--ts)); top: calc(18px * var(--ts)); font-size: 11px; letter-spacing: 0.14em; color: rgba(200,186,168,0.55); text-transform: uppercase; text-align: right; line-height: 1.5; text-shadow: 0 1px 3px #000; transition: opacity 0.5s; }
#bv-title.is-leaving .bvt-ver { opacity: 0; }

/* ---------------------------------------------------------------- small screens / short screens */
@media (max-height: 560px) { .bvt-keys { display: none; } }
@media (prefers-reduced-motion: reduce) {
  #bv-title *, #bv-title *::before, #bv-title *::after { animation: none !important; }
  .bvt-logo, .bvt-tagline { transition: opacity 0.3s !important; }
}
`;
