// Junta muita geometria estática em poucas malhas (uma por material).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
export function xf(pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) {
  E.set(rot[0], rot[1], rot[2]);
  S.setScalar(1);
  if (Array.isArray(scale)) S.set(...scale); else S.setScalar(scale);
  return new THREE.Matrix4().compose(P.set(...pos), Q.setFromEuler(E), S);
}

export class Batch {
  constructor(materials) { this.materials = materials; this.lists = {}; this.stack = [new THREE.Matrix4()]; }
  get top() { return this.stack[this.stack.length - 1]; }
  push(pos, rot, scale) { this.stack.push(this.top.clone().multiply(xf(pos, rot, scale))); return this; }
  pop() { this.stack.pop(); return this; }
  add(geo, mat, color = '#ffffff', pos, rot, scale, uv) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {};
    g.clearGroups();
    const n = g.attributes.position.count;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (uv) { const u = g.attributes.uv; for (let i = 0; i < n; i++) u.setXY(i, u.getX(i) * uv[0] + (uv[2] || 0), u.getY(i) * uv[1] + (uv[3] || 0)); }
    const m = this.top.clone().multiply(xf(pos, rot, scale));
    g.applyMatrix4(m);
    if (m.determinant() < 0) flip(g);
    const c = new THREE.Color(color), arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    (this.lists[mat] ||= []).push(g);
    return this;
  }
  box(w, h, d, mat, color, pos, rot, uv) { return this.add(new THREE.BoxGeometry(w, h, d), mat, color, pos, rot, 1, uv); }
  cyl(r1, r2, h, mat, color, pos, rot, seg = 20, open = false) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg, 1, open), mat, color, pos, rot); }
  sph(r, mat, color, pos, scale, seg = 14) { return this.add(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), mat, color, pos, undefined, scale); }
  tor(r, t, mat, color, pos, rot, seg = 24, arc) { return this.add(new THREE.TorusGeometry(r, t, 7, seg, arc), mat, color, pos, rot); }
  lathe(pts, mat, color, pos, rot, seg = 24) { return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg), mat, color, pos, rot); }
  tube(pts, r, mat, color, pos, rot, seg) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    return this.add(new THREE.TubeGeometry(c, seg || pts.length * 5, r, 7), mat, color, pos, rot);
  }
  // forma 2D extrudada com chanfro pequeno
  ext(pts, depth, mat, color, pos, rot, holes, bevel = 0.04) {
    const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    for (const h of holes || []) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1]))));
    return this.add(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 10 }), mat, color, pos, rot);
  }
  // sombra de contato falsa (vale também no gráfico baixo)
  blob(w, d, pos, a = 1) { return this.add(new THREE.PlaneGeometry(w, d), 'shadow', new THREE.Color(a, a, a), [pos[0], pos[1] + 0.03, pos[2]], [-Math.PI / 2, 0, 0]); }
  build(parent = new THREE.Group(), opts = {}) {
    for (const [k, list] of Object.entries(this.lists)) {
      const mesh = new THREE.Mesh(mergeGeometries(list, false), this.materials[k]);
      for (const g of list) g.dispose();
      mesh.name = `batch:${k}`;
      mesh.userData.matKey = k;
      const solid = !['shadow', 'glass', 'glow', 'paper'].includes(k);
      mesh.castShadow = solid && (opts.cast ?? true);
      mesh.receiveShadow = solid;
      if (k === 'shadow') mesh.renderOrder = 1;
      if (k === 'glass') mesh.renderOrder = 3;
      parent.add(mesh);
    }
    this.lists = {};
    return parent;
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
