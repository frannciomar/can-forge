// Gavetas da interface (peças, gabaritos, latas) com miniaturas desenhadas uma única vez, uma por quadro.
import * as THREE from 'three';
import { buildPart } from '../sheet/assemble.js';
import { createCan } from '../sheet/can.js';
import { labelReady } from '../render/materials.js';
import { CANS, CAN_BY_ID } from '../data/cans.js';
import { CAN_RULES } from '../data/story.js';
import { MODEL_BY_ID } from '../data/models/index.js';
import { HARDWARE, SHAPES } from './creator-kit.js';
import { bounds, disposeTree } from './craft-kit.js';

export const PART_TABS = {
  wheels: ['canWheel', 'capWheel', 'hubcap', 'ring'],
  fasten: ['screw', 'rivet', 'knob', 'tab'],
  mech: ['gear', 'spring', 'propeller', 'turbine'],
  body: ['canBody', 'cylinder', 'cone', 'canTop', 'canBottom', 'headlight', 'bubble', 'mesh'],
  wire: ['wire', 'tube', 'rod', 'thread'],
};
export const JAR_TAB = { caps: 'wheels', tabs: 'fasten', screws: 'fasten', gears: 'mech' };
const TAB_ICON = { wheels: 'wheel', fasten: 'fastener', mech: 'gear', body: 'body', wire: 'wire' };
const HOME = { parts: ['center', 'left'], shapes: ['right'], cans: ['left', 'right'] }, SIZE = 112;

