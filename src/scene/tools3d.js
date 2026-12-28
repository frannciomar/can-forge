// Ferramentas de mão, frascos e miudezas em 3D. draw.X(b) desenha num Batch; makeTool(nome) devolve um Group animável.
// Convenção: a ponta ativa da ferramenta fica na origem, o cabo sobe para +Y / vem para +Z. Medidas em cm.
import * as THREE from 'three';
import { Batch, smooth, arcPts, gearPts, seg, detail, lite } from './batch.js';
import { LABEL } from './textures.js';
import { machines } from './machines3d.js';
import { PILES } from './piles.js';

const STEEL = '#c4c8cc', BRIGHT = '#e4e8ec', DARK = '#565b61', BLACK = '#1d1d20', BRASS = '#d0a24a', RED = '#b3281f', BLUE = '#1e5a8c';
const PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t;
// interpola uma tabela [[t, v…]…]
const tab = (rows) => (t) => { let i = 0; while (i < rows.length - 2 && rows[i + 1][0] < t) i++; const a = rows[i], b = rows[i + 1], k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))), e = k * k * (3 - 2 * k); return a.slice(1).map((v, j) => lerp(v, b[j + 1], e)); };
const ring = (r, n = 20) => arcPts(0, 0, r, 0, PI * 2, n).slice(1);
export const pile = (b, name, f, s = 1, few = !detail()) => lite(() => { for (const [i, [x, y, z, rx, ry, rz, k]] of (PILES[name] || []).entries()) { if (few && i % 3 === 2) continue; b.push([x, y, z], [rx, ry, rz], s); f(b, k); b.pop(); } });

/* ---------- tesoura de funileiro: cada metade tem a própria camada, então as lâminas passam rentes sem se cruzar ---------- */
const snipsHalf = (s) => (b) => {
  const m = (p) => p.map(([x, z]) => [s * x, z]), y = s * 0.135;
  const blade = [[-0.05, -4.4], [0.08, -4.46], [0.36, -3.75], [0.66, -2.5], [0.88, -1.2], ...arcPts(0, 0, 0.98, -0.35, PI * 0.93, 14), [-0.6, -0.5], [-0.12, -0.75], [-0.06, -2.6]];
  b.slab(m(blade), 0.24, 'metal', '#aeb4ba', y, null, 0.04);
  b.slab(m([[-0.045, -4.3], [0.03, -4.3], [0.22, -2.6], [0.26, -1], [-0.06, -1]]), 0.02, 'chrome', '#f2f5f7', s * 0.262, null, 0); // fio afiado
  b.loft([[-s * 0.22, y, 0.55], [-s * 0.72, s * 0.2, 1.45], [-s * 1.16, s * 0.06, 2.4], [-s * 1.32, 0, 3.1]], tab([[0, 0.8, 0.23, 4], [0.4, 0.68, 0.46, 3.4], [1, 0.58, 0.52, 3]]), 'iron', '#6b7076', { rings: 14, sides: 12, cap: 0.1 });
  // empunhadura emborrachada: guarda, ondulação dos dedos e ponta alargada
  const path = [[-s * 1.17, s * 0.03, 2.45], [-s * 1.5, 0, 3.7], [-s * 1.62, 0, 5.4], [-s * 1.45, 0, 7.2], [-s * 1.16, 0, 8.7]], sec = tab([[0, 0.98, 0.96, 2.6], [0.06, 1.12, 1.06, 2.6], [0.16, 0.84, 0.94, 2.5], [0.6, 0.94, 1.02, 2.5], [0.88, 0.92, 1, 2.5], [1, 1.04, 1.08, 2.4]]);
  b.loft(path, sec, 'dip', RED, { rings: 26, cap: [0.25, 0.5] });
  const c = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), at = [0, 0.25, 0.5, 0.75, 1].map((k) => c.getPointAt(0.3 + k * 0.46).toArray());
  b.loft(at, (t) => { const q = sec(0.3 + t * 0.46), w = detail() ? 0.035 * Math.max(0, Math.sin(t * PI * 9)) : 0; return [q[0] * 1.05 + w, q[1] * 0.8 + w, 3]; }, 'rubber', BLACK, { rings: detail() ? 40 : 10, cap: 0.35 });
};
const snipsPivot = (b) => {
  b.cyl(0.62, 0.62, 0.07, 'steel', STEEL, [0, 0.295, 0], undefined, 24).hex(0.43, 0.3, 'metal', '#9aa0a6', [0, 0.48, 0]).cyl(0.17, 0.17, 0.05, 'iron', DARK, [0, 0.63, 0]);
  b.cyl(0.58, 0.58, 0.07, 'steel', STEEL, [0, -0.295, 0], undefined, 24).hex(0.4, 0.24, 'brass', BRASS, [0, -0.45, 0], [PI, 0, 0]);
};
const snipsSpring = (b) => b.coil(0.24, 1.36, 6.5, 0.045, 'chrome', STEEL, [0, 0, 0], [0, 0, PI / 2]);

