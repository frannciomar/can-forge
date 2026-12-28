// Ferragens e micropeças. Convenção: eixo de revolução e face externa em +Z local.
// Centradas em z: rod, cylinder, canBody, spring, gear, ring, canWheel, capWheel. Base em z=0 crescendo para +Z:
// cone, knob, rivet, headlight (lente em +Z), hubcap, turbine, canBottom/canTop (borda em z=0, concavidade para −Z).
// screw: cabeça sobre z=0, corpo para −Z. tab: plano XY, comprimento s em Y. bubble: meia bolha acima de y=0.
// rivets: pontos com normal opcional. fins: pilha de aletas centrada. dome/bell: base em z=0. propeller: len = diâmetro total. wire/tube/thread: pontos locais.
import * as THREE from 'three';
import { getMaterial, canMaterial, accentMaterial, labelSpots } from '../render/materials.js';
import { CAN_BY_ID } from '../data/cans.js';
import { rng } from '../render/label.js';
import { lathe, sweep, pathPoints, plate, polar, circleHole, move, seg, tabGeometry, lidProfile, bottomProfile, mergeByMaterial, meshesFrom } from '../sheet/geo.js';

const TAU = Math.PI * 2;

/** Mapeia o plano XY da geometria na estampa em escala real em torno do logotipo. */
function printPlanar(geo, canId, seed, zoom = 1) {
  const d = CAN_BY_ID[canId], p = geo.attributes.position, uv = new Float32Array(p.count * 2), r = rng(seed), sp = labelSpots(canId), s = sp[Math.floor(r() * sp.length)] || [0.25, 0.5], W = TAU * (d?.r || 3.3) * zoom, H = (d?.h || 12) * zoom;
  for (let i = 0; i < p.count; i++) { uv[i * 2] = s[0] + p.getX(i) / W; uv[i * 2 + 1] = s[1] + p.getY(i) / H; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}
/** Enrola a estampa numa superfície de revolução em Z. full = uma volta completa do rótulo; logotipo virado para +Y. */
function printWrap(geo, canId, len, r, full) {
  const d = CAN_BY_ID[canId] || { r: 3.3, h: 12 }, p = geo.attributes.position, uv = geo.attributes.uv, k = full ? 1 : Math.min(1, r / d.r), s = labelSpots(canId)[0] || [0.25, 0.5], hv = full ? 0.86 : Math.min(0.96, len / d.h), v0 = full ? 0.05 : Math.min(0.98 - hv, Math.max(0.02, s[1] - hv / 2));
  for (let i = 0; i < p.count; i++) { const col = uv.getX(i); uv.setXY(i, s[0] + (col - 0.5) * k, v0 + (p.getZ(i) / len + 0.5) * hv); } // o meio do torno (coluna 0,5) fica em +Y após girar
  return geo;
}
const starShape = (R, k, n) => { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + (i * Math.PI) / n, q = i % 2 ? R * k : R; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return s; };
const disc = (R) => { const s = new THREE.Shape(); s.absarc(0, 0, R, 0, TAU); return s; };

const BUILD = {
  canBottom({ r = 2, depth = 0.6 }, c) { c.add(lathe([[0, -depth - 0.03], [r * 0.7, -depth * 0.35 - 0.04], [r * 0.9, -0.12, 0.05], [r * 0.98, -0.16, 0.05], [r, -0.05, 0.06], [r * 0.955, 0.03, 0.07], [r * 0.9, -0.03, 0.05], ...Array.from({ length: 8 }, (_, i) => { const t = 1 - (i + 1) / 8; return [r * 0.87 * t, -depth * (1 - t * t * 0.86)]; })], c.S), c.mat()); },
  canTop({ r = 2.8 }, c) {
    const P = lidProfile(r); c.add(lathe(P, c.S), c.mat('aluDouble')); const z = P.at(-1)[1], s = Math.min(2.4, r * 0.86);
    for (const g of tabGeometry(s, c.quality)) c.add(move(g, 0, -r * 0.2, z + 0.1), getMaterial('aluPolished'));
    const o = new THREE.Shape(); o.absellipse(0, 0, r * 0.36, r * 0.3, 0, TAU); o.holes.push(new THREE.Path().absellipse(0, 0, r * 0.33, r * 0.27, 0, TAU, true)); c.add(move(plate(o, 0.03, 0.01, 12), 0, r * 0.42, z), getMaterial('alu'));
  },
  canWheel({ r = 1.6, w = 0.9, hub, tread = 'road', band }, c) {
    // tudo cabe em r e em ±w/2: nada da roda sai da própria caixa (as folgas dos modelos contam com isso)
    const R = r * 0.76, h = w / 2, S = c.S, N = c.low ? 2 : c.quality === 'high' ? 4 : 3, rub = getMaterial('rubber'), alu = c.mat('aluPolished'), kind = hub || (r > 2.6 ? 'spokes' : 'star'), lug = tread === 'lug', rt = lug ? r * 0.955 : r, zs0 = h * 0.8 - Math.min(h * 0.75, r * 0.26) * 0.3;
    // pneu: talão, flanco abaulado, ombro e sulcos na banda
    const g = r * 0.03, tr = []; if (!lug && tread !== 'rail' && !c.low) for (const z of [-0.3, 0, 0.3]) tr.push([rt, h * (z * 1.5 - 0.1)], [rt - g, h * (z * 1.5 - 0.06)], [rt - g, h * (z * 1.5 + 0.06)], [rt, h * (z * 1.5 + 0.1)]);
    const rail = tread === 'rail'; // roda de trem: bandagem de aço com friso do lado de dentro e contrapeso
    if (rail) {
      c.add(lathe([[R * 0.97, -h * 0.6], [R * 1.0, -h * 0.9, 0.04], [r * 0.97, -h * 0.98, 0.04], [r, -h * 0.86, 0.04], [r * 0.985, -h * 0.66, 0.05], [r * 0.93, -h * 0.5, 0.05], [r * 0.915, h * 0.84, 0.05], [r * 0.88, h * 0.92, 0.03], [R * 1.0, h * 0.86, 0.04], [R * 0.97, h * 0.6]], S, N), getMaterial('steelDark'));
      if (hub && r > 1.5) { const q = new THREE.Shape(); q.absarc(0, 0, R * 0.84, -2.5, -0.64); c.add(move(plate(q, 0.07, 0.02, c.low ? 8 : 16), 0, 0, zs0), getMaterial('steelDark')); }
    } else c.add(lathe([[R * 0.97, -h * 0.6], [R * 1.0, -h * 0.86, 0.04], [r * 0.88, -h * 0.99, r * 0.06], [rt * 0.985, -h * 0.76, r * 0.06], ...tr, [rt * 0.985, h * 0.76, r * 0.06], [r * 0.88, h * 0.99, r * 0.06], [R * 1.0, h * 0.86, 0.04], [R * 0.97, h * 0.6]], S, N), rub);
    if (lug) { // garras de trator em espinha de peixe
      const n = Math.round(r * 6), k = new THREE.BoxGeometry(r * 0.075, r * 0.085, h * 1.12); for (let i = 0; i < n; i++) for (const s of [-1, 1]) c.add(k.clone().rotateX(s * 0.62).translate(r * 0.957, 0, s * h * 0.4).rotateZ(((i + (s > 0 ? 0.5 : 0)) / n) * TAU), rub);
    } else if (!c.low && !rail) { const n = Math.round(r * 18), k = new THREE.BoxGeometry(r * 0.035, r * 0.08, h * 0.26); for (let i = 0; i < n; i++) for (const s of [-1, 1]) c.add(k.clone().translate(r * 0.972, 0, s * h * 0.7).rotateZ(((i + (s > 0 ? 0.5 : 0)) / n) * TAU), rub); }
    if (band) for (const s of [-1, 1]) c.add(lathe([[r * 0.8, 0], [r * 0.815, h * 0.05, 0.01], [r * 0.875, h * 0.05, 0.01], [r * 0.89, 0]], S, 1).applyMatrix4(new THREE.Matrix4().makeScale(1, 1, 1)).rotateX(s < 0 ? Math.PI : 0).translate(0, 0, s * h * 0.955), getMaterial(band)); // faixa do flanco
    else if (!c.low && !rail) for (const s of [-1, 1]) c.add(new THREE.TorusGeometry(r * 0.89, r * 0.009, 4, S).translate(0, 0, s * h * 0.975), rub);
    // aro: bordo enrolado do fundo da lata + concavidade
    const zf = h * 0.8, dz = Math.min(h * 0.75, r * 0.26), zs = zf - dz * 0.72;
    c.add(lathe([[R * 0.96, zf - dz], [R * 1.0, zf - 0.06, 0.05], [R * 1.0, zf + r * 0.04, r * 0.04], [R * 0.93, zf + r * 0.035, r * 0.04], [R * 0.885, zf - r * 0.05, r * 0.05], [R * 0.86, zf - dz * 0.55, 0.05], [R * 0.84, zf - dz]], S, N), alu);
    // verso: parede do aro, tambor de freio com nervura e cubo
    c.add(lathe([[0, -h * 0.5], [R * 0.86, -h * 0.5, 0.05], [R * 0.9, -h * 0.82, 0.05], [R * 0.99, -h * 0.86, 0.03], [R * 0.99, -h * 0.5]], S, 2), alu);
    c.add(lathe([[r * 0.06, -h * 0.9], [r * 0.17, -h * 0.9, 0.03], [r * 0.2, -h * 0.72, 0.04], [R * 0.5, -h * 0.72, 0.04], [R * 0.55, -h * 0.64], [R * 0.6, -h * 0.64, 0.02], [R * 0.6, -h * 0.5]], S, 2), getMaterial('steelDark'));
    c.add(move(new THREE.CircleGeometry(R * 0.88, S), 0, 0, zf - dz * 1.02), getMaterial('dark'));
    if (kind === 'spokes') {
      const n = Math.max(8, Math.round(r * 4.5)); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, q = a + (i % 2 ? 0.22 : -0.22); c.add(sweep([new THREE.Vector3(Math.cos(q) * r * 0.14, Math.sin(q) * r * 0.14, zs + r * 0.09), new THREE.Vector3(Math.cos(a) * R * 0.88, Math.sin(a) * R * 0.88, zs - 0.02)], r * 0.02 + 0.012, c.low ? 4 : 6, { caps: false }), alu); if (!c.low) c.add(new THREE.SphereGeometry(r * 0.03, 6, 4).translate(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86, zs), getMaterial('steel')); }
      c.add(new THREE.TorusGeometry(R * 0.8, r * 0.022, 6, S).translate(0, 0, zf - dz * 0.4), getMaterial('brass'));
    } else { // disco com furos ovais, estrela recortada da própria lata e porcas entre as pontas
      const n = 5, s = disc(R * 0.87); for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i / n) * TAU, p = new THREE.Path(); p.absellipse(Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6, R * 0.17, R * 0.23, 0, TAU, true, a); s.holes.push(p); }
      c.add(move(plate(s, 0.06, 0.02, c.low ? 5 : 9), 0, 0, zs), alu);
      c.add(move(plate(starShape(R * 0.8, 0.42, 5), 0.05, 0.018, 2), 0, 0, zs + 0.07), accentMaterial(c.canId)); // recorte na cor de destaque
      if (!c.low) for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i / n) * TAU; c.add(new THREE.CylinderGeometry(r * 0.032, r * 0.038, r * 0.05, 6).rotateX(Math.PI / 2).translate(Math.cos(a) * r * 0.21, Math.sin(a) * r * 0.21, zs + 0.095 + r * 0.02), getMaterial('steel')); }
    }
    c.add(lathe([[r * 0.15, zs], [r * 0.15, zs + r * 0.09, 0.05], [r * 0.09, zs + r * 0.15, 0.05], [0, zs + r * 0.165]], c.low ? 10 : 18, N), getMaterial(kind === 'spokes' ? 'brass' : 'chrome'));
    if (!c.low) c.add(sweep([new THREE.Vector3(R * 0.8, 0, zs), new THREE.Vector3(R * 0.77, 0, zf)], r * 0.016, 5), getMaterial('plasticBlack')); // bico
  },
  capWheel({ r = 1.3, w = 0.7 }, c) {
    const m = c.mat('plasticWhite'), plastic = /plastic/.test(c.part.material || 'plasticWhite'), n = plastic ? Math.max(24, Math.round(r * 40)) : 21, h = w / 2, S = c.low ? n * 2 : n * 4;
    // saia estriada: raio modulado ao longo da volta
    const prof = plastic ? [[r * 0.97, -h], [r, -h + 0.04], [r, h * 0.55], [r * 0.985, h * 0.8], [r * 0.95, h * 0.95], [r * 0.88, h]] : [[r * 1.0, -h], [r * 0.99, -h * 0.7], [r * 0.93, h * 0.1], [r * 0.88, h * 0.65], [r * 0.82, h * 0.93], [r * 0.74, h]];
    const pos = [], idx = []; prof.forEach(([q, z], j) => { const amp = plastic ? (j > 0 && j < 4 ? 0.022 : 0.004) : [0.06, 0.055, 0.035, 0.014, 0, 0][j]; for (let i = 0; i <= S; i++) { const a = (i / S) * TAU, k = q * (1 + amp * ((plastic ? Math.sign(Math.cos(a * n)) * Math.min(1, Math.abs(Math.cos(a * n)) * 2) : Math.cos(a * n)) - 1)); pos.push(Math.cos(a) * k, Math.sin(a) * k, z); if (i && j) { const u = j * (S + 1) + i; idx.push(u - S - 2, u - S - 1, u - 1, u - S - 1, u, u - 1); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); c.add(g, m);
    const q = prof.at(-1)[0];
    if (plastic) { // tampa vista pelo lado aberto: rosca e disco estampado no fundo
      c.add(lathe([[q, h], [r * 0.86, h - 0.03, 0.03], [r * 0.84, -h * 0.35, 0.05], [0, -h * 0.35]], c.S), m); c.add(new THREE.TorusGeometry(r * 0.845, r * 0.022, 6, c.S).translate(0, 0, h * 0.35), m); c.add(new THREE.TorusGeometry(r * 0.845, r * 0.022, 6, c.S).translate(0, 0, h * 0.02), m);
      c.add(move(printPlanar(plate(disc(r * 0.72), 0.04, 0.015, c.S / 4), c.canId, c.part.id, 0.6), 0, 0, -h * 0.3), canMaterial(c.canId));
    } else { c.add(lathe([[q, h], [r * 0.7, h * 1.0, 0.03], [r * 0.66, h * 0.9, 0.05], [0, h * 0.9]], c.S), m); c.add(move(printPlanar(new THREE.CircleGeometry(r * 0.63, c.S), c.canId, c.part.id, 0.4), 0, 0, h * 0.9 + 0.006), canMaterial(c.canId)); }
    c.add(lathe([[0, -h], [r * 0.95, -h, 0.02], [r * 0.95, -h * 0.8]], c.S), getMaterial('dark'));
    c.add(lathe([[r * 0.13, plastic ? -h * 0.3 : h * 0.9], [r * 0.13, (plastic ? -h * 0.3 : h * 0.9) + r * 0.08, 0.03], [0, (plastic ? -h * 0.3 : h * 0.9) + r * 0.12]], 14), getMaterial('steel'));
  },
  hubcap({ r = 1, spokes = 5 }, c) {
    c.add(lathe([[r * 0.9, 0], [r, 0.02, 0.03], [r, r * 0.1, r * 0.05], [r * 0.9, r * 0.13, r * 0.05], [r * 0.8, r * 0.06, r * 0.05], [r * 0.45, r * 0.1, r * 0.1], [r * 0.3, r * 0.2, r * 0.08], [0, r * 0.26]], c.S, 4), c.mat('chrome'));
    for (let i = 0; i < spokes; i++) c.add(lathe([[0, 0], [r * 0.07, 0, 0.02], [r * 0.07, r * 0.5, r * 0.06], [0, r * 0.55]], 10).rotateY(Math.PI / 2).translate(r * 0.27, 0, r * 0.12).rotateZ((i / spokes) * TAU), c.mat('chrome'));
  },
  headlight({ r = 0.8 }, c) { // balde repuxado, aro com parafuso, refletor, soquete, lâmpada e lente
    const m = c.mat('chrome'), N = c.low ? 2 : 4;
    c.add(lathe([[0, 0], [r * 0.2, 0, 0.02], [r * 0.24, r * 0.05, r * 0.03], [r * 0.4, r * 0.08, r * 0.1], [r * 0.84, r * 0.42, r * 0.3], [r * 0.93, r * 0.76, r * 0.08], [r * 1.0, r * 0.78, r * 0.04], [r * 1.0, r * 0.94, r * 0.06], [r * 0.9, r * 0.96, r * 0.05], [r * 0.87, r * 0.88]], c.S, N), m);
    if (!c.low) { c.add(new THREE.TorusGeometry(r * 0.945, r * 0.018, 5, c.S).translate(0, 0, r * 0.75), m); c.add(new THREE.CylinderGeometry(r * 0.05, r * 0.05, r * 0.16, 8).rotateX(Math.PI / 2).translate(0, -r * 0.96, r * 0.85), getMaterial('steel')); }
    c.add(lathe(Array.from({ length: 9 }, (_, i) => { const t = 1 - i / 8; return [r * 0.89 * t, r * (0.42 + 0.47 * t * t)]; }), c.S), getMaterial('aluPolished'));
    c.add(lathe([[r * 0.13, r * 0.42], [r * 0.13, r * 0.52, r * 0.03], [r * 0.09, r * 0.54]], 12, 2), getMaterial('brass'));
    c.add(lathe([[r * 0.085, r * 0.52], [r * 0.13, r * 0.64, r * 0.06], [r * 0.09, r * 0.75, r * 0.05], [0, r * 0.77]], 12, 3), getMaterial('plasticWhite'));
    c.add(lathe(Array.from({ length: 9 }, (_, i) => { const t = 1 - i / 8; return [r * 0.89 * t, r * (0.92 + 0.16 * (1 - t * t))]; }), c.S), getMaterial('glass'), { cast: false, order: 6 });
  },
  tab({ s = 1 }, c) { for (const g of tabGeometry(s, c.quality)) c.add(g, c.mat('aluPolished')); },
  // flange: arruela soldada na ponta −Z. nut: porcas nas pontas. diff: carcaça do diferencial no meio (raio).
  // leaf: {x, len, h}: feixes de molas em z=±x, abaixo (h<0) ou acima do eixo, correndo em X local.
  rod({ len = 4, r = 0.12, flange, nut, diff, leaf }, c) {
    const b = Math.min(0.04, r * 0.3), h = len / 2, S = c.low ? 8 : 16, m = c.mat('steel'); c.add(lathe([[0, -h], [r, -h, b], [r, h, b], [0, h]], S, 2), m);
    if (flange) { c.add(lathe([[r, -h], [flange, -h, 0.02], [flange, -h + 0.06, 0.03], [r * 1.5, -h + 0.1, 0.05], [r * 1.35, -h + 0.34, 0.05], [r, -h + 0.38]], c.low ? 14 : 28, 3), m); if (!c.low) for (let i = 0; i < 4; i++) c.add(new THREE.SphereGeometry(0.055, 8, 5).translate(flange * 0.72, 0, -h + 0.06).rotateZ((i / 4) * TAU + 0.4), getMaterial('brass')); }
    if (nut) for (const s of [-1, 1]) c.add(new THREE.CylinderGeometry(r * 1.8, r * 1.8, r * 1.2, 6).rotateX(Math.PI / 2).translate(0, 0, s * (h - r * 1.4)), getMaterial('brass'));
    if (diff) { c.add(lathe([[r, -diff * 1.7], [r * 1.5, -diff * 1.6, 0.05], [diff * 0.55, -diff * 0.85, diff * 0.2], [diff, -diff * 0.42, diff * 0.3], [diff, diff * 0.42, diff * 0.3], [diff * 0.55, diff * 0.85, diff * 0.2], [r * 1.5, diff * 1.6, 0.05], [r, diff * 1.7]], c.low ? 14 : 28, 3), getMaterial('steelDark')); if (!c.low) for (let i = 0; i < 8; i++) c.add(new THREE.SphereGeometry(0.05, 6, 4).translate(diff * 0.97, 0, 0).rotateZ((i / 8) * TAU), getMaterial('steel')); }
    if (leaf) for (const s of [-1, 1]) { const { x, len: L, h: H = 0.35, w = 0.32 } = leaf, sg = Math.sign(H), n = c.low ? 2 : 3;
      for (let k = 0; k < n; k++) { const a = (L / 2) * (1 - k * 0.24), y0 = sg * (r + 0.05 + (n - 1 - k) * 0.075), sh = new THREE.Shape(), Q = 8, y = (t) => y0 + H * 0.55 * (t * a / (L / 2)) ** 2; for (let i = 0; i <= Q; i++) { const t = -1 + (2 * i) / Q; i ? sh.lineTo(t * a, y(t)) : sh.moveTo(t * a, y(t)); } for (let i = Q; i >= 0; i--) { const t = -1 + (2 * i) / Q; sh.lineTo(t * a, y(t) + 0.055); } c.add(move(plate(sh, w, 0.012, 4), 0, 0, s * x), getMaterial('steelDark')); }
      for (const q of [-0.13, 0.13]) c.add(sweep(pathPoints([[q, sg * (r + 0.29), s * x - w * 0.62], [q, -sg * (r + 0.05), s * x - w * 0.62], [q, -sg * (r + 0.05), s * x + w * 0.62], [q, sg * (r + 0.29), s * x + w * 0.62]], { bend: 0.1 }), 0.035, 5), getMaterial('steel')); }
  },
  wire({ points, r = 0.08, smooth = false }, c) { c.add(sweep(pathPoints(points, { bend: Math.max(0.25, r * 3.2), smooth, step: c.low ? 0.4 : 0.2 }), r, c.low ? 6 : 10), c.mat('steel')); },
  tube({ points, r = 0.18, ribbed }, c) {
    const m = c.part.material, soft = !m || ['rubber', 'plasticBlack', 'steelDark', 'alu'].includes(m), rib = (ribbed ?? soft) && !c.low, step = rib ? r * 0.28 : c.low ? 0.45 : 0.2, P = pathPoints(points, { smooth: true, step }); const n = P.length;
    c.add(sweep(P, rib ? (i) => (i < 3 || i > n - 4 ? r * 0.92 : r * (0.9 + 0.13 * (i % 4 < 2))) : r, c.low ? 7 : 12), c.mat('rubber'));
    if (soft) for (const [a, b] of [[P[0], P[1]], [P[n - 1], P[n - 2]]]) { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize()); c.add(lathe([[0, -0.02], [r * 1.22, -0.02, 0.03], [r * 1.22, r * 1.5, 0.03], [r, r * 1.55]], 16).applyQuaternion(q).translate(a.x, a.y, a.z), getMaterial('steel')); }
  },
  thread({ points, r = 0.03 }, c) { c.add(sweep(points.map((p) => new THREE.Vector3(...p)), Math.max(0.022, r), 5), getMaterial(['brass', 'copper'].includes(c.part.material) ? c.part.material : 'thread')); },
  mesh({ w = 3, h = 2 }, c) {
    const g = new THREE.PlaneGeometry(w, h), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.42, p.getY(i) / 0.3); c.add(g, getMaterial('mesh'));
    const a = w / 2, b = h / 2, P = pathPoints([[-a, 0, 0], [-a, -b, 0], [a, -b, 0], [a, b, 0], [-a, b, 0], [-a, 0, 0]], { bend: 0.12 }); c.add(sweep(P, 0.045, c.low ? 5 : 8, { caps: false }), c.mat('steel'));
  },
  screw({ r = 0.25, len = 1, bead }, c) { // bead: [z, raio] miçanga espaçadora enfiada no corpo
    const m = c.mat('steel'), q = r * 0.52, p = Math.max(0.05, q * 0.34), th = [[0, -len], [q * 0.7, -len + q * 0.2]];
    if (c.low) th.push([q, -len + q * 0.5]); else for (let z = -len + q * 0.4; z < -p; z += p) th.push([q * 0.84, z], [q, z + p * 0.5]);
    c.add(lathe([...th, [q * 0.9, -0.001]], c.low ? 8 : 12), m);
    c.add(lathe([[q * 0.8, 0], [r, 0, 0.02], [r, r * 0.16, r * 0.12], [r * 0.7, r * 0.42, r * 0.2], [0, r * 0.5]], c.low ? 12 : 22, 3), m);
    for (const a of [0, Math.PI / 2]) c.add(new THREE.BoxGeometry(r * 1.15, r * 0.2, r * 0.12).rotateZ(a + 0.4).translate(0, 0, r * 0.45), getMaterial('dark'));
    if (bead) c.add(lathe([[q, bead[0] - bead[1] * 0.8], [bead[1] * 0.75, bead[0] - bead[1] * 0.8, 0.05], [bead[1] * 1.1, bead[0], bead[1] * 0.5], [bead[1] * 0.75, bead[0] + bead[1] * 0.8, 0.05], [q, bead[0] + bead[1] * 0.8]], c.low ? 10 : 20, 4), getMaterial('plasticRed'));
  },
  ring({ r = 0.8, t = 0.15 }, c) { c.add(new THREE.TorusGeometry(r, t, c.low ? 7 : 14, c.S), c.mat('rubber')); },
  cylinder({ r = 0.5, len = 2, r2 = r, can, open }, c) {
    const h = len / 2, b = Math.min(0.07, len * 0.1, Math.max(r, r2) * 0.12), id = can || (c.part.material === 'print' ? c.canId : null);
    if (id) {
      c.add(printWrap(lathe([[r, -h, 0], [r2, h, 0]], c.S), id, len, Math.max(r, r2)), canMaterial(id));
      for (const [q, z, f] of [[r2, h, 1], [r, -h, -1]]) { const g = lathe([[q * 0.99, -0.04], [q * 1.025, 0, 0.03], [q * 1.0, 0.045, 0.03], [q * 0.93, 0.02, 0.03], [q * 0.9, -0.08, 0.04], ...(open ? [] : [[0, -0.08]])], c.S); if (f < 0) g.rotateX(Math.PI); c.add(g.translate(0, 0, z), getMaterial('aluPolished')); }
    } else c.add(lathe(open ? [[r * 0.86, -h], [r, -h, b * 0.6], [r2, h, b * 0.6], [r2 * 0.86, h, b * 0.4], [r2 * 0.8, h - Math.min(len * 0.4, r2), 0.03], [0, h - Math.min(len * 0.4, r2)]] : [[0, -h], [r, -h, b], [r, -h + b * 3], [r2, h - b * 3], [r2, h, b], [0, h]], c.S), c.mat('steel'));
  },
  canBody({ r = 2.5, len = 8, can }, c) {
    const id = can || c.canId, h = len / 2, nk = Math.min(len * 0.12, r * 0.42), ft = Math.min(len * 0.06, r * 0.2);
    const g = lathe([[r * 0.86, -h + 0.02], [r * 0.95, -h + ft * 0.3, 0.1], [r, -h + ft, 0.15], [r, h - nk, 0.2], [r * 0.985, h - nk * 0.75, 0.15], [r * 0.87, h - nk * 0.22, 0.15], [r * 0.845, h - 0.06]], c.S, 4); c.add(printWrap(g, id, len, r, true), canMaterial(id));
    c.add(lathe(bottomProfile(r), c.S).translate(0, 0, -h), getMaterial('aluPolished'));
    c.add(lathe(lidProfile(r * 0.88), c.S).translate(0, 0, h), getMaterial('aluPolished'));
  },
  cone({ r = 1, len = 2 }, c) {
    const m = c.mat('aluPolished'), P = [[0, 0], [r * 0.98, 0, 0.02], [r, 0.04, 0.03], [r * 0.985, len * 0.06]]; const n = 9; for (let i = 1; i <= n; i++) { const t = i / n; P.push([r * 0.985 * (1 - t) * (1 + 0.35 * t), len * (0.06 + 0.94 * t)]); } P[P.length - 1][0] = 0; P.splice(-1, 0, [r * 0.05, len * 0.985, r * 0.04]);
    const g = lathe(P, c.S, 3); c.add(c.part.material === 'print' ? printWrap(g, c.canId, len * 1.3, r) : g, m);
  },
  gear({ r = 1, teeth = 14, t = 0.3 }, c) {
    const ro = r, ri = r * (1 - Math.min(0.26, 3.4 / teeth)), pts = []; for (let i = 0; i < teeth; i++) for (const [q, a] of [[ri, -0.27], [ro, -0.13], [ro, 0.13], [ri, 0.27]]) pts.push([q, ((i + a) / teeth) * TAU]);
    const s = new THREE.Shape(polar(pts.length, (i) => pts[i])); s.holes.push(circleHole(0, 0, r * 0.13));
    if (r > 0.55) { const n = r > 1.2 ? 6 : 5; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; s.holes.push(circleHole(Math.cos(a) * ri * 0.6, Math.sin(a) * ri * 0.6, ri * 0.19)); } }
    c.add(plate(s, t, Math.min(0.05, t * 0.18), c.low ? 5 : 10, 2), c.mat('brass'));
    c.add(lathe([[r * 0.13, -t * 0.7], [r * 0.27, -t * 0.7, 0.03], [r * 0.27, t * 0.7, 0.03], [r * 0.13, t * 0.7], [r * 0.13, -t * 0.7]], c.low ? 14 : 26), c.mat('brass'));
    if (!c.low) for (const f of [-1, 1]) c.add(new THREE.TorusGeometry(ri * 0.88, Math.min(0.05, r * 0.035), 5, c.S).translate(0, 0, f * t * 0.5), c.mat('brass'));
  },
  spring({ r = 0.4, len = 1.5, turns = 6 }, c) { const n = Math.round(turns * (c.low ? 10 : 20)), w = Math.min((len / turns) * 0.42, r * 0.22), P = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * turns * TAU, q = r - w; return new THREE.Vector3(Math.cos(a) * q, Math.sin(a) * q, (i / n - 0.5) * (len - w)); }); c.add(sweep(P, w, c.low ? 5 : 8), c.mat('steel')); },
  rivet({ r = 0.15, ring }, c) { c.add(lathe([[r * 0.9, -0.02], [r, 0.01, 0.02], [r * 0.92, r * 0.35, r * 0.2], [r * 0.5, r * 0.68, r * 0.25], [0, r * 0.74]], c.low ? 10 : 18, 3), c.mat('alu')); if (ring) c.add(lathe([[r * 0.9, -0.02], [r * 1.28, -0.02, 0.02], [r * 1.28, r * 0.16, r * 0.08], [r * 0.95, r * 0.2]], c.low ? 12 : 22, 2), getMaterial(ring)); },
  /** Fileira de rebites: points [x,y,z] (face +Z) ou [x,y,z,nx,ny,nz]. bolt: cabeça sextavada com arruela. */
  rivets({ points = [[0, 0, 0]], r = 0.09, bolt, port }, c) { // port: escotilha (aro de latão + vidro escuro)
    const z = new THREE.Vector3(0, 0, 1), n = c.low ? 6 : 10, dome = bolt ? [new THREE.CylinderGeometry(r * 0.72, r * 0.72, r * 0.75, 6).rotateX(Math.PI / 2).translate(0, 0, r * 0.45), lathe([[0, -0.03], [r * 1.15, -0.03], [r * 1.15, r * 0.12], [0, r * 0.14]], n)] : [lathe([[r * 0.96, -0.03], [r, r * 0.1], [r * 0.8, r * 0.46], [r * 0.42, r * 0.68], [0, r * 0.74]], n)];
    for (const [x, y, q, a = 0, b = 0, d = 1] of points) { const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, q), new THREE.Quaternion().setFromUnitVectors(z, new THREE.Vector3(a, b, d).normalize()), new THREE.Vector3(1, 1, 1)); if (port) { c.add(lathe([[r * 0.78, 0.01], [r * 0.8, r * 0.16, 0.02], [r * 0.98, r * 0.16, 0.03], [r, -0.03]], c.low ? 14 : 24, 2).applyMatrix4(M), c.mat('brass')); c.add(new THREE.CircleGeometry(r * 0.82, c.low ? 14 : 24).translate(0, 0, 0.035).applyMatrix4(M), getMaterial('dark')); continue; } for (const g of dome) c.add(g.clone().applyMatrix4(M), c.mat('steel')); }
  },
  /** Pilha de aletas de motor em +Z, centrada. sq: aletas quadradas de canto redondo. head: tampa com parafusos. */
  fins({ r = 0.6, len = 1.4, n = 7, core = 0.62, sq, head }, c) {
    const h = len / 2, m = c.mat('alu'), p = len / n, t = p * 0.42, S = c.low ? 14 : 28;
    if (sq) { const k = r, sh = new THREE.Shape(), e = r * 0.3; sh.moveTo(-k + e, -k); sh.lineTo(k - e, -k); sh.quadraticCurveTo(k, -k, k, -k + e); sh.lineTo(k, k - e); sh.quadraticCurveTo(k, k, k - e, k); sh.lineTo(-k + e, k); sh.quadraticCurveTo(-k, k, -k, k - e); sh.lineTo(-k, -k + e); sh.quadraticCurveTo(-k, -k, -k + e, -k); for (let i = 0; i < n; i++) c.add(move(plate(sh, t, t * 0.25, c.low ? 2 : 4), 0, 0, -h + p * (i + 0.5)), m); c.add(lathe([[0, -h], [r * core, -h], [r * core, h], [0, h]], S), getMaterial('steelDark')); }
    else { const P = [[0, -h], [r * core, -h]]; for (let i = 0; i < n; i++) { const z = -h + p * (i + 0.5); P.push([r * core, z - t / 2], [r, z - t / 2], [r, z + t / 2], [r * core, z + t / 2]); } P.push([r * core, h], [0, h]); c.add(lathe(P, S), m); }
    if (head) { c.add(lathe([[r * core, h - 0.02], [r * 0.86, h - 0.02, 0.03], [r * 0.86, h + r * 0.22, 0.05], [r * 0.45, h + r * 0.36, 0.08], [0, h + r * 0.38]], S, 3), getMaterial('aluPolished')); for (let i = 0; i < 4; i++) c.add(new THREE.CylinderGeometry(r * 0.09, r * 0.09, r * 0.2, 6).rotateX(Math.PI / 2).translate(r * 0.62, 0, h + r * 0.34).rotateZ((i / 4) * TAU + 0.785), getMaterial('brass')); }
  },
  /** Domo de caldeira: saia que abraça o tubo, corpo e calota. Base em z=0 (skirt = quanto desce para casar com a curva). */
  dome({ r = 0.9, h = 1.5, skirt = 0.3 }, c) { const S = c.low ? 18 : 36; c.add(lathe([[r * 1.18, -skirt], [r * 1.22, -skirt * 0.2, 0.05], [r * 1.02, r * 0.16, r * 0.12], [r, h * 0.42, 0.1], ...Array.from({ length: 8 }, (_, i) => { const a = (i / 7) * Math.PI / 2; return [Math.cos(a) * r, h - r * 0.8 + Math.sin(a) * r * 0.8]; })], S, 4), c.mat('brass')); c.add(new THREE.TorusGeometry(r * 1.01, r * 0.045, 6, S).translate(0, 0, h - r * 0.8), c.mat('brass')); c.add(lathe([[r * 0.16, h - 0.03], [r * 0.16, h + r * 0.08, 0.03], [0, h + r * 0.14]], 12), getMaterial('steel')); },
  /** Sino: boca em z=0 olhando para −Z, coroa em +Z; badalo dentro. */
  bell({ r = 0.5, h = 0.9 }, c) { const S = c.low ? 16 : 32; c.add(lathe([[r * 0.84, h * 0.08], [r * 0.93, 0, 0.02], [r, 0.02, 0.03], [r * 0.92, h * 0.16, h * 0.08], [r * 0.66, h * 0.45, h * 0.2], [r * 0.56, h * 0.82, h * 0.14], [r * 0.18, h * 0.93, 0.05], [r * 0.16, h, 0.03], [0, h]], S, 5), c.mat('brass')); c.add(lathe([[r * 0.84, h * 0.08], [r * 0.6, h * 0.45, h * 0.2], [r * 0.48, h * 0.8, 0.08], [0, h * 0.84]].reverse(), S, 4), getMaterial('steelDark')); c.add(new THREE.SphereGeometry(r * 0.2, 10, 8).translate(0, 0, h * 0.12), getMaterial('steelDark')); c.add(new THREE.CylinderGeometry(r * 0.05, r * 0.05, h * 0.7, 6).rotateX(Math.PI / 2).translate(0, 0, h * 0.48), getMaterial('steelDark')); },
  knob({ r = 0.4 }, c) { const n = 12; c.add(lathe([[0, 0], [r * 0.72, 0, 0.02], [r * 0.72, r * 0.16, 0.04], [r * 0.4, r * 0.24, r * 0.08], [r * 0.36, r * 0.4, r * 0.06], ...Array.from({ length: n + 1 }, (_, i) => { const a = -1.15 + (i / n) * (Math.PI / 2 + 1.15); return [Math.cos(a) * r, r * 1.3 + Math.sin(a) * r]; })], c.low ? 16 : 30, 3), c.mat('brass')); },
  bubble({ rx = 1.2, ry = 0.9, rz = 2.2 }, c) {
    const nu = c.low ? 16 : 32, nv = c.low ? 7 : 14, pos = [], nor = [], uv = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = (i / nu) * TAU, b = (j / nv) * (Math.PI / 2), x = Math.cos(a) * Math.cos(b), y = Math.sin(b), z = Math.sin(a) * Math.cos(b), k = z > 0 ? 1 : 0.92; pos.push(x * rx, y * ry, z * rz * k); const l = Math.hypot(x / rx, y / ry, z / rz); nor.push(x / rx / l, y / ry / l, z / rz / l); uv.push(i / nu, j / nv); if (i && j) { const u = j * (nu + 1) + i; idx.push(u - 1, u, u - nu - 2, u, u - nu - 1, u - nu - 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); c.add(g, getMaterial('pet'), { cast: false, order: 6 });
    const w = Math.max(0.035, rx * 0.035), ring = Array.from({ length: nu + 1 }, (_, i) => { const a = (i / nu) * TAU, z = Math.sin(a); return new THREE.Vector3(Math.cos(a) * rx, 0, z * rz * (z > 0 ? 1 : 0.92)); }); c.add(sweep(ring, w, 6, { caps: false }), getMaterial('alu'));
    for (const t of [0.18, -0.42]) { const q = Math.sqrt(1 - t * t), kz = t > 0 ? 1 : 0.92; c.add(sweep(Array.from({ length: 19 }, (_, i) => { const a = (i / 18) * Math.PI; return new THREE.Vector3(Math.cos(a) * rx * q * 1.005, Math.sin(a) * ry * q * 1.005, t * rz * kz); }), w * 0.75, 6, { caps: false }), getMaterial('alu')); }
  },
  propeller({ len = 8, blades = 2, chord = 0.9 }, c) {
    const R = len / 2, m = c.mat('alu'), n = c.low ? 8 : 18, k = c.low ? 4 : 8;
    const blade = (from, to, thick) => { // pá torcida com perfil aerodinâmico
      const pos = [], idx = [], ring = k * 2;
      for (let i = 0; i <= n; i++) { const t = from + (to - from) * (i / n), y = R * t, tip = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.86) / 0.14), 2))), ch = chord * (0.42 + 0.58 * Math.sin(Math.min(1, t * 1.55) * Math.PI / 2)) * (1 - 0.3 * Math.max(0, t - 0.55) / 0.45) * Math.max(0.12, tip), tw = (1 - t) * 0.85 + 0.22, ca = Math.cos(tw), sa = Math.sin(tw), th = (0.13 * (1 - t * 0.65)) * thick;
        for (let j = 0; j < ring; j++) { const a = (j / ring) * TAU, x = Math.cos(a) * ch * 0.5, z = Math.sin(a) * th * (Math.sin(a) > 0 ? 1 : 0.35); pos.push(x * ca + z * sa, y, z * ca - x * sa); if (i) { const u = i * ring + j, v = i * ring + ((j + 1) % ring); idx.push(u - ring, u, v - ring, v - ring, u, v); } } }
      const e = n * ring; for (let j = 1; j < ring - 1; j++) idx.push(e, e + j + 1, e + j); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    for (let i = 0; i < blades; i++) { const a = (i / blades) * TAU; c.add(blade(0.06, 0.88, 1).rotateZ(a), m); c.add(printPlanar(blade(0.875, 1, 1.25), c.canId, 'tip', 2).rotateZ(a), canMaterial(c.canId)); }
    const q = Math.max(0.22, chord * 0.42); c.add(lathe([[0, -q * 0.5], [q, -q * 0.5, 0.04], [q, q * 0.45, 0.06], [q * 0.5, q * 0.75, 0.05], [0, q * 0.8]], c.low ? 14 : 26), c.mat('alu'));
  },
  turbine({ r = 1.2, blades = 14 }, c) {
    c.add(lathe([[r * 0.93, -r * 0.35], [r * 1.0, -r * 0.35, 0.02], [r, r * 0.1, r * 0.05], [r * 0.96, r * 0.16, r * 0.04], [r * 0.92, r * 0.08, r * 0.03], [r * 0.92, -r * 0.35]], c.S, 3), c.mat('aluPolished')); c.add(move(new THREE.CircleGeometry(r * 0.93, c.S), 0, 0, -r * 0.3), getMaterial('dark'));
    const n = c.low ? 3 : 7; for (let b = 0; b < blades; b++) { const pos = [], idx = []; for (let i = 0; i <= n; i++) { const t = i / n, q = r * (0.2 + 0.71 * t), tw = 0.5 + t * 0.55, w = r * (0.16 + 0.1 * t); for (const s of [-1, 1]) pos.push(s * w * Math.cos(tw), q, -r * 0.08 - s * w * Math.sin(tw) * 0.7); if (i) { const u = i * 2; idx.push(u - 2, u - 1, u, u - 1, u + 1, u); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); c.add(g.rotateZ((b / blades) * TAU), getMaterial('aluDouble')); }
    c.add(lathe([[r * 0.24, -r * 0.25], [r * 0.24, r * 0.0, 0.04], [r * 0.14, r * 0.2, r * 0.1], [0, r * 0.32]], c.low ? 14 : 26, 4), c.mat('chrome'));
    const sp = Array.from({ length: 20 }, (_, i) => { const t = i / 19, a = t * 7; return new THREE.Vector3(Math.cos(a) * r * 0.2 * (1 - t * 0.9), Math.sin(a) * r * 0.2 * (1 - t * 0.9), r * (0.06 + t * 0.25)); }); if (!c.low) c.add(sweep(sp, r * 0.012, 4), getMaterial('plasticWhite'));
  },
};
export const HARDWARE_TYPES = Object.keys(BUILD);

