// Secagens em tempo real (relógio do aparelho), guardadas entre sessões.
export function createTimers(app) {
  let ready = false;
  const map = new Map();
  for (const t of app.save.get('timers', [])) {
    if (t && t.id && t.end > 0) map.set(t.id, t);
  }
  const store = () => app.save.set('timers', [...map.values()]);
  const left = (t) => {
    const r = (t.end - Date.now()) / 1000;
    if (r > t.seconds) { t.end = Date.now() + t.seconds * 1000; return t.seconds; } // relógio voltou
    return Math.max(0, r);
  };
  const finish = (id) => {
    map.delete(id);
    store();
    app.events.emit('timer:done', { id });
  };
  app.events.on('app:ready', () => { ready = true; });

  return {
    start(id, seconds, label = '') {
      const s = Math.max(0.1, Number(seconds) || 0.1);
      map.set(id, { id, seconds: s, label, end: Date.now() + s * 1000 });
      store();
      app.events.emit('timer:start', { id, seconds: s, label });
    },
    remaining(id) { const t = map.get(id); return t ? left(t) : 0; },
    progress(id) { const t = map.get(id); return t ? 1 - left(t) / t.seconds : 1; },
    done(id) { const t = map.get(id); return !t || left(t) <= 0; },
    has(id) { return map.has(id); },
    skip(id) { if (map.has(id)) finish(id); },
    skipAll() { for (const id of [...map.keys()]) finish(id); },
    cancel(id) { if (map.delete(id)) store(); },
    list() { return [...map.values()].map((t) => ({ ...t, remaining: left(t) })).sort((a, b) => a.remaining - b.remaining); },
    get active() { return map.size; },
    update() {
      if (!ready) return; // quem escuta timer:done precisa já existir
      for (const t of [...map.values()]) if (left(t) <= 0) finish(t.id);
    },
  };
}
