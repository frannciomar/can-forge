/* Rodapé da oficina: as três bancadas, a bandeja de ações do momento, o submenu "Mais", a gaveta de peças e os avisos com desfazer.
   Tudo desenhado a partir do ui:context (ver previa/PLANO-3.0.md); nada aqui decide regra de jogo. */
import { icon } from './icons.js';

export const BENCHES = [['left', 'can'], ['center', 'turntable'], ['right', 'snips']];
const MAX = 5; // botões visíveis; o resto vai para "Mais"
const mac = /Mac|iP(hone|ad)/.test(navigator.platform || '');
export const MOD = mac ? '⌘' : 'Ctrl ';
// tecla de cada ação no computador, pelo ícone que o jogo manda
const KEYS = { rotate: 'Q  E', 'rot-y': 'Q  E', larger: 'R', smaller: 'F', size: 'R  F', delete: 'Del', duplicate: `${MOD}D` };

export function createTray(app, { h, t, sfx, send, run, leaveShelf }) {
  const { i18n } = app;
  const word = (k) => (k ? i18n.t(k) : '');
  const press = (sel, name, fn, props = {}) => h(`button.${sel}`, { type: 'button', ...props, on: { click: (e) => { if (e.detail) e.currentTarget.blur(); sfx(name); fn(e); } } });
  const kbd = (s) => (s ? h('kbd', null, s) : null);

  /* ---------- bancadas ---------- */
  const tabs = BENCHES.map(([id, ic], i) => {
    const b = press('cf-bench', 'click', () => send('station', id), { 'aria-keyshortcuts': String(i + 1) });
    b.append(h('i', { html: icon(ic) }), h('span'), kbd(String(i + 1)));
    b.dataset.id = id;
    return b;
  });
  const benches = h('nav.cf-benches', null, tabs);

  /* ---------- continuar em … ---------- */
  const go = press('cf-go', 'click', () => (peek ? leaveShelf() : pending && send('station', pending)));
  go.append(h('span'), h('i', { html: icon('forward') }));
  let pending = null, peek = false;

  /* ---------- bandeja ---------- */
  const row = h('div.cf-actions', { role: 'toolbar' });
  const menu = h('div.cf-moremenu', { role: 'menu' });
  const moreBtn = press('cf-act', 'click', () => setMore(!moreOpen), { 'aria-haspopup': 'true' });
  moreBtn.append(h('i', { html: icon('more') }), h('span'));
  let moreOpen = false, shown = '', nodes = new Map();
  function setMore(v) { moreOpen = v; menu.classList.toggle('on', v); menu.inert = !v; moreBtn.setAttribute('aria-expanded', String(v)); }
  let actions = [];
  const actBtn = (a, inMenu) => {
    const b = press(inMenu ? 'cf-item' : 'cf-act', 'click', () => { const now = actions.find((x) => x.id === a.id); if (!now || now.disabled) return; if (inMenu && !/^(rotate|scale|lift|tip|roll|axis|turn|size)/.test(now.cmd)) setMore(false); run(now); }, inMenu ? { role: 'menuitem' } : {});
    b.append(h('i', { html: icon(a.icon) }), h('span'), kbd(KEYS[a.icon]) || '');
    return b;
  };
  const dress = (b, a) => {
    b.classList.toggle('main', !!a.primary); b.classList.toggle('danger', !!a.danger); b.classList.toggle('active', !!a.active);
    b.disabled = !!a.disabled;
    if (a.active != null) b.setAttribute('aria-pressed', String(!!a.active)); else b.removeAttribute('aria-pressed');
    if (b.dataset.icon !== a.icon) { b.dataset.icon = a.icon; b.firstChild.innerHTML = icon(a.icon); }
    const s = word(a.label); if (b.children[1].textContent !== s) b.children[1].textContent = s;
  };
  function paintActions(list = []) {
    actions = list;
    const out = list.filter((a) => !a.more), over = out.splice(MAX), rest = [...over, ...list.filter((a) => a.more)];
    const sig = `${out.map((a) => a.id)}|${rest.map((a) => a.id)}`;
    if (sig !== shown) {
      shown = sig; nodes = new Map();
      for (const a of out) nodes.set(a.id, actBtn(a, false));
      for (const a of rest) nodes.set(a.id, actBtn(a, true));
      row.replaceChildren(...out.map((a) => nodes.get(a.id)), ...(rest.length ? [moreBtn] : []));
      menu.replaceChildren(...rest.map((a) => nodes.get(a.id)));
      if (!rest.length) setMore(false);
    }
    for (const a of list) dress(nodes.get(a.id), a);
    moreBtn.children[1].textContent = t('more');
    row.classList.toggle('empty', !list.length);
  }

  /* ---------- gaveta ---------- */
  const title = h('strong'), dtabs = h('div.cf-dtabs', { role: 'tablist' }), grid = h('div.cf-goods', { 'data-scroll': '' });
  const shut = press('cf-shut', 'click', () => send('panel', null)); shut.innerHTML = icon('down');
  const drawer = h('section.cf-drawer', { role: 'dialog' }, h('header', null, h('i.cf-pull', { 'aria-hidden': 'true' }), title, shut), dtabs, grid);
  const lastTab = {}; let panel = null, psig = '', scrolls = {};
  const item = (it) => {
    const b = press(`cf-good${it.locked ? '.locked' : ''}`, it.locked ? 'tap' : 'clink', () => {
      if (it.locked) return;
      const id = panel.id, at = [...grid.children].indexOf(b), top = grid.scrollTop;
      run(it);
      if (it.cmd !== 'hardware') return;
      if (!panel) send('panel', id); // a gaveta fica aberta: dá para pegar várias peças seguidas
      grid.scrollTop = top; const n = grid.children[at]; n?.classList.remove('got'); void n?.offsetWidth; n?.classList.add('got');
    }, { 'aria-disabled': it.locked ? 'true' : null });
    b.append(h('i', it.thumb ? null : { html: icon(it.icon || dtabIcon(it, true)) }, it.thumb ? h('img', { src: it.thumb, alt: '', draggable: 'false' }) : null), h('span', null, word(it.label)));
    if (it.locked) b.append(h('b', { html: icon('lock') }));
    if (it.note) b.append(h('small', null, word(it.note)));
    return b;
  };
  const dtabIcon = (x, fallback) => { const m = { wheels: 'wheel', fasten: 'fastener', mech: 'gear', cans: 'can', sheets: 'sheet', stock: 'bottle', pet: 'bottle' }; return x.icon || m[x.id] || (fallback ? panel?.id && m[panel.id] : null) || x.id; };
  function paintPanel(p) {
    const was = panel; panel = p || null;
    drawer.classList.toggle('on', !!panel); drawer.inert = !panel;
    if (!panel) { psig = ''; return; }
    const list = panel.tabs || [];
    // o jogo pode pedir uma aba (toque num pote); senão, volta para a última usada
    if (p.tab && (was?.id !== p.id ? p.tab !== list[0]?.id : p.tab !== was.tab)) lastTab[p.id] = p.tab;
    let cur = lastTab[panel.id]; if (!list.some((x) => x.id === cur)) cur = list[0]?.id;
    const tab = list.find((x) => x.id === cur) || { items: [] };
    const sig = `${i18n.lang}|${panel.id}|${cur}|${list.map((x) => x.id)}|${tab.items.map((x) => `${x.id}${x.locked ? '!' : ''}${x.active ? '*' : ''}${x.thumb?.length || 0}${x.note || ''}`)}`;
    if (sig === psig) return; psig = sig;
    title.textContent = word(panel.title); drawer.setAttribute('aria-label', title.textContent); shut.setAttribute('aria-label', t('close'));
    dtabs.hidden = list.length < 2;
    dtabs.replaceChildren(...list.map((x) => { const b = press('cf-dtab', 'click', () => { scrolls[`${panel.id}:${cur}`] = grid.scrollTop; lastTab[panel.id] = x.id; paintPanel(panel); }, { role: 'tab', 'aria-selected': String(x.id === cur) }); b.append(h('i', { html: icon(dtabIcon(x)) }), h('span', null, word(x.label))); return b; }));
    const keep = was?.id === panel.id && grid.dataset.tab === cur ? grid.scrollTop : scrolls[`${panel.id}:${cur}`] || 0;
    grid.dataset.tab = cur; grid.replaceChildren(...tab.items.map((it) => { const b = item(it); if (it.active) b.classList.add('active'); return b; })); grid.scrollTop = keep;
  }

  /* ---------- aviso com desfazer ---------- */
  const snackText = h('span'), snackBtn = press('cf-undo-link', 'click', () => { snackLeft = 0; send('undo'); });
  const snack = h('div.cf-snack', { role: 'status' }, snackText, snackBtn); let snackLeft = 0;

  const bar = h('div.cf-bar-low', null, menu, row);
  const el = h('footer.cf-low', null, h('div.cf-stack', null, snack, go, bar), drawer, benches);
  drawer.inert = true; menu.inert = true;
  addEventListener('pointerdown', (e) => { if (moreOpen && !menu.contains(e.target) && !moreBtn.contains(e.target)) setMore(false); }, true);

  return {
    el,
    stack: el.firstChild,
    get open() { return moreOpen || !!panel; },
    // Esc fecha uma camada por vez; devolve true se fechou algo
    back() { if (moreOpen) { setMore(false); return true; } if (panel) { send('panel', null); return true; } return false; },
    primary() { const a = actions.find((x) => x.primary && !x.disabled); if (a) { sfx('click'); run(a); } return !!a; },
    snack(key) { snackText.textContent = t(key); snackBtn.textContent = t('undo'); snackLeft = 5; snack.classList.add('on'); },
    paint(ctx, place) {
      pending = ctx.pending && ctx.pending !== place ? ctx.pending : null;
      for (const b of tabs) {
        const id = b.dataset.id, on = id === place;
        b.children[1].textContent = t(`st.${id}`);
        on ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current');
        b.classList.toggle('next', id === pending);
      }
      peek = !!ctx.peek; go.classList.toggle('on', (!!pending || peek) && !ctx.panel);
      if (peek) go.firstChild.textContent = t('resume');
      if (pending) go.firstChild.textContent = t('continue', { name: t(`st.${pending}`) });
      paintActions(ctx.actions); paintPanel(ctx.panel);
      el.classList.toggle('has-drawer', !!ctx.panel);
    },
    update(dt) { if (snackLeft > 0) snackLeft -= dt; else if (snack.classList.contains('on')) snack.classList.remove('on'); },
  };
}
