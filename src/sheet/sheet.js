// Peça de chapa: contorno plano → malha deformável com face impressa, verso escovado e borda de corte.
import * as THREE from 'three';
import { CAN_BY_ID, CANS } from '../data/cans.js';
import { canMaterial, innerMaterial, getMaterial, labelSpots } from '../render/materials.js';
import { rng } from '../render/label.js';
import { createDeformer, cutLines, splitPolys, splitLoop, foldWidth } from './deform.js';

const THICK = 0.036; // espessura visual total (exagerada: 0,1 mm real sumiria na tela)
const area = (l) => l.reduce((s, [x, y], i) => { const [a, b] = l[(i + 1) % l.length]; return s + x * b - a * y; }, 0) / 2;
const clean = (l, ccw) => { const o = l.filter((p, i) => { const q = l[(i + 1) % l.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; }).map(([x, y]) => [x, y]); return area(o) > 0 === ccw ? o : o.reverse(); };

/** Transformação plano→UV: posição na lata em escala real (volta = 2πr). part.label = {u,v,scale,rot}, u/v = centro. */
export function labelMapper(part, canId, bbox) {
  const d = CAN_BY_ID[canId] || CANS[0], wrap = 2 * Math.PI * d.r, L = part.label || {}, r = rng(part.id + ':' + (part.name?.en || ''));
  const w = bbox.maxX - bbox.minX, h = bbox.maxY - bbox.minY, cx = (bbox.minX + bbox.maxX) / 2, cy = (bbox.minY + bbox.maxY) / 2;
  let rot = L.rot; const scale = L.scale || 1;
  if (rot == null) rot = h > d.h * scale * 1.02 && w < h * 0.7 ? 90 : 0;
  const a = (rot * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), hh = (Math.abs(h * ca) + Math.abs(w * sa)) / 2 / d.h / scale;
  let u = L.u, v = L.v;
  if (u == null || v == null) {
    const spots = labelSpots(canId), s = spots[Math.floor(r() * spots.length) % spots.length], big = Math.max(w, h) > 4.2, jig = big ? 0.012 : Math.max(w, h) > 2.2 ? 0.07 : 0.2;
    u ??= s[0] + (r() - 0.5) * jig * 2; v ??= s[1] + (r() - 0.5) * jig * 1.6;
    v = hh > 0.485 ? 0.5 : Math.min(0.985 - hh, Math.max(0.015 + hh, v)); // não sai da chapa da lata
  }
  const flip = (part.stock === 'inner' ? -1 : 1) * (part.place?.mirrorX ? -1 : 1); // peça espelhada continua com texto legível
  const f = (x, y) => { const X = (x - cx) * flip, Y = y - cy; return [u + (X * ca + Y * sa) / wrap / scale, v + (Y * ca - X * sa) / d.h / scale]; };
  f.at = (x, y) => { const [a, b] = f(x, y); return { u: a, v: b, scale, rot }; }; // para recortar uma peça desta chapa sem a estampa mudar de lugar
  return f;
}

const dashTex = new Map();
function guideMaterial(kind) {
  if (dashTex.has(kind)) return dashTex.get(kind);
  const c = document.createElement('canvas'); c.width = 64; c.height = 8; const g = c.getContext('2d');
  const [bg, fg] = { cut: ['#ffffff', '#15171a'], valley: ['#2f8bff', '#ffffff'], mountain: ['#ff8a1f', '#ffffff'] }[kind];
  g.fillStyle = bg; g.fillRect(0, 0, 64, 8); g.fillStyle = fg;
  if (kind === 'cut') g.fillRect(34, 0, 30, 8); else if (kind === 'valley') g.fillRect(44, 0, 20, 8); else { g.fillRect(34, 0, 10, 8); g.fillRect(52, 0, 12, 8); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, toneMapped: false, side: THREE.DoubleSide });
  dashTex.set(kind, m); return m;
}
const kerfMaterial = () => { // fenda escura com os dois lábios de metal vivo
  if (!dashTex.has('kerf')) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d'), r = rng('kerf');
    // lábio claro com dentes de tesoura irregulares, sombra do lado de dentro, fundo escuro
    for (let x = 0; x < 256; x++) { const j = Math.sin((x / 256) * Math.PI * 16) * 0.9 + (r() - 0.5) * 1.1, a = 7 + j, b = 25 + Math.sin((x / 256) * Math.PI * 12 + 1) * 0.9 + (r() - 0.5) * 1.1; g.fillStyle = '#eef2f5'; g.fillRect(x, 0, 1, 32); g.fillStyle = '#8d959c'; g.fillRect(x, a - 2.5, 1, b - a + 5); g.fillStyle = '#0a0b0d'; g.fillRect(x, a, 1, b - a); }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(0.12, 1); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
    dashTex.set('kerf', new THREE.MeshBasicMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide }));
  }
  return dashTex.get('kerf');
};

