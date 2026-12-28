// Precisão, combo e estrelas.
const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const norm = (v, d = 0.8) => (Number.isFinite(v) ? clamp01(v > 1.001 ? v / 100 : v) : d);

export function starsFor(accuracy) {
  return accuracy >= 0.92 ? 3 : accuracy >= 0.78 ? 2 : 1;
}

export function createScoring(app) {
  const { events } = app;
  let combo = 0;
  let run = null;
  const reset = () => {
    combo = 0;
    run = { score: 0, bestCombo: 0, badCuts: 0, sum: 0, n: 0, parts: 0, resumed: 0, sanded: 0, scraps: 0, foldRow: 0, cans: new Set() };
  };
  reset();

  const mult = () => 1 + Math.min(combo, 30) / 10;
  const add = (points, reason) => {
    const delta = Math.round(points);
    if (delta <= 0) return;
    run.score += delta;
    events.emit('score', { delta, total: run.score, combo, reason });
  };
  const hit = (q, good, bad) => {
    if (q >= good) {
      combo += 1;
      run.bestCombo = Math.max(run.bestCombo, combo);
      events.emit('combo', { combo });
    } else if (q < bad && combo > 0) {
      const was = combo;
      combo = 0;
      events.emit('combo', { combo: 0, was });
    }
  };

  return {
    get run() { return run; },
    get combo() { return combo; },
    get accuracy() { return run.n ? run.sum / run.n : 0; },
    reset,
    add,
    segment(quality) {
      const q = norm(quality);
      if (q < 0.45) run.badCuts += 1;
      hit(q, 0.8, 0.45);
      if (q >= 0.45) run.score += Math.round(4 * q * mult()); // silencioso: aparece no fim do corte
    },
    cut(accuracy) {
      const q = norm(accuracy);
      run.sum += q; run.n += 1;
      add(100 * q * mult(), 'cut');
      return q;
    },
    fold(accuracy) {
      const q = norm(accuracy);
      run.sum += q; run.n += 1;
      hit(q, 0.85, 0.5);
      run.foldRow = q >= 0.95 ? run.foldRow + 1 : 0;
      add(60 * q * mult(), 'fold');
      return q;
    },
    mounted(canId) { run.parts += 1; if (canId) run.cans.add(canId); add(40, 'mount'); },
    sanded() { run.sanded += 1; add(30, 'sand'); },
    scrap() { run.scraps += 1; add(15, 'scrap'); },
  };
}
