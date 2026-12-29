// HUD da oficina: onde estou (bancadas), o que faço (passo + dica), com qual ferramenta (selo) e como volto atrás (desfazer).
import { icon, glyph } from './icons.js';
import { createTray, MOD } from './tray.js';
import { ACHIEVEMENTS } from '../data/achievements.js';

const HINT_SECONDS = 7;
const GESTURES = {
  tap: 'pick pickfor pet mesh dome hw.punch cr.parts cr.pick', hold: 'hw.press', circle: 'open hw.twist hw.screw', down: 'slit', side: 'unroll curl place cr.place twist hw.bend cr.trace cr.free',
  rub: 'roll sand varnish hw.sand', trace: 'cut hole back hw.snip cr.shape', bend: 'fold cr.bend cr.angle cr.foldmid cr.line',
};
const GESTURE_OF = { 'ui.ob.can': 'tap', 'ui.ob.cut': 'trace', 'ui.ob.place': 'side' };
for (const [g, keys] of Object.entries(GESTURES)) for (const k of keys.split(' ')) GESTURE_OF[`craft.${k}`] = g;
// ferramenta do jogo → ícone e nome
const TOOL_ICON = { sand: 'wool', hands: 'hand' };

export function createHud(app, { h, t, sfx, layer, send, run, openMenu, openBlueprint, openHelp }) {
  const { events, i18n, meta } = app;
  const mounted = new Set();
  let ctx = { mode: 'menu', station: 'center', pending: null, step: null, tool: null, actions: [], panel: null, undo: false, redo: false, wait: null };
  let place = 'center', tool = null, told = false, peeking = false;
  // estante vista de perto: o rodapé oferece a volta
  const atShelf = () => { const w = app.workshop; return place === 'center' && !!w?.view && w.rig?.getFocus?.('center') === w.view.shelfModels; };
  const leaveShelf = () => { const c = app.craft; app.workshop.setCenterView(c?.stages?.center?.view || c?.board?.view?.() || null); peeking = false; paint(); };

  const round = (cls, ic, fn, key) => {
    const b = h(`button.cf-round.${cls}`, { type: 'button', on: { click: (e) => { if (e.detail) e.currentTarget.blur(); sfx('click'); fn(); } } }, h('i', { html: icon(ic) }), key ? h('kbd', null, key) : null);
    return b;
  };

  /* ---------- alto: menu, passo, molde, ajuda, desfazer ---------- */
  const menuBtn = round('b-menu', 'menu', openMenu, 'Esc');
  const chipText = h('span'), chip = h('button.cf-chip', { type: 'button', on: { click: (e) => { if (e.detail) e.currentTarget.blur(); sfx('click'); repeat(); } } }, chipText, h('i.cf-chip-bar'));
  const planBtn = round('b-plan', 'blueprint', openBlueprint, 'M'), helpBtn = round('b-help', 'help', () => { repeat(); openHelp(); }, 'H');
  const undoBtn = round('b-undo', 'undo', () => send('undo'), `${MOD}Z`), redoBtn = round('b-redo', 'redo', () => send('redo'));
  const undoBox = h('div.cf-undo', { role: 'group' }, undoBtn, redoBtn);

  /* ---------- dica + ferramenta ---------- */
  const hintIcon = h('i', { 'aria-hidden': 'true' }), hintText = h('span'), badge = h('b.cf-tool');
  const hintEl = h('p.cf-hint', { role: 'status' }, hintIcon, hintText, badge);
  const score = h('div.cf-score', { 'aria-hidden': 'true' }), combo = h('div.cf-combo', { 'aria-hidden': 'true' });
  const pill = h('button.cf-pill', { type: 'button', on: { click: () => { sfx('click'); waitOpen = !waitOpen; paintWait(); } } }, h('i', { html: icon('hourglass') }), h('b'));
  const head = h('div.cf-head', null, h('div.cf-toprow', null, menuBtn, chip, undoBox, planBtn, helpBtn), hintEl, h('div.cf-subrow', null, pill, score, combo));
  const gesture = h('div.cf-gesture', { 'aria-hidden': 'true' }, h('i'));
  const tray = createTray(app, { h, t, sfx, send, run, leaveShelf });
  layer.append(gesture, head, tray.el);

  const setVisible = (v) => { layer.classList.toggle('on', v); layer.inert = !v; };
  setVisible(false);

  let hint = null, flash = null, fresh = 0, flashLeft = 0, quiet = 0;
  const paintHint = () => {
    const now = flash || hint, going = ctx.pending && ctx.pending !== place && !flash;
    hintText.textContent = now ? i18n.t(now.key, now.vars) : '';
    hintIcon.innerHTML = now?.icon ? icon(now.icon) : glyph(GESTURE_OF[now?.key]);
    const id = told ? ctx.tool : tool; // selo: com qual ferramenta
    badge.hidden = !id || !!flash; if (id) { badge.innerHTML = icon(TOOL_ICON[id] || id); badge.append(h('span', null, t(`tool.${id}`))); }
    hintEl.classList.toggle('on', !!now && !going);
    hintEl.classList.toggle('calm', !flash && fresh <= 0);
  };
  const setHint = (key, vars, seconds = HINT_SECONDS) => { hint = key ? { key, vars } : null; fresh = seconds; flash = null; paintHint(); };
  const repeat = () => { if (hint) { fresh = HINT_SECONDS; paintHint(); } send('hint'); };
  events.on('hint', (e) => { quiet = 0; stopGesture(); setHint(e?.key, e?.vars); });
  // aviso curto por cima da instrução; depois a instrução volta
  events.on('toast', (e) => { if (!e?.key && !e?.text) return; flash = { key: e.key || e.text, vars: e.vars, icon: e.icon }; flashLeft = 2.4; paintHint(); });
  events.on('tool', (e) => { tool = e?.id || null; paintHint(); });

  /* ---------- contexto do jogo ---------- */
  let undoCheck = false;
  function paint() {
    const story = meta.mode === 'story', s = ctx.step;
    chip.classList.toggle('on', !!s);
    if (s) { chipText.textContent = `${s.i}/${s.n}${s.key ? ` · ${i18n.t(s.key)}` : ''}`; chip.style.setProperty('--p', Math.max(0, Math.min(1, s.progress || 0))); chip.title = t('step.again'); chip.classList.remove('long'); chip.classList.toggle('long', chipText.scrollWidth > chipText.clientWidth); }
    planBtn.hidden = !story || !meta.modelId;
    undoBox.hidden = story && !ctx.undo && !ctx.redo; undoBtn.disabled = !ctx.undo; redoBtn.disabled = !ctx.redo; redoBtn.hidden = story && !ctx.redo;
    head.classList.toggle('creator', !story);
    tray.paint(peeking ? { ...ctx, pending: null, actions: [], peek: true } : ctx, place); paintHint(); paintWait();
    if (undoCheck) { undoCheck = false; if (ctx.undo) tray.snack('deleted'); }
  }
  events.on('ui:context', (c) => { if (!c) return; told = true; ctx = { ...ctx, ...c }; if (c.station) place = c.station; if (ctx.wait && !hadWait) { waitOpen = true; waitAt = performance.now(); } if (c.wait) waitAt = performance.now(); hadWait = !!ctx.wait; paint(); });
  events.on('station', (e) => { if (!e?.id) return; place = e.id; ctx.station = e.id; paint(); });
  // depois de apagar, oferece a volta por alguns segundos
  const erased = () => { undoCheck = true; setTimeout(() => { events.emit('ui:context?'); if (undoCheck) paint(); }, 60); };
  addEventListener('keydown', (e) => { if (/^(Delete|Backspace)$/.test(e.key) && !layer.inert && ctx.actions?.some((a) => a.cmd === 'delete' && !a.disabled)) erased(); });
  events.on('craft:command', ({ cmd } = {}) => {
    if (cmd === 'delete') erased();
    if (cmd === 'exit') { setHint(null); ctx = { ...ctx, actions: [], panel: null, step: null, wait: null, pending: null }; tool = null; }
  });

  /* ---------- recolher enquanto se arrasta ---------- */
  let hold = 0;
  const release = () => { clearTimeout(hold); hold = 0; layer.classList.remove('dragging'); };
  let from = null;
  app.canvas.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; });
  app.canvas.addEventListener('pointermove', (e) => { if (from && !hold && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 14) hold = setTimeout(() => layer.classList.add('dragging'), 90); }, { passive: true });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { from = null; release(); });

  /* ---------- espera ---------- */
  let waitOpen = false, waitAt = 0, hadWait = false;
  const wTitle = h('strong'), wClock = h('b'), wList = h('ul'), wNote = h('small');
  const wBtn = (ic, fn) => { const b = h('button', { type: 'button', on: { click: () => { sfx('click'); fn(); } } }, h('i', { html: icon(ic) }), h('span')); return b; };
  const wCan = wBtn('can', () => { waitOpen = false; send('panel', 'cans'); paintWait(); });
  const wSkip = wBtn('skip', () => { if (skipInfo().ok) { sfx('spin'); waitOpen = false; meta.skipTime(); paintWait(); } });
  const wShut = h('button.cf-shut', { type: 'button', on: { click: () => { sfx('click'); waitOpen = false; paintWait(); } } }); wShut.innerHTML = icon('close');
  const card = h('section.cf-wait', null, h('header', null, h('i', { html: icon('hourglass') }), wTitle, wClock, wShut), h('div.cf-wait-bar'), wList, h('div.cf-wait-row', null, wCan, wSkip), wNote);
  tray.stack.prepend(card);
  const skipAch = ACHIEVEMENTS.find((a) => a.reward?.id === 'time-skip');
  const skipInfo = () => ({ ok: meta.canSkipTime, prog: ctx.wait?.skipProgress || (skipAch ? [meta.achievements.progress(skipAch), skipAch.goal] : null) });
  const label = (l) => (l && typeof l === 'object' ? i18n.L(l) : l ? i18n.t(l) : '') || t('drying');
  const clock = (s) => { const v = Math.max(0, Math.ceil(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };
  function paintWait() {
    const list = meta.timers.list(), w = ctx.wait, longest = list.at(-1);
    let left = w ? Math.max(0, w.left - (performance.now() - waitAt) / 1000) : 0, total = w?.total || 1;
    if (!w && longest) { left = longest.remaining; total = longest.seconds; }
    const any = !!w || list.length > 0; if (!any) waitOpen = false;
    const showCard = any && waitOpen && !ctx.panel;
    pill.classList.toggle('on', any && !waitOpen); pill.lastChild.textContent = `${clock(w ? left : list[0]?.remaining || 0)}${!w && list.length > 1 ? `  +${list.length - 1}` : ''}`; pill.setAttribute('aria-label', t('drying'));
    card.classList.toggle('on', showCard); card.inert = !showCard; if (!showCard) return;
    // um tipo de secagem por linha, com o tempo do mais demorado
    const kinds = new Map(); for (const x of list) { const l = label(x.label), g = kinds.get(l); kinds.set(l, { n: (g?.n || 0) + 1, left: x.remaining }); }
    wTitle.textContent = kinds.size === 1 ? `${t('drying')}: ${[...kinds.keys()][0].toLowerCase()}` : t('drying'); wClock.textContent = clock(left); card.style.setProperty('--p', 1 - left / total);
    wList.replaceChildren(...(kinds.size > 1 ? [...kinds].slice(0, 3).map(([l, g]) => h('li', null, h('span', null, g.n > 1 ? `${l} ×${g.n}` : l), h('b', null, clock(g.left)))) : []));
    const k = skipInfo(); wCan.lastChild.textContent = t('another.can'); wSkip.lastChild.textContent = t('skip');
    wSkip.disabled = !k.ok; wSkip.firstChild.innerHTML = icon(k.ok ? 'skip' : 'lock'); wSkip.classList.toggle('main', k.ok);
    wNote.hidden = k.ok || !k.prog; if (!k.ok && k.prog) wNote.textContent = t('skip.locked', { name: i18n.L(skipAch?.name), n: k.prog[0], total: k.prog[1] });
    wShut.setAttribute('aria-label', t('close'));
  }
  events.on('timer:done', () => sfx('ding', { volume: 0.5 }));

  /* ---------- primeira vez: um gesto por lição, só enquanto faz falta ---------- */
  const stage = {}; // estação -> etapa em curso (craft:stage)
  events.on('craft:stage', (e) => { stage[e?.station] = e?.kind || null; });
  const LESSONS = {
    can: () => place === 'left' && !stage.left && (app.craft?.need ?? 'can') === 'can',
    cut: () => place === 'right' && stage.right === 'cut',
    place: () => place === 'center' && stage.center === 'mount',
  };
  const learned = { ...app.save.get('onboarding', {}) };
  let lesson = null;
  function stopGesture() { lesson = null; gesture.className = 'cf-gesture'; }
  function learn(id) {
    if (learned[id]) return;
    learned[id] = 1;
    app.save.set('onboarding', learned);
    if (lesson === id) { stopGesture(); quiet = 0; }
  }
  events.on('can:prepared', () => learn('can'));
  events.on('cut:segment', () => learn('cut'));
  events.on('part:mounted', (e) => { if (e?.partId) mounted.add(e.partId); learn('place'); });
  // o projeto retomado chega durante o próprio mode:start, antes deste ouvinte
  let resumed = false;
  events.on('project:resume', (e) => {
    mounted.clear();
    for (const id of e?.mounted || []) mounted.add(id);
    resumed = true;
    queueMicrotask(() => { resumed = false; });
  });
  events.on('mode:start', () => { if (!resumed) mounted.clear(); waitOpen = false; if (!app.ui?.open) { setVisible(true); quiet = 2; } });
  const onboard = (dt) => {
    quiet += dt;
    if (lesson) { if (!LESSONS[lesson]() || quiet > 9 || tray.open) { stopGesture(); quiet = 0; } return; }
    if (quiet < 5 || tray.open) return;
    const id = Object.keys(LESSONS).find((k) => !learned[k] && LESSONS[k]());
    if (!id) return;
    lesson = id; quiet = 0;
    gesture.className = `cf-gesture on g-${id}`;
    if (!hint) setHint(`ui.ob.${id}`); else { fresh = HINT_SECONDS; paintHint(); }
  };

  /* ---------- pontos ---------- */
  let scoreLeft = 0, comboLeft = 0;
  const replay = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  events.on('score', ({ delta, total }) => {
    const num = (n) => n.toLocaleString(i18n.lang);
    score.replaceChildren(h('b', null, `+${num(delta)}`), h('span', null, num(total)));
    replay(score, 'on');
    scoreLeft = 1.8;
  });
  events.on('combo', ({ combo: n }) => {
    if (n < 3) { comboLeft = 0; return; }
    combo.textContent = `×${n}`;
    combo.style.setProperty('--heat', Math.min(1, n / 30));
    combo.classList.add('on');
    replay(combo, 'hit');
    comboLeft = 2.2;
    sfx('combo', { step: Math.min(10, Math.floor(n / 3)), volume: 0.7 });
  });

  const relabel = () => {
    for (const [b, k] of [[menuBtn, 'menu'], [planBtn, 'open.blueprint'], [helpBtn, 'howto'], [undoBtn, 'undo'], [redoBtn, 'redo']]) { b.setAttribute('aria-label', t(k)); b.title = t(k); }
    paint(); send('hint', null); events.emit('ui:context?');
  };
  for (const [b, k] of [[menuBtn, 'menu'], [planBtn, 'open.blueprint'], [helpBtn, 'howto'], [undoBtn, 'undo'], [redoBtn, 'redo']]) { b.setAttribute('aria-label', t(k)); b.title = t(k); }
  paint(); events.emit('ui:context?');

  let acc = 1;
  return {
    mounted, setVisible, relabel, hint: setHint, tray, repeat,
    get place() { return place; }, get context() { return ctx; },
    current() { return hint && { text: i18n.t(hint.key, hint.vars), pic: glyph(GESTURE_OF[hint.key]) || icon('bench') }; },
    begin() { setVisible(true); quiet = 2; events.emit('ui:context?'); },
    // faixa da tela coberta pela interface, em px
    insets() { return { top: head.getBoundingClientRect().bottom, bottom: innerHeight - tray.el.getBoundingClientRect().top }; },
    update(dt) {
      if (layer.inert) return;
      if (fresh > 0 && (fresh -= dt) <= 0) paintHint();
      if (flash && (flashLeft -= dt) <= 0) { flash = null; paintHint(); }
      if (scoreLeft > 0 && (scoreLeft -= dt) <= 0) score.classList.remove('on');
      if ((comboLeft -= dt) <= 0) combo.classList.remove('on');
      onboard(dt); tray.update(dt);
      if ((acc += dt) > 0.25) { acc = 0; paintWait(); if (atShelf() !== peeking) { peeking = !peeking; paint(); } }
    },
  };
}