export function createPanels(ctx, G) {
  const { app, ws } = ctx, { i18n, events } = app, thumbs = new Map(), queue = [];
  let id = null, tab = null, rev = 0, cache = null, cacheKey = '', studio = null, waiting = 0;

  /* ---------- miniaturas ---------- */
  function shoot(obj, el = 0.45, az = 0.6) {
    const r = app.renderer, n = SIZE;
    if (!studio) {
      const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff1dc', 2.6), rim = new THREE.DirectionalLight('#cfe2ff', 1.1); sun.position.set(3, 6, 5); rim.position.set(-5, 2, -3); scene.add(sun, rim);
      studio = { scene, cam: new THREE.PerspectiveCamera(24, 1, 0.1, 400), rt: new THREE.WebGLRenderTarget(n, n, { samples: 4 }), px: new Uint8Array(n * n * 4), cv: Object.assign(document.createElement('canvas'), { width: n, height: n }) };
    }
    const { scene, cam, rt, px, cv } = studio; scene.environment = app.scene.environment; scene.add(obj);
    const b = new THREE.Box3().setFromObject(obj, true), c = b.getCenter(new THREE.Vector3()), rad = Math.max(0.2, b.getSize(new THREE.Vector3()).length() / 2);
    cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(rad / Math.sin(12 * Math.PI / 180) * 0.94).add(c); cam.lookAt(c);
    const old = r.getRenderTarget(), auto = r.shadowMap.autoUpdate, clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha();
    r.shadowMap.autoUpdate = false; r.setClearColor(0, 0); r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.readRenderTargetPixels(rt, 0, 0, n, n, px); r.setRenderTarget(old); r.setClearColor(clear, alpha); r.shadowMap.autoUpdate = auto; scene.remove(obj);
    const g = cv.getContext('2d'), im = g.createImageData(n, n), srgb = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const s = ((n - 1 - y) * n + x) * 4, d = (y * n + x) * 4, a = px[s + 3] / 255; if (!a) continue; for (let k = 0; k < 3; k++) im.data[d + k] = srgb(px[s + k] / 255 / a); im.data[d + 3] = px[s + 3]; }
    g.putImageData(im, 0, 0); return cv.toDataURL('image/webp', 0.86);
  }
  const DRAW = {
    part(type) { const h = HARDWARE[type], o = buildPart({ id: `mini-${type}`, kind: 'hardware', type, material: h.material || 'alu', params: h.params }, { canId: 'ruby-cola', quality: 'low' }), g = new THREE.Group(); g.add(o); const url = shoot(g); disposeTree(g); return url; },
    can(canId) { const c = createCan(canId, { quality: 'low' }), g = new THREE.Group(); g.add(c); const url = shoot(g, 0.2, 0); c.userData.api.dispose?.(); return url; },
    shape(name) {
      const cv = document.createElement('canvas'), n = SIZE, o = SHAPES[name], b = bounds(o), k = (n - 26) / Math.max(b.w, b.h), g = cv.getContext('2d'); cv.width = cv.height = n; g.translate(n / 2, n / 2); g.beginPath();
      o.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x - b.cx) * k, -(y - b.cy) * k)); g.closePath(); g.lineJoin = 'round'; g.fillStyle = 'rgba(207,214,220,.92)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#4a4f55'; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#ffffff'; g.stroke(); return cv.toDataURL('image/png');
    },
  };
  const want = (kind, key) => {
    const k = `${kind}:${key}`; if (thumbs.has(k)) return thumbs.get(k) || undefined;
    if (kind === 'shape') { const u = DRAW.shape(key); thumbs.set(k, u); return u; }
    thumbs.set(k, null); waiting++; const push = () => queue.push([kind, key, k]); if (kind === 'can') Promise.resolve(labelReady(key)).then(push, push); else push(); return undefined;
  };

  /* ---------- conteúdo ---------- */
  const brand = (canId) => CAN_BY_ID[canId]?.brand || canId;
  /** Como liberar uma lata: texto pronto. */
  function lockNote(canId) {
    const r = CAN_RULES[canId]; if (!r) return '';
    if (r.ach) { const a = app.meta?.achievements?.list.find((x) => x.reward?.kind === 'can' && x.reward.id === canId); return a ? i18n.t('craft.lock.ach', { name: i18n.L(a.name) }) : i18n.t('craft.lock.end'); }
    if (r.after && (app.meta?.story?.chapter?.() ?? 1) >= r.ch) return i18n.t('craft.lock.after', { name: i18n.L(MODEL_BY_ID[r.after]?.name) || r.after });
    return i18n.t('craft.lock.chapter', { n: r.ch });
  }
  const BUILD = {
    parts: () => Object.entries(PART_TABS).map(([t, list]) => ({ id: t, icon: TAB_ICON[t], label: `craft.tab.${t}`, items: list.map((type) => ({ id: type, label: `craft.hwname.${type}`, cmd: 'hardware', arg: type, thumb: want('part', type) })) })),
    shapes: () => [{ id: 'shapes', label: 'craft.tab.shapes', items: Object.keys(SHAPES).map((s) => ({ id: s, label: `craft.shape.${s}`, cmd: 'shape', arg: s, thumb: want('shape', s) })) }],
    cans() {
      const tabs = [], ready = G.sheets.map((s, i) => ({ id: `s${i}`, label: brand(s.canId), cmd: 'sheet', arg: i, thumb: want('can', s.canId), note: `${Math.round(s.left * 100)}%` })).reverse();
      const cans = CANS.map((c) => { const ok = ws.cans[c.id]?.unlocked; return ok ? { id: c.id, label: c.brand, cmd: 'can', arg: c.id, thumb: want('can', c.id) } : { id: c.id, label: 'craft.lockedcan', cmd: 'can', arg: c.id, locked: true, note: lockNote(c.id) }; });
      cans.sort((a, b) => !!a.locked - !!b.locked); tabs.push({ id: 'cans', icon: 'can', label: 'craft.tab.cans', items: cans });
      if (ready.length && ws.rig.station === 'right') tabs.unshift({ id: 'sheets', icon: 'sheet', label: 'craft.tab.sheets', items: ready }); else if (ready.length) tabs.push({ id: 'sheets', icon: 'sheet', label: 'craft.tab.sheets', items: ready });
      if (G.mode === 'creator') tabs.push({ id: 'stock', icon: 'bottle', label: 'craft.tab.stock', items: ['pet', 'mesh'].map((k) => ({ id: k, icon: k === 'pet' ? 'bottle' : 'mesh', label: `craft.stock.${k}`, cmd: 'stock', arg: k })) });
      return tabs;
    },
  };
  const api = {
    get id() { return id; }, lockNote,
    open(next, t = null) { id = BUILD[next] ? next : null; tab = t; cacheKey = ''; },
    close() { id = null; },
    current() {
      if (!id) return null;
      const key = [id, tab, rev, i18n.lang, G.mode, ws.rig.station === 'right', G.sheets.map((s) => s.canId + s.left.toFixed(2)).join(), id === 'cans' ? CANS.filter((c) => ws.cans[c.id]?.unlocked).length : ''].join('|');
      if (key !== cacheKey) { const tabs = BUILD[id](); cache = { id, title: `craft.panel.${id}`, tabs, tab: tab || tabs[0].id, rev: `${key}` }; cacheKey = key; }
      return cache;
    },
    /** Deixa as miniaturas das peças prontas antes de a gaveta abrir. */
    warm() { for (const l of Object.values(PART_TABS)) l.forEach((t) => want('part', t)); },
    update() {
      if (!queue.length || ws.input.active) return; const [kind, key, k] = queue.shift();
      try { thumbs.set(k, DRAW[kind](key)); } catch (e) { console.warn('[canforge] miniatura', k, e); }
      if (--waiting <= 0) { waiting = 0; rev++; }
    },
  };
  events.on('station', ({ id: st }) => { if (id && !HOME[id].includes(st)) api.close(); });
  return api;
}
