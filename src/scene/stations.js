// Construção estática das três estações. Coordenadas locais: origem = centro do trabalho, +Z para o jogador, tampo em y=0.
import * as THREE from 'three';
import { Batch } from './batch.js';
import { draw, makeTool } from './tools3d.js';
import { matTexture, canvas, texture, rnd, reseed } from './textures.js';
import { PIVOT_Z, STATIONS, stationYaw } from './camera.js';
import { CANS } from '../data/cans.js';

const PI = Math.PI, TAN = Math.tan(34 * PI / 180);
export const MAT_Y = 1.1, MAT_Z = 5, MAT_R = 14.6;
export const PAD = [0, 0.5, 8];           // onde a lata fica
export const CUTMAT = [0, 0.16, 6];       // tapete de corte da direita
export const SHELF_Y = [15, 31, 47, 63];
const CAN_ROWS = [12.5, 27.5, 42.5, 58];

function frame(id) {
  const g = new THREE.Group(), yaw = stationYaw(id);
  g.name = `station:${id}`; g.rotation.y = yaw;
  g.position.set(-Math.sin(yaw) * PIVOT_Z, 0, PIVOT_Z - Math.cos(yaw) * PIVOT_Z);
  g.updateMatrixWorld(true);
  return g;
}
function shell(b, id) {
  // tampo em trapézio: as três bancadas se encontram sem fresta
  const zf = 45, zb = -27, hw = (z) => (PIVOT_Z - z) * TAN, out = 46, ol = id === 'left' ? hw(zb) + out : 0, or = id === 'right' ? hw(zb) + out : 0, s = new THREE.Shape([[-(ol || hw(zf)), -zf], [or || hw(zf), -zf], [or || hw(zb), -zb], [-(ol || hw(zb)), -zb]].map((p) => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) if (Math.abs(n.getZ(i)) > 0.5) u.setXY(i, p.getX(i) / 60 + (id.length % 3) * 0.31, p.getY(i) / 46); else u.setXY(i, p.getX(i) / 60, p.getZ(i) / 40);
  b.add(g, 'wood', { left: '#ffffff', center: '#f6efe6', right: '#fbf3ea' }[id], [0, -3, 0], [-PI / 2, 0, 0]);
  // nas pontas, bancada e parede seguem além do quadro: em tela larga não aparece vazio
  const w = (PIVOT_Z + 28) * TAN * 2, ex = id === 'center' ? 0 : out, wx = id === 'left' ? -ex / 2 : ex / 2, wg = new THREE.PlaneGeometry(w + ex, 96), wu = wg.attributes.uv;
  for (let i = 0; i < wu.count; i++) wu.setXY(i, wu.getX(i) * (w + ex) / 56, wu.getY(i) * 96 / 56);
  b.add(wg, 'wall', id === 'center' ? '#b9a28c' : '#a8968a', [wx, 45, -28]);
  b.box(w + ex, 3, 1.2, 'wood', '#b09078', [wx, 1.4, -27.4], undefined, [1.4, 0.08]);
  for (const sx of id === 'left' ? [1] : id === 'right' ? [-1] : [-1, 1]) b.box(2.4, 96, 2.4, 'wood', '#8f7460', [sx * w / 2, 45, -28], undefined, [0.05, 1.6]);
  // sombra na quina parede/bancada
  b.add(new THREE.PlaneGeometry(w * 1.2, 30), 'shadow', '#777', [0, 0.04, -27], [-PI / 2, 0, 0]);
}
const shelfBoard = (b, y, w, d = 10, z = -22.5) => {
  b.box(w, 1.3, d, 'wood', '#f2dfca', [0, y - 0.65, z], undefined, [w / 60, 0.12]);
  for (const s of [-1, 1]) { b.box(0.7, 5, 0.7, 'metal', '#3b3f44', [s * w * 0.4, y - 3.6, z - 4.5]); b.box(0.7, 0.6, d * 0.85, 'metal', '#3b3f44', [s * w * 0.4, y - 1.6, z - 0.6]); }
};
function scatter(b, n, f) { reseed(97); for (let i = 0; i < n; i++) f(i, rnd); }

function left(b) {
  // base de cortiça onde a lata fica
  b.cyl(7.4, 7.6, 0.5, 'paint', '#c99a63', [PAD[0], 0.25, PAD[2]], undefined, 40); b.tor(7.45, 0.16, 'metal', '#b28a4a', [PAD[0], 0.5, PAD[2]], [PI / 2, 0, 0], 40); b.blob(20, 20, [0, 0, 8.4]);
  CAN_ROWS.forEach((y) => shelfBoard(b, y, 46));
  for (const s of [-1, 1]) b.box(1.2, 78, 10, 'wood', '#d8bfa6', [s * 23.4, 40, -22.5], undefined, [0.1, 1.2]);
  // latas e caixas de enchimento, fora do miolo tocável
  const fill = ['#8f3a2d', '#33586b', '#8c7a3b', '#4c6b46', '#6d4c74', '#a5673a'];
  for (const s of [-1, 1]) CAN_ROWS.forEach((y, r) => { const h = 8 + (r * 3 + (s > 0 ? 2 : 0)) % 5; b.cyl(2.9, 2.9, h, 'paint', fill[(r * 2 + (s > 0 ? 1 : 0)) % 6], [s * 19.8, y + h / 2, -23]); b.cyl(2.7, 2.7, 0.3, 'metal', '#c4c8cc', [s * 19.8, y + h + 0.1, -23]); b.cyl(2.93, 2.93, h * 0.45, 'paint', '#e8dcc0', [s * 19.8, y + h / 2, -23]); });
  // calandra
  b.push([-13, 0, -9], [0, 0.5, 0], 0.72); draw.press(b); b.pop(); b.blob(18, 12, [-13, 0, -9]);
  // desordem agradável: aparas
  scatter(b, 26, (i, r) => b.box(0.4 + r() * 1.1, 0.03, 0.25 + r() * 0.5, 'metal', ['#d23b2f', '#d8dcdf', '#e3b02b', '#cfd4d8'][i % 4], [-12 + r() * 24, 0.05, -5 + r() * 26], [0, r() * 6, r() * 0.2]));
  // tubos e arames num balde, flanco esquerdo
  b.push([-22, 0, -12]); b.lathe([[0, 0], [3.4, 0], [4, 10], [3.7, 10], [3.2, 0.4], [0, 0.4]], 'metal', '#8d959b');
  for (let i = 0; i < 9; i++) b.cyl(0.35, 0.35, 17 + (i % 4) * 3, 'metal', ['#b9835a', '#cfd4d8', '#caa04c'][i % 3], [Math.sin(i * 2.2) * 2, 10, Math.cos(i * 2.2) * 2], [Math.cos(i) * 0.16, 0, Math.sin(i * 1.7) * 0.18], 8);
  b.pop().blob(12, 12, [-22, 0, -12]);
  b.push([25, 0, -13]); b.box(14, 9, 11, 'wood', '#e6d2bd', [0, 4.5, 0], [0, -0.3, 0], [0.4, 0.3]); b.pop().blob(22, 18, [25, 0, -13]);
}
function center(b) {
  SHELF_Y.forEach((y) => shelfBoard(b, y, 62));
  b.cyl(MAT_R + 1.6, MAT_R + 1.9, 0.5, 'wood', '#c9ab8d', [0, 0.25, MAT_Z], undefined, 56); b.blob(44, 44, [0, 0, MAT_Z + 1]);
  // janela com luz quente no flanco esquerdo
  b.push([-41, 47, -27.6]); b.box(20, 32, 0.3, 'glow', '#ffdfae'); b.box(21.5, 1.6, 1.6, 'wood', '#a88a70', [0, 16.6, 0.4]); b.box(21.5, 1.6, 2.4, 'wood', '#a88a70', [0, -16.6, 0.8]); for (const x of [-10.4, 0, 10.4]) b.box(1.1, 34, 1.2, 'wood', '#a88a70', [x, 0, 0.4]); b.box(21, 0.9, 1.2, 'wood', '#a88a70', [0, 3, 0.4]); b.pop();
  ['#7e3b32', '#2f5468', '#c5a45a', '#4b6b4d'].forEach((c, i) => b.box(8.5 - i * 0.6, 1.4, 6, 'paint', c, [-27, 0.7 + i * 1.4, -14], [0, 0.25 + i * 0.12, 0])); b.blob(15, 12, [-27, 0, -14]);
  b.push([27, 0, -14]); b.lathe([[0, 0], [2.2, 0], [2.3, 6], [2, 6], [1.9, 0.5], [0, 0.5]], 'paint', '#d8d2c2'); for (let i = 0; i < 6; i++) b.cyl(0.28, 0.28, 10, 'paint', ['#e0a82e', '#b3281f', '#1e5a8c'][i % 3], [Math.sin(i) * 1, 6, Math.cos(i) * 1], [Math.cos(i) * 0.14, 0, -Math.sin(i) * 0.14], 6); b.pop().blob(9, 9, [27, 0, -14]);
}
function right(b) {
  b.box(28.6, 0.14, 27.6, 'rubber', '#142734', [CUTMAT[0], 0.07, CUTMAT[2]]); b.blob(36, 34, [0, 0, 6.5], 0.7);
  // painel perfurado com ferramentas penduradas
  const g = new THREE.PlaneGeometry(62, 56), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 7.75, u.getY(i) * 7);
  b.add(g, 'peg', '#f3e6c8', [0, 40, -27]); for (const s of [-1, 1]) { b.box(1.2, 58, 1, 'wood', '#b09078', [s * 31, 40, -26.8]); b.box(63, 1.2, 1, 'wood', '#b09078', [0, 40 + s * 28.5, -26.8]); }
  const hang = (x, y, f, r = [PI / 2, 0, 0], s = 1.15) => { b.cyl(0.18, 0.18, 1.8, 'metal', '#8b9095', [x, y + 1.2, -26.2], [PI / 2, 0, 0], 8); b.push([x, y, -25.8], r, s); f(b); b.pop(); };
  hang(-14, 26, (q) => draw.pliers(q)); hang(-7.5, 27, (q) => draw.hammer(q)); hang(0, 28, (q) => draw.snips(q)); hang(7, 27, (q) => draw.pliers(q)); hang(13.5, 26.5, (q) => draw.file(q)); hang(19, 24, (q) => draw.tweezers(q));
  hang(-21, 27, (q) => draw.file(q)); hang(-13, 46, (q) => draw.snips(q)); hang(-4, 47, (q) => draw.hammer(q)); hang(5, 46, (q) => draw.tweezers(q)); hang(13, 46, (q) => draw.pliers(q)); b.push([0, 52, -26], [PI / 2, 0, 0]); draw.ruler(b, 26); b.pop();
  // punções em bloco de madeira
  b.box(13, 2.4, 3, 'wood', '#e6d2bd', [2, 1.2, -19], undefined, [0.3, 0.1]); for (let i = 0; i < 6; i++) { b.cyl(0.3 + i * 0.07, 0.3 + i * 0.07, 4.4, 'metal', '#50555b', [-3 + i * 2, 4.2, -19], undefined, 8); b.cyl(0.42 + i * 0.07, 0.36 + i * 0.07, 0.4, 'metal', '#c4c8cc', [-3 + i * 2, 6.5, -19]); } b.blob(18, 7, [2, 0, -18.6]);
  b.push([-15.5, 0, -14.5], [0, 0.35, 0], 0.8); draw.brake(b); b.pop(); b.blob(22, 13, [-15.5, 0, -14]);
  b.push([17.5, 0, -13.5], [0, -0.4, 0], 0.95); draw.vise(b); b.pop(); b.blob(14, 13, [17.5, 0, -13]);
  b.push([24, 0, -4]); draw.jar(b, 7, 2.8); for (let i = 0; i < 16; i++) { b.push([Math.sin(i * 2.4) * 1.5, 0.6 + (i % 6) * 0.6, Math.cos(i * 2.4) * 1.5], [i, i * 2, 0], 0.7); draw.ring(b); b.pop(); } b.pop().blob(9, 9, [24, 0, -4]);
}

