// HUD mínimo: anel do menu, linha de dica, marcas de estação, etiquetas de secagem e pontos.
const HINT_SECONDS = 7;

// o gesto em desenho, ao lado do texto: lê-se de relance, em qualquer idioma
const G = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`, DOT = (x, y) => `<circle class="f" cx="${x}" cy="${y}" r="3"/>`;
const GLYPH = {
  tap: G(`${DOT(12, 12)}<path d="M12 4.5a7.5 7.5 0 0 1 0 15a7.5 7.5 0 0 1 0-15"/>`),
  hold: G(`${DOT(12, 12)}<path d="M12 3.5a8.5 8.5 0 1 1-8.5 8.5" /><path d="M12 7.6V5.2"/>`),
  circle: G(`${DOT(12, 4.8)}<path d="M16.2 6.2A7.6 7.6 0 1 1 7.4 6.5"/><path d="M7.9 10.2L7.2 6.3L11 5.6" transform="rotate(8 7.4 6.5)"/>`),
  down: G(`${DOT(12, 4.8)}<path d="M12 10.5V20M8 16.2L12 20.2L16 16.2"/>`),
  side: G(`${DOT(4.8, 12)}<path d="M10.5 12H20M16.2 8L20.2 12L16.2 16"/>`),
  rub: G('<path d="M3.5 12H20.5M7 8.2L3.2 12L7 15.8M17 8.2L20.8 12L17 15.8"/>'),
  trace: G(`${DOT(4.6, 17)}<path d="M8 13.5C10 7 14 7 15.2 11.2S19 15 20.4 7" stroke-dasharray="3 3.4"/>`),
  bend: G(`${DOT(18.6, 6.4)}<path d="M3.5 19H12L16.6 9.6"/><path d="M20.6 12.6A9.6 9.6 0 0 1 17.6 18.6" stroke-dasharray="2.4 3"/>`),
};
const GESTURES = {
  tap: 'pick pickfor pet mesh dome hw.punch cr.parts', hold: 'hw.press', circle: 'open hw.twist hw.screw', down: 'slit', side: 'unroll curl place cr.place twist hw.bend cr.trace',
  rub: 'roll sand varnish hw.sand', trace: 'cut hole back hw.snip cr.shape', bend: 'fold cr.bend cr.angle',
};
const GESTURE_OF = { 'ui.ob.can': 'tap', 'ui.ob.cut': 'trace', 'ui.ob.place': 'side', 'ui.ob.look': 'rub', 'ui.ob.look.mouse': 'rub' };
for (const [g, keys] of Object.entries(GESTURES)) for (const k of keys.split(' ')) GESTURE_OF[`craft.${k}`] = g;

export function createHud(app, { h, btn, t, sfx, layer, icons, openMenu }) {
  const { events, i18n, meta } = app;
  const mounted = new Set();

  const ring = btn('cf-ring', '', openMenu, { 'aria-label': t('menu') });
  ring.innerHTML = icons.ring;
  const tags = h('div.cf-timers');
  const score = h('div.cf-score', { 'aria-hidden': 'true' });
  const combo = h('div.cf-combo', { 'aria-hidden': 'true' });
  const hintIcon = h('i', { 'aria-hidden': 'true' }), hintText = h('span'), hintEl = h('p.cf-hint', { role: 'status' }, hintIcon, hintText);
  const gesture = h('div.cf-gesture', { 'aria-hidden': 'true' }, h('i'));
  const station = h('div.cf-station', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('span'));
  layer.append(ring, tags, score, combo, gesture, hintEl, station);

  const setVisible = (v) => { layer.classList.toggle('on', v); layer.inert = !v; };
  setVisible(false);

  // ---- dica ----
  let hint = null, hintLeft = 0, quiet = 0;
  const paintHint = () => { hintText.textContent = hint ? i18n.t(hint.key, hint.vars) : ''; hintIcon.innerHTML = GLYPH[GESTURE_OF[hint?.key]] || ''; };
  const setHint = (key, vars, seconds = HINT_SECONDS) => {
    if (!key) { hintLeft = 0; hintEl.classList.remove('on'); return; }
    hint = { key, vars };
    hintLeft = seconds;
    paintHint();
    hintEl.classList.add('on');
  };
  events.on('hint', (e) => { quiet = 0; stopGesture(); setHint(e?.key, e?.vars); });

  // ---- estação ----
  const ORDER = ['left', 'center', 'right'];
  let place = 'center', stationTimer = 0;
  const paintStation = () => {
    [...station.children].slice(0, 3).forEach((d, i) => d.classList.toggle('on', ORDER[i] === place));
    station.lastElementChild.textContent = t(`st.${place}`);
  };
  events.on('station', (e) => {
    if (!ORDER.includes(e?.id)) return;
    // a câmera também anda sozinha entre etapas: só conta se foi a pessoa
    if (e.id !== place && performance.now() - swiped < 500 && !stage[place]) learn('look');
    place = e.id;
    paintStation();
    station.classList.add('awake');
    stationTimer = 2.4;
  });

  // ---- primeira vez: uma lição por gesto, só enquanto faz falta ----
  let swiped = 0;
  const stage = {}; // estação -> etapa em curso (craft:stage)
  events.on('craft:stage', (e) => { stage[e?.station] = e?.kind || null; });
  addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') swiped = performance.now(); }, { passive: true });
  addEventListener('keydown', () => { swiped = performance.now(); });
  const LESSONS = {
    can: () => place === 'left' && !stage.left && (app.craft?.need ?? 'can') === 'can',
    cut: () => place === 'right' && stage.right === 'cut',
    place: () => place === 'center' && stage.center === 'mount',
    look: () => !stage[place],
  };
  const learned = { ...app.save.get('onboarding', {}) };
  let lesson = null;
  function stopGesture() { lesson = null; gesture.className = 'cf-gesture'; }
  function learn(id) {
    if (learned[id]) return;
    learned[id] = 1;
    app.save.set('onboarding', learned);
    if (lesson === id) { stopGesture(); setHint(null); quiet = 0; }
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
  events.on('mode:start', () => { if (!resumed) mounted.clear(); });
  const onboard = (dt) => {
    quiet += dt;
    if (lesson) {
      if (!LESSONS[lesson]() || quiet > 9) { stopGesture(); quiet = 0; }
      return;
    }
    if (quiet < 5 || hintLeft > 0) return; // só entra quando a oficina está calada
    const id = Object.keys(LESSONS).find((k) => !learned[k] && LESSONS[k]());
    if (!id) return;
    lesson = id; quiet = 0;
    gesture.className = `cf-gesture on g-${id}`;
    const mouse = id === 'look' && matchMedia('(hover:hover) and (pointer:fine)').matches;
    setHint(`ui.ob.${id}${mouse ? '.mouse' : ''}`, null, 8);
  };

  // ---- pontos ----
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

  // ---- secagem ----
  const live = new Map(); // id -> elemento
  const more = h('small.cf-more');
  const skip = btn('cf-skip', '', () => meta.skipTime(), {}, 'spin');
  skip.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3h11M6.5 21h11M8 3c0 5 8 5.5 8 9s-8 4-8 9M16 3c0 5-8 5.5-8 9s8 4 8 9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const label = (l) => {
    if (l && typeof l === 'object') return i18n.L(l) || t('drying');
    return l ? i18n.t(l) : t('drying');
  };
  const clock = (s) => { const v = Math.ceil(s); return v >= 60 ? `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}` : `${v}`; };
  const paintTimers = () => {
    const list = meta.timers.list();
    const shown = list.slice(0, 3);
    for (const [id, el] of live) {
      if (shown.some((x) => x.id === id)) continue;
      el.classList.add('out'); setTimeout(() => el.remove(), 400); live.delete(id);
    }
    for (const x of shown) {
      let el = live.get(x.id);
      if (!el) { el = h('div.cf-timer', null, h('span'), h('b')); live.set(x.id, el); tags.append(el); }
      el.firstChild.textContent = label(x.label);
      el.lastChild.textContent = clock(x.remaining);
      el.style.setProperty('--p', 1 - x.remaining / x.seconds);
    }
    const rest = list.length - shown.length;
    if (rest > 0) { more.textContent = `+${rest}`; tags.append(more); } else more.remove();
    const can = list.length > 0 && meta.canSkipTime;
    if (!can) skip.remove(); else if (!skip.isConnected) tags.prepend(skip);
  };
  events.on('timer:done', () => sfx('ding', { volume: 0.5 }));

  const relabel = () => {
    ring.setAttribute('aria-label', t('menu'));
    skip.setAttribute('aria-label', t('skip')); skip.title = t('skip');
    paintStation(); paintHint();
  };
  relabel();

  let acc = 1;
  return {
    mounted, setVisible, relabel, hint: setHint,
    begin() { setVisible(true); quiet = 3; },
    update(dt) {
      if (layer.inert) return;
      if (hintLeft > 0 && (hintLeft -= dt) <= 0) hintEl.classList.remove('on');
      if (stationTimer > 0 && (stationTimer -= dt) <= 0) station.classList.remove('awake');
      if (scoreLeft > 0 && (scoreLeft -= dt) <= 0) score.classList.remove('on');
      if ((comboLeft -= dt) <= 0) combo.classList.remove('on');
      onboard(dt);
      if ((acc += dt) > 0.25) { acc = 0; paintTimers(); }
    },
  };
}
