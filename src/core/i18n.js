const dicts = { pt: {}, es: {}, en: {} };
let lang = 'en';

export const i18n = {
  get lang() { return lang; },
  setLang(value) {
    lang = dicts[value] ? value : 'en';
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : lang;
  },
  detect() {
    const l = (navigator.language || 'en').slice(0, 2).toLowerCase();
    return dicts[l] ? l : 'en';
  },
  register(dict) {
    for (const k of Object.keys(dicts)) Object.assign(dicts[k], dict[k] || {});
  },
  t(key, vars) {
    let s = dicts[lang][key] ?? dicts.en[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
    return s;
  },
  L(obj) { return typeof obj === 'string' ? obj : (obj?.[lang] ?? obj?.en ?? ''); },
};