export function buildStations(app, mats) {
  const frames = {}, all = [];
  for (const id of STATIONS) {
    const f = (frames[id] = frame(id)), b = new Batch(mats.std); app.scene.add(f);
    shell(b, id); ({ left, center, right })[id](b);
    b.push(id !== 'center' ? [0, 82, -6] : [-9, 84, -6]); draw.lamp(b); b.pop();
    b.build(f, { cast: true }); f.children.forEach((m) => all.push(m));
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: '#3a2c22' })); floor.rotation.x = -PI / 2; floor.position.y = -78; app.scene.add(floor);

  // tapete magnético giratório
  const table = new THREE.Group(); table.name = 'turntable'; table.position.set(0, MAT_Y, MAT_Z); frames.center.add(table);
  const discTop = new THREE.Mesh(new THREE.CircleGeometry(MAT_R, 64).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: matTexture('disc'), roughness: 0.7, metalness: 0.05 })); discTop.receiveShadow = true;
  { const u = discTop.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.5 + (u.getX(i) - 0.5) * (MAT_R / 16), 0.5 + (u.getY(i) - 0.5) * (MAT_R / 16)); }
  const rb = new Batch(mats.std); rb.cyl(MAT_R + 0.5, MAT_R + 0.5, 0.62, 'metal', '#b9bfc4', [0, -0.34, 0], undefined, 64); for (let i = 0; i < 12; i++) rb.cyl(0.24, 0.24, 0.12, 'metal', '#8a6a2c', [Math.sin(i * PI / 6) * (MAT_R + 0.22), 0.0, Math.cos(i * PI / 6) * (MAT_R + 0.22)], undefined, 8);
  rb.build(table); table.add(discTop);
  const cutMat = new THREE.Mesh(new THREE.PlaneGeometry(28, 27).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: matTexture('rect'), roughness: 0.78 })); cutMat.position.set(...CUTMAT); cutMat.receiveShadow = true; frames.right.add(cutMat);

  // relógio de parede com ponteiros vivos
  const face = texture(canvas(256, 256, (g) => { g.fillStyle = '#f4ecd8'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = '#2b2118'; for (let i = 0; i < 60; i++) { g.save(); g.translate(128, 128); g.rotate(i * PI / 30); g.fillRect(-1.5, -118, i % 5 ? 2 : 5, i % 5 ? 7 : 17); g.restore(); } g.font = '700 17px system-ui'; g.textAlign = 'center'; g.fillText('CANFORGE', 128, 88); }));
  const clock = new THREE.Group(); clock.position.set(40, 48, -27.4); frames.center.add(clock);
  clock.add(new THREE.Mesh(new THREE.CircleGeometry(7, 40), new THREE.MeshStandardMaterial({ map: face, roughness: 0.6 })), new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.6, 10, 44), new THREE.MeshStandardMaterial({ color: '#c79a4b', metalness: 1, roughness: 0.3 })));
  const hand = (w, l, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, l, 0.1).translate(0, l / 2 - 0.5, z), new THREE.MeshBasicMaterial({ color: c })); clock.add(m); return m; };
  const hands = [hand(0.5, 4, 0.2, '#2b2118'), hand(0.35, 5.8, 0.3, '#2b2118'), hand(0.14, 6.2, 0.4, '#b3281f')];
  return { frames, table, disc: discTop, cutMat, batches: all, tick() { const d = new Date(), s = d.getSeconds(), m = d.getMinutes() + s / 60; hands[2].rotation.z = -s * PI / 30; hands[1].rotation.z = -m * PI / 30; hands[0].rotation.z = -((d.getHours() % 12) + m / 60) * PI / 6; } };
}