export function createSheetPart(part, { canId = 'ruby-cola', quality = 'medium', blank = null /* [x0,y0,x1,y1] da folha de onde sai a peça */ } = {}) {
  const g = new THREE.Group(), ops = part.ops || [], stock = part.stock || 'can';
  const outline = clean(part.outline, true), holes = (part.holes || []).map((h) => clean(h, false));
  const bbox = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const [x, y] of outline) { bbox.minX = Math.min(bbox.minX, x); bbox.maxX = Math.max(bbox.maxX, x); bbox.minY = Math.min(bbox.minY, y); bbox.maxY = Math.max(bbox.maxY, y); }
  const def = createDeformer(ops, bbox), lines = cutLines(ops, bbox, part.fine && quality === 'low' ? 'medium' : quality); // part.fine: casco e convés precisam casar também no leve
  const tile = stock === 'mesh' ? 0.55 : 7, toUV = stock === 'pet' || stock === 'mesh' ? (x, y) => [x / tile, y / tile] : labelMapper(part, canId, bbox);

  // ---- superfície ----
  const flatPts = [...outline, ...holes.flat()], V2 = (l) => l.map(([x, y]) => new THREE.Vector2(x, y));
  const tris = THREE.ShapeUtils.triangulateShape(V2(outline), holes.map(V2));
  const polys = splitPolys(tris.map((t) => { const p = t.map((i) => flatPts[i]); return area(p) < 0 ? p.reverse() : p; }), lines);
  const flat = [], index = [], seen = new Map();
  const vert = ([x, y]) => { const k = `${Math.round(x * 500)},${Math.round(y * 500)}`; if (!seen.has(k)) { seen.set(k, flat.length); flat.push([x, y]); } return seen.get(k); };
  for (const p of polys) { const id = p.map(vert); for (let i = 2; i < id.length; i++) if (id[0] !== id[i] && id[0] !== id[i - 1] && id[i] !== id[i - 1]) index.push(id[0], id[i - 1], id[i]); }
  const surf = new THREE.BufferGeometry(), n = flat.length;
  const F = (k) => new THREE.BufferAttribute(new Float32Array(n * k), k);
  surf.setAttribute('position', F(3)); surf.setAttribute('normal', F(3)); surf.setAttribute('uv', new THREE.Float32BufferAttribute(flat.flatMap(([x, y]) => toUV(x, y)), 2)); surf.setAttribute('crease', F(1));
  surf.setIndex(index);

  const mats = stock === 'pet' ? [getMaterial('pet')] : stock === 'mesh' ? [getMaterial('mesh')]
    : stock === 'inner' ? [innerMaterial(canId), canMaterial(canId, THREE.BackSide)] : [canMaterial(canId), innerMaterial(canId, true)];
  const meshes = mats.map((m, i) => { const o = new THREE.Mesh(surf, m); o.name = i ? 'back' : 'front'; o.castShadow = !i && stock !== 'pet'; o.receiveShadow = stock !== 'pet'; if (stock === 'pet') o.renderOrder = 5; g.add(o); return o; });

  // ---- borda de corte: fita arredondada com rebarba ----
  const loops = [outline, ...holes].map((l) => splitLoop(l, lines)), en = loops.reduce((s, l) => s + l.length, 0) * 3;
  const edge = new THREE.BufferGeometry(), ep = new Float32Array(en * 3), eN = new Float32Array(en * 3), ei = [], edgePts = [], r = rng('burr' + part.id);
  let base = 0;
  for (const l of loops) {
    l.forEach((p, i) => {
      const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length]; let dx = b[0] - a[0], dy = b[1] - a[1]; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      edgePts.push([p[0], p[1], dy, -dx, 0.008 + r() * 0.012]);
      const u = base + i * 3, v = base + ((i + 1) % l.length) * 3;
      ei.push(u, u + 1, v, u + 1, v + 1, v, u + 1, u + 2, v + 1, u + 2, v + 2, v + 1);
    });
    base += l.length * 3;
  }
  edge.setAttribute('position', new THREE.BufferAttribute(ep, 3)); edge.setAttribute('normal', new THREE.BufferAttribute(eN, 3)); edge.setIndex(ei);
  const rim = new THREE.Mesh(edge, getMaterial(stock === 'pet' ? 'petEdge' : stock === 'mesh' ? 'steel' : 'edge')); rim.name = 'edge'; g.add(rim);

  // ---- fitas-guia (molde pontilhado, vincos, corte) ----
  const ribbons = [];
  function ribbon(pts, width, lift, mat, closed) {
    const N = pts.length, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 6), uv = [], idx = [], side = []; let len = 0;
    pts.forEach((p, i) => {
      const a = pts[closed ? (i + N - 1) % N : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % N : Math.min(N - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); side.push([-(b[1] - a[1]) / l, (b[0] - a[0]) / l]); uv.push(len / 0.42, 0, len / 0.42, 1); if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, mat); m.renderOrder = 3; m.visible = false; m.raycast = () => {}; m.frustumCulled = false; g.add(m);
    const rb = { m, geo, pts, side, width, lift, count: idx.length }; ribbons.push(rb); return rb;
  }

  const P = new THREE.Vector3(), N = new THREE.Vector3(), Tx = new THREE.Vector3(), Ty = new THREE.Vector3(), O = new THREE.Vector3();
  function refreshRibbon(rb) {
    const a = rb.geo.attributes.position;
    rb.pts.forEach(([x, y], i) => { const [sx, sy] = rb.side[i]; def.frame(x, y, P, N, Tx, Ty); for (const s of [0, 1]) { O.copy(P).addScaledVector(N, rb.lift); const w = (s - 0.5) * rb.width; O.addScaledVector(Tx, sx * w).addScaledVector(Ty, sy * w); a.setXYZ(i * 2 + s, O.x, O.y, O.z); } });
    a.needsUpdate = true;
  }
  function refresh() {
    const p = surf.attributes.position, nn = surf.attributes.normal, cr = surf.attributes.crease;
    flat.forEach(([x, y], i) => { def.frame(x, y, P, N, Tx, Ty); p.setXYZ(i, P.x, P.y, P.z); nn.setXYZ(i, N.x, N.y, N.z); cr.setX(i, stock === 'can' || stock === 'inner' ? def.creaseAt(x, y) * 0.55 : 0); });
    p.needsUpdate = nn.needsUpdate = cr.needsUpdate = true; surf.computeBoundingSphere(); surf.computeBoundingBox();
    const h = THICK / 2;
    edgePts.forEach(([x, y, ox, oy, burr], i) => {
      def.frame(x, y, P, N, Tx, Ty); O.set(0, 0, 0).addScaledVector(Tx, ox).addScaledVector(Ty, oy); if (O.lengthSq() > 0) O.normalize();
      [[h, 0, 0.75, 0.6], [0, burr, 0, 1], [-h, 0, -0.75, 0.6]].forEach(([dn, dout, a, b], k) => {
        const j = (i * 3 + k) * 3; for (let c = 0; c < 3; c++) { const q = 'xyz'[c]; ep[j + c] = P[q] + N[q] * dn + O[q] * dout; eN[j + c] = N[q] * a + O[q] * b; }
      });
    });
    edge.attributes.position.needsUpdate = edge.attributes.normal.needsUpdate = true; edge.computeBoundingSphere();
    ribbons.forEach((rb) => rb.m.visible && refreshRibbon(rb));
  }

  // ---- retalho e molde (setCut) ----
  let cut = null, cutT = 1;
  function buildCut() {
    const m = Math.min(1.1, Math.max(0.5, Math.max(bbox.maxX - bbox.minX, bbox.maxY - bbox.minY) * 0.12));
    const [x0, y0, x1, y1] = blank || [bbox.minX - m, bbox.minY - m, bbox.maxX + m, bbox.maxY + m], rect = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const waste = new THREE.Group(); waste.name = 'waste'; g.add(waste);
    const piece = (loop, hole) => {
      const s = new THREE.Shape(V2(loop)); if (hole) s.holes.push(new THREE.Path(V2(hole)));
      const geo = new THREE.ShapeGeometry(s), pp = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < pp.count; i++) uv.setXY(i, ...toUV(pp.getX(i), pp.getY(i)));
      const o = new THREE.Group(); mats.forEach((mt) => { const q = new THREE.Mesh(geo, mt); q.receiveShadow = true; o.add(q); }); waste.add(o); return o;
    };
    const frame = piece(rect, outline); { // aresta viva do retalho: filete de metal na volta da chapa
      const q = 0.045, s = new THREE.Shape(V2(rect)); s.holes.push(new THREE.Path(V2([[rect[0][0] + q, rect[0][1] + q], [rect[3][0] + q, rect[3][1] - q], [rect[2][0] - q, rect[2][1] - q], [rect[1][0] - q, rect[1][1] + q]])));
      const o = new THREE.Mesh(new THREE.ShapeGeometry(s).translate(0, 0, 0.012), getMaterial('edge')); o.receiveShadow = true; frame.add(o);
    }
    const plugs = holes.map((h) => piece([...h].reverse()));
    const all = [outline, ...holes].map((l) => { const c = splitLoop(l, [], 0.35); c.push(c[0]); return c; });
    const guides = all.map((l) => ribbon(l, 0.075, 0.012, guideMaterial('cut'), false)), kerfs = all.map((l) => ribbon(l, 0.13, 0.016, kerfMaterial(), false));
    return { waste, frame, plugs, guides, kerfs };
  }
  let folds = null, guidesOn = false;
  function showFolds(on) {
    if (on && !folds) folds = ops.map((op) => {
      if (op.type !== 'fold') return null;
      const L = def.lineSide(op), span = []; // recorta a linha pelo contorno
      for (const l of [outline]) l.forEach((p, i) => { const q = l[(i + 1) % l.length], a = L.s(...p), b = L.s(...q); if (a * b <= 0 && a !== b) { const t = a / (a - b), x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t; span.push((x - L.x1) * L.dx + (y - L.y1) * L.dy); } });
      const s0 = span.length > 1 ? Math.min(...span) : 0, s1 = span.length > 1 ? Math.max(...span) : Math.hypot(L.x2 - L.x1, L.y2 - L.y1), k = Math.max(2, Math.ceil((s1 - s0) / 0.4));
      return ribbon(Array.from({ length: k + 1 }, (_, i) => { const s = s0 + ((s1 - s0) * i) / k; return [L.x1 + L.dx * s, L.y1 + L.dy * s]; }), 0.07, 0.014, guideMaterial(op.angle >= 0 ? 'valley' : 'mountain'), false);
    });
    folds?.forEach((f, i) => { if (!f) return; f.m.visible = on && Math.abs(def.values[i]) < 0.97; if (f.m.visible) refreshRibbon(f); });
  }

  const vec = (p) => new THREE.Vector3(...p);
  const api = {
    /** values: 0..1 por op (faltando = 1). */
    setOps(values) { def.setValues(values); refresh(); if (guidesOn) showFolds(true); },
    get values() { return [...def.values]; },
    outline3D: () => part.outline.map(([x, y]) => def.point(x, y)),
    foldLine3D(i) { const op = ops[i]; if (op?.line) return op.line.map(([x, y]) => def.point(x, y)); const c = op?.center || 0; return op?.axis === 'y' ? [def.point(bbox.minX, c), def.point(bbox.maxX, c)] : [def.point(c, bbox.minY), def.point(c, bbox.maxY)]; },
    flatToLocal: (x, y) => def.point(x, y),
    /** Rótulo {u,v,scale,rot} sob um ponto da chapa (null em PET/malha). */
    labelAt: (x, y) => toUV.at?.(x, y) ?? null,
    normalAt(x, y) { def.frame(x, y, P, N, Tx, Ty); return N.clone(); },
    /** 0 = chapa retangular com molde pontilhado; o traço vira corte conforme t; de 0,9 a 1 o retalho se solta e sobe (embaixo está a bancada). */
    setCut(t) {
      cutT = t;
      if (t >= 1) { if (cut) { cut.waste.visible = false; [...cut.guides, ...cut.kerfs].forEach((x) => (x.m.visible = false)); } return; }
      cut ??= buildCut();
      cut.waste.visible = true; const k = Math.max(0, (t - 0.9) / 0.1), prog = Math.min(1, t / 0.9);
      cut.waste.position.z = k * k * 2.2;
      const seg = (rb, from, to) => { const m = rb.count / 6, a = Math.round(from * m), b = Math.round(to * m); rb.geo.setDrawRange(a * 6, (b - a) * 6); rb.m.visible = b > a; if (rb.m.visible) refreshRibbon(rb); };
      cut.guides.forEach((x) => seg(x, prog, 1)); cut.kerfs.forEach((x) => seg(x, 0, prog));
    },
    get cut() { return cutT; },
    /** Mostra linhas de vinco (azul = vale, laranja = montanha). */
    setGuides(on) { guidesOn = !!on; showFolds(guidesOn); },
    outline, holes, bbox, foldWidth: (i) => foldWidth(ops[i]), get waste() { return cut?.waste ?? null; }, meshes,
    dispose() { surf.dispose(); edge.dispose(); ribbons.forEach((x) => x.geo.dispose()); cut?.waste.traverse((o) => o.geometry?.dispose()); },
  };
  refresh();
  g.userData.api = api; g.userData.part = part; g.userData.canId = canId;
  return g;
}
