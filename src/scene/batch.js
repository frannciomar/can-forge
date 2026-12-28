// Junta muita geometria estática em poucas malhas (uma por material).
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fillet, sweep } from '../sheet/geo.js';

const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
export function xf(pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) {
  E.set(rot[0], rot[1], rot[2]);
  S.setScalar(1);
  if (Array.isArray(scale)) S.set(...scale); else S.setScalar(scale);
  return new THREE.Matrix4().compose(P.set(...pos), Q.setFromEuler(E), S);
}

// Acabamentos: [metal, rugosidade, desgaste]. Todos caem na mesma malha ("solid"), então uma ferramenta inteira custa um desenho.
export const FIN = {
  metal: [1, 0.32, 0.55], steel: [1, 0.42, 0.8], chrome: [1, 0.13, 0.35], bright: [1, 0.2, 0.5], iron: [0.85, 0.58, 0.9], brass: [1, 0.27, 0.6], zinc: [0.75, 0.48, 1],
  paint: [0.05, 0.42, 0.45], cast: [0.12, 0.5, 0.85], dip: [0, 0.46, 0.35], plastic: [0, 0.34, 0.25], rubber: [0, 0.85, 0.5],
};
let lod = 1; // 0 baixo, 1 médio, 2 alto
export const setDetail = (q) => { lod = { low: 0, medium: 1, high: 2 }[q] ?? 1; };
// miudezas e peças de fundo: um nível de detalhe a menos
export const lite = (f) => { const l = lod; lod = Math.max(0, l - 1); f(); lod = l; };
export const seg = (n, min = 6) => Math.max(min, Math.round(n * [0.5, 1, 1.4][lod]));
export const detail = () => lod;
// curva fechada (ou aberta) suave por pontos 2D
export const smooth = (pts, n = 4, closed = true) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], 0)), closed, 'centripetal'), k = pts.length * (lod ? n : Math.ceil(n / 2)); const o = c.getPoints(k).map((v) => [v.x, v.y]); if (closed) o.pop(); return o; };
export const arcPts = (cx, cy, r, a0, a1, n = 12) => { const k = seg(n, 4); return Array.from({ length: k + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / k; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }); };
export const gearPts = (r, n, d = 0.2, flat = 0.5) => { const p = []; for (let i = 0; i < n; i++) for (const [f, q] of [[0, 1 - d], [0.25 - flat * 0.12, 1], [0.25 + flat * 0.38, 1], [0.7, 1 - d]]) { const a = (i + f) / n * Math.PI * 2; p.push([Math.cos(a) * r * q, Math.sin(a) * r * q]); } return p; };
// perfil de torno: filetes nos cantos e pontos de apoio para as faces planas ficarem planas
function turned(pts, segs, n = 2) {
  const f = fillet(pts, lod ? n : 1), o = [];
  f.forEach((p, i) => { const q = f[i + 1]; o.push(new THREE.Vector2(Math.max(0, p[0]), p[1])); if (!q || !lod) return; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > 0.16) for (const t of [0.03 / l, 1 - 0.03 / l]) o.push(new THREE.Vector2(Math.max(0, p[0] + (q[0] - p[0]) * t), p[1] + (q[1] - p[1]) * t)); });
  return new THREE.LatheGeometry(o, segs);
}
/** Sólido por seções ao longo de um caminho. sec(t) → [largura, altura, expoente]: 2 = elipse, 4 = quase retângulo. Pontas arredondadas. */
export function loftGeo(path, sec, { up = [0, 1, 0], rings = 22, sides = 16, cap = 0.5 } = {}) {
  const c = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n = seg(rings, 5), m = seg(sides, 8), U = new THREE.Vector3(...up), pos = [], idx = [], caps = [cap].flat(), c0 = caps[0], c1 = caps[1] ?? c0;
  const T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), P = new THREE.Vector3(), k = lod ? 4 : 2, R = [], e0 = sec(0), e1 = sec(1), d0 = Math.min(e0[0], e0[1]) * c0, d1 = Math.min(e1[0], e1[1]) * c1;
  const sc = (a, q) => (a ? 1 - (1 - Math.sin(a)) * Math.min(1, q * 1.6) : 0);
  for (let i = 0; i < k; i++) { const a = i / k * Math.PI / 2; R.push([0, -d0 * Math.cos(a), sc(a, c0)]); }
  for (let i = 0; i <= n; i++) R.push([i / n, 0, 1]);
  for (let i = k - 1; i >= 0; i--) { const a = i / k * Math.PI / 2; R.push([1, d1 * Math.cos(a), sc(a, c1)]); }
  for (const [t, off, s] of R) {
    c.getPointAt(t, P); c.getTangentAt(t, T); X.crossVectors(U, T).normalize(); Y.crossVectors(T, X); P.addScaledVector(T, off); const [w, h, e = 2] = sec(t);
    for (let j = 0; j < m; j++) { const a = (j + 0.5) / m * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), x = Math.sign(ca) * Math.abs(ca) ** (2 / e) * w / 2 * s, y = Math.sign(sa) * Math.abs(sa) ** (2 / e) * h / 2 * s; pos.push(P.x + X.x * x + Y.x * y, P.y + X.y * x + Y.y * y, P.z + X.z * x + Y.z * y); }
  }
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m, q = a + m, r = b + m; idx.push(a, b, q, b, r, q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export class Batch {
  static log = !!globalThis.__canforgeColisoes; // previa/colisoes.js: guarda as peças separadas
  constructor(materials) { this.materials = materials; this.lists = {}; this.stack = [new THREE.Matrix4()]; this.tag = ''; }
  get top() { return this.stack[this.stack.length - 1]; }
  push(pos, rot, scale) { this.stack.push(this.top.clone().multiply(xf(pos, rot, scale))); return this; }
  pop() { this.stack.pop(); return this; }
  name(tag) { this.tag = tag; return this; } // só para o verificador de colisões
  add(geo, mat, color = '#ffffff', pos, rot, scale, uv, edge) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {};
    g.clearGroups();
    const n = g.attributes.position.count, fin = FIN[mat], c = new THREE.Color(color), arr = new Float32Array(n * 3);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (uv) { const u = g.attributes.uv; for (let i = 0; i < n; i++) u.setXY(i, u.getX(i) * uv[0] + (uv[2] || 0), u.getY(i) * uv[1] + (uv[3] || 0)); }
    if (fin || mat === 'ash') project(g, mat === 'ash');
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    if (fin) {
      const mr = new Float32Array(n * 3); for (let i = 0; i < n; i++) { mr[i * 3] = fin[0]; mr[i * 3 + 1] = fin[1]; mr[i * 3 + 2] = fin[2]; }
      if (edge && lod) { // tinta gasta nos chanfros
        const e = new THREE.Color(edge), N = g.attributes.normal, p = g.attributes.position;
        for (let i = 0; i < n; i++) { const m = Math.max(Math.abs(N.getX(i)), Math.abs(N.getY(i)), Math.abs(N.getZ(i))); if (m > 0.96 || m < 0.55) continue; const k = 0.32 + 0.3 * Math.sin(p.getX(i) * 5.3 + p.getY(i) * 7.1 + p.getZ(i) * 3.7); arr[i * 3] += (e.r - arr[i * 3]) * k; arr[i * 3 + 1] += (e.g - arr[i * 3 + 1]) * k; arr[i * 3 + 2] += (e.b - arr[i * 3 + 2]) * k; mr[i * 3] += (0.9 - mr[i * 3]) * k; }
      }
      g.setAttribute('mr', new THREE.BufferAttribute(mr, 3));
    }
    const m = this.top.clone().multiply(xf(pos, rot, scale));
    g.applyMatrix4(m);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    if (m.determinant() < 0) flip(g);
    g.name = this.tag; const key = fin ? 'solid' : mat;
    if (Batch.log && key !== 'shadow') (this.logged ||= []).push(g.clone());
    (this.lists[key] ||= []).push(g);
    return this;
  }
  // caixa com quinas arredondadas; a madeira e afins mantêm UV próprio
  box(w, h, d, mat, color, pos, rot, uv, r) {
    const q = Math.min(w, h, d); r ??= q * 0.14;
    const G = lod && q >= 0.2 && FIN[mat] ? new RoundedBoxGeometry(w, h, d, r > 0.2 ? 2 : 1, Math.min(r, q * 0.49)) : new THREE.BoxGeometry(w, h, d);
    return this.add(G, mat, color, pos, rot, 1, uv, ['cast', 'paint'].includes(mat) && q > 0.45 ? '#aeb4b8' : null);
  }
  // cilindro com chanfro (r1 em cima, r2 embaixo); s até 8 dá prisma facetado
  cyl(r1, r2, h, mat, color, pos, rot, s = 20, open = false) {
    if (open || !FIN[mat] || s <= 8) return this.add(new THREE.CylinderGeometry(r1, r2, h, s <= 8 ? s : seg(s), 1, open), mat, color, pos, rot);
    const f = Math.min(r1, r2, h) * 0.13;
    return this.add(turned([[0, -h / 2], [r2, -h / 2, f], [r1, h / 2, f], [0, h / 2]], seg(s, 8)), mat, color, pos, rot);
  }
  sph(r, mat, color, pos, scale, s = 16) { return this.add(new THREE.SphereGeometry(r, seg(s, 8), seg(s * 0.7, 6)), mat, color, pos, undefined, scale); }
  tor(r, t, mat, color, pos, rot, s = 24, arc, k = 7) { return this.add(new THREE.TorusGeometry(r, t, seg(k, 4), seg(s, 10), arc), mat, color, pos, rot); }
  lathe(pts, mat, color, pos, rot, s = 24, n = 2) { return this.add(turned(pts, seg(s, 10), n), mat, color, pos, rot); }
  tube(pts, r, mat, color, pos, rot, s, k = 7) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    return this.add(sweep(c.getPoints(s || seg(pts.length * 5)), r, seg(k, 4)), mat, color, pos, rot);
  }
  loft(path, sec, mat, color, o = {}) { return this.add(loftGeo(path, sec, o), mat, color, o.pos, o.rot); }
  coil(r, len, turns, wire, mat, color, pos, rot) { const n = Math.round(turns * seg(14, 7)), p = []; for (let i = 0; i <= n; i++) { const a = i / n * turns * Math.PI * 2; p.push(new THREE.Vector3(Math.cos(a) * r, (i / n - 0.5) * len, Math.sin(a) * r)); } return this.add(sweep(p, wire, seg(6, 4)), mat, color, pos, rot); }
  hex(r, h, mat, color, pos, rot) { return this.add(toCreasedNormals(new THREE.LatheGeometry([[0, -h / 2], [r, -h / 2], [r, h / 2 - r * 0.16], [r * 0.84, h / 2], [0, h / 2]].map((p) => new THREE.Vector2(...p)), 6), 0.3), mat, color, pos, rot); }
  // placa: contorno 2D com espessura total `depth`, centrada em z, chanfrada
  ext(pts, depth, mat, color, pos, rot, holes, bevel = Math.min(0.05, depth * 0.3), crease = 0.6) {
    const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    for (const h of holes || []) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1]))));
    const b = lod ? bevel : 0, g = new THREE.ExtrudeGeometry(s, { depth: depth - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: b > 0.09 ? 2 : 1, curveSegments: 8 }).translate(0, 0, b - depth / 2);
    return this.add(toCreasedNormals(g, crease), mat, color, pos, rot, 1, undefined, ['cast', 'paint'].includes(mat) && depth > 0.4 ? '#aeb4b8' : null);
  }
  // placa deitada: pontos em (x, z), centrada na altura y
  slab(pts, th, mat, color, y = 0, holes, bevel) { return this.ext(pts, th, mat, color, [0, y, 0], [Math.PI / 2, 0, 0], holes, bevel); }
  // rótulo que envolve um cilindro (região do atlas [u0, v0, u1, v1]); de frente para +Z
  wrap(r, h, region, pos, arc = Math.PI * 1.7, rot, r2 = r) { return this.add(region2(new THREE.CylinderGeometry(r2, r, h, seg(28), 1, true, -arc / 2, arc), region), 'label', '#fff', pos, rot); }
  tagPlate(w, h, region, pos, rot) { return this.add(region2(new THREE.PlaneGeometry(w, h), region), 'label', '#fff', pos, rot); }
  // sombra de contato falsa (vale também no gráfico baixo)
  blob(w, d, pos, a = 1) { return this.add(new THREE.PlaneGeometry(w, d), 'shadow', new THREE.Color(a, a, a), [pos[0], pos[1] + 0.03, pos[2]], [-Math.PI / 2, 0, 0]); }
  build(parent = new THREE.Group(), opts = {}) {
    for (const [k, list] of Object.entries(this.lists)) {
      const mesh = new THREE.Mesh(mergeGeometries(list, false), this.materials[k]);
      for (const g of list) g.dispose();
      mesh.name = `batch:${k}`;
      mesh.userData.matKey = k;
      const solid = !['shadow', 'glass', 'glow', 'label', 'paper'].includes(k);
      mesh.castShadow = solid && (opts.cast ?? true);
      mesh.receiveShadow = solid || k === 'label';
      if (k === 'shadow') mesh.renderOrder = 1;
      if (k === 'glass') mesh.renderOrder = 3;
      parent.add(mesh);
    }
    this.lists = {};
    if (this.logged) { (parent.userData.pieces ||= []).push(...this.logged); this.logged = null; }
    return parent;
  }
}
function region2(g, [u0, v0, u1, v1]) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u0 + u.getX(i) * (u1 - u0), v0 + u.getY(i) * (v1 - v0)); return g; }
// UV por projeção no eixo dominante (cm): riscos e veios em escala real, sem costura visível
const W = 1 / 9;
function project(g, grain) {
  const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; let L = 0;
  if (grain) { g.computeBoundingBox(); const s = g.boundingBox.getSize(P).toArray(); L = s.indexOf(Math.max(...s)); }
  for (let i = 0; i < p.count; i += 3) {
    const f = [0, 1, 2].map((a) => Math.abs(n.getComponent(i, a) + n.getComponent(i + 1, a) + n.getComponent(i + 2, a)));
    if (grain) { f[L] = -1; const k = f.indexOf(Math.max(...f)), a = 3 - L - k; for (let j = i; j < i + 3; j++) u.setXY(j, p.getComponent(j, a) * 0.16 + k * 0.37 + 0.5, p.getComponent(j, L) * 0.05); continue; }
    const k = f.indexOf(Math.max(...f)), a = (k + 1) % 3, b = (k + 2) % 3; for (let j = i; j < i + 3; j++) u.setXY(j, p.getComponent(j, a) * W + k * 0.31, p.getComponent(j, b) * W);
  }
}
function flip(g) {
  for (const a of Object.values(g.attributes)) {
    const n = a.itemSize, t = new Float32Array(n);
    for (let i = 0; i < a.count; i += 3) for (let k = 0; k < n; k++) {
      t[k] = a.array[i * n + k]; a.array[i * n + k] = a.array[(i + 1) * n + k]; a.array[(i + 1) * n + k] = t[k];
    }
  }
}