// Posição de cada lata na estante (4 por fileira, as altas em cima).
export function canSlots() {
  const s = [...CANS].sort((a, b) => a.h - b.h || a.unlock - b.unlock), rows = [[], [], [], []];
  const tall = s.filter((c) => c.h > 15), rest = s.filter((c) => c.h <= 15).sort((a, b) => a.unlock - b.unlock);
  rows[3] = tall.slice(0, 4); rest.push(...tall.slice(4)); rest.forEach((c, i) => rows[Math.min(3, Math.floor(i / 4))].push(c));
  const out = {}; rows.forEach((r, y) => r.forEach((c, i) => { out[c.id] = [(i - (r.length - 1) / 2) * (r.length > 4 ? 7.6 : 8.6), CAN_ROWS[y], -21.8 + (i % 2) * 0.7]; }));
  return out;
}

// Potes de ferragens da esquerda: cada um alimenta um tipo de peça.
export const JARS = [
  { id: 'caps', pos: [-9, 0, -16], types: ['capWheel', 'canWheel', 'hubcap'], fill: (b) => many(b, 16, (q, i) => { q.push(spot(i, 1.7, 0.45), [i, i * 2, i * 3], 0.75); draw.cap(q, ['#e8e8e4', '#c0392b', '#2a6fc1', '#e2a92b'][i % 4]); q.pop(); }) },
  { id: 'tabs', pos: [-3, 0, -16.6], types: ['tab', 'canTop', 'canBottom', 'thread'], fill: (b) => many(b, 24, (q, i) => { q.push(spot(i, 1.7, 0.3), [i, i * 2, i], 0.8); draw.tab(q); q.pop(); }) },
  { id: 'screws', pos: [3, 0, -16.6], types: ['screw', 'rivet', 'rod', 'knob', 'headlight'], fill: (b) => many(b, 26, (q, i) => { q.push(spot(i, 1.7, 0.28), [i, i * 2, i], 0.9); draw.screw(q); q.pop(); }) },
  { id: 'gears', pos: [9, 0, -16], types: ['gear', 'spring', 'ring', 'propeller', 'turbine', 'cone', 'cylinder', 'canBody', 'mesh', 'bubble', 'tube', 'wire'], fill: (b) => many(b, 15, (q, i) => { q.push(spot(i, 1.5, 0.5), [i, i * 2, i], 0.85); [draw.gear, draw.spring, draw.ring][i % 3](q, i % 3 ? undefined : 1.1); q.pop(); }) },
];
const many = (b, n, f) => { for (let i = 0; i < n; i++) f(b, i); };
const spot = (i, r, dy) => [Math.sin(i * 2.4) * r * ((i % 3) + 1) / 3, 0.7 + Math.floor(i / 4) * dy * 2, Math.cos(i * 2.4) * r * ((i % 3) + 1) / 3];

export { makeTool };
