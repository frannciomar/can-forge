import { DICT } from './strings.js';
import { lineArt, flatPattern, hardwareSymbol } from './lineart.js';
import { createHud } from './hud.js';
import { CAN_BY_ID } from '../data/cans.js';
import { FACTS, CAN_RULES } from '../data/story.js';
import { ACHIEVEMENTS } from '../data/achievements.js';

const ICON = {
  // anel de lata
  ring: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6c3.4 0 5.4 2 5.4 4.9 0 1.7-.7 2.9-.7 4.4 0 1.7 1 2.8 1 5 0 2.9-2.2 4.6-5.7 4.6s-5.7-1.7-5.7-4.6c0-2.2 1-3.3 1-5 0-1.5-.7-2.7-.7-4.4 0-2.9 2-4.9 5.4-4.9Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9 7.4C9 6 10 5.1 12 5.1s3 .9 3 2.3-1 2.5-3 2.5-3-1.1-3-2.5Z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="16.6" r="1.9" fill="currentColor"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5L8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/><rect x="5.5" y="11" width="13" height="9" rx="1.8" fill="currentColor"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 6 6.5.8-4.8 4.5 1.3 6.5L12 17.4l-5.8 3.2 1.3-6.5L2.7 9.6l6.5-.8Z"/></svg>',
};

