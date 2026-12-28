import { TIPS } from './tips.js';
import * as G from './geo.js';

export const T = (s) => { const [pt, es, en] = s.split('|'); return { pt, es, en }; };
const tipOf = (s) => T(TIPS[s] || s);
const SIDE = [' · lado direito| · lado derecho| · right side', ' · lado esquerdo| · lado izquierdo| · left side'];
const named = (name, suf) => { const a = T(name), b = T(suf); return { pt: a.pt + b.pt, es: a.es + b.es, en: a.en + b.en }; };
const tidy = (v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 + 0 : Array.isArray(v) ? v.map(tidy) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, tidy(x)])) : v;
const GLUE = { punch: 15, press: 20, screw: 15, bend: 15, twist: 20, snip: 15, sand: 20 };

export function model(id, category, chapter, size, name, blurb, cans) {
  const parts = [], groups = {};
  const m = {
    id, category, chapter, difficulty: chapter, name: T(name), blurb: T(blurb), size, suggestedCans: cans, groups, parts,
    grp(gid, kind, pivot, axis = [1, 0, 0], extra = {}) { groups[gid] = tidy({ pivot, axis, kind, ...extra }); return gid; },
    // s: {outline, holes, ops, place, stock, tool, glue, group}
    sheet(pid, nm, tip, s, x = {}) {
      const d = { ...s, ...x };
      const p = { id: pid, name: typeof nm === 'string' ? T(nm) : nm, kind: 'sheet', stock: d.stock || 'can', outline: G.clean(d.outline) };
      if (d.holes?.length) p.holes = d.holes.map(G.clean);
      p.ops = d.ops || []; p.tool = d.tool || (d.holes?.length || d.stock === 'pet' ? 'knife' : 'snips'); p.glue = d.glue ?? 20 + chapter * 4;
      if (d.group) p.group = d.group;
      if (d.fine) p.fine = true; // tesselação extra no gráfico leve
      p.place = d.place; p.tip = tipOf(tip);
      parts.push(tidy(p)); return s;
    },
    sheetPair(pid, nm, tip, s, x = {}, tip2 = 'mirror') {
      const o = { ...s, ...x }, g = o.group;
      m.sheet(pid + '-r', named(nm, SIDE[0]), tip, { ...o, group: g && g + 'R' });
      m.sheet(pid + '-l', named(nm, SIDE[1]), tip2, { ...G.mirrorSheet(o), group: g && g + 'L' });
    },
    hw(pid, nm, tip, type, params, place, x = {}) {
      const action = x.action || 'press';
      const p = { id: pid, name: typeof nm === 'string' ? T(nm) : nm, kind: 'hardware', type, params, material: x.material || 'alu', action, glue: x.glue ?? GLUE[action] ?? 15, place, tip: tipOf(tip) };
      if (x.group) p.group = x.group;
      parts.push(tidy(p));
    },
    hwPair(pid, nm, tip, type, params, place, x = {}, tip2 = 'pair') {
      const g = x.group;
      m.hw(pid + '-r', named(nm, SIDE[0]), tip, type, params, place, { ...x, group: g && g + 'R' });
      const pm = params.points ? { ...params, points: params.points.map((p) => (p.length > 3 ? [-p[0], p[1], p[2], -p[3], p[4], p[5]] : [-p[0], p[1], p[2]])) } : params;
      m.hw(pid + '-l', named(nm, SIDE[1]), tip2, type, pm, G.mirrorPlace(place), { ...x, group: g && g + 'L' });
    },
    // cilindro/eixo entre dois pontos
    between(pid, nm, tip, type, a, b, params, x = {}) {
      m.hw(pid, nm, tip, type, { ...params, len: G.len(G.sub(b, a)) }, G.aim(G.lerp(a, b, 0.5), G.sub(b, a), x.up), x);
    },
    betweenPair(pid, nm, tip, type, a, b, params, x = {}, tip2 = 'pair') {
      m.hwPair(pid, nm, tip, type, { ...params, len: G.len(G.sub(b, a)) }, G.aim(G.lerp(a, b, 0.5), G.sub(b, a), x.up), x, tip2);
    },
    // fio/arame com pontos já em coordenadas do modelo
    line(pid, nm, tip, type, points, r, x = {}) { m.hw(pid, nm, tip, type, { points, r }, { pos: [0, 0, 0], rot: [0, 0, 0] }, { action: 'bend', material: 'steel', ...x }); },
    linePair(pid, nm, tip, type, points, r, x = {}) { m.hwPair(pid, nm, tip, type, { points, r }, { pos: [0, 0, 0], rot: [0, 0, 0] }, { action: 'bend', material: 'steel', ...x }); },
    // rebites/parafusos sobre uma ou mais chapas: points no mundo com normal (ver studs em shapes.js)
    studs(pid, nm, tip, points, r = 0.09, x = {}) { m.hw(pid, nm, tip, 'rivets', { points, r, ...(x.bolt ? { bolt: true } : {}), ...(x.port ? { port: true } : {}) }, { pos: [0, 0, 0], rot: [0, 0, 0] }, { action: 'punch', material: 'steel', ...x }); },
    studsPair(pid, nm, tip, points, r = 0.09, x = {}) { m.hwPair(pid, nm, tip, 'rivets', { points, r, ...(x.bolt ? { bolt: true } : {}), ...(x.port ? { port: true } : {}) }, { pos: [0, 0, 0], rot: [0, 0, 0] }, { action: 'punch', material: 'steel', ...x }); },
    done() { return JSON.parse(JSON.stringify({ id, category, chapter, difficulty: chapter, name: m.name, blurb: m.blurb, size, suggestedCans: cans, groups, parts })); },
  };
  return m;
}
