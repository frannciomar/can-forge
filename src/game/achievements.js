import { ACHIEVEMENTS, CHALLENGES } from '../data/achievements.js';

// Contadores, conquistas e desafios. `unlock(kind,id)` vem do meta.
export function createAchievements(app, state, unlock, store) {
  const { events } = app;
  const { stats } = state;

  const check = (stat) => {
    for (const a of ACHIEVEMENTS) {
      if (a.stat !== stat || state.ach[a.id] || (stats[stat] || 0) < a.goal) continue;
      state.ach[a.id] = Date.now();
      store();
      events.emit('achievement', { id: a.id, achievement: a });
      if (a.reward) unlock(a.reward.kind, a.reward.id, 'achievement');
    }
  };

  const api = {
    list: ACHIEVEMENTS,
    challenges: CHALLENGES,
    has: (id) => Boolean(state.ach[id]),
    progress(a) { return Math.min(a.goal, stats[a.stat] || 0); },
    bump(stat, n = 1) { stats[stat] = (stats[stat] || 0) + n; store(); check(stat); },
    max(stat, v) { if (v > (stats[stat] || 0)) { stats[stat] = v; store(); check(stat); } },
    challengeDone: (id) => Boolean(state.challenges[id]),
    challenge(id) {
      if (state.challenges[id]) return;
      const c = CHALLENGES.find((x) => x.id === id);
      if (!c) return;
      state.challenges[id] = Date.now();
      store();
      events.emit('challenge:done', { id, challenge: c });
      api.bump('challenges');
    },
  };
  // saves antigos ou incompletos: entrega o que a contagem já garante
  events.on('app:ready', () => { new Set(ACHIEVEMENTS.map((a) => a.stat)).forEach(check); for (const a of ACHIEVEMENTS) if (state.ach[a.id] && a.reward) unlock(a.reward.kind, a.reward.id, 'achievement'); });
  return api;
}
