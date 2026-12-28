// Máquinas de bancada, recipientes e móveis da oficina. Base em y=0, frente para +Z.
import * as THREE from 'three';
import { arcPts, gearPts, smooth, seg, detail } from './batch.js';
import { LABEL } from './textures.js';

const STEEL = '#c4c8cc', BRIGHT = '#e4e8ec', DARK = '#565b61', BLACK = '#1d1d20', BRASS = '#d0a24a', RED = '#a92a20', BLUE = '#265f8f', GREEN = '#2f6b45';
const PI = Math.PI, X90 = [0, 0, PI / 2], Z90 = [PI / 2, 0, 0], Y90 = [0, PI / 2, 0];
const hole = (x, y, r, n = 18) => arcPts(x, y, r, 0, PI * 2, n).slice(1).reverse();
const bolt = (b, p, rot, r = 0.32, col = '#8d9399') => b.push(p, rot).cyl(r * 1.35, r * 1.35, 0.08, 'steel', STEEL, [0, 0.04, 0], undefined, 16).hex(r, r * 0.7, 'metal', col, [0, 0.08 + r * 0.35, 0]).pop();
const round = (w, h, r, cx = 0, cy = 0) => [...arcPts(cx + w / 2 - r, cy - h / 2 + r, r, -PI / 2, 0, 6), ...arcPts(cx + w / 2 - r, cy + h / 2 - r, r, 0, PI / 2, 6), ...arcPts(cx - w / 2 + r, cy + h / 2 - r, r, PI / 2, PI, 6), ...arcPts(cx - w / 2 + r, cy - h / 2 + r, r, PI, PI * 1.5, 6)];

