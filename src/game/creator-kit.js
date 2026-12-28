// Dados do modo Criador: gabaritos, ferragens de partida, transformação de peças para o formato do modelo.
import * as THREE from 'three';

const PI = Math.PI, arc = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * PI * 2, i));
export const SHAPES = {
  circle: arc(36, (a) => [Math.cos(a) * 3, Math.sin(a) * 3]),
  square: [[-3, -2.2], [3, -2.2], [3, 2.2], [-3, 2.2]],
  triangle: [[-3, -2.4], [3, -2.4], [0, 2.8]],
  wing: [[-4.6, -0.9], [-3.6, -1.4], [3.8, -1.5], [4.6, -0.8], [4.4, 0.9], [3.4, 1.5], [-3.9, 0.8], [-4.6, 0.2]],
  fender: [...Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * PI) * 3.6, Math.sin(i / 12 * PI) * 3.2 - 1.2]), ...Array.from({ length: 13 }, (_, i) => [Math.cos(PI - i / 12 * PI) * 2.2, Math.sin(PI - i / 12 * PI) * 1.9 - 1.2])],
  star: arc(10, (a, i) => { const r = i % 2 ? 1.5 : 3.2; return [Math.sin(a) * r, Math.cos(a) * r]; }).reverse(),
  strip: [[-5, -0.8], [5, -0.8], [5, 0.8], [-5, 0.8]],
  shield: [[0, -3.2], [1.7, -1.9], [2.6, 0], [2.6, 2.6], [0, 3], [-2.6, 2.6], [-2.6, 0], [-1.7, -1.9]],
};
export const HARDWARE = {
  canWheel: { params: { r: 1.8, w: 1 } }, capWheel: { params: { r: 1.4, w: 0.7 } }, hubcap: { params: { r: 1.2, spokes: 6 }, material: 'chrome' }, tab: { params: { s: 1 } }, canTop: { params: { r: 2.6 } }, canBottom: { params: { r: 2.8, depth: 0.8 } },
  screw: { params: { r: 0.35, len: 1.6 }, material: 'steel' }, rivet: { params: { r: 0.3 } }, rod: { params: { len: 7, r: 0.15 }, material: 'steel' }, knob: { params: { r: 0.6 }, material: 'brass' }, headlight: { params: { r: 0.9 }, material: 'chrome' },
  gear: { params: { r: 1.5, teeth: 14, t: 0.35 }, material: 'brass' }, spring: { params: { r: 0.5, len: 2.4, turns: 7 }, material: 'steel' }, ring: { params: { r: 1, t: 0.2 }, material: 'rubber' }, propeller: { params: { len: 8, blades: 2, chord: 0.9 } }, turbine: { params: { r: 1.6, blades: 14 } },
  cone: { params: { r: 1.2, len: 2.6 } }, cylinder: { params: { r: 0.8, len: 3 }, material: 'print' }, canBody: { params: { r: 2.4, len: 7 }, material: 'print' }, bubble: { params: { rx: 1.3, ry: 1, rz: 2.2 }, material: 'pet' }, mesh: { params: { w: 4, h: 3 } },
  tube: { params: { points: [[-3, 0, 0], [-1.5, 1.6, 0], [1.5, 1.6, 0], [3, 0, 0]], r: 0.25 }, material: 'rubber' }, wire: { params: { points: [[-3, 0, 0], [-3, 2.4, 0], [3, 2.4, 0], [3, 0, 0]], r: 0.12 }, material: 'steel' }, thread: { params: { points: [[-4, 0, 0], [4, 0, 0]], r: 0.04 } },
};
export const MOVES = { canWheel: 'wheel', capWheel: 'wheel', propeller: 'prop', turbine: 'turbine', gear: 'gear' };