const cache = new Map();
/** part: {id,type,params,material}. Geometria fundida por material e reaproveitada entre peças iguais. */
export function buildHardware(part, { canId = 'ruby-cola', quality = 'medium' } = {}) {
  const key = JSON.stringify([part.type, part.params, part.material, canId, quality, /capWheel/.test(part.type) ? part.id.replace(/[-_]?[lr]$/i, '') : 0]);
  let list = cache.get(key);
  if (!list) {
    const fn = BUILD[part.type]; if (!fn) console.warn(`[canforge] ferragem desconhecida "${part.type}"`);
    const tmp = new THREE.Group(), low = quality === 'low';
    const ctx = { part, canId, quality, low, S: seg(quality, 0.9), mat: (def = 'alu') => (part.material === 'print' ? canMaterial(canId) : getMaterial(part.material || def)), add(geo, material, { cast = true, order = 0 } = {}) { const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = true; m.renderOrder = order; tmp.add(m); return m; } };
    (fn || BUILD.cylinder)(part.params || {}, ctx);
    list = mergeByMaterial(tmp); tmp.traverse((o) => o.geometry?.dispose());
    if (cache.size > 240) cache.delete(cache.keys().next().value);
    cache.set(key, list);
  }
  const g = meshesFrom(list); g.userData.part = part; g.userData.canId = canId; return g;
}
