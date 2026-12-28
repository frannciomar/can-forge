import { CAN_BY_ID } from '../data/cans.js';
import { TOOL_RULES, MODEL_ORDER, CAN_RULES } from '../data/story.js';
import { createTimers } from './timers.js';
import { createScoring, starsFor, norm } from './scoring.js';
import { createStory } from './story.js';
import { createAchievements } from './achievements.js';

const VEHICLES = ['starter-car', 'sailboat', 'bug-classic', 'farm-tractor', 'aero-monoplane', 'roadster-1928', 'cargo-truck', 'cafe-racer', 'speedboat', 'jet-fighter', 'steam-loco'];
const CREATURES = ['dog', 'horse', 'dragon', 'robot'];

const DICT = {
  pt: {
    'meta.tool.snips': 'Tesoura de funileiro', 'meta.tool.opener': 'Abridor', 'meta.tool.roller': 'Rolo', 'meta.tool.glue': 'Cola rápida',
    'meta.tool.sand': 'Lixa', 'meta.tool.knife': 'Estilete', 'meta.tool.pliers': 'Alicate de bico', 'meta.tool.punch': 'Punção',
    'meta.tool.solder': 'Solda fria', 'meta.tool.varnish': 'Verniz', 'meta.tool.hammer': 'Martelo', 'meta.tool.resin': 'Resina',
    'meta.tool.bin-magnet': 'Ímã de sobras', 'meta.tool.fine-snips': 'Tesoura de precisão', 'meta.tool.time-skip': 'Salto no tempo',
  },
  es: {
    'meta.tool.snips': 'Tijeras de hojalatero', 'meta.tool.opener': 'Abrelatas', 'meta.tool.roller': 'Rodillo', 'meta.tool.glue': 'Pegamento rápido',
    'meta.tool.sand': 'Lija', 'meta.tool.knife': 'Cúter', 'meta.tool.pliers': 'Alicate de punta', 'meta.tool.punch': 'Punzón',
    'meta.tool.solder': 'Soldadura fría', 'meta.tool.varnish': 'Barniz', 'meta.tool.hammer': 'Martillo', 'meta.tool.resin': 'Resina',
    'meta.tool.bin-magnet': 'Imán de sobras', 'meta.tool.fine-snips': 'Tijeras de precisión', 'meta.tool.time-skip': 'Salto en el tiempo',
  },
  en: {
    'meta.tool.snips': 'Tin snips', 'meta.tool.opener': 'Can opener', 'meta.tool.roller': 'Roller', 'meta.tool.glue': 'Fast glue',
    'meta.tool.sand': 'Sandpaper', 'meta.tool.knife': 'Craft knife', 'meta.tool.pliers': 'Needle-nose pliers', 'meta.tool.punch': 'Punch',
    'meta.tool.solder': 'Cold solder', 'meta.tool.varnish': 'Varnish', 'meta.tool.hammer': 'Hammer', 'meta.tool.resin': 'Resin',
    'meta.tool.bin-magnet': 'Offcut magnet', 'meta.tool.fine-snips': 'Precision snips', 'meta.tool.time-skip': 'Time skip',
  },
};