const COUNT = /^(blades|teeth|turns|spokes|smooth|ribbed|open|can|hub)$/;
export function scalePart(part, k) {
  const p = JSON.parse(JSON.stringify(part)), s = (v) => Array.isArray(v) ? v.map(s) : typeof v === 'number' ? v * k : v;
  if (p.outline) p.outline = s(p.outline); if (p.holes) p.holes = s(p.holes);
  p.ops?.forEach((o) => { for (const key of ['line', 'radius', 'center', 'r0', 'r1', 'rx', 'ry', 'depth']) if (o[key] != null) o[key] = s(o[key]); });
  if (p.params) for (const key of Object.keys(p.params)) if (!COUNT.test(key)) p.params[key] = s(p.params[key]);
  return p;
}
// valor parcial (−1..1) de uma dobra livre vira a própria medida da operação
export function bakeOp(op, v) {
  const o = { ...op };
  if (o.type === 'fold') o.angle *= v; else if (o.type === 'curl') o.radius /= Math.abs(v) < 0.02 ? 0.02 * Math.sign(v || 1) : v; else if (o.type === 'dome') o.depth *= v; else if (o.type === 'twist') o.deg *= v;
  return o;
}
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
// contorno feito à mão: fecha, corta laços, reamostra e suaviza
export function cleanStroke(pts) {
  let p = pts.filter((q, i) => !i || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > 0.04);
  if (p.length < 6) return null;
  outer: for (let i = 0; i < p.length - 3; i++) for (let j = i + 2; j < p.length - 1; j++) { // primeiro cruzamento: fica o laço
    const a = p[i], c = p[j], r = [p[i + 1][0] - a[0], p[i + 1][1] - a[1]], s = [p[j + 1][0] - c[0], p[j + 1][1] - c[1]], den = cross(r, s);
    if (Math.abs(den) < 1e-9 || j - i < p.length * 0.35) continue;
    const ac = [c[0] - a[0], c[1] - a[1]], t = cross(ac, s) / den, u = cross(ac, r) / den;
    if (t > 0 && t < 1 && u > 0 && u < 1) { p = [[a[0] + r[0] * t, a[1] + r[1] * t], ...p.slice(i + 1, j + 1)]; break outer; }
  }
  const L = [...p, p[0]], at = [0];
  for (let i = 1; i < L.length; i++) at.push(at[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
  const total = at.at(-1), n = Math.max(12, Math.min(90, Math.round(total / 0.28)));
  let out = [], k = 0;
  for (let i = 0; i < n; i++) { const d = i / n * total; while (at[k + 1] < d) k++; const f = (d - at[k]) / (at[k + 1] - at[k] || 1); out.push([L[k][0] + (L[k + 1][0] - L[k][0]) * f, L[k][1] + (L[k + 1][1] - L[k][1]) * f]); }
  for (let r = 0; r < 2; r++) out = out.map((q, i) => { const a = out[(i + n - 1) % n], b = out[(i + 1) % n]; return [q[0] * 0.5 + (a[0] + b[0]) * 0.25, q[1] * 0.5 + (a[1] + b[1]) * 0.25]; });
  const area = out.reduce((s, q, i) => s + cross(q, out[(i + 1) % n]), 0) / 2;
  if (Math.abs(area) < 1.4) return null;
  return area < 0 ? out.reverse() : out;
}
// peças livres → modelo no formato do contrato
export function toModel(pieces, id, name) {
  const D = 180 / PI, groups = {}, e = new THREE.Euler(), q = new THREE.Quaternion(), box = new THREE.Box3();
  const parts = pieces.map((s, i) => {
    const p = JSON.parse(JSON.stringify(s.part)); p.id = `p${i}`; p.name = name; e.setFromQuaternion(q.fromArray(s.quat), 'XYZ');
    p.place = { pos: s.pos.map((v) => +v.toFixed(3)), rot: [e.x * D, e.y * D, e.z * D].map((v) => +v.toFixed(2)), mirrorX: !!s.mirror }; p.glue = 0; box.expandByPoint(new THREE.Vector3(...s.pos));
    const kind = MOVES[p.type];
    if (kind) { const a = new THREE.Vector3(0, 0, 1).applyQuaternion(q); groups[`g${i}`] = { pivot: p.place.pos, axis: a.toArray().map((v) => +v.toFixed(4)), kind }; p.group = `g${i}`; }
    return p;
  });
  const sz = box.isEmpty() ? [10, 10, 10] : box.getSize(new THREE.Vector3()).addScalar(5).toArray();
  return { id, category: 'creator', chapter: 0, difficulty: 0, name, blurb: name, size: sz, groups, parts };
}

// caminho de volta: criação guardada na estante → peças soltas no tapete
export function fromModel(model, canByPart = {}, fallback = 'ruby-cola') {
  const e = new THREE.Euler(), q = new THREE.Quaternion(), D = PI / 180;
  return model.parts.map((p, i) => {
    const { place = {}, group, ...part } = JSON.parse(JSON.stringify(p)), r = place.rot || [0, 0, 0]; part.id = `free${Date.now() % 1e6}-${i}`; q.setFromEuler(e.set(r[0] * D, r[1] * D, r[2] * D, 'XYZ'));
    return { part, canId: canByPart[p.id] || fallback, pos: [...(place.pos || [0, 0, 0])], quat: q.toArray(), mirror: !!place.mirrorX };
  });
}
