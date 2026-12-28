// Utilitários de geometria: torno, varredura, extrusão e fusão de malhas por material.
import * as THREE from 'three';

export const SEG = { low: 20, medium: 40, high: 64 };
export const seg = (quality, k = 1) => Math.max(6, Math.round((SEG[quality] ?? 40) * k));

/** Arredonda os vértices de um perfil [[r,z,raio?],...]. */
export function fillet(pts, n = 3) {
  const out = [];
  pts.forEach((p, i) => {
    const a = pts[i - 1], b = pts[i + 1], q = p[2] || 0;
    if (!q || !a || !b) { out.push([p[0], p[1]]); return; }
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), da = Math.min(q, la * 0.49) / la, db = Math.min(q, lb * 0.49) / lb;
    const A = [p[0] + (a[0] - p[0]) * da, p[1] + (a[1] - p[1]) * da], B = [p[0] + (b[0] - p[0]) * db, p[1] + (b[1] - p[1]) * db];
    for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); }
  });
  return out;
}
/** Torno em +Z. Perfil [[r,z,filete?]] percorrido com o lado visível à direita (de baixo/centro para fora, sobe, volta ao centro). */
export function lathe(pts, segments, n = 3, axis = 'z') {
  const g = new THREE.LatheGeometry(fillet(pts, n).map(([r, z]) => new THREE.Vector2(Math.max(0, r), z)), segments);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  return g;
}
export const move = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); return g.translate(x, y, z); };

const V = (p) => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2] || 0));
/** Polilinha com cantos dobrados em raio `bend` (arame) ou suave (mangueira). */
export function pathPoints(points, { bend = 0.4, smooth = false, step = 0.18 } = {}) {
  const P = points.map(V);
  if (P.length < 2) return P;
  if (smooth && P.length > 2) { const c = new THREE.CatmullRomCurve3(P, false, 'centripetal'); return c.getSpacedPoints(Math.max(8, Math.ceil(c.getLength() / step))); }
  const out = [P[0].clone()];
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1], p = P[i], b = P[i + 1], q = Math.min(bend, a.distanceTo(p) * 0.45, b.distanceTo(p) * 0.45), A = p.clone().lerp(a, q / (a.distanceTo(p) || 1)), B = p.clone().lerp(b, q / (b.distanceTo(p) || 1));
    for (let k = 0; k <= 5; k++) { const t = k / 5, u = 1 - t; out.push(new THREE.Vector3().addScaledVector(A, u * u).addScaledVector(p, 2 * u * t).addScaledVector(B, t * t)); }
  }
  out.push(P.at(-1).clone());
  return out;
}
/** Varre um círculo ao longo dos pontos com quadros de transporte paralelo; radius pode ser função (i, comprimento). */
export function sweep(pts, radius, radial = 8, { caps = true, closed = false } = {}) {
  const n = pts.length, pos = [], nor = [], uv = [], idx = [], T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), pT = new THREE.Vector3(), ax = new THREE.Vector3(); let len = 0;
  const rf = typeof radius === 'function' ? radius : () => radius;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; T.subVectors(b, a).normalize();
    if (!i) { N.set(0, 1, 0); if (Math.abs(T.y) > 0.9) N.set(1, 0, 0); N.addScaledVector(T, -N.dot(T)).normalize(); }
    else { ax.crossVectors(pT, T); const s = ax.length(); if (s > 1e-6) N.applyAxisAngle(ax.divideScalar(s), Math.atan2(s, pT.dot(T))); N.addScaledVector(T, -N.dot(T)).normalize(); len += pts[i].distanceTo(pts[i - 1]); }
    pT.copy(T); B.crossVectors(T, N);
    const r = rf(i, len);
    for (let k = 0; k <= radial; k++) {
      const t = (k / radial) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), x = N.x * c + B.x * s, y = N.y * c + B.y * s, z = N.z * c + B.z * s;
      pos.push(pts[i].x + x * r, pts[i].y + y * r, pts[i].z + z * r); nor.push(x, y, z); uv.push(len / 2, k / radial);
      if (i && k) { const q = i * (radial + 1) + k, o = q - radial - 1; idx.push(o - 1, o, q - 1, o, q, q - 1); }
    }
  }
  if (caps && !closed) for (const e of [0, n - 1]) {
    const t = (e ? pts[e].clone().sub(pts[e - 1]) : pts[0].clone().sub(pts[1])).normalize(), c = pos.length / 3, r = rf(e, e ? len : 0);
    pos.push(pts[e].x + t.x * r * 0.4, pts[e].y + t.y * r * 0.4, pts[e].z + t.z * r * 0.4); nor.push(t.x, t.y, t.z); uv.push(0, 0);
    for (let k = 0; k < radial; k++) { const q = e * (radial + 1) + k; e ? idx.push(q, q + 1, c) : idx.push(q + 1, q, c); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
/** Extrusão centrada em z com chanfro. shape: THREE.Shape. */
export function plate(shape, t, bevel = Math.min(0.03, t * 0.3), curve = 8, bs = 1) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, t - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: bs, curveSegments: curve });
  return g.translate(0, 0, -t / 2 + bevel);
}
export function polar(n, f) { return Array.from({ length: n }, (_, i) => { const [r, a] = f(i, (i / n) * Math.PI * 2); return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); }); }
export function circleHole(x, y, r) { return new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true); }

