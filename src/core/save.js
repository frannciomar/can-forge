const KEY = 'canforge.save.v1';

export function createSave() {
  let data = {};
  try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { data = {}; }
  let timer = 0;
  const flush = () => {
    clearTimeout(timer);
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* sem espaço ou modo privado */ }
  };
  addEventListener('pagehide', flush);
  return {
    get(key, fallback) { return key in data ? data[key] : fallback; },
    set(key, value) { data[key] = value; clearTimeout(timer); timer = setTimeout(flush, 300); },
    reset() { data = {}; flush(); },
    flush,
  };
}