/* ---------- alicate de bico fino ---------- */
const pliersHalf = (s) => (b) => {
  b.loft([[s * 0.13, 0, 0], [s * 0.26, 0, 1.2], [s * 0.4, 0, 2.2], [s * 0.42, s * 0.21, 2.75], [s * 0.36, s * 0.21, 3.1]], tab([[0, 0.2, 0.24, 3.4], [0.35, 0.44, 0.5, 3.6], [0.7, 0.74, 0.8, 3.8], [0.86, 0.72, 0.38, 3.8], [1, 0.62, 0.37, 3.6]]), 'metal', '#8b9198', { rings: 20, sides: 16, cap: 0.3 });
  if (detail()) for (let i = 0; i < 8; i++) b.box(0.03, 0.2 + i * 0.03, 0.06, 'iron', '#2b2e32', [s * 0.022, 0, 0.35 + i * 0.17]);
  b.cyl(0.76, 0.76, 0.38, 'metal', '#8b9198', [0, s * 0.21, 3.3], undefined, 28);
  b.loft([[-s * 0.3, s * 0.21, 3.6], [-s * 0.55, s * 0.17, 4.25], [-s * 0.8, 0, 5.1]], tab([[0, 0.7, 0.36, 3.6], [0.45, 0.55, 0.42, 3], [1, 0.42, 0.5, 2.6]]), 'metal', '#8b9198', { rings: 10, sides: 12, cap: 0.1 });
  const path = [[-s * 0.74, s * 0.02, 4.75], [-s * 1.1, 0, 6], [-s * 1.24, 0, 7.8], [-s * 1.12, 0, 9.4], [-s * 0.92, 0, 10.4]], sec = tab([[0, 0.72, 0.84, 2.4], [0.07, 0.86, 0.96, 2.4], [0.18, 0.64, 0.74, 2.3], [0.6, 0.74, 0.84, 2.3], [1, 0.72, 0.8, 2.2]]);
  b.loft(path, sec, 'dip', BLUE, { rings: 24, cap: [0.25, 0.6] });
  const c = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), at = [0, 0.33, 0.66, 1].map((k) => c.getPointAt(0.34 + k * 0.4).toArray());
  b.loft(at, (t) => { const q = sec(0.34 + t * 0.4); return [q[0] * 1.06, q[1] * 0.74, 3]; }, 'rubber', '#e2a92b', { rings: 12, cap: 0.35 });
};

const wheelTeeth = (b, r, n, th, y, z = 0, mat = 'metal', col = STEEL) => b.push([0, 0, z]).slab(gearPts(r, n, 0.16), th, mat, col, y, null, 0.02).pop();

