// Ferramentas e sucatas em 3D. draw.X(b) desenha num Batch; makeTool(nome) devolve um Group animável.
// Convenção: a ponta ativa da ferramenta fica na origem, o cabo sobe para +Y / vem para +Z.
import * as THREE from 'three';
import { Batch } from './batch.js';

const STEEL = '#c4c8cc', DARK = '#4a4f55', BRASS = '#d0a24a', RED = '#b3281f', BLACK = '#1b1b1d', WOOD = '#b98352', BLUE = '#1e5a8c', GREEN = '#2f6b45';
const PI = Math.PI;

// Metade da tesoura: lâmina para −Z, cabo para +Z, pivô na origem da peça (z=0).
const snipsHalf = (s) => (b) => {
  b.ext([[0, 0], [s * 0.95, -0.4], [s * 0.85, -2.2], [s * 0.12, -4.4], [-s * 0.04, -4.4]].map(([x, y]) => [x, y]), 0.22, 'metal', STEEL, [0, s * 0.12, 0], [PI / 2, 0, 0], null, 0.03);
  b.tube([[0, 0, 0], [-s * 0.7, 0.1, 1.4], [-s * 1.5, 0.2, 3.4], [-s * 1.35, 0.2, 6.2], [-s * 1.05, 0.2, 8.4]], 0.34, 'metal', DARK);
  b.tube([[-s * 1.15, 0.13, 2.4], [-s * 1.52, 0.2, 3.6], [-s * 1.37, 0.2, 6.2], [-s * 1.05, 0.2, 8.7]], 0.52, 'paint', RED);
};
export const draw = {
  snipsL: snipsHalf(1), snipsR: snipsHalf(-1),
  snips(b) { b.push([0, 0, 0], [0, 0.12, 0]); snipsHalf(1)(b); b.pop().push([0, 0, 0], [0, -0.12, 0]); snipsHalf(-1)(b); b.pop().cyl(0.42, 0.42, 0.6, 'metal', BRASS); },
  knife(b) { // ponta na origem, corpo sobe inclinado
    b.push([0, 0, 0], [0.75, 0, 0]);
    b.ext([[0, 0], [0.5, 0.9], [0.5, 2.6], [-0.5, 2.6], [-0.5, 0.9]], 0.06, 'metal', '#e4e8ec', [0, 0, -0.03], undefined, null, 0);
    b.box(1.05, 1, 0.5, 'metal', STEEL, [0, 2.8, 0]);
    b.box(1.25, 8, 0.7, 'paint', '#e7a417', [0, 7, 0]);
    b.box(1.28, 5, 0.3, 'rubber', BLACK, [0, 6.8, 0.25]);
    b.box(0.5, 0.9, 0.3, 'metal', DARK, [0, 5.4, 0.45]);
    b.pop();
  },
  opener(b) { // roda cortante na origem, cabo para +Z
    b.cyl(0.75, 0.75, 0.16, 'metal', '#e4e8ec', [0, 0.35, 0], [0, 0, 0]);
    b.cyl(0.95, 0.95, 0.3, 'metal', STEEL, [0, 0.75, 0], [0, 0, 0], 14);
    b.cyl(0.25, 0.25, 2, 'metal', DARK, [0, 1.1, 0]);
    b.tube([[-0.3, 0.9, 0], [-0.7, 1, 3], [-0.7, 1, 9]], 0.4, 'paint', RED);
    b.tube([[0.3, 0.9, 0], [0.7, 1, 3], [0.7, 1, 9]], 0.4, 'paint', RED);
    b.box(3, 0.3, 0.75, 'metal', STEEL, [0, 2.2, 0]);
    b.sph(0.45, 'paint', BLACK, [1.5, 2.3, 0]); b.sph(0.45, 'paint', BLACK, [-1.5, 2.3, 0]);
  },
  roller(b, L = 11) { // rolo deitado no eixo X, encostado em y=0
    b.cyl(1.7, 1.7, L, 'metal', '#dfe3e6', [0, 1.7, 0], [0, 0, PI / 2], 28);
    b.cyl(1.72, 1.72, 0.25, 'metal', DARK, [L / 2 - 0.4, 1.7, 0], [0, 0, PI / 2], 28); b.cyl(1.72, 1.72, 0.25, 'metal', DARK, [-L / 2 + 0.4, 1.7, 0], [0, 0, PI / 2], 28);
    for (const s of [-1, 1]) { b.cyl(0.35, 0.35, 1.2, 'metal', DARK, [s * (L / 2 + 0.5), 1.7, 0], [0, 0, PI / 2]); b.lathe([[0, 0], [0.55, 0.1], [0.8, 1.3], [0.65, 2.8], [0.75, 3.9], [0, 4.2]], 'paint', '#c78a52', [s * (L / 2 + 0.9), 1.7, 0], [0, 0, -s * PI / 2]); }
  },
  wool(b) { // novelo de palha: miolo áspero e muitos fios soltos
    const g = new THREE.SphereGeometry(1.45, 26, 18), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.07 * Math.sin(x * 9 + z * 5) * Math.cos(z * 8 + y * 7); p.setXYZ(i, x * n * 1.2, y * n * 0.58, z * n); }
    g.computeVertexNormals(); b.add(g, 'rubber', '#6d7276', [0, 0.85, 0]);
    for (let i = 0; i < 46; i++) { const a = i * 2.4, k = (i % 5) / 5, pts = []; for (let j = 0; j < 6; j++) { const t = a + j * 0.42, e = 0.25 + k * 0.9 + Math.sin(j * 1.7 + i) * 0.22, r = 1.5 + Math.sin(i * 3 + j) * 0.09; pts.push([Math.cos(t) * Math.sin(e) * r * 1.2, 0.85 + Math.cos(e) * r * 0.6, Math.sin(t) * Math.sin(e) * r]); } b.tube(pts, 0.032, 'metal', i % 3 ? '#a9afb4' : '#d5dadd', undefined, undefined, 9); }
  },
  hammer(b) { // face que bate na origem; cabo para +Z
    b.cyl(0.95, 0.95, 0.5, 'metal', '#e4e8ec', [0, 0.25, 0]); b.cyl(0.62, 0.8, 2.6, 'metal', STEEL, [0, 1.8, 0]); b.sph(0.85, 'metal', STEEL, [0, 3.5, 0]);
    b.tube([[0, 2, -0.6], [0, 2, 4], [0, 1.9, 11.5]], 0.42, 'paint', '#d7a066');
  },
  pliers(b) {
    for (const s of [-1, 1]) {
      b.ext([[0, 0], [s * 0.25, 0], [s * 0.75, 3], [0, 3.2]], 0.5, 'metal', DARK, [0, 0.25, 0], [-PI / 2 + PI, 0, 0]);
      b.tube([[-s * 0.1, 0, 3.4], [-s * 1, 0, 5], [-s * 1.25, 0, 8], [-s * 0.9, 0, 10.4]], 0.4, 'paint', BLUE);
    }
    b.cyl(0.6, 0.6, 0.8, 'metal', STEEL, [0, 0, 3.3]);
  },
  punch(b) { b.cyl(0.42, 0.2, 1.4, 'metal', '#e4e8ec', [0, 0.7, 0]); b.cyl(0.6, 0.6, 4.6, 'metal', DARK, [0, 3.7, 0], undefined, 8); b.cyl(0.75, 0.6, 0.5, 'metal', STEEL, [0, 6.2, 0]); },
  tweezers(b) { for (const s of [-1, 1]) b.tube([[0, 0, 0], [s * 0.45, 0, 2.5], [s * 0.4, 0, 5.5], [0, 0, 8]], 0.14, 'metal', '#dfe3e6'); },
  glue(b) { // bico na origem apontando para baixo
    b.cyl(0.34, 0.08, 1.4, 'paint', '#f3efe4', [0, 0.7, 0]); b.cyl(0.95, 0.4, 0.8, 'paint', RED, [0, 1.8, 0]);
    b.lathe([[0, 0], [1.05, 0], [1.15, 0.4], [1.15, 3.4], [0.9, 4], [0, 4]], 'paint', '#f0ead8', [0, 2.1, 0]); b.cyl(1.17, 1.17, 1.5, 'paint', '#d9a21b', [0, 4.1, 0]);
  },
  spray(b) { // bico na origem, jato para −Z
    b.box(0.4, 0.45, 0.4, 'paint', BLACK, [0, 0, 0.3]); b.cyl(0.45, 0.45, 0.6, 'paint', '#efe9d8', [0, 0.05, 0.75]); b.cyl(0.6, 1.55, 0.9, 'metal', STEEL, [0, -0.7, 0.9]);
    b.cyl(1.6, 1.6, 8, 'paint', '#efe3c4', [0, -5.1, 0.9]); b.cyl(1.62, 1.62, 3, 'paint', GREEN, [0, -4.6, 0.9]); b.cyl(1.63, 1.63, 0.35, 'metal', BRASS, [0, -2.9, 0.9]); b.cyl(1.66, 1.66, 0.3, 'metal', STEEL, [0, -9.1, 0.9]);
  },
  dowel(b, r = 1, L = 10) { b.cyl(r, r, L, 'paint', '#d9a566', [0, 0, 0], undefined, 24); b.cyl(r * 1.01, r * 1.01, 0.3, 'metal', BRASS, [0, L / 2 - 0.4, 0], undefined, 24); b.cyl(r * 1.01, r * 1.01, 0.3, 'metal', BRASS, [0, -L / 2 + 0.4, 0], undefined, 24); },
  file(b) { b.box(1.2, 0.3, 8, 'metal', DARK, [0, 0, 0]); b.lathe([[0, 0], [0.5, 0.2], [0.65, 1.6], [0.45, 3.6], [0, 4]], 'paint', WOOD, [0, 0, 4], [PI / 2, 0, 0]); },
  ruler(b, L = 16) { b.box(L, 0.12, 2, 'metal', '#d5d8da', [0, 0.06, 0]); for (let i = 0; i <= L * 2; i++) b.box(0.05, 0.02, i % 2 ? 0.4 : 0.8, 'paint', BLACK, [-L / 2 + i / 2, 0.13, 1 - (i % 2 ? 0.2 : 0.4)]); },
  brake(b) { // dobradeira de bancada
    b.box(15, 1.4, 5, 'paint', GREEN, [0, 0.7, 0]); b.box(15, 0.5, 2, 'metal', STEEL, [0, 1.65, 0.6]); b.box(15, 1.1, 1.2, 'metal', '#dfe3e6', [0, 2.5, -0.6], [0.35, 0, 0]);
    for (const s of [-1, 1]) { b.cyl(1.1, 1.1, 1, 'paint', GREEN, [s * 7.8, 1.8, 0], [0, 0, PI / 2]); b.cyl(0.4, 0.4, 1.3, 'metal', BRASS, [s * 7.8, 1.8, 0], [0, 0, PI / 2]); b.cyl(0.3, 0.3, 6.5, 'metal', STEEL, [s * 7.9, 4.6, 1.8], [0.55, 0, 0]); b.sph(0.7, 'paint', BLACK, [s * 7.9, 7.4, 3.5]); }
  },
  vise(b) {
    b.box(5, 1, 5, 'paint', BLUE, [0, 0.5, 0]); b.box(3, 2.6, 3.4, 'paint', BLUE, [0, 2, 0]); b.box(5.4, 2.6, 1.4, 'paint', BLUE, [0, 4.2, -0.6]); b.box(5.4, 2.6, 1.2, 'paint', BLUE, [0, 4.2, 2.2]);
    b.box(5, 1.2, 0.35, 'metal', STEEL, [0, 5, 0.3]); b.box(5, 1.2, 0.35, 'metal', STEEL, [0, 5, 1.45]); b.cyl(0.45, 0.45, 5, 'metal', STEEL, [0, 3.2, 4], [PI / 2, 0, 0]); b.cyl(0.2, 0.2, 5, 'metal', STEEL, [0, 3.2, 6.2], [0, 0, 0.8]);
  },
  press(b) { // calandra: dois rolos e manivela
    for (const s of [-1, 1]) { b.box(1, 6.5, 4, 'paint', RED, [s * 6.6, 3.25, 0]); b.cyl(0.5, 0.5, 1.6, 'metal', BRASS, [s * 6.6, 7, 0]); }
    b.box(14.4, 0.8, 5, 'paint', RED, [0, 0.4, 0]); b.cyl(1.15, 1.15, 12.2, 'metal', '#dfe3e6', [0, 2.6, 0], [0, 0, PI / 2], 24); b.cyl(1.15, 1.15, 12.2, 'metal', '#dfe3e6', [0, 4.95, 0], [0, 0, PI / 2], 24);
    b.cyl(0.4, 0.4, 1.6, 'metal', DARK, [7.8, 4.95, 0], [0, 0, PI / 2]); b.box(0.5, 4.4, 0.8, 'metal', DARK, [8.5, 6.7, 0]); b.lathe([[0, 0], [0.55, 0.1], [0.6, 2], [0.4, 2.4], [0, 2.5]], 'paint', WOOD, [8.6, 8.5, 0], [0, 0, -PI / 2]);
  },
  lamp(b) { // luminária pendente, boca para baixo em y=0
    b.lathe([[3.9, 0], [3.8, 0.4], [2.2, 2.3], [0.9, 2.9], [0.8, 4], [0, 4]], 'paint', GREEN, undefined, undefined, 28); b.lathe([[0, 3.7], [0.8, 2.8], [2.1, 2.2], [3.7, 0.35], [3.88, 0]], 'paint', '#fff6df', undefined, undefined, 28);
    b.sph(1.2, 'glow', '#ffe3ad', [0, 1.2, 0]); b.cyl(0.08, 0.08, 40, 'rubber', BLACK, [0, 24, 0], undefined, 6);
  },
  tab(b) { b.tor(0.62, 0.16, 'metal', STEEL, [0, 0, -0.35], [PI / 2, 0, 0], 16); b.tor(0.5, 0.17, 'metal', STEEL, [0, 0, 0.5], [PI / 2, 0, 0], 16); b.box(0.9, 0.12, 0.5, 'metal', STEEL); },
  cap(b, c) { b.lathe([[0, 0.5], [1.15, 0.5], [1.35, 0.35], [1.5, 0], [1.4, 0], [1.2, 0.3], [0, 0.4]], 'paint', c, undefined, undefined, 21); },
  screw(b) { b.cyl(0.45, 0.45, 0.25, 'metal', STEEL, [0, 0, 0], undefined, 6); b.cyl(0.18, 0.12, 1.6, 'metal', DARK, [0, -0.9, 0], undefined, 8); },
  ring(b) { b.tor(0.8, 0.2, 'rubber', BLACK, [0, 0, 0], [PI / 2, 0, 0], 18); },
  spring(b) { const p = []; for (let i = 0; i <= 40; i++) p.push([Math.cos(i * 0.9) * 0.5, i * 0.06 - 1.2, Math.sin(i * 0.9) * 0.5]); b.tube(p, 0.08, 'metal', STEEL, undefined, undefined, 100); },
  gear(b, r = 1.2, n = 12) { const p = []; for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * PI * 2, q = i % 4 < 2 ? r : r * 0.8; p.push([Math.cos(a) * q, Math.sin(a) * q]); } b.ext(p, 0.3, 'metal', BRASS, [0, 0, 0], [PI / 2, 0, 0]); },
  jar(b, h = 6, r = 2.6, lid = '#b98a3a') {
    b.lathe([[r * 0.9, 0], [r, 0.3], [r, h - 1.2], [r * 0.8, h - 0.3], [r * 0.8, h]], 'glass', '#dff2f0'); b.lathe([[0, 0.1], [r * 0.9, 0.1], [r * 0.9, 0.25], [0, 0.25]], 'glass', '#bfe0dc');
    if (lid) b.cyl(r * 0.88, r * 0.88, 0.9, 'metal', lid, [0, h + 0.2, 0], undefined, 24);
  },
  tray(b, w, d, h = 1.6, c = '#c08a56') {
    b.box(w, 0.35, d, 'paint', c, [0, 0.18, 0], undefined, [0.3, 0.1]);
    b.box(w, h, 0.4, 'paint', c, [0, h / 2, d / 2], undefined, [0.3, 0.1]); b.box(w, h, 0.4, 'paint', c, [0, h / 2, -d / 2], undefined, [0.3, 0.1]);
    b.box(0.4, h, d, 'paint', c, [w / 2, h / 2, 0], undefined, [0.3, 0.1]); b.box(0.4, h, d, 'paint', c, [-w / 2, h / 2, 0], undefined, [0.3, 0.1]);
  },
  bottle(b) { // garrafa PET com tampa
    b.lathe([[0, 0.3], [1.6, 0], [2.5, 0.4], [2.7, 1.4], [2.4, 2], [2.7, 2.6], [2.7, 8], [2.4, 8.4], [2.7, 8.8], [2.6, 10.2], [1.2, 13], [0.9, 13.4], [0.9, 14.4]], 'glass', '#cfeeff');
    b.cyl(1.05, 1.05, 1.1, 'paint', '#2a6fc1', [0, 14.8, 0]);
  },
  meshRoll(b) { b.cyl(1.7, 1.7, 9, 'metal', '#a9aeb3', [0, 1.7, 0], [0, 0, PI / 2], 18, true); for (let i = 0; i < 16; i++) b.tor(1.74, 0.07, 'metal', i % 2 ? '#e8ecef' : '#7b8187', [-4.4 + i * 0.585, 1.7, 0], [0, PI / 2, 0], 16); b.box(9, 0.12, 4, 'metal', '#c3c7cb', [0, 0.07, 3.2]); },
  bin(b) { // coletor de sobras
    b.lathe([[0, 0.2], [3.7, 0.2], [4.6, 7], [4.8, 7.1], [4.8, 7.4], [4.4, 7.3], [3.5, 0.6], [0, 0.5]], 'metal', '#9aa1a7', undefined, undefined, 26); b.tor(4.35, 0.12, 'metal', '#c4c8cc', [0, 5.2, 0], [PI / 2, 0, 0], 26);
    for (let i = 0; i < 22; i++) b.box(1.6 + (i % 3) * 0.5, 0.05, 0.8, 'metal', ['#d23b2f', '#2f7ed2', '#d8dcdf', '#e3b02b', '#3aa155'][i % 5], [Math.sin(i * 2.4) * 2.2, 4.6 + (i % 5) * 0.35, Math.cos(i * 2.4) * 2.2], [i, i * 2, i * 0.7]);
  },
  clamp(b) { b.box(0.7, 6, 1, 'metal', DARK, [0, 3, 0]); b.box(0.7, 0.8, 4, 'metal', DARK, [0, 5.8, 1.6]); b.cyl(0.25, 0.25, 4, 'metal', STEEL, [0, 4, 3.2]); b.cyl(0.6, 0.6, 0.4, 'metal', STEEL, [0, 2, 3.2]); },
};

export function makeTool(name, materials, ...args) {
  const g = new THREE.Group();
  g.name = `tool:${name}`;
  if (name === 'snips') {
    const l = new Batch(materials), r = new Batch(materials), c = new Batch(materials);
    draw.snipsL(l); draw.snipsR(r); c.cyl(0.42, 0.42, 0.6, 'metal', BRASS);
    const a = l.build(), z = r.build(), inner = new THREE.Group();
    inner.add(a, z); c.build(inner);
    inner.position.z = 3.6; // o corte acontece perto da ponta
    g.add(inner);
    g.userData.open = (t) => { a.rotation.y = 0.04 + t * 0.32; z.rotation.y = -0.04 - t * 0.32; };
    g.userData.open(0.4);
  } else { const b = new Batch(materials); draw[name](b, ...args); b.build(g); }
  return g;
}