export const machines = {
  brake(b) { // dobradeira: mesa fundida, avental com dobradiça, prensa-chapa de dedos e alavancas
    b.box(15.6, 0.5, 6, 'cast', GREEN, [0, 0.25, 0], undefined, undefined, 0.16).box(15, 1.5, 3.4, 'cast', GREEN, [0, 1.2, -0.7], undefined, undefined, 0.14);
    b.box(14.8, 0.16, 3.2, 'steel', '#b9bec3', [0, 2.03, -0.6]).box(14.8, 1.5, 0.4, 'steel', '#a9aeb4', [0, 1.28, 1.25]); // mesa e avental
    for (let i = 0; i < 5; i++) b.cyl(0.21, 0.21, 2.5, 'metal', i % 2 ? '#8d9399' : '#aeb4ba', [-5.8 + i * 2.9, 2.0, 1.32], X90, 12);
    b.box(14.6, 0.55, 1.1, 'cast', '#24573a', [0, 3.1, -1.1], undefined, undefined, 0.1); // viga do prensa-chapa
    for (let i = 0; i < 6; i++) b.push([-5.9 + i * 2.36, 0, 0]).ext([[-0.2, 0], [0.12, 0.1], [0.6, 0.95], [-0.7, 0.95], [-0.7, 0.55]], 2.2, 'metal', BRIGHT, [0, 2.13, -0.55], [0, -PI / 2, 0]).pop();
    for (let i = 0; i < 3; i++) bolt(b, [-4.7 + i * 4.7, 3.37, -1.1], undefined, 0.26);
    for (const s of [-1, 1]) {
      b.ext([[-2.3, 0], [1.4, 0], [1.75, 0.5], [1.75, 2.2], [1.2, 2.7], [0.2, 3.7], [-1.9, 3.7], [-2.3, 3.2]], 0.62, 'cast', GREEN, [s * 7.72, 0.42, 0], [0, -PI / 2, 0], [hole(-0.9, 1.6, 0.55)], 0.1);
      b.push([s * 8.05, 2.05, 0.98], [0, 0, -s * PI / 2]).cyl(0.62, 0.62, 0.26, 'steel', STEEL, [0, 0.13, 0]).cyl(0.4, 0.4, 0.3, 'brass', BRASS, [0, 0.38, 0]).pop();
      b.loft([[s * 8.34, 2.05, 0.98], [s * 8.4, 3.6, 2.0], [s * 8.4, 6.6, 3.6]], () => [0.42, 0.42, 2], 'chrome', STEEL, { up: [1, 0, 0], rings: 10, sides: 14, cap: 0.3 }).sph(0.72, 'plastic', BLACK, [s * 8.4, 7.0, 3.8]).cyl(0.36, 0.42, 0.3, 'brass', BRASS, [s * 8.4, 6.42, 3.5], [0.49, 0, 0]);
    }
    b.tagPlate(4.2, 0.8, LABEL.plate, [0, 1.3, 1.458]); for (const [x, z] of [[-6.8, 2.5], [6.8, 2.5]]) bolt(b, [x, 0.5, z], undefined, 0.24);
  },
  vise(b) { // morsa: base giratória, corpo fundido, bigorna, guia, fuso e tirante
    b.lathe([[0, 0], [2.9, 0, 0.08], [2.9, 0.55, 0.15], [2.2, 0.75, 0.1], [2.1, 1.25, 0.15], [0, 1.25]], 'cast', BLUE, undefined, undefined, 34).cyl(1.95, 1.95, 0.24, 'steel', '#8f959b', [0, 1.33, 0], undefined, 34);
    for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + 0.5; bolt(b, [Math.sin(a) * 2.5, 0.6, Math.cos(a) * 2.5], undefined, 0.22); }
    b.ext([[-2.6, 0], [1.1, 0], [1.3, 0.5], [1.3, 2.3], [0.5, 2.9], [0.5, 4.4], [-1, 4.4], [-1.15, 3.7], [-2.9, 3.7], [-3.2, 3.2], [-2.4, 1.6]], 2.7, 'cast', BLUE, [0, 1.46, -0.4], [0, -PI / 2, 0], null, 0.16);
    b.box(4.9, 1.7, 1.45, 'cast', BLUE, [0, 5.05, -0.65], undefined, undefined, 0.16).box(2.4, 0.2, 1.7, 'steel', '#a9aeb4', [0, 5.24, -2.4], undefined, undefined, 0.05); // mordente fixo, bigorna
    b.box(1.9, 1.5, 5, 'steel', '#8f959b', [0, 3.0, 3.3]).box(2.6, 2, 1.3, 'cast', BLUE, [0, 3.9, 3.4], undefined, undefined, 0.16).box(4.9, 1.7, 1.45, 'cast', BLUE, [0, 5.05, 3.15], undefined, undefined, 0.16); // móvel
    b.box(4.7, 1.3, 0.28, 'metal', BRIGHT, [0, 5.2, 0.22]).box(4.7, 1.3, 0.28, 'metal', BRIGHT, [0, 5.2, 2.28]); if (detail()) for (let i = 0; i < 12; i++) for (const z of [0.375, 2.125]) b.box(0.07, 1.14, 0.03, 'iron', '#5b6066', [-2.06 + i * 0.375, 5.2, z]);
    for (const s of [-1, 1]) for (const [z, r] of [[0.37, 0], [2.13, PI]]) b.cyl(0.2, 0.2, 0.04, 'iron', '#33363a', [s * 1.6, 5.2, z], Z90, 12);
    b.cyl(0.42, 0.42, 1.4, 'metal', STEEL, [0, 3.0, 6.4], Z90).cyl(0.72, 0.72, 0.9, 'metal', '#9aa0a6', [0, 3.0, 7.2], Z90, 22);
    b.push([0, 3.0, 7.2], [0, 0, 0.75]).cyl(0.2, 0.2, 5.4, 'chrome', STEEL, undefined, undefined, 14).sph(0.36, 'metal', STEEL, [0, 2.7, 0]).sph(0.36, 'metal', STEEL, [0, -2.7, 0]).pop();
  },
  press(b) { // calandra de três rolos: montantes fundidos, engrenagens, fusos de regulagem e manivela
    b.box(14.4, 0.7, 5.4, 'cast', RED, [0, 0.35, 0], undefined, undefined, 0.16); for (const x of [-6.2, 6.2]) for (const z of [-2.1, 2.1]) bolt(b, [x, 0.7, z], undefined, 0.24);
    const side = [[-2.1, 0], [2.1, 0], [2.1, 0.7], [1.65, 1.6], [1.65, 5.2], [1.1, 6.2], [-1.1, 6.2], [-1.65, 5.2], [-1.65, 1.6], [-2.1, 0.7]];
    for (const s of [-1, 1]) {
      b.ext(side, 0.8, 'cast', RED, [s * 5.75, 0.68, 0], [0, -PI / 2, 0], [round(0.9, 1.7, 0.4, 0, 1.2).reverse()], 0.12);
      for (const [y, z, r] of [[2.75, 0.62, 0.62], [5.12, 0.62, 0.62], [3.9, -1.0, 0.5]]) b.cyl(r, r, 0.12, 'brass', BRASS, [s * 6.2, y, z], X90, 22).cyl(r * 0.55, r * 0.55, 0.2, 'metal', STEEL, [s * 6.26, y, z], X90, 16);
      b.push([s * 5.75, 6.88, 0.55]).cyl(0.17, 0.17, 1.3, 'metal', STEEL, [0, 0.6, 0], undefined, 12).cyl(0.5, 0.5, 0.2, 'steel', STEEL, [0, 0.1, 0]).slab(gearPts(0.62, 14, 0.12, 0.8), 0.36, 'brass', BRASS, 1.2).pop();
    }
    const drum = (y, z, r, c) => b.lathe([[0, -5.3], [r * 0.7, -5.3, 0.05], [r * 0.7, -5.05], [r, -5.05, 0.06], [r, 5.05, 0.06], [r * 0.7, 5.05], [r * 0.7, 5.3, 0.05], [0, 5.3]], 'bright', c, [0, y, z], X90, 32); drum(2.75, 0.62, 1.08, '#cfd4d8'); drum(5.12, 0.62, 1.08, '#dfe3e6'); drum(3.9, -1.0, 0.85, '#cfd4d8');
    for (const [y, r, n] of [[2.75, 1.32, 20], [5.12, 1.2, 18]]) b.push([6.62, y, 0.62], [0, PI / 2, 0]).ext(gearPts(r, n, 0.13), 0.44, 'metal', '#878d93', undefined, undefined, null, 0.03, 0.4).pop();
    // manivela
    b.cyl(0.3, 0.3, 1.1, 'metal', STEEL, [7.35, 5.12, 0.62], X90).push([7.75, 5.12, 0.62], [0.5, 0, 0]).ext([...arcPts(0, 0, 0.55, PI, PI * 2, 8), ...arcPts(0, 3.6, 0.42, 0, PI, 8)], 0.34, 'cast', '#33363a', undefined, Y90, null, 0.06);
    b.push([0.17, 3.6, 0], [0, 0, -PI / 2]).cyl(0.15, 0.15, 0.5, 'metal', STEEL, [0, 0.2, 0], undefined, 12).lathe([[0, 0.35], [0.36, 0.35, 0.05], [0.5, 1.2, 0.4], [0.42, 2.1, 0.3], [0.3, 2.4, 0.15], [0, 2.42]], 'ash', '#c08a55', undefined, undefined, 18, 4).pop().pop();
    b.tagPlate(3.1, 0.56, LABEL.plate, [0, 0.36, 2.712], undefined);
  },
  lamp(b) { // luminária pendente esmaltada, boca para baixo em y=0
    b.lathe([[3.9, 0, 0.05], [4.02, 0.1, 0.05], [3.86, 0.42], [2.6, 2.1, 0.6], [1.2, 2.9, 0.3], [0.95, 3.2, 0.1], [0.9, 4.2, 0.12], [0.5, 4.5, 0.1], [0, 4.5]], 'paint', GREEN, undefined, undefined, 36, 4).lathe([[0, 3.5], [0.8, 2.8], [2.4, 2.0, 0.5], [3.72, 0.4], [3.9, 0]], 'paint', '#fff6df', undefined, undefined, 36, 3);
    b.cyl(0.55, 0.6, 0.8, 'brass', BRASS, [0, 2.6, 0]).sph(1.15, 'glow', '#ffe3ad', [0, 1.3, 0]).cyl(0.35, 0.35, 0.5, 'brass', BRASS, [0, 4.7, 0]).cyl(0.09, 0.09, 40, 'rubber', BLACK, [0, 24.9, 0], undefined, 6);
  },
  jar(b, h = 6, r = 2.6, label, lid) { // pote de vidro com parede, ombro, boca rosqueada e etiqueta
    b.lathe([[0, 0.02], [r * 0.86, 0.02, 0.1], [r, 0.35, 0.3], [r, h - 1.3, 0.4], [r * 0.84, h - 0.75, 0.2], [r * 0.84, h - 0.12, 0.05], [r * 0.87, h, 0.05], [r * 0.79, h, 0.04], [r * 0.77, h - 0.7, 0.2], [r * 0.965, h - 1.4, 0.3], [r * 0.965, 0.5, 0.2], [r * 0.86, 0.2, 0.1], [0, 0.2]], 'glass', '#d9f0ec', undefined, undefined, 34, 3);
    for (let i = 0; i < 2; i++) b.tor(r * 0.85, 0.055, 'glass', '#eafaf6', [0, h - 0.3 - i * 0.26, 0], [PI / 2 + 0.02, 0, 0], 30, undefined, 5);
    if (label) b.wrap(r + 0.012, r * 0.85, label, [0, h * 0.4, 0], 1.7);
    if (lid) b.lathe([[r * 0.9, h - 0.62], [r * 0.94, h - 0.62, 0.05], [r * 0.94, h + 0.12, 0.12], [r * 0.78, h + 0.18, 0.04], [r * 0.74, h + 0.12, 0.04], [0, h + 0.12]], 'metal', lid, undefined, undefined, 34);
  },
  bottle(b) { // garrafa PET: base de cinco pés, frisos, rótulo, ombro e anel do gargalo
    const g = new THREE.LatheGeometry([[0, 0.55], [0.9, 0.32], [1.75, 0.02], [2.3, 0.12], [2.62, 0.7], [2.7, 1.5], [2.7, 2.1], [2.52, 2.35], [2.7, 2.6], [2.7, 3.1], [2.52, 3.35], [2.7, 3.6], [2.7, 3.8], [2.62, 3.95], [2.62, 7.3], [2.7, 7.45], [2.7, 7.9], [2.52, 8.15], [2.7, 8.4], [2.68, 9.2], [2.45, 10.3], [1.9, 11.7], [1.3, 12.9], [1.02, 13.5], [1.0, 14.1], [1.3, 14.15], [1.3, 14.32], [1.0, 14.38], [0.98, 15.2]].map((p) => new THREE.Vector2(...p)), seg(40, 20)), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 1.2) continue; const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x), k = Math.max(0, 1 - y / 1.2) * Math.min(1, r / 1.5); p.setY(i, y + k * 0.42 * (0.5 - 0.5 * Math.cos(a * 5))); } g.computeVertexNormals(); b.add(g, 'glass', '#cfeeff');
    b.wrap(2.635, 3.2, LABEL.pet, [0, 5.62, 0], PI * 1.99); b.push([0, 14.95, 0]).ext(gearPts(1.2, 40, 0.05), 1.02, 'plastic', '#2a6fc1', undefined, Z90, null, 0.07, 0.3).cyl(1.19, 1.19, 0.16, 'plastic', '#2a6fc1', [0, -0.65, 0]).pop();
  },
  meshRoll(b) { // rolo de tela metálica: espiral de verdade, com a ponta aberta na bancada
    const L = 9, prof = [], N = detail() ? 110 : 54; for (let i = 0; i <= N; i++) { const t = i / N, a = -PI / 2 - (1 - t) * PI * 2 * 3.6, r = 0.8 + t * 0.92; prof.push([Math.cos(a) * -r, 1.74 + Math.sin(a) * r]); } prof.push([0.5, 0.04], [1.4, 0.035], [2.2, 0.03], [2.8, 0.08]);
    const pos = [], uv = [], idx = []; let s = 0; prof.forEach((p, i) => { if (i) s += Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]); for (const x of [-1, 1]) { pos.push(x * L / 2, p[1], p[0]); uv.push(x * L / 2 / 0.62, s / 0.62); } if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); b.add(g, 'mesh', '#ffffff');
    for (const x of [-2.6, 2.6]) b.tor(1.8, 0.05, 'brass', '#b9763a', [x, 1.87, 0], Y90, 26, undefined, 5); // arame de amarração
  },
  bin(b) { // balde galvanizado com frisos, orelhas e alça tombada
    b.lathe([[0, 0.02], [3.55, 0.02, 0.05], [3.6, 0.3], [3.88, 2.2], [3.98, 2.3], [3.93, 2.42], [4.25, 4.9], [4.36, 5.0], [4.31, 5.12], [4.55, 7.05], [4.74, 7.1, 0.06], [4.74, 7.3, 0.08], [4.5, 7.32, 0.06], [4.42, 7.1], [3.5, 0.42, 0.1], [0, 0.42]], 'zinc', '#cfd5d9', undefined, undefined, 44, 2);
    for (const s of [-1, 1]) b.ext(smooth([[-0.55, -0.5], [0.55, -0.5], [0.5, 0.2], [0, 0.62], [-0.5, 0.2]], 3), 0.16, 'zinc', '#c0c5c9', [s * 4.62, 6.2, 0], [0, PI / 2, 0], [hole(0, 0.1, 0.18, 10)]).cyl(0.12, 0.12, 0.5, 'steel', STEEL, [s * 4.8, 6.3, 0], X90, 10);
    const h = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * PI; h.push([Math.cos(a) * 5.0, 6.3 + Math.sin(a) * 0.5, Math.sin(a) * 5.1]); } b.tube(h, 0.11, 'steel', STEEL, undefined, undefined, seg(36, 14), 7);
  },
  rods(b) { // balde esmaltado com varetas, tubos e perfis
    b.lathe([[0, 0], [3.2, 0, 0.08], [3.9, 9.4], [4.15, 9.5, 0.08], [4.15, 9.75, 0.1], [3.8, 9.75, 0.06], [3.05, 0.5, 0.15], [0, 0.5]], 'cast', '#5e7480', undefined, undefined, 36);
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + 0.2, R = 2.15, l = 17 + (i % 4) * 3, t = 0.075, c = ['#b9835a', '#cfd4d8', '#caa04c'][i % 3]; b.push([Math.sin(a) * R, 0.75, Math.cos(a) * R], [Math.cos(a) * t, 0, -Math.sin(a) * t]); if (i % 2) b.cyl(0.36, 0.36, l, 'metal', c, [0, l / 2, 0], undefined, 16).cyl(0.26, 0.26, 0.02, 'iron', '#1f1f22', [0, l + 0.005, 0], undefined, 12); else b.cyl(0.2, 0.2, l, 'metal', c, [0, l / 2, 0], undefined, 12); b.pop(); }
  },
  punches(b, draw) { // bloco de punções
    b.box(13.4, 2.2, 3.4, 'ash', '#c99a63', [0, 1.1, 0]); for (let i = 0; i < 6; i++) { const x = -5.25 + i * 2.1; b.cyl(0.62 + i * 0.05, 0.62 + i * 0.05, 0.05, 'brass', BRASS, [x, 2.21, 0], undefined, 18).push([x, 2.24, 0]); draw.punch(b, i); b.pop(); }
  },
  rack(b) { // porta-chapas: base com seis ripas e limitadores de latão
    b.box(15, 1.1, 5.6, 'ash', '#9a7a5c', [0, 0.55, 0]); for (let i = 0; i < 7; i++) b.box(14.2, 0.9, 0.2, 'ash', '#80644c', [0, 1.55, -2.62 + i * 0.92 - 0.1]);
    for (const s of [-1, 1]) b.box(0.42, 2.3, 5.9, 'ash', '#8d6f54', [s * 7.71, 1.15, 0]).cyl(0.2, 0.2, 0.06, 'brass', BRASS, [s * 7.94, 1.5, 1.8], X90, 12).cyl(0.2, 0.2, 0.06, 'brass', BRASS, [s * 7.94, 1.5, -1.8], X90, 12);
  },
  easel(b) { // cavalete do molde: prancheta inclinada, calha, montantes, escora e prendedores
    const tilt = -0.18; b.box(13.4, 0.7, 6.6, 'ash', '#80644c', [0, 0.35, -1.8]);
    b.push([0, 0.7, -0.05], [tilt, 0, 0]).box(13, 16.9, 0.34, 'ash', '#a5876a', [0, 8.6, -0.2]).box(13.4, 0.4, 1.2, 'ash', '#80644c', [0, 0.3, 0.3]).box(13.4, 0.5, 0.22, 'ash', '#80644c', [0, 0.62, 0.86]);
    for (const s of [-1, 1]) {
      b.box(0.8, 17.4, 0.5, 'ash', '#80644c', [s * 5, 8.7, -0.64]);
      b.push([s * 3.9, 16.7, 0.02]).box(1.6, 0.62, 0.3, 'metal', '#2d2f33', [0, 0, 0.06], undefined, undefined, 0.08).tor(0.42, 0.06, 'chrome', STEEL, [0, 0.62, 0.02], undefined, 18, undefined, 6).pop(); // prendedor
    }
    b.box(11, 0.7, 0.4, 'ash', '#80644c', [0, 15.2, -1.12]).pop();
    b.push([0, 0.7, -4.8], [0.165, 0, 0]).box(0.9, 11.4, 0.5, 'ash', '#80644c', [0, 5.7, -0.35]).pop();
  },
  shelf(b, y, w, d, z, wall) { // prateleira com frente boleada, mãos-francesas em L e parafusos
    b.box(w, 1.2, d, 'wood', '#f2dfca', [0, y - 0.62, z], undefined, [w / 60, 0.12]).box(w, 0.5, 0.18, 'wood', '#b59a80', [0, y - 1.0, z + d / 2 + 0.06], undefined, [w / 60, 0.02]);
    for (const s of [-1, 1]) { const x = s * w * 0.4, D = d * 0.86, H = 5.4; b.push([x, y - 1.24, wall]).ext([[0, 0], [D, 0], [D, -0.34], [0.95, -0.62], [0.5, -1.4], [0.34, -H], [0, -H]], 0.6, 'cast', '#33373c', [0, 0, 0], [0, -PI / 2, 0], null, 0.06); for (const q of [-1.9, -4.6]) b.cyl(0.24, 0.24, 0.12, 'brass', BRASS, [s * 0, q, 0.44], Z90, 12); b.pop(); }
  },
  books(b) { ['#7e3b32', '#2f5468', '#c5a45a', '#4b6b4d'].forEach((c, i) => { const w = 8.5 - i * 0.6, y = i * 1.42; b.push([0, y, 0], [0, 0.25 + i * 0.12, 0]).box(w, 0.14, 6, 'paint', c, [0, 0.075, 0]).box(w, 0.14, 6, 'paint', c, [0, 1.335, 0]).box(0.16, 1.4, 6, 'paint', c, [-w / 2 + 0.08, 0.705, 0]).box(w - 0.4, 1.1, 5.7, 'plastic', '#e8dfc8', [0.05, 0.705, 0]); for (const z of [-1.9, 1.9]) b.box(0.03, 1.2, 0.12, 'brass', BRASS, [-w / 2 - 0.012, 0.705, z]); b.pop(); }); },
  cup(b) { // caneca esmaltada com pincéis e lápis
    b.lathe([[0, 0], [2.1, 0, 0.1], [2.3, 0.4, 0.2], [2.3, 5.9], [2.42, 6, 0.06], [2.3, 6.12, 0.06], [2.14, 5.9], [2.12, 0.5, 0.15], [0, 0.4]], 'paint', '#e4ddcb', undefined, undefined, 32).tor(2.36, 0.09, 'paint', BLUE, [0, 6.0, 0], Z90, 32, undefined, 6); b.loft([[2.2, 5, 0], [3.5, 4.9, 0], [3.7, 3.1, 0], [2.2, 1.7, 0]], () => [0.62, 0.3, 3], 'paint', '#e4ddcb', { up: [0, 0, 1], rings: 16, sides: 10, cap: 0 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2, R = 1.2, l = 9 + (i % 3) * 1.4, t = 0.09; b.push([Math.sin(a) * R, 0.55, Math.cos(a) * R], [Math.cos(a) * t, 0, -Math.sin(a) * t]).cyl(0.26, 0.26, l, 'paint', ['#e0a82e', RED, BLUE][i % 3], [0, l / 2, 0], undefined, 6); if (i % 2) b.cyl(0.02, 0.26, 0.8, 'ash', '#e8c898', [0, l + 0.4, 0], undefined, 8); else b.cyl(0.3, 0.27, 0.9, 'metal', STEEL, [0, l + 0.3, 0], undefined, 14).cyl(0.12, 0.3, 1.3, 'rubber', '#4a3322', [0, l + 1.35, 0], undefined, 12); b.pop(); }
  },
  crate(b) { // caixote de ripas com cantoneiras
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { b.box(14, 2.5, 0.5, 'wood', '#e2c9ab', [0, 1.35 + i * 2.8, s * 5.2], undefined, [0.24, 0.06, 0, i * 0.2]).box(0.5, 2.5, 9.86, 'wood', '#d6bb9c', [s * 6.74, 1.35 + i * 2.8, 0], undefined, [0.05, 0.17]); }
    b.box(12.9, 0.4, 9.86, 'wood', '#a88a70', [0, 0.35, 0], undefined, [0.24, 0.1]); for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.9, 8.6, 0.12, 'steel', '#8d9399', [x * 6.5, 4.3, z * 5.52]).box(0.12, 8.6, 0.9, 'steel', '#8d9399', [x * 7.06, 4.3, z * 5.02]);
    for (let i = 0; i < 4; i++) { const x = -4.5 + i * 3.02; b.cyl(1.4, 1.4, 6 + (i % 2) * 2.4, 'metal', ['#b9835a', '#aeb4ba', '#cdbf9f', '#7d8b96'][i], [x, 3.65 + (i % 2) * 1.2, i % 2 ? -1.6 : 1.4], undefined, 22); }
  },
};
