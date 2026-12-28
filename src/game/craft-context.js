/* Retrato da oficina para a interface: emite `ui:context` sempre que algo muda (e quando pedem `ui:context?`).
   Formato combinado em previa/PLANO-3.0.md:
     { mode, station, pending, step, tool, actions, panel, undo, redo, wait }
   Rótulos (label, title, step.key) são chaves i18n; textos já traduzidos também passam ilesos por i18n.t().  */
export const act = (id, icon, label, cmd, arg, extra) => ({ id, cmd, arg, icon, label: `craft.act.${label}`, ...extra });

const STEP = { cut: 'cut', sand: 'sand', hardware: 'hw', mount: 'mount', wait: 'dry', drying: 'dry', varnish: 'varnish', play: 'done' };
const FRAC = { left: 0.05, cut: 0.2, sand: 0.4, shape: 0.5, hardware: 0.35, mount: 0.85 };

export function createContext(ctx, G) {
  const { app, ws } = ctx, { rig } = ws; let last = '', clock = 0;

  function story() {
    const { stages, project, model, part, need, board } = G, here = stages[rig.station], out = { actions: [] };
    const work = ['cut', 'sand', 'shape', 'hardware'].includes(stages.right?.kind) ? stages.right : null, mid = stages.center, prep = stages.left?.mode ? stages.left : null;
    const pick = (label = 'cans', x) => act('cans', 'can', label, 'panel', 'cans', x);
    if (!model) return { ...out, actions: board ? [act('photo', 'photo', 'photo', 'photo'), act('album', 'album', 'album', 'album')] : [act('album', 'album', 'album', 'album', undefined, { primary: true })] };
    out.pending = need || (prep && !work && mid?.kind !== 'mount') ? 'left' : work ? 'right' : mid ? 'center' : null;
    const total = model.parts.length, done = project ? Object.keys(project.done).length : board?.finished ? total : 0, k = out.pending === 'left' ? 'left' : (work || mid)?.kind;
    if (k) {
      const key = k === 'left' ? (need === 'can' ? 'can' : need === 'pet' || need === 'mesh' ? 'stock' : 'prep') : k === 'shape' ? work.opType : STEP[k];
      const sub = (FRAC[k] || 0) + (k === 'shape' ? work.frac * 0.32 : 0);
      out.step = { i: Math.min(total, done + (part ? 1 : 0)) || 1, n: total, key: `craft.step.${key}`, station: out.pending, progress: +Math.min(1, (done + (part ? sub : 0)) / total).toFixed(3) };
    }
    out.tool = out.pending && !/^(wait|drying|play)$/.test(k) && need !== 'can' && need !== 'pet' && need !== 'mesh' ? G.toolAt(out.pending) : null;
    out.undo = G.canUndo();
    const redo = act('restartPart', 'restart', 'redopart', 'restartPart'), kind = here?.kind;
    if (rig.station === 'left') out.actions = prep ? [act('cancel', 'cancel', 'othercan', 'cancel')] : need === 'pet' || need === 'mesh' ? [] : [pick('cans', { primary: need === 'can' })];
    else if (kind === 'cut') out.actions = [here.sheetCan && act('sheet', 'sheet', 'sheet', 'panel', 'cans', { disabled: !here.untouched }), { ...redo, disabled: here.untouched }].filter(Boolean);
    else if (kind === 'sand') out.actions = [act('skip', 'skip', 'skip', 'skip', undefined, { primary: true }), redo];
    else if (kind === 'shape') out.actions = [redo];
    else if (kind === 'mount') out.actions = [act('fit', 'magnet', 'fit', 'fit', undefined, { primary: true, disabled: !here.mode }), { ...redo, disabled: !here.mode }];
    else if (kind === 'wait' || kind === 'drying') {
      out.actions = [act('cans', 'can', 'nextcan', 'panel', 'cans', { primary: true })];
      const list = app.meta?.timers?.list?.().filter((t) => t.id.split(':')[1] === model.id) || [], t = list.at(-1), a = app.meta?.achievements?.list.find((x) => x.reward?.id === 'time-skip');
      if (t) out.wait = { left: Math.ceil(t.remaining), total: Math.ceil(t.seconds), skipUnlocked: !!app.meta.canSkipTime, skipProgress: a ? [app.meta.achievements.progress(a), a.goal] : [0, 1] };
    } else if (kind === 'play') out.actions = [act('album', 'album', 'nextmodel', 'album', undefined, { primary: true }), act('photo', 'photo', 'photo', 'photo'), act('restart', 'restart', 'again', 'restartModel')];
    return out;
  }
  function build() {
    const mode = G.mode || 'menu', c = { mode, station: rig.station, pending: null, step: null, tool: null, actions: [], panel: null, undo: false, redo: false, wait: null };
    if (mode === 'menu') return c;
    Object.assign(c, mode === 'creator' ? G.creator.context() : story()); c.panel = G.panels.current(); return c;
  }
  const api = {
    build,
    emit(force) {
      const c = build(), key = JSON.stringify(c, (k, v) => (k === 'panel' && v ? v.rev : v)); clock = 0;
      if (!force && key === last) return; last = key; app.events.emit('ui:context', c);
    },
    update(dt) { if ((clock += dt) > 0.12) api.emit(); },
  };
  app.events.on('ui:context?', () => api.emit(true));
  for (const e of ['station', 'craft:stage', 'tool', 'timer:done', 'unlock', 'lang']) app.events.on(e, () => { clock = 1; });
  return api;
}
