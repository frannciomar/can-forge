// Lata inteira: abre (tampa e fundo saem), corta a costura, desenrola e alisa.
// Origem no centro da base, eixo +Y, logotipo voltado para +Z. A costura fica em `api.seamAngle` (rad, em volta de Y a partir de +Z).
// Totalmente desenrolada a chapa fica no plano z=0, impressão em +Z, x∈[−width/2, width/2], y∈[bodyY, bodyY+height].
import * as THREE from 'three';
import { CAN_BY_ID, CANS } from '../data/cans.js';
import { canMaterial, innerMaterial, getMaterial, labelSpots, canZones } from '../render/materials.js';
import { lathe, lidProfile, bottomProfile, tabGeometry, seg, plate } from './geo.js';

const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

export function createCan(canId, { quality = 'medium' } = {}) {
  const d = CAN_BY_ID[canId] || CANS[0], { r, h } = d, tin = d.metal === 'tin', z = canZones(d), W = 2 * Math.PI * r;
  const y0 = h * z.base, y1 = h * (1 - z.neck), H = y1 - y0, S = seg(quality, 1.2), g = new THREE.Group();
  const spots = labelSpots(canId), front = spots[0][0], turn = (0.5 - front) * 2 * Math.PI; // giro que põe o logotipo em +Z
  const metal = getMaterial(tin ? 'tinDouble' : 'aluDouble'), print = canMaterial(canId), shadow = (m) => { m.castShadow = m.receiveShadow = true; return m; };

  // ---- partes de revolução com UV do rótulo ----
  const shellUV = (geo) => { const p = geo.attributes.position, uv = geo.attributes.uv; const nP = p.count / (S + 1); for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + (Math.floor(i / nP) / S), p.getY(i) / h); return geo; };
  const spin = (geo) => geo.rotateY(turn + Math.PI); // coluna 0 do torno (φ=0) corresponde à costura u=0
  const top = new THREE.Group(), bottom = new THREE.Group(); top.name = 'top'; bottom.name = 'bottom';
  const rn = tin ? r + 0.1 : r * 0.86, lidY = h;
  if (!tin) {
    const neck = shellUV(lathe([[r, y1], [r, y1 + 0.02, 0.1], [r * 0.985, y1 + (h - y1) * 0.22, 0.2], [rn * 0.985, h - 0.42, 0.25], [rn * 0.965, h - 0.24]], S, 5, 'y')); for (let i = 0, u = neck.attributes.uv; i < u.count; i++) u.setX(i, u.getX(i) - 0.5);
    top.add(shadow(new THREE.Mesh(spin(neck), print)));
    const foot = shellUV(lathe([[r * 0.86, h * 0.012], [r * 0.93, h * 0.022, 0.1], [r, y0 - 0.05, 0.2], [r, y0]], S, 4, 'y')); for (let i = 0, u = foot.attributes.uv; i < u.count; i++) u.setX(i, u.getX(i) - 0.5);
    bottom.add(shadow(new THREE.Mesh(spin(foot), print)));
  }
  const lid = lathe(tin ? [[r - 0.02, y1 - h - 0.02], [rn, y1 - h + 0.02, 0.04], [rn, -0.02, 0.06], [rn - 0.1, 0, 0.05], [r - 0.1, -0.05, 0.04], [r - 0.14, -0.32, 0.06], [r * 0.86, -0.32, 0.05], [r * 0.83, -0.26, 0.05], [r * 0.7, -0.26, 0.05], [r * 0.67, -0.32, 0.05], [0, -0.32]] : lidProfile(rn), S, 3, 'y');
  const lidMesh = shadow(new THREE.Mesh(lid, metal)); lidMesh.position.y = lidY; top.add(lidMesh);
  const panel = lidY - (tin ? 0.32 : Math.min(0.55, rn * 0.2) - 0.06);
  if (!tin || d.size === 'flat') { // lacre e contorno da abertura
    const tab = new THREE.Group(); tabGeometry(Math.min(2.4, rn * 0.86), quality).forEach((q) => tab.add(shadow(new THREE.Mesh(q, getMaterial('aluPolished')))));
    tab.rotation.set(-Math.PI / 2, 0, 0); tab.position.set(0, panel + 0.1, d.size === 'flat' ? -r * 0.45 : 0.62 * Math.min(1, rn / 2.8)); tab.name = 'tab'; top.add(tab);
    if (quality !== 'low' && !tin) { const o = new THREE.Shape(); o.absellipse(0, 0, rn * 0.36, rn * 0.3, 0, 7); o.holes.push(new THREE.Path().absellipse(0, 0, rn * 0.33, rn * 0.27, 0, 7, true)); const m = new THREE.Mesh(plate(o, 0.03, 0.01, 14), metal); m.rotation.x = -Math.PI / 2; m.position.set(0, panel + 0.005, -rn * 0.42); top.add(m); }
  }
  const base = lathe(tin ? [[0, 0.24], [r * 0.8, 0.24, 0.06], [r * 0.83, 0.18, 0.05], [r - 0.14, 0.18, 0.06], [r - 0.06, 0.02, 0.04], [rn - 0.06, 0, 0.05], [rn, 0.05, 0.05], [rn, y0 - 0.02, 0.04], [r - 0.02, y0 + 0.02]] : [...bottomProfile(r).map(([a, b, c]) => [a, b + 0.0, c]), [r * 0.865, h * 0.0125]], S, 3, 'y');
  bottom.add(shadow(new THREE.Mesh(base, metal))); g.add(top, bottom);

  // ---- parede deformável ----
  const NU = S, ribbed = tin && d.size !== 'flat' && quality !== 'low', ribP = 0.5, NV = ribbed ? Math.round((H * 0.62 / ribP) * (quality === 'high' ? 8 : 4) / 0.62) : quality === 'low' ? 5 : 12, cols = NU + 1, rows = NV + 1;
  const wall = new THREE.BufferGeometry(), wp = new Float32Array(cols * rows * 3), wn = new Float32Array(cols * rows * 3), uv = [], idx = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { uv.push(i / NU, (y0 + (H * j) / NV) / h); if (i && j) { const a = j * cols + i; idx.push(a - cols - 1, a - cols, a - 1, a - cols, a, a - 1); } }
  wall.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wall.setAttribute('normal', new THREE.BufferAttribute(wn, 3)); wall.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wall.setIndex(idx);
  const outer = shadow(new THREE.Mesh(wall, print)), inside = new THREE.Mesh(wall, innerMaterial(canId, true)); inside.receiveShadow = true; outer.name = 'wall';
  // borda cortada: perímetro da chapa
  const loop = []; for (let i = 0; i < NU; i++) loop.push([i, 0, 0, -1]); for (let j = 0; j < NV; j++) loop.push([NU, j, 1, 0]); for (let i = NU; i > 0; i--) loop.push([i, NV, 0, 1]); for (let j = NV; j > 0; j--) loop.push([0, j, -1, 0]);
  const rim = new THREE.BufferGeometry(), rp = new Float32Array(loop.length * 9), rnn = new Float32Array(loop.length * 9), ri = [];
  loop.forEach((_, i) => { const u = i * 3, v = ((i + 1) % loop.length) * 3; ri.push(u, u + 1, v, u + 1, v + 1, v, u + 1, u + 2, v + 1, u + 2, v + 2, v + 1); });
  rim.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rim.setAttribute('normal', new THREE.BufferAttribute(rnn, 3)); rim.setIndex(ri);
  const edge = new THREE.Mesh(rim, getMaterial('edge')); const body = new THREE.Group(); body.name = 'body'; body.add(outer, inside, edge); g.add(body);

  const st = { open: 0, slit: 0, unroll: 0, flat: 0 }, P = new THREE.Vector3(), N = new THREE.Vector3();
  function frame(i, j) {
    const y = y0 + (H * j) / NV, s = (i / NU - 0.5) * W, t = smooth(st.unroll), wob = (1 - st.flat) * t;
    const cutAt = y1 - st.slit * H * 1.08, a = smooth((y - cutAt) / (H * 0.3)) * Math.min(1, st.slit * 4) * (1 - t);
    const k0 = (1 / r) * (1 - 0.045 * a), k = lerp(k0, (1 - st.flat) * 0.05, t), th = k * s;
    let x, q; if (Math.abs(k) < 1e-5) { x = s; q = 0; } else { x = Math.sin(th) / k; q = (Math.cos(th) - 1) / k; }
    q += r * (1 - t); let nx = Math.sin(th), nz = Math.cos(th), ny = 0;
    if (wob > 0) { const e = Math.abs(s) / (W / 2), f = Math.sin(s * 0.9 + y * 0.5) * 0.09 + Math.sin(y * 1.1 - s * 0.35) * 0.06; q += wob * (f - 0.9 * e ** 8 + (nz ? 0.05 * W * 0.1 : 0)); nx += wob * (0.9 * 8 * e ** 7 / (W / 2) * Math.sign(s) - Math.cos(s * 0.9 + y * 0.5) * 0.08); ny -= wob * Math.cos(y * 1.1 - s * 0.35) * 0.066; }
    if (ribbed) { const c = (y - (y0 + y1) / 2) / (H * 0.31); if (Math.abs(c) < 1) { const env = Math.min(1, (1 - Math.abs(c)) * 6) * (1 - st.flat * 0.85), w = (2 * Math.PI) / ribP, o = -0.045 * env * (0.5 - 0.5 * Math.cos(w * (y - y0))), dy = -0.045 * env * 0.5 * w * Math.sin(w * (y - y0)); x += nx * o; q += nz * o; ny -= dy; } }
    const rot = turn * (1 - t), c = Math.cos(rot), sn = Math.sin(rot);
    P.set(x * c + q * sn, y, q * c - x * sn); N.set(nx * c + nz * sn, ny, nz * c - nx * sn).normalize();
  }
  function refresh() {
    for (let j = 0, v = 0; j < rows; j++) for (let i = 0; i < cols; i++, v += 3) { frame(i, j); wp[v] = P.x; wp[v + 1] = P.y; wp[v + 2] = P.z; wn[v] = N.x; wn[v + 1] = N.y; wn[v + 2] = N.z; }
    wall.attributes.position.needsUpdate = wall.attributes.normal.needsUpdate = true; wall.computeBoundingSphere(); wall.computeBoundingBox();
    const opened = st.open > 0 || st.slit > 0; inside.visible = edge.visible = opened;
    if (opened) {
      loop.forEach(([i, j, ox, oy], n) => {
        frame(i, j); const tx = N.z * ox, tz = -N.x * ox;
        [[0.02, 0, 0.8, 0.6], [0, 0.015, 0, 1], [-0.02, 0, -0.8, 0.6]].forEach(([dn, out, a, b], q) => { const v = (n * 3 + q) * 3; rp[v] = P.x + N.x * dn + tx * out; rp[v + 1] = P.y + N.y * dn + oy * out; rp[v + 2] = P.z + N.z * dn + tz * out; rnn[v] = N.x * a + tx * b; rnn[v + 1] = N.y * a + oy * b; rnn[v + 2] = N.z * a + tz * b; });
      });
      rim.attributes.position.needsUpdate = rim.attributes.normal.needsUpdate = true; rim.computeBoundingSphere();
    }
    const t = smooth(st.open), lift = Math.sin(Math.PI * t) * 1.6; // a lata sobe um pouco para o fundo sair por baixo e depois assenta na mesa
    body.position.y = lift - t * y0; top.visible = bottom.visible = st.open < 1;
    top.position.set(t * t * r * 1.6, lift + t * (h * 0.35 + 1.5), 0); top.rotation.z = -t * t * 0.9;
    bottom.rotation.z = -t * 0.12; bottom.position.set(-t * t * r * 2.6, Math.sin(t * 0.12) * (r + 0.1), t * r * 0.4); // apoiado na borda, nunca abaixo dela
  }
  const set = (k) => (v) => { v = Math.min(1, Math.max(0, v)); if (st[k] === v) return; st[k] = v; refresh(); };
  refresh();
  g.userData.canId = canId;
  g.userData.api = {
    setOpen: set('open'), setSlit: set('slit'), setUnroll: set('unroll'), setFlat: set('flat'), state: st,
    width: W, height: H, bodyY: y0, radius: r, totalHeight: h,
    /** Ângulo da costura em torno de Y, a partir de +Z (gire o grupo em −seamAngle para vê-la de frente). */
    seamAngle: turn + Math.PI,
    /** Ponto na linha da costura; t=0 topo, t=1 base (coordenadas locais). */
    seamPoint: (t) => { const y = y1 - H * t, a = turn + Math.PI; return new THREE.Vector3(Math.sin(a) * r, y + body.position.y, Math.cos(a) * r); },
    /** Ponto da parede no estado atual (u em volta, v da base ao topo, 0..1), coordenadas locais. */
    wallPoint: (u, v) => { frame(u * NU, v * NV); return new THREE.Vector3(P.x, P.y + body.position.y, P.z); },
    rimRadius: rn, top, bottom, body,
    dispose() { g.traverse((o) => o.geometry?.dispose()); },
  };
  return g;
}