const mat3 = new THREE.Matrix3(), tv = new THREE.Vector3();
/** Funde malhas (filhas de root) por material em geometrias únicas; retorna [{geometry, material, cast, order}]. */
export function mergeByMaterial(root, skip = () => false) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), bins = new Map(), m = new THREE.Matrix4();
  root.traverse((o) => {
    if (!o.isMesh || !o.visible || skip(o)) return;
    for (let p = o.parent; p && p !== root; p = p.parent) if (!p.visible) return;
    const g = o.geometry, k = o.material.uuid + (o.castShadow ? 'c' : ''); if (!bins.has(k)) bins.set(k, { material: o.material, cast: o.castShadow, recv: o.receiveShadow, order: o.renderOrder, pos: [], nor: [], uv: [], cr: [], idx: [], n: 0 });
    const b = bins.get(k), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.crease, I = g.index; m.multiplyMatrices(inv, o.matrixWorld); mat3.getNormalMatrix(m); const flip = m.determinant() < 0;
    for (let i = 0; i < P.count; i++) { tv.fromBufferAttribute(P, i).applyMatrix4(m); b.pos.push(tv.x, tv.y, tv.z); tv.fromBufferAttribute(N, i).applyMatrix3(mat3).normalize(); b.nor.push(tv.x, tv.y, tv.z); b.uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); b.cr.push(C ? C.getX(i) : 0); }
    const cnt = I ? I.count : P.count, at = (i) => b.n + (I ? I.getX(i) : i);
    for (let i = 0; i < cnt; i += 3) flip ? b.idx.push(at(i), at(i + 2), at(i + 1)) : b.idx.push(at(i), at(i + 1), at(i + 2));
    b.n += P.count;
  });
  return [...bins.values()].map((b) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); g.setAttribute('crease', new THREE.Float32BufferAttribute(b.cr, 1));
    g.setIndex(b.idx); g.computeBoundingSphere(); g.computeBoundingBox(); return { geometry: g, material: b.material, cast: b.cast, recv: b.recv, order: b.order };
  });
}
export function meshesFrom(list, into = new THREE.Group()) {
  for (const b of list) { const o = new THREE.Mesh(b.geometry, b.material); o.castShadow = b.cast; o.receiveShadow = b.recv; o.renderOrder = b.order; into.add(o); }
  return into;
}

// ---------- peças de lata reutilizadas ----------
/** Lacre no plano XY, face +Z, comprimento s no eixo Y. */
export function tabGeometry(s = 2.4, quality = 'medium') {
  const k = s / 2.4, c = quality === 'low' ? 3 : quality === 'medium' ? 6 : 10, sh = new THREE.Shape();
  sh.moveTo(-0.5, -1.2); sh.quadraticCurveTo(0, -1.3, 0.5, -1.2); sh.quadraticCurveTo(0.8, -1.05, 0.8, -0.6); sh.lineTo(0.72, 0.65); sh.quadraticCurveTo(0.66, 1.2, 0, 1.2); sh.quadraticCurveTo(-0.66, 1.2, -0.72, 0.65); sh.lineTo(-0.8, -0.6); sh.quadraticCurveTo(-0.8, -1.05, -0.5, -1.2);
  const big = new THREE.Path(); big.absellipse(0, -0.52, 0.5, 0.42, 0, Math.PI * 2, true); const nose = new THREE.Path(); nose.absellipse(0, 0.58, 0.4, 0.34, 0, Math.PI * 2, true); sh.holes.push(big, nose);
  const g = plate(sh, 0.15, 0.06, c, quality === 'low' ? 1 : quality === 'medium' ? 2 : 3); // cantos enrolados
  const isl = new THREE.Shape(); isl.absellipse(0, 0.62, 0.27, 0.3, 0, Math.PI * 2); const brg = new THREE.Shape(); brg.moveTo(-0.12, 0.1); brg.lineTo(0.12, 0.1); brg.lineTo(0.12, 0.5); brg.lineTo(-0.12, 0.5);
  const list = [g, plate(isl, 0.07, 0.02, c), plate(brg, 0.05, 0.01, 1), move(lathe([[0.17, 0.02], [0.17, 0.09, 0.05], [0, 0.11]], 14), 0, 0.62, 0)];
  list.forEach((q) => q.scale(k, k, k));
  return list;
}
/** Perfil do tampo de alumínio: r = raio externo do bordo; topo do bordo em z=0. */
export const lidProfile = (r) => { const b = Math.min(0.13, r * 0.06), d = Math.min(0.55, r * 0.2); return [[r - b * 1.6, -b * 2.6], [r - 0.02, -b * 2.2, b], [r, -b, b], [r - b, 0, b * 0.9], [r - b * 2.2, -b * 0.8, b], [r - b * 3, -d, 0.05], [r - b * 3.8, -d - 0.07, 0.05], [r - b * 4.8, -d + 0.03, 0.05], [r - b * 5.4, -d + 0.06, 0.04], [0, -d + 0.06]]; };
/** Fundo côncavo: anel de apoio em z=0 olhando para −Z; sobe `depth` no centro. r = raio da lata. */
export function bottomProfile(r, depth = r * 0.32) {
  const s = r * 0.8, out = [], n = 9; for (let i = 0; i <= n; i++) { const t = i / n, q = s * 0.9 * t; out.push([q, depth * (1 - t * t * 0.82)]); }
  return [...out, [s * 0.93, 0.03, 0.05], [s, 0, 0.05], [s * 1.06, 0.06, 0.06]];
}