export function createUI(app) {
  const { events, i18n, settings, meta } = app;
  i18n.register(DICT);
  const t = (k, v) => i18n.t(k.startsWith('meta.') ? k : `ui.${k}`, v);
  const L = i18n.L;

  // h('div.cls', {props}, ...filhos)
  const h = (sel, props, ...kids) => {
    const [tag, ...cls] = sel.split('.');
    const el = document.createElement(tag || 'div');
    if (cls.length) el.className = cls.join(' ');
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style') for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kids.flat(9).filter((x) => x != null && x !== false && x !== ''));
    return el;
  };
  const sfx = (n, o) => app.audio?.play?.(n, o);
  const btn = (sel, label, fn, props = {}, sound = 'click') =>
    h(`button.${sel}`, { type: 'button', ...props, on: { click: (e) => { sfx(sound); fn(e); } } }, label);

  const root = document.getElementById('ui');
  const hudLayer = h('div.cf-hud');
  const screenLayer = h('div.cf-screens');
  const toastLayer = h('div.cf-toasts', { 'aria-live': 'polite' });
  root.replaceChildren(hudLayer, screenLayer, toastLayer);

  let current = null; // {name, props}
  let menuOpen = null;
  let returnFocus = null;
  let pendingResult = null;

  // modelos chegam por import dinâmico para a interface existir mesmo sem eles
  let models = {};
  import('../data/models/index.js').then((m) => {
    models = m.MODEL_BY_ID || Object.fromEntries((m.MODELS || []).map((x) => [x.id, x]));
    if (current) render();
  }).catch((err) => console.warn('[ui] modelos', err));
  const modelName = (id) => L(models[id]?.name) || id;
  const thingName = (kind, id) => (kind === 'model' ? modelName(id) : kind === 'can' ? CAN_BY_ID[id]?.brand || id : t(`meta.tool.${id}`));

  // ---------- pilha de telas ----------
  const setMenu = (open) => {
    if (menuOpen === open) return;
    menuOpen = open;
    events.emit('menu', { open });
  };
  const show = (name, props = {}) => {
    if (!current) returnFocus = document.activeElement;
    current = { name, props };
    render(true);
    setMenu(true);
    hud.setVisible(false);
  };
  const closeScreen = () => {
    if (!current) return;
    const old = screenLayer.lastElementChild;
    current = null;
    if (old) { old.classList.add('cf-leave'); old.inert = true; setTimeout(() => old.remove(), 260); }
    hud.setVisible(Boolean(meta.mode));
    setMenu(false);
    returnFocus?.focus?.({ preventScroll: true });
  };
  function render(enter = false, scrollTo = null) {
    if (!current) return;
    const scroll = scrollTo ?? (enter ? 0 : screenLayer.querySelector('[data-scroll]')?.scrollTop || 0);
    const el = SCREENS[current.name](current.props);
    el.classList.add('cf-screen');
    el.setAttribute('role', 'dialog');
    el.tabIndex = -1;
    if (enter) el.classList.add('cf-enter');
    screenLayer.replaceChildren(el);
    const s = el.querySelector('[data-scroll]');
    if (s) {
      const mark = () => el.classList.toggle('scrolled', s.scrollTop > 44);
      s.addEventListener('scroll', mark, { passive: true });
      s.scrollTop = scroll; mark();
    }
    if (enter) el.focus({ preventScroll: true });
  }

  // ---------- peças comuns ----------
  const starRow = (n, cls = '') => h(`span.cf-stars${cls}`, { role: 'img', 'aria-label': `${n}/3` },
    [1, 2, 3].map((i) => h(i <= n ? 'i.on' : 'i', { html: ICON.star })));
  const drawing = (id, opts) => { const d = h('div.cf-draw'); lineArt(app, d, models[id], opts); return d; };
  const seg = (label, value, options, pick) => h('div.cf-seg', { role: 'group', 'aria-label': label },
    h('span.cf-seg-label', null, label),
    h('div.cf-seg-opts', null, options.map(([v, text, title]) => btn('cf-opt', text, () => { pick(v); render(); hud.relabel(); }, { 'aria-pressed': String(v === value), title }))));
  const settingsBlock = () => h('div.cf-settings', null,
    seg(t('lang'), i18n.lang, [['pt', 'PT', 'Português'], ['es', 'ES', 'Español'], ['en', 'EN', 'English']], (lang) => { i18n.setLang(lang); events.emit('lang', { lang }); }),
    seg(t('quality'), settings.quality, ['low', 'medium', 'high'].map((q) => [q, t(q)]), (level) => { settings.quality = level; events.emit('quality', { level }); }),
    seg(t('sound'), String(settings.sound), [['true', t('on')], ['false', t('off')]], (v) => {
      const on = v === 'true';
      if (app.audio?.setEnabled) app.audio.setEnabled(on); else { settings.sound = on; app.save.set('sound', on); }
    }));
  const canThumb = (id, locked) => {
    const c = CAN_BY_ID[id];
    if (!c) return h('span.cf-can');
    const el = h(`span.cf-can${locked ? '.locked' : ''}`, { 'aria-hidden': 'true', style: { '--w': c.r * 2, '--h': c.h, '--a': c.colors[0], '--b': c.colors[1], '--c': c.colors[2] } }, h('b', null, locked ? '' : c.brand));
    if (!locked) {
      const img = new Image();
      img.onload = () => { el.style.setProperty('--label', `url("${img.src}")`); el.classList.add('has-label'); };
      img.src = c.label;
    }
    return el;
  };

  // ---------- fluxo ----------
  const startModel = (id) => { closeScreen(); meta.start('story', id); hud.begin(); };
  const startCreator = () => { closeScreen(); meta.start('creator'); hud.begin(); };
  const openAlbum = () => {
    show('album', { tab: 'blueprints' });
    // abre já na folha do capítulo em andamento
    const page = screenLayer.querySelector('.cf-page'), sheet = screenLayer.querySelector('.cf-sheet.next')?.closest('.cf-chapter');
    if (sheet?.previousElementSibling) page.scrollTop = sheet.offsetTop - page.offsetTop - 22;
  };
  const openLetter = (n, part, then) => show('letter', { n, part, then });
  const goStory = () => {
    const n = meta.story.chapter();
    if (!meta.letterSeen(n)) {
      openLetter(n, 'letter', () => {
        meta.markLetter(n);
        const next = meta.story.next();
        if (n === 1 && next) show('blueprint', { id: next, from: 'title' }); else openAlbum();
      });
    } else if (meta.state.current) startModel(meta.state.current);
    else openAlbum();
  };
  const afterResult = (r) => {
    const n = r.chapterClosed;
    if (!n) { openAlbum(); return; }
    openLetter(n, 'done', () => {
      const nx = meta.story.chapter();
      if (nx > n && !meta.letterSeen(nx)) openLetter(nx, 'letter', () => { meta.markLetter(nx); openAlbum(); });
      else openAlbum();
    });
  };

  const step = (p, now, done) => {
    const facts = [];
    let pic = null;
    if (p.kind === 'hardware') {
      pic = hardwareSymbol(p);
      if (p.action) facts.push(t(`act.${p.action}`));
    } else {
      pic = flatPattern(p);
      facts.push(t(`stock.${p.stock || 'can'}`));
      const ops = p.ops || [];
      const folds = ops.filter((o) => o.type === 'fold').length;
      if (folds) facts.push(folds === 1 ? t('n.fold') : t('n.folds', { n: folds }));
      for (const type of new Set(ops.map((o) => o.type))) if (type !== 'fold') facts.push(t(`op.${type}`));
    }
    if (p.glue) facts.push(t('dry', { s: p.glue }));
    return h(`li${now ? '.now' : ''}${done ? '.done' : ''}`, { 'aria-current': now ? 'step' : null },
      h('div.cf-flat', null, pic),
      h('div', null, h('strong', null, L(p.name) || p.id), h('small', null, facts.join(' · ')), p.tip ? h('p', null, L(p.tip)) : null));
  };
  const rewardFor = (kind, id) => ACHIEVEMENTS.find((a) => a.reward?.kind === kind && a.reward.id === id);

  // ---------- páginas do álbum ----------
  const pageHead = (title, sub) => h('header.cf-ph', null, h('h2', null, title), h('p', null, sub));
  const PAGES = {
    blueprints() {
      const upTo = meta.story.chapter();
      const next = meta.story.next();
      return meta.story.chapters.map((c) => {
        const open = c.n <= upTo;
        return h(`section.cf-chapter${open ? '' : '.shut'}`, null,
          h('header', null,
            h('h2', null, L(c.title)),
            h('p', null, open
              ? t(meta.story.chapterDone(c.n) ? 'chapter.closed' : 'chapter.need', { done: meta.story.doneIn(c.n), need: c.need })
              : t('lock.chapter', { n: c.n })),
            open ? btn('cf-link', t('letter'), () => openLetter(c.n, 'letter', () => { meta.markLetter(c.n); openAlbum(); }), {}, 'paper') : null),
          h('div.cf-sheets', null, meta.story.inChapter(c.n).map((id) => {
            const can = meta.earned('model', id);
            const rec = meta.state.done[id];
            let why = '';
            if (!can) {
              const r = meta.story.lockReason(id);
              const a = rewardFor('model', id);
              if (a) why = t(r.type === 'bonus' ? 'lock.bonus2' : 'lock.bonus', { name: L(a.name) });
              else if (r.type === 'after') why = t('lock.after', { name: modelName(r.id) });
              else if (r.type === 'chapter') why = t('lock.chapter', { n: r.n });
            }
            return btn(`cf-sheet${id === next ? '.next' : ''}${can ? '' : '.locked'}`, [
              drawing(id, { solid: !can }),
              can ? null : h('i.cf-lock', { html: ICON.lock }),
              h('strong', null, modelName(id)),
              can ? starRow(rec?.stars || 0) : h('small', null, why),
              meta.state.fresh[`model:${id}`] && !rec ? h('em', null, t('new')) : null,
            ], () => { if (can) show('blueprint', { id, from: 'album' }); }, { 'aria-disabled': can ? null : 'true' }, can ? 'paper' : 'click');
          })));
      });
    },

    cans() {
      const ids = meta.canOrder.filter((id) => CAN_BY_ID[id]);
      const have = ids.filter((id) => meta.earned('can', id)).length;
      return [pageHead(t('tab.cans'), t('cans.count', { n: have, total: ids.length })),
        h('div.cf-shelves', null, ids.map((id) => {
          const ok = meta.earned('can', id);
          const c = CAN_BY_ID[id];
          const r = CAN_RULES[id];
          let why = '';
          if (r.ach) why = t('lock.bonus', { name: L(rewardFor('can', id)?.name) });
          else if (r.after && meta.story.chapter() >= r.ch) why = t('lock.after', { name: modelName(r.after) });
          else why = t('chapter', { n: r.ch });
          return h(`figure${ok ? '' : '.locked'}`, null, canThumb(id, !ok),
            h('figcaption', null, ok ? h('strong', null, c.brand) : null, h('small', null, ok ? t(c.metal === 'tin' ? 'steel' : 'alu') : why)));
        }))];
    },

    challenges() {
      const A = meta.achievements;
      return [pageHead(t('tab.challenges'), t('chal.note')),
        h('ul.cf-notes', null, A.challenges.map((c) => {
          const ok = A.challengeDone(c.id);
          return h(`li${ok ? '.done' : ''}`, null, h('strong', null, L(c.name)), h('p', null, L(c.desc)), ok ? h('b.cf-stamp', null, t('done')) : h('small', null, t('points', { n: c.points })));
        }))];
    },

    medals() {
      const A = meta.achievements;
      const sorted = [...A.list].sort((a, b) => A.has(b.id) - A.has(a.id));
      return [pageHead(t('tab.medals'), `${A.list.filter((a) => A.has(a.id)).length} / ${A.list.length}`),
        h('ul.cf-medals', null, sorted.map((a) => {
          const ok = A.has(a.id), p = A.progress(a);
          return h(`li${ok ? '.done' : ''}`, null, h('i.cf-cap', { html: ICON.star }),
            h('div', null, h('strong', null, L(a.name)), h('p', null, L(a.desc)),
              a.reward ? h('small', null, t('reward', { name: thingName(a.reward.kind, a.reward.id) })) : null,
              !ok && a.goal > 1 ? h('span.cf-bar', { style: { '--p': p / a.goal } }, h('span', null, `${p} / ${a.goal}`)) : null));
        }))];
    },
  };

  // ---------- telas ----------
  const SCREENS = {
    title() {
      const cur = meta.state.current;
      const n = meta.story.chapter();
      const sub = !meta.letterSeen(1) ? t('story.new') : cur ? t('story.cont', { name: modelName(cur) }) : t('story.chap', { n, title: L(meta.story.chapters[n - 1].title) });
      const logo = h('h1.cf-logo', { 'aria-label': 'CANFORGE' }, h('span.cf-logo-text', null, 'CANFORGE'));
      const img = new Image();
      img.alt = '';
      img.onload = () => logo.replaceChildren(img);
      img.src = 'assets/img/logo.png';
      if (img.complete && img.naturalWidth) logo.replaceChildren(img);
      return h('section.cf-title', { 'aria-label': 'CANFORGE' },
        h('header', null, logo, h('p.cf-tagline', null, t('tagline'))),
        h('div.cf-title-low', { 'data-scroll': '' },
          h('nav.cf-plates', null,
            btn('cf-plate.main', [h('strong', null, t('story')), h('span', null, sub)], goStory, {}, 'can-open'),
            btn('cf-plate', [h('strong', null, t('creator')), h('span', null, t('creator.sub'))], startCreator, {}, 'clink')),
          settingsBlock(),
          h('p.cf-credits', null, t('credits', { name: 'Franciomar Silva' }) + ' · BETA · BUILD 2.1')));
    },

    letter({ n, part, then }) {
      const c = meta.story.chapters[n - 1];
      return h('section.cf-letter-wrap', { 'aria-label': L(c.title) },
        h('article.cf-letter', { 'data-scroll': '' },
          h('h2', null, L(c.title)),
          h('p.cf-letter-n', null, part === 'done' ? t('chapter.closed') : t('chapter', { n })),
          L(c[part]).split('\n\n').map((p) => h('p', null, p)),
          h('p.cf-sign', null, t('celeste'))),
        btn('cf-tin', part === 'letter' && n === 1 ? t('begin') : t('next.chapter'), then, {}, 'paper'));
    },

    pause() {
      const story = meta.mode === 'story';
      return h('section.cf-pause', { 'aria-label': t('menu'), on: { click: (e) => { if (e.target === e.currentTarget) closeScreen(); } } },
        h('div.cf-tag', { 'data-scroll': '' },
          h('i.cf-eyelet'),
          btn('cf-line.first', t('resume'), closeScreen),
          story && meta.modelId ? btn('cf-line', t('open.blueprint'), () => show('blueprint', { id: meta.modelId, from: 'pause' }), {}, 'paper') : null,
          meta.mode === 'creator' ? btn('cf-line', t('save'), () => { closeScreen(); events.emit('craft:command', { cmd: 'save' }); }, {}, 'clink') : null,
          btn('cf-line', t('album'), () => (story ? openAlbum() : show('album', { tab: 'cans' })), {}, 'paper'),
          btn('cf-line', t('photo'), () => { closeScreen(); events.emit('craft:command', { cmd: 'photo' }); }),
          btn('cf-line', t('exit'), () => { events.emit('craft:command', { cmd: 'exit' }); show('title'); }),
          settingsBlock()));
    },

    album(props) {
      const tab = props.tab;
      const el = h('section.cf-album', { 'aria-label': t('album') },
        h('div.cf-binder', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
        btn('cf-x', '', () => (meta.mode ? closeScreen() : show('title')), { 'aria-label': t('close') }, 'paper'),
        h('div.cf-topbar', { 'aria-hidden': 'true' }, t(`tab.${tab}`)),
        h(`div.cf-page.p-${tab}`, { 'data-scroll': '' }, PAGES[tab]()),
        h('nav.cf-tabs', { role: 'tablist' }, Object.keys(PAGES).map((k) =>
          btn('cf-tab', t(`tab.${k}`), () => { props.tab = k; render(false, 0); }, { role: 'tab', 'aria-selected': String(k === tab) }, 'paper'))));
      el.querySelector('.cf-x').innerHTML = ICON.close;
      if (tab === 'cans') meta.clearFresh('can');
      return el;
    },

    blueprint({ id, from }) {
      const m = models[id];
      const rec = meta.state.done[id];
      const live = meta.modelId === id && meta.mode === 'story';
      const goBack = () => {
        if (from === 'game') closeScreen();
        else if (from === 'album') openAlbum();
        else show(from);
      };
      const parts = m?.parts || [];
      const nowIdx = live ? parts.findIndex((p) => !hud.mounted.has(p.id)) : -1;
      const [w, tall, d] = (m?.size || [0, 0, 0]).map(Math.round);
      const el = h('section.cf-blueprint', { 'aria-label': modelName(id) },
        btn('cf-x.left', '', goBack, { 'aria-label': t('back') }, 'paper'),
        h('div.cf-topbar', { 'aria-hidden': 'true' }, modelName(id)),
        h('div.cf-page', { 'data-scroll': '' },
          h('header.cf-bp-head', null, h('h2', null, modelName(id)), rec ? starRow(rec.stars) : null),
          h('div.cf-views', null, drawing(id), h('div.cf-views-side', null, drawing(id, { view: 'side' }), drawing(id, { view: 'front' }))),
          h('ul.cf-block', null,
            h('li', null, t('difficulty', { n: m?.difficulty ?? 1 })),
            h('li', null, t('parts', { n: parts.length })),
            h('li', null, t('size', { w, h: tall, d })),
            rec ? h('li', null, t('best', { p: Math.round(rec.best * 100) })) : null),
          h('p.cf-blurb', null, L(m?.blurb)),
          h('h3', null, t('steps')),
          h('p.cf-legend', null, t('legend')),
          h('ol.cf-steps', null, parts.map((p, i) => step(p, i === nowIdx, live && hud.mounted.has(p.id))))),
        h('footer.cf-foot', null, live
          ? btn('cf-tin', t('resume'), closeScreen)
          : btn('cf-tin', rec ? t('again') : t('start'), () => startModel(id), {}, 'clink')));
      el.querySelector('.cf-x').innerHTML = ICON.back;
      return el;
    },

    result(r) {
      const fact = FACTS[(meta.state.stats.models || 0) % FACTS.length];
      const news = r.news.map((k) => { const i = k.indexOf(':'); return [k.slice(0, i), k.slice(i + 1)]; });
      return h('section.cf-result', { 'aria-label': modelName(r.modelId) },
        h('div.cf-tag.wide', null,
          h('i.cf-eyelet'),
          h('div.cf-tag-body', { 'data-scroll': '' },
          h('h2', null, modelName(r.modelId)),
          starRow(r.stars, '.big'),
          h('dl.cf-sums', null,
            [[t('precision'), `${Math.round(r.accuracy * 100)}%`], [t('score'), r.score.toLocaleString(i18n.lang)], [t('bestcombo'), `×${r.bestCombo}`]]
              .map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))),
          news.length ? h('div.cf-news', null, h('h3', null, t('arrived')),
            h('ul', null, news.map(([kind, id]) => h('li', null, kind === 'can' ? canThumb(id) : null, thingName(kind, id))))) : null,
          h('p.cf-fact', null, L(fact))),
          h('div.cf-row', null,
            btn('cf-line', t('stay'), closeScreen),
            btn('cf-tin', r.chapterClosed ? t('next.chapter') : t('next'), () => afterResult(r), {}, 'paper'))));
    },
  };

  // ---------- avisos (etiquetas) ----------
  const toasts = [];
  let toastBusy = false;
  const nextToast = () => {
    if (toastBusy || !toasts.length || current || pendingResult) return;
    toastBusy = true;
    const [kind, name, extra] = toasts.shift();
    const el = h('div.cf-toast', null, h('small', null, kind), h('strong', null, name), extra ? h('span', null, extra) : null);
    toastLayer.replaceChildren(el);
    sfx('ding');
    const hold = toasts.length > 2 ? 1700 : 3200;
    setTimeout(() => el.classList.add('out'), hold);
    setTimeout(() => { el.remove(); toastBusy = false; }, hold + 350);
  };
  events.on('achievement', ({ achievement: a }) => toasts.push([t('medal'), L(a.name), a.reward ? t('reward', { name: thingName(a.reward.kind, a.reward.id) }) : '']));
  events.on('challenge:done', ({ challenge: c }) => toasts.push([t('challenge'), L(c.name), t('points', { n: c.points })]));

  events.on('model:result', (r) => { pendingResult = { r, wait: 1.6 }; sfx('success'); });

  const hud = createHud(app, { h, btn, t, sfx, layer: hudLayer, icons: ICON, openMenu: () => show('pause') });

  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!current) { if (meta.mode) show('pause'); return; }
    if (current.name === 'pause' || current.name === 'result') closeScreen();
    else screenLayer.querySelector('.cf-x')?.click();
  });

  const api = {
    get open() { return Boolean(current); },
    hint: (key, vars) => hud.hint(key, vars),
    openBlueprint(id = meta.modelId) { if (id) show('blueprint', { id, from: 'game' }); },
    openAlbum(tab = 'blueprints') { if (tab === 'blueprints') openAlbum(); else show('album', { tab }); },
    openTitle() { show('title'); },
    close: closeScreen,
    update(dt) {
      if (pendingResult && (pendingResult.wait -= dt) <= 0) {
        const { r } = pendingResult;
        pendingResult = null;
        show('result', r);
        for (let s = 1; s <= r.stars; s++) setTimeout(() => sfx('stamp', { pitch: 0.9 + s * 0.12 }), 250 + s * 280);
      }
      nextToast();
      hud.update(dt);
    },
  };
  events.on('blueprint:open', (e) => api.openBlueprint(e?.modelId));
  events.on('app:ready', () => { if (!current && !meta.mode) show('title'); });
  return api;
}