export const draw = {
  ...machines,
  snips(b) { b.push([0, 0, 0], [0, -0.01, 0]); snipsHalf(1)(b); b.pop().push([0, 0, 0], [0, 0.01, 0]); snipsHalf(-1)(b); b.pop(); snipsPivot(b); b.push([0, 0, 2.05]); snipsSpring(b); b.pop(); },
  pliers(b) { b.push([0, 0, 3.3]); for (const s of [1, -1]) b.push([0, 0, 0], [0, -s * 0.012, 0]).push([0, 0, -3.3]), pliersHalf(s)(b), b.pop().pop(); b.pop(); draw.pliersPin(b); },
  pliersPin(b) { for (const s of [1, -1]) b.lathe([[0, 0], [0.36, 0, 0.04], [0.3, 0.09, 0.05], [0, 0.11]], 'bright', BRIGHT, [0, s * 0.4, 3.3], s < 0 ? [PI, 0, 0] : undefined, 20); },
  knife(b) { // estilete de lâmina segmentada: ponta na origem, corpo sobe inclinado
    b.push([0, 0, 0], [0.75, 0, 0]);
    b.ext([[0, 0], [0.94, 0.78], [0.94, 3.6], [0, 3.6]], 0.05, 'bright', '#eef1f3', [0, 0, 0], undefined, null, 0);
    b.ext([[0.012, 0.03], [0.1, 0.1], [0.1, 2.5], [0.012, 2.5]], 0.066, 'chrome', '#ffffff', [0, 0, 0], undefined, null, 0);
    for (let i = 1; i < 4; i++) b.box(1.2, 0.03, 0.058, 'iron', '#6d7378', [0.47, 0.39 + i * 0.62, 0], [0, 0, 0.69]);
    // bainha de aço, corpo injetado, emborrachado e botão da trava
    b.ext([[-0.12, 2.35], [0.2, 2.1], [1.06, 2.1], [1.06, 4.4], [-0.12, 4.4]], 0.3, 'steel', '#b4babf', [0, 0, 0], undefined, null, 0.05);
    const path = [[0.47, 3.3, 0], [0.47, 5.4, 0], [0.47, 8, 0], [0.47, 11.6, 0]], up = [0, 0, 1];
    b.loft(path, tab([[0, 1.34, 0.62, 5], [0.08, 1.5, 0.78, 5], [0.45, 1.42, 0.86, 4.5], [0.85, 1.56, 0.84, 4.5], [1, 1.42, 0.7, 4.5]]), 'plastic', '#e8a11a', { up, rings: 22, sides: 24, cap: 0.3 });
    b.loft([[0.47, 6.1, 0], [0.47, 8, 0], [0.47, 10.4, 0]], (t) => { const w = detail() ? 0.05 * Math.max(0, Math.sin(t * PI * 13)) : 0; return [1.56 + w, 0.7 + w, 5]; }, 'rubber', BLACK, { up, rings: detail() ? 52 : 8, sides: 20, cap: 0.3 });
    b.box(0.3, 2.3, 0.06, 'iron', '#2a2c30', [0.47, 4.9, 0.4]);
    b.box(0.62, 1.05, 0.26, 'plastic', BLACK, [0.47, 5.05, 0.53], undefined, undefined, 0.09); for (let i = 0; i < 4; i++) b.box(0.52, 0.07, 0.08, 'plastic', '#3a3a3e', [0.47, 4.72 + i * 0.22, 0.67]);
    b.box(0.95, 0.34, 0.5, 'steel', STEEL, [0.47, 11.86, 0]).pop();
  },
  opener(b) { // abridor de borboleta: roda de corte na origem, engrenagem do lado de fora, cabos para +Z
    b.lathe([[0, 0.3], [0.5, 0.3], [0.78, 0.4], [0.5, 0.5], [0, 0.5]], 'bright', BRIGHT, undefined, undefined, 30, 0).cyl(0.2, 0.2, 0.85, 'metal', DARK, [0, 0.82, 0]).hex(0.3, 0.16, 'metal', STEEL, [0, 1.17, 0]);
    wheelTeeth(b, 0.52, 16, 0.34, 0.36, 1.4, 'metal', '#9aa0a6'); b.push([0, 0, 1.4]).cyl(0.2, 0.2, 1.9, 'metal', DARK, [0, 1.1, 0]).cyl(0.36, 0.36, 0.1, 'brass', BRASS, [0, 1.16, 0]).cyl(0.3, 0.26, 0.4, 'metal', STEEL, [0, 1.9, 0]);
    b.ext(smooth([[-0.3, -0.24], [0, -0.32], [0.3, -0.24], [0.85, -0.42], [1.5, -0.4], [1.86, 0], [1.5, 0.4], [0.85, 0.42], [0.3, 0.24], [0, 0.32], [-0.3, 0.24], [-0.85, 0.42], [-1.5, 0.4], [-1.86, 0], [-1.5, -0.4], [-0.85, -0.42]], 3), 0.16, 'steel', '#cdd2d6', [0, 2.3, 0], [0, 0.5, 0], [1.2, -1.2].map((x) => ring(0.2, 10).map(([p, q]) => [x + p, q]).reverse())).pop();
    // dois braços estampados em camadas
    for (const s of [1, -1]) {
      const y = s > 0 ? 0.68 : 0.9; b.slab(smooth([[-0.45, -0.35], [0.1, -0.55], [0.55, -0.2], [s * 0.35 + 0.35, 1.4], [s * 0.78 + 0.26, 2.7], [s * 0.78 + 0.26, 4], [s * 0.78 - 0.26, 4], [s * 0.78 - 0.26, 2.7], [s * 0.35 - 0.4, 1.4]], 3), 0.16, 'steel', '#b9bec3', y, null, 0.03);
      b.loft([[s * 0.78, 0.8, 2.9], [s * 0.92, 0.79, 5], [s * 0.94, 0.78, 7.4], [s * 0.86, 0.78, 9.2]], tab([[0, 0.98, 0.7, 2.8], [0.08, 1.1, 0.8, 2.8], [0.2, 0.86, 0.7, 2.7], [0.7, 0.98, 0.78, 2.7], [1, 0.92, 0.72, 2.5]]), 'dip', RED, { rings: 20, cap: [0.25, 0.6] });
    }
  },
  rollerFrame(b, L = 11) { // eixo, colares e punhos torneados
    for (const s of [-1, 1]) {
      b.push([s * L / 2, 1.7, 0], [0, 0, -s * PI / 2]);
      b.cyl(0.32, 0.32, 0.7, 'chrome', STEEL, [0, 0.3, 0]).lathe([[0, 0.06], [0.72, 0.06, 0.05], [0.72, 0.3, 0.06], [0.45, 0.4], [0, 0.4]], 'brass', BRASS);
      b.lathe([[0, 0.5], [0.52, 0.5], [0.55, 0.62], [0.55, 0.95], [0.5, 1], [0, 1]], 'brass', BRASS, undefined, undefined, 20);
      b.lathe([[0, 0.96], [0.56, 0.96, 0.05], [0.66, 1.15, 0.1], [0.5, 1.4, 0.1], [0.72, 2.1, 0.5], [0.78, 2.9, 0.5], [0.62, 3.7, 0.4], [0.7, 4.05, 0.2], [0.42, 4.4, 0.2], [0, 4.45]], 'ash', '#c98a55', undefined, undefined, 22, 4).pop();
    }
  },
  rollerDrum(b, L = 11) { // tambor de aço (gira em torno do próprio eixo)
    b.lathe([[0, -L / 2], [1.35, -L / 2, 0.03], [1.42, -L / 2 + 0.12, 0.03], [1.62, -L / 2 + 0.12, 0.05], [1.7, -L / 2 + 0.3, 0.05], [1.7, -L / 2 + 0.75], [1.665, -L / 2 + 0.78], [1.665, -L / 2 + 0.88], [1.7, -L / 2 + 0.91], [1.7, L / 2 - 0.91], [1.665, L / 2 - 0.88], [1.665, L / 2 - 0.78], [1.7, L / 2 - 0.75], [1.7, L / 2 - 0.3, 0.05], [1.62, L / 2 - 0.12, 0.05], [1.42, L / 2 - 0.12, 0.03], [1.35, L / 2, 0.03], [0, L / 2]], 'bright', '#d3d8dc', undefined, [0, 0, PI / 2], 40);
    for (let i = 0; i < 3; i++) b.tagPlate(3.2, 0.6, LABEL.plate, [0, Math.cos(i * 2.1) * 1.712, Math.sin(i * 2.1) * 1.712], [i * 2.1 - PI / 2, 0, 0]);
  },
  roller(b, L = 11) { draw.rollerFrame(b, L); b.push([0, 1.7, 0]); draw.rollerDrum(b, L); b.pop(); },
  wool(b) { // palha de aço: almofada compacta com muitos fios enrolados
    const g = new THREE.SphereGeometry(1, seg(30, 12), seg(20, 8)), p = g.attributes.position, sg = (v, e) => Math.sign(v) * Math.abs(v) ** e, R = (x, y, z) => 1 + 0.06 * Math.sin(x * 9 + z * 5) * Math.cos(z * 8 + y * 7) + 0.03 * Math.sin(x * 23 + y * 17);
    const at = (x, y, z, k = 1) => { const n = R(x, y, z) * k; return [sg(x, 0.8) * n * 1.72, 0.84 + sg(y, 0.75) * n * 0.8, sg(z, 0.8) * n * 1.36]; };
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(p.getX(i), p.getY(i), p.getZ(i), 0.97)); g.computeVertexNormals(); b.add(g, 'rubber', '#43474b');
    const N = [40, 130, 250][detail()]; for (let i = 0; i < N; i++) { const a = i * 2.4, e0 = Math.acos(1 - 2 * ((i * 0.618) % 1)), w = (i % 7 - 3) * 0.12, pts = []; for (let j = 0; j < 8; j++) { const t = a + j * 0.3 * (i % 2 ? 1 : -1), e = Math.min(2.75, Math.max(0.1, e0 + j * w + Math.sin(j * 1.3 + i) * 0.12)); pts.push(new THREE.Vector3(...at(Math.sin(e) * Math.cos(t), Math.cos(e), Math.sin(e) * Math.sin(t), 1 + 0.015 * Math.sin(i * 3 + j * 2)))); } b.tube(pts.map((v) => v.toArray()), 0.027, i % 3 ? 'metal' : 'chrome', ['#a9afb4', '#c9ced2', '#8f959a'][i % 3], undefined, undefined, detail() ? 10 : 8, 3); }
  },
  hammer(b) { // martelo de bola: face que bate na origem; cabo para +Z
    b.lathe([[0, 0], [0.88, 0, 0.05], [0.96, 0.09, 0.05], [0.96, 0.6, 0.08], [0.66, 0.92, 0.2], [0.66, 1.12, 0.15], [0.94, 1.42, 0.2], [0.94, 2.6, 0.2], [0.6, 2.92, 0.2], [0.56, 3.02, 0.1], ...arcPts(0, 3.6, 0.82, -0.72, PI / 2, 10)], 'metal', '#a9aeb4', undefined, undefined, 34, 3);
    b.cyl(0.9, 0.9, 0.05, 'chrome', '#f0f3f5', [0, 0.022, 0], undefined, 30);
    b.loft([[0, 2, -0.98], [0, 2, 0.95], [0, 2, 4], [0, 2, 8], [0, 1.96, 12]], tab([[0, 0.6, 1, 2.4], [0.16, 0.6, 1, 2.4], [0.3, 0.56, 0.8, 2.3], [0.55, 0.74, 1, 2.2], [0.8, 0.84, 1.08, 2.2], [0.93, 0.78, 1, 2.2], [1, 0.86, 1.1, 2.2]]), 'ash', '#d9a467', { rings: 28, cap: [0.05, 0.5] });
    b.box(0.09, 0.7, 0.06, 'steel', STEEL, [0, 2, -1.03]).loft([[0, 1.99, 6.6], [0, 1.98, 9], [0, 1.965, 11.4]], tab([[0, 0.8, 1.05, 2.2], [0.5, 0.87, 1.11, 2.2], [1, 0.82, 1.04, 2.2]]), 'rubber', '#8f2219', { rings: 10, cap: 0.05 });
  },
  punch(b, k = 0) { const r = 0.3 + k * 0.07; b.lathe([[0, 0], [r * 0.55, 0, 0.02], [r * 0.62, 1.1], [r, 1.7, 0.1], [r, 5.4, 0.08], [r * 0.82, 5.8, 0.05], [0, 5.8]], 'metal', '#7a8087', undefined, undefined, 18); for (let i = 0; i < (detail() ? 9 : 3); i++) b.tor(r, 0.035, 'iron', '#4b5056', [0, 2.6 + i * 0.2, 0], [PI / 2, 0, 0], 18, undefined, 5); b.cyl(r * 0.92, r * 0.8, 0.14, 'bright', BRIGHT, [0, 5.84, 0]); },
  tweezers(b) {
    for (const s of [-1, 1]) b.loft([[s * 0.05, 0, 0], [s * 0.34, 0, 2], [s * 0.42, 0, 4.4], [s * 0.2, 0, 7.2], [s * 0.07, 0, 8]], tab([[0, 0.07, 0.12, 4], [0.3, 0.1, 0.42, 4], [0.65, 0.1, 0.66, 4], [1, 0.12, 0.5, 4]]), 'bright', BRIGHT, { rings: 18, sides: 10, cap: 0.1 });
    b.box(0.3, 0.52, 0.7, 'steel', STEEL, [0, 0, 8.05]); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box(0.06, 0.5, 0.07, 'iron', '#7f858b', [s * 0.47, 0, 3.6 + i * 0.24]);
  },
  file(b) { // lima com espiga e cabo torneado
    b.loft([[0, 0, -4.2], [0, 0, 0], [0, 0, 3.6]], tab([[0, 0.72, 0.2, 7], [0.4, 1.16, 0.3, 7], [1, 1.2, 0.32, 7]]), 'iron', '#767c82', { rings: 6, cap: 0.05 }); if (detail()) for (let i = 0; i < 26; i++) b.box(1.02 - (i < 6 ? (6 - i) * 0.06 : 0), 0.345, 0.045, 'iron', '#4a4e53', [0, 0, -3.7 + i * 0.26], [0, 0.5, 0]);
    b.loft([[0, 0, 3.5], [0, 0, 4.6]], tab([[0, 0.9, 0.3, 5], [1, 0.4, 0.28, 3]]), 'iron', '#767c82', { rings: 4, cap: 0 });
    b.lathe([[0, 0], [0.46, 0, 0.04], [0.46, 0.5, 0.04], [0, 0.5]], 'brass', BRASS, [0, 0, 4.3], [PI / 2, 0, 0]).lathe([[0, 0], [0.48, 0, 0.05], [0.72, 1.1, 0.5], [0.56, 2.2, 0.5], [0.74, 3.4, 0.4], [0.5, 4.1, 0.2], [0, 4.15]], 'ash', '#c08a55', [0, 0, 4.75], [PI / 2, 0, 0], 20, 4);
  },
  ruler(b, L = 16) { b.ext([[-L / 2, -1], [L / 2, -1], [L / 2, 1], [-L / 2, 1]], 0.1, 'steel', '#d5d8da', [0, 0.06, 0], [PI / 2, 0, 0], [ring(0.28, 12).map(([x, y]) => [L / 2 - 0.7 + x, y]).reverse()]); for (let i = 1; i < L * 2; i++) b.box(0.05, 0.02, i % 2 ? 0.35 : i % 10 ? 0.6 : 0.95, 'paint', BLACK, [-L / 2 + i / 2, 0.115, 1 - (i % 2 ? 0.175 : i % 10 ? 0.3 : 0.475)]); },
  glue(b) { // bico na origem apontando para baixo
    b.lathe([[0, 0], [0.07, 0], [0.11, 0.5], [0.3, 1.5], [0.36, 1.72], [0, 1.72]], 'plastic', '#f3f1ea', undefined, undefined, 18);
    b.push([0, 2.02, 0]).ext(gearPts(0.8, 28, 0.06), 0.72, 'plastic', RED, undefined, [PI / 2, 0, 0], null, 0.05, 0.3).pop().cyl(0.46, 0.4, 0.2, 'plastic', RED, [0, 1.62, 0]);
    b.lathe([[0, 2.38], [0.62, 2.38, 0.04], [0.62, 2.6, 0.05], [1.18, 3.1, 0.25], [1.2, 6.9, 0.18], [0.95, 6.98, 0.08], [0.85, 6.86, 0.05], [0, 6.86]], 'plastic', '#f1ecdc', undefined, undefined, 30, 3).wrap(1.212, 2.7, LABEL.glue, [0, 5.05, 0], PI * 1.96, [PI, 0, 0]);
  },
  spray(b) { // aerossol de verniz: bico na origem, jato para −Z
    b.push([0, 0, 0.62]).lathe([[0, -0.3], [0.42, -0.3, 0.04], [0.44, 0.08, 0.08], [0.34, 0.32, 0.08], [0, 0.28]], 'plastic', '#f4f0e6', undefined, undefined, 22).box(0.22, 0.2, 0.26, 'plastic', '#f4f0e6', [0, 0, -0.44]).cyl(0.055, 0.055, 0.06, 'iron', '#201c18', [0, 0, -0.58], [PI / 2, 0, 0], 10);
    b.cyl(0.13, 0.13, 0.4, 'plastic', '#dcd6c6', [0, -0.42, 0]);
    b.lathe([[0, -9.35], [1.2, -9.35], [1.45, -9.5, 0.04], [1.66, -9.44, 0.06], [1.68, -9.24, 0.06], [1.6, -9.16, 0.03], [1.6, -1.72, 0.03], [1.69, -1.64, 0.05], [1.69, -1.5, 0.05], [1.56, -1.42, 0.05], [1.3, -0.98, 0.25], [0.78, -0.72, 0.12], [0.8, -0.56, 0.06], [0.68, -0.5, 0.04], [0.5, -0.66, 0.05], [0, -0.66]], 'metal', '#c9cdd1', undefined, undefined, 40, 3);
    b.wrap(1.612, 7.3, LABEL.varnish, [0, -5.42, 0], PI * 1.98).pop();
  },
  dowel(b, r = 1, L = 10) { b.lathe([[0, -L / 2], [r, -L / 2, 0.08], [r, L / 2, 0.08], [0, L / 2]], 'ash', '#dcb07a', undefined, undefined, 30); for (const s of [-1, 1]) b.lathe([[r, -0.2], [r * 1.03, -0.2, 0.03], [r * 1.03, 0.2, 0.03], [r, 0.2]], 'brass', BRASS, [0, s * (L / 2 - 0.45), 0], undefined, 30); },
  /* ---------- miudezas ---------- */
  tab(b) { // lacre com olhal, ponta e rebite
    const o = smooth([[0, -1.05], [0.5, -0.95], [0.66, -0.5], [0.58, 0.1], [0.46, 0.75], [0.26, 1.02], [0, 1.08], [-0.26, 1.02], [-0.46, 0.75], [-0.58, 0.1], [-0.66, -0.5], [-0.5, -0.95]], 2), h = smooth([[0, -0.8], [0.32, -0.7], [0.42, -0.4], [0.3, -0.12], [-0.3, -0.12], [-0.42, -0.4], [-0.32, -0.7]], 2).reverse();
    b.ext(o, 0.17, 'metal', STEEL, undefined, [PI / 2, 0, 0], [h], 0.06).cyl(0.17, 0.17, 0.24, 'metal', BRIGHT, [0, 0, 0.42], undefined, 10);
  },
  cap(b, c) { // tampinha com 21 ondas
    const n = detail() ? 84 : 42, P = detail() ? [[0, 0.3], [0.95, 0.3], [1.14, 0.24], [1.24, 0.06], [1.34, -0.2], [1.46, -0.36], [1.42, -0.36], [1.28, -0.16], [1.18, 0.05], [1.08, 0.18], [0, 0.2]] : [[0, 0.3], [1.0, 0.3], [1.22, 0.1], [1.46, -0.36], [1.28, -0.16], [1.08, 0.18], [0, 0.2]], g = new THREE.LatheGeometry(P.map((p) => new THREE.Vector2(...p)), n), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.max(0, Math.min(1, (0.2 - y) / 0.5)), q = 1 + 0.045 * k * Math.cos(Math.atan2(z, x) * 21); p.setX(i, x * q); p.setZ(i, z * q); } g.computeVertexNormals(); b.add(g, 'paint', c);
    b.cyl(1.02, 1.02, 0.04, 'rubber', '#e9e3d2', [0, 0.17, 0], undefined, 16);
  },
  screw(b) { b.hex(0.42, 0.28, 'metal', '#b5bac0', [0, 0.82, 0]); b.cyl(0.17, 0.15, 1.6, 'metal', '#8d9399', [0, -0.12, 0], undefined, 10); for (let i = 0; i < (detail() ? 6 : 0); i++) b.tor(0.165, 0.035, 'metal', '#a5abb1', [0, -0.8 + i * 0.17, 0], [PI / 2 + 0.09, 0, 0], 10, undefined, 4); },
  ring(b) { b.tor(0.8, 0.2, 'rubber', '#242427', [0, 0, 0], [PI / 2, 0, 0], 20, undefined, 8); },
  spring(b) { b.coil(0.48, 2, 6.5, 0.075, 'chrome', STEEL); },
  gear(b, r = 1.2, n = 14) { b.ext(gearPts(r, n, 0.2), 0.28, 'brass', BRASS, undefined, [PI / 2, 0, 0], [ring(0.2, 10).reverse(), ...(detail() ? [0, 1, 2, 3, 4].map((i) => ring(0.17, 8).map(([x, y]) => [x + Math.cos(i * 1.257) * 0.58, y + Math.sin(i * 1.257) * 0.58]).reverse()) : [])], 0.03, 0.4).cyl(0.34, 0.34, 0.44, 'brass', BRASS, undefined, undefined, 14, true); },
  curl(b, k = 0) { // apara de lata: tira enrolada, estampa por fora e alumínio por dentro
    const c = ['#c8202a', '#2468b8', '#d8dcdf', '#dca52a', '#2f9350', '#e06a1c'][k % 6], R = 0.75 + (k % 3) * 0.12, a = 2.6 + (k % 4) * 0.5, n = seg(12, 6), w = 0.8; const face = (r, flip) => { const pos = [], idx = []; for (let i = 0; i <= n; i++) { const t = i / n * a - a / 2, q = r + i / n * 0.14; for (const s of [-1, 1]) pos.push(Math.sin(t) * q, Math.cos(t) * q - R * 0.55, s * w / 2 + Math.sin(i * 1.7 + k) * 0.05); if (i) { const v = i * 2; flip ? idx.push(v - 2, v - 1, v, v - 1, v + 1, v) : idx.push(v - 2, v, v - 1, v - 1, v, v + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    b.add(face(R, true), 'metal', c).add(face(R - 0.02, false), 'metal', '#d5d9dc');
  },
};

export function makeTool(name, materials, ...args) {
  const g = new THREE.Group(), part = (f, parent = g) => { const b = new Batch(materials), o = new THREE.Group(); f(b); b.build(o); parent.add(o); return o; };
  g.name = `tool:${name}`;
  if (name === 'snips') {
    const inner = new THREE.Group(); inner.position.z = 3.6; g.add(inner); // o corte acontece perto da ponta
    const l = part(draw.snipsL, inner), r = part(draw.snipsR, inner), sp = part(snipsSpring, inner); part(snipsPivot, inner); sp.position.z = 2.05;
    g.userData.open = (t) => { l.rotation.y = -0.01 - t * 0.32; r.rotation.y = 0.01 + t * 0.32; sp.scale.x = 0.96 + t * 0.92; };
    g.userData.open(0);
  } else if (name === 'pliers') {
    const inner = new THREE.Group(); inner.position.z = 3.3; g.add(inner); const h = [1, -1].map((s) => { const o = part((b) => { b.push([0, 0, -3.3]); pliersHalf(s)(b); b.pop(); }, inner); return o; }); part(draw.pliersPin);
    g.userData.open = (t) => { h[0].rotation.y = -0.012 - t * 0.2; h[1].rotation.y = 0.012 + t * 0.2; };
    g.userData.open(0);
  } else if (name === 'roller') {
    part((b) => draw.rollerFrame(b, ...args)); const d = part((b) => draw.rollerDrum(b, ...args)); d.position.y = 1.7;
    g.userData.roll = (cm) => { d.rotation.x += cm / 1.7; };
  } else { const b = new Batch(materials); draw[name](b, ...args); b.build(g); }
  return g;
}
draw.snipsL = snipsHalf(1); draw.snipsR = snipsHalf(-1);
