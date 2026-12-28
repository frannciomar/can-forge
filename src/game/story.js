import { CHAPTERS, MODEL_RULES, MODEL_ORDER, CAN_RULES, TOOL_RULES } from '../data/story.js';

// Regras puras da campanha sobre `state` ({done:{modelId:{stars}}, extra:{'can:x':1}}).
export function createStory(state) {
  const isDone = (id) => Boolean(state.done[id]);
  const inChapter = (n) => MODEL_ORDER.filter((id) => MODEL_RULES[id].ch === n);
  const doneIn = (n) => inChapter(n).filter(isDone).length;
  const chapterDone = (n) => doneIn(n) >= CHAPTERS[n - 1].need;

  const chapter = () => {
    let n = 1;
    while (n < CHAPTERS.length && chapterDone(n)) n += 1;
    return n;
  };
  const open = (rule) => {
    if (!rule || rule.ach) return false;
    if (chapter() < rule.ch) return false;
    if (rule.after && !isDone(rule.after)) return false;
    return true;
  };

  return {
    chapters: CHAPTERS,
    chapter, inChapter, doneIn, chapterDone, isDone,
    get finished() { return chapterDone(CHAPTERS.length); },
    isUnlocked(kind, id) {
      if (state.extra[`${kind}:${id}`]) return true;
      if (kind === 'model') {
        const r = MODEL_RULES[id];
        if (!r) return true;
        // molde-bônus: conquista, ou ter terminado os outros moldes livres do capítulo
        if (r.bonus) return chapter() >= r.ch && inChapter(r.ch).every((m) => MODEL_RULES[m].bonus || isDone(m));
        return open(r);
      }
      if (kind === 'can') {
        const r = CAN_RULES[id];
        return !r || open(r) || (r.ach && chapterDone(CHAPTERS.length));
      }
      if (kind === 'tool') return !TOOL_RULES[id] || open(TOOL_RULES[id]);
      return true;
    },
    // tudo o que está liberado agora, para descobrir o que mudou depois de uma conquista
    snapshot() {
      const out = new Set();
      for (const [kind, rules] of [['model', MODEL_RULES], ['can', CAN_RULES], ['tool', TOOL_RULES]]) {
        for (const id of Object.keys(rules)) if (this.isUnlocked(kind, id)) out.add(`${kind}:${id}`);
      }
      return out;
    },
    next() {
      return MODEL_ORDER.find((id) => !isDone(id) && this.isUnlocked('model', id)) || null;
    },
    lockReason(id) {
      const r = MODEL_RULES[id];
      if (!r) return null;
      if (chapter() < r.ch) return { type: 'chapter', n: r.ch };
      if (r.after) return { type: 'after', id: r.after };
      return { type: 'bonus' };
    },
  };
}