export function createMeta(app) {
  const { events, save, i18n } = app;
  i18n.register(DICT);

  const saved = save.get('meta', {});
  const state = {
    done: {}, extra: {}, ach: {}, challenges: {}, stats: {}, kinds: {}, letters: {}, fresh: {}, score: 0, current: null,
    ...saved,
  };
  const store = () => save.set('meta', state);

  const timers = createTimers(app);
  const scoring = createScoring(app);
  const story = createStory(state);
  let known = story.snapshot();
  let mode = null;
  let modelId = null;

  const announce = (key, source) => {
    const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
    state.fresh[key] = 1;
    events.emit('unlock', { kind, id, source });
  };
  const unlock = (kind, id, source) => {
    const key = `${kind}:${id}`;
    const had = known.has(key);
    state.extra[key] = 1;
    known.add(key);
    store();
    if (!had) announce(key, source);
  };
  const refreshUnlocks = () => {
    const now = story.snapshot();
    const news = [...now].filter((k) => !known.has(k));
    known = now;
    news.forEach((k) => announce(k, 'story'));
    if (news.length) store();
    return news;
  };

  const ach = createAchievements(app, state, unlock, store);

  const dried = new Set();
  const workedWhileDrying = (partId) => {
    if (!timers.active) return;
    const key = partId ?? Math.random();
    if (dried.has(key)) return;
    dried.add(key);
    ach.bump('dryWork');
  };

  const begin = (nextMode, nextModel) => {
    mode = nextMode;
    modelId = nextMode === 'story' ? (nextModel || null) : null;
    dried.clear();
    scoring.reset();
    if (modelId) { state.current = modelId; delete state.fresh[`model:${modelId}`]; }
    store();
  };

  events.on('mode:start', (e) => begin(e?.mode || 'creator', e?.modelId));

  events.on('project:resume', (e) => { scoring.run.resumed = e?.mounted?.length || 0; });
  events.on('craft:command', (e) => { if (e?.cmd === 'exit') { mode = null; modelId = null; } });

  events.on('can:prepared', (e) => {
    ach.bump('cansOpened');
    if (e?.canId && !state.kinds[e.canId]) {
      state.kinds[e.canId] = 1;
      delete state.fresh[`can:${e.canId}`];
      ach.max('canKinds', Object.keys(state.kinds).length);
    }
  });
  events.on('cut:segment', (e) => scoring.segment(e?.quality));
  events.on('combo', ({ combo }) => {
    if (!combo) return;
    ach.max('bestCombo', combo);
    if (combo >= 20) ach.challenge('combo20');
  });
  events.on('cut:done', (e) => {
    const q = scoring.cut(e?.accuracy);
    ach.bump('cuts');
    if (q >= 0.95) ach.bump('cleanCuts');
    workedWhileDrying(e?.partId);
  });
  events.on('fold:done', (e) => {
    const q = scoring.fold(e?.accuracy);
    ach.bump('folds');
    if (q >= 0.95) ach.bump('cleanFolds');
    if (scoring.run.foldRow >= 5) ach.challenge('foldrow');
    workedWhileDrying(e?.partId);
  });
  events.on('part:mounted', (e) => scoring.mounted(e?.canId));
  events.on('timer:start', () => { if (timers.active >= 3) ach.challenge('busy'); });
  events.on('sand:done', () => {
    scoring.sanded(); ach.bump('sanded');
    if (scoring.run.sanded >= 4) ach.challenge('silk');
  });
  events.on('scrap:collected', () => {
    scoring.scrap(); ach.bump('scraps');
    if (scoring.run.scraps >= 5) ach.challenge('tidy');
  });
  events.on('creator:saved', (e) => { if (!e?.update) ach.bump('creations'); });

  events.on('challenge:done', ({ challenge }) => scoring.add(challenge.points, 'challenge'));

  events.on('model:completed', (e) => {
    const id = e?.modelId;
    if (!id) return;
    const run = scoring.run;
    const accuracy = norm(e.accuracy, scoring.accuracy || 0.8);
    const cans = [...new Set(e.cans?.length ? e.cans : run.cans)].filter(Boolean);
    const stars = starsFor(accuracy);
    const prev = state.done[id];
    const wasChapter = story.chapter();
    const wasFinished = story.finished;

    if (cans.length >= 3) ach.challenge('mix3');
    if (cans.length === 1 && run.parts + run.resumed >= 8) ach.challenge('onecan');
    if (cans.some((c) => CAN_BY_ID[c]?.metal === 'tin')) ach.challenge('vintage');
    // só vale para quem cortou o modelo inteiro nesta sessão
    if (run.badCuts === 0 && !run.resumed && run.n >= Math.max(2, run.parts * 0.5)) ach.challenge('nomiss');
    if (prev && accuracy > prev.best + 0.001) ach.challenge('redo');
    scoring.add(200 * stars, 'model');

    state.done[id] = {
      stars: Math.max(stars, prev?.stars || 0),
      best: Math.max(accuracy, prev?.best || 0),
      score: Math.max(run.score, prev?.score || 0),
      count: (prev?.count || 0) + 1,
      cans,
    };
    state.score += run.score;
    if (state.current === id) state.current = null;
    store();

    ach.bump('models');
    ach.max('maxMix', cans.length);
    const all = Object.entries(state.done);
    ach.max('stars', all.reduce((s, [, d]) => s + d.stars, 0));
    ach.max('threeStars', all.filter(([, d]) => d.stars === 3).length);
    ach.max('vehicles', VEHICLES.filter(story.isDone).length);
    ach.max('creatures', CREATURES.filter(story.isDone).length);

    const chapter = story.chapter();
    const news = refreshUnlocks();
    const chapterClosed = chapter > wasChapter ? wasChapter : (!wasFinished && story.finished ? chapter : 0);
    ach.max('chaptersDone', chapterClosed || 0);
    if (chapterClosed) events.emit('chapter:done', { n: chapterClosed });
    // a tela de resultado lê isto
    events.emit('model:result', { modelId: id, stars, accuracy, score: run.score, bestCombo: run.bestCombo, cans, news, chapterClosed, first: !prev });
  });

  return {
    timers, scoring, story, achievements: ach, state,
    get mode() { return mode; },
    get modelId() { return modelId; },
    modelOrder: MODEL_ORDER,
    canOrder: Object.keys(CAN_RULES),
    start(m, id) { events.emit('mode:start', m === 'story' ? { mode: m, modelId: id } : { mode: m }); },
    stars: (id) => state.done[id]?.stars || 0,
    totalStars: () => Object.values(state.done).reduce((s, d) => s + d.stars, 0),
    isUnlocked(kind, id) {
      if (mode === 'creator' && !(kind === 'tool' && TOOL_RULES[id]?.ach)) return true;
      return story.isUnlocked(kind, id);
    },
    // progresso da campanha, sem o passe livre do modo Criador (usado pelo álbum)
    earned: (kind, id) => story.isUnlocked(kind, id),
    get canSkipTime() { return story.isUnlocked('tool', 'time-skip'); },
    // ajudas das ferramentas de conquista, para a oficina consultar
    get assist() {
      return {
        cutTolerance: story.isUnlocked('tool', 'fine-snips') ? 1.25 : 1,
        autoScrap: story.isUnlocked('tool', 'bin-magnet'),
      };
    },
    skipTime() {
      if (!this.canSkipTime || !timers.active) return false;
      events.emit('skip:time');
      timers.skipAll();
      return true;
    },
    letterSeen: (n) => Boolean(state.letters[n]),
    markLetter(n) { state.letters[n] = 1; store(); },
    clearFresh(kind) {
      let any = false;
      for (const k of Object.keys(state.fresh)) if (k.startsWith(`${kind}:`)) { delete state.fresh[k]; any = true; }
      if (any) store();
    },
    update() { timers.update(); },
  };
}
