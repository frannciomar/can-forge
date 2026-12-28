// Construção estática das três estações. Coordenadas locais: origem = centro do trabalho, +Z para o jogador, tampo em y=0.
// b.name('…') separa os objetos só para o verificador de colisões (previa/colisoes.js).
import * as THREE from 'three';
import { Batch, seg, lite } from './batch.js';
import { draw, makeTool, pile } from './tools3d.js';
import { matTexture, canvas, texture, rnd, reseed, LABEL } from './textures.js';
import { PIVOT_Z, STATIONS, stationYaw } from './camera.js';
import { CANS } from '../data/cans.js';

const PI = Math.PI, TAN = Math.tan(34 * PI / 180);
export const MAT_Y = 1.1, MAT_Z = 5, MAT_R = 14.6;
export const PAD = [0, 0.04, 8];          // onde a lata é trabalhada: direto na madeira da bancada
export const CUTMAT = [0, 0.16, 6];       // tapete de corte da direita
export const SHELF_Y = [15, 31, 47, 63];
const CAN_ROWS = [12.5, 27.5, 42.5, 58], WALL = -28;

function frame(id) {
  const g = new THREE.Group(), yaw = stationYaw(id);
  g.name = `station:${id}`; g.rotation.y = yaw;
  g.position.set(-Math.sin(yaw) * PIVOT_Z, 0, PIVOT_Z - Math.cos(yaw) * PIVOT_Z);
  g.updateMatrixWorld(true);
  return g;
}
function shell(b, id) {
  // tampo em trapézio: as três bancadas se encontram na meia-esquadria. Mesma cor e mesma origem de textura nas três:
  // na emenda, x é simétrico e a textura é espelhada; com deslocamentos opostos (±0,5) tábuas e veios casam dos dois lados.
  const o = id === 'center' ? 0.5 : -0.5;
  const zf = 45, zb = -27, hw = (z) => (PIVOT_Z - z) * TAN, out = 46, ol = id === 'left' ? hw(zb) + out : 0, or = id === 'right' ? hw(zb) + out : 0, s = new THREE.Shape([[-(ol || hw(zf)), -zf], [or || hw(zf), -zf], [or || hw(zb), -zb], [-(ol || hw(zb)), -zb]].map((p) => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) if (Math.abs(n.getZ(i)) > 0.5) u.setXY(i, p.getX(i) / 60 + o, p.getY(i) / 46); else u.setXY(i, p.getX(i) / 60 + o, p.getZ(i) / 40);
  b.name('bancada').add(g, 'wood', '#fbf5ee', [0, -3, 0], [-PI / 2, 0, 0]);
  // nas pontas, bancada e parede seguem além do quadro: em tela larga não aparece vazio
  const w = (PIVOT_Z - WALL) * TAN * 2, ex = id === 'center' ? 0 : out, wx = id === 'left' ? -ex / 2 : ex / 2, wg = new THREE.PlaneGeometry(w + ex, 96), wu = wg.attributes.uv;
  for (let i = 0; i < wu.count; i++) wu.setXY(i, wu.getX(i) * (w + ex) / 56, wu.getY(i) * 96 / 56);
  b.name('parede').add(wg, 'wall', '#b1998a', [wx, 45, WALL]);
  b.box(w + ex, 3, 0.9, 'wood', '#b09078', [wx, 1.5, -27.5], undefined, [1.4, 0.08]);
  for (const sx of id === 'left' ? [1] : id === 'right' ? [-1] : [-1, 1]) b.box(2.4, 96, 2.4, 'wood', '#8f7460', [sx * w / 2, 48, WALL], undefined, [0.05, 1.6]);
  // sombra na quina parede/bancada, com a largura exata do fundo para não dobrar na emenda
  const q = new THREE.PlaneGeometry(w + ex, 26), qu = q.attributes.uv; for (let i = 0; i < qu.count; i++) qu.setX(i, 0.5);
  b.name('').add(q, 'shadow', '#777', [wx, 0.03, -27], [-PI / 2, 0, 0]);
}
function scatter(n, f) { reseed(97); for (let i = 0; i < n; i++) f(i, rnd); }
const at = (b, name, pos, rot, f, s = 1) => { b.name(name).push(pos, rot, s); f(b); b.pop(); return b; };

function left(b) {
  CAN_ROWS.forEach((y, i) => { b.name('prateleira-latas-' + i); draw.shelf(b, y, 45.4, 10, -22.5, WALL + 0.02); });
  for (const s of [-1, 1]) b.name('lateral-estante' + s).box(1.2, 78, 10, 'wood', '#d8bfa6', [s * 23.4, 39.02, -22.5], undefined, [0.1, 1.2]);
  // latas de enchimento, fora do miolo tocável
  const fill = ['#8f3a2d', '#33586b', '#8c7a3b', '#4c6b46', '#6d4c74', '#a5673a'];
  for (const s of [-1, 1]) CAN_ROWS.forEach((y, r) => {
    const h = 8 + (r * 3 + (s > 0 ? 2 : 0)) % 5, c = fill[(r * 2 + (s > 0 ? 1 : 0)) % 6];
    at(b, `lata-fundo${s}${r}`, [s * 20, y - 0.008, -23], undefined, (q) => lite(() => { q.lathe([[0, 0.02], [2.7, 0.02], [2.95, 0, 0.05], [2.95, 0.22, 0.05], [2.86, 0.3], [2.86, h - 0.3], [2.95, h - 0.22, 0.05], [2.95, h, 0.05], [2.72, h], [2.66, h - 0.18], [0, h - 0.18]], 'metal', '#c4c8cc', undefined, undefined, 30); q.cyl(2.88, 2.88, h - 0.66, 'paint', c, [0, h / 2, 0], undefined, 30, true); q.cyl(2.9, 2.9, h * 0.42, 'paint', '#e8dcc0', [0, h / 2, 0], undefined, 30, true); }), 0.86);
  });
  at(b, 'calandra', [-10.6, 0.012, -8.9], [0, 0.06, 0], draw.press, 0.72).blob(16, 9, [-10.6, 0, -8.6]);
  // aparas espalhadas, longe das ferramentas e da área de trabalho
  b.name('aparas'); scatter(30, (i, r) => { const x = -19 + r() * 38, z = 1 + r() * 26, a = r() * 6; if (Math.abs(x) < 13.5 && z < 18) return; if (x > 9 && z < 3) return; if (x < -9 && z < 2.5) return; b.box(0.4 + r() * 1.1, 0.03, 0.25 + r() * 0.5, 'metal', ['#d23b2f', '#d8dcdf', '#e3b02b', '#cfd4d8'][i % 4], [x, 0.035, z], [0, a, 0]); });
  at(b, 'balde-varetas', [-22.6, 0.012, -10.4], undefined, draw.rods).blob(12, 12, [-22.6, 0, -10.2]);
  at(b, 'caixote', [31.6, 0.012, -11.6], [0, -0.3, 0], draw.crate).blob(24, 20, [31.6, 0.012, -11.6]);
}
function center(b) {
  SHELF_Y.forEach((y, i) => { b.name('prateleira-modelos-' + i); draw.shelf(b, y, 58, 10, -22.5, WALL + 0.02); });
  // base torneada do tapete, com sapata metálica
  b.name('base-tapete').lathe([[0, 0], [MAT_R + 1.7, 0, 0.05], [MAT_R + 1.9, 0.2, 0.12], [MAT_R + 1.5, 0.46, 0.08], [0, 0.46]], 'ash', '#83694f', [0, 0, MAT_Z], undefined, 72, 3); b.blob(44, 44, [0, 0, MAT_Z + 1]);
  // janela com luz quente no flanco esquerdo
  b.name('janela').push([-43, 47, WALL + 0.2]); b.box(20, 32, 0.3, 'glow', '#ffdfae'); b.box(21.5, 1.6, 1.6, 'wood', '#a88a70', [0, 16.6, 0.4]); b.box(21.5, 1.6, 2.4, 'wood', '#a88a70', [0, -16.6, 0.8]); for (const x of [-10.4, 0, 10.4]) b.box(1.1, 31.6, 1.2, 'wood', '#a88a70', [x, 0, 0.4]); b.box(19.6, 0.9, 1.1, 'wood', '#a88a70', [0, 3, 0.4]); b.pop();
  at(b, 'livros', [-27, 0.012, -13], undefined, draw.books).blob(15, 12, [-27, 0, -13]);
  at(b, 'caneca', [27, 0.012, -13], [0, 0.5, 0], draw.cup).blob(9, 9, [27, 0, -13]);
}
function right(b) {
  b.name('tapete-corte').box(28.6, 0.14, 27.6, 'rubber', '#142734', [CUTMAT[0], 0.075, CUTMAT[2]]);
  // painel perfurado com ferramentas penduradas
  const g = new THREE.PlaneGeometry(62, 56), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 7.75, u.getY(i) * 7);
  b.name('painel').add(g, 'peg', '#f3e6c8', [0, 40, -27]); for (const s of [-1, 1]) { b.box(1.2, 57, 1, 'wood', '#b09078', [s * 31, 40, -26.8]); b.box(63.2, 1.2, 1, 'wood', '#b09078', [0, 40 + s * 29.1, -26.8]); }
  // cada ferramenta apoia em dois ganchos: d = afastamento do painel, e = onde ficam os ganchos (x, y a partir da ferramenta)
  let k = 0; const hang = (name, x, y, d, e, f, r = [PI / 2, 0, 0], s = 1.15, tip = 1.3) => {
    b.name('gancho' + k); for (const [ex, ey] of e) b.tube([[0, -26.98], [0, -26.9 + tip * 0.5 + d], [0, -27 + tip + d], [0.2, -26.82 + tip + d], [0.7, -26.78 + tip + d]].map(([h, z]) => [x + ex * s, y + ey * s + h, z]), 0.13, 'chrome', '#b9bec3', undefined, undefined, 14, 6);
    b.name(`painel:${name}${k++}`).push([x, y, -26.3 + d], r, s); lite(() => f(b)); b.pop(); };
  const up = [-PI / 2, 0, 0], pl = [[0, -4.34]], sn = [[0, -1.22]], tw = [[0, 6.7]], fl = [[-0.7, 5.05], [0.7, 5.05]];
  const ham = (x, y) => hang('martelo', x, y, 0.55, [[1.28, -1.1], [2.72, -1.1]], (q) => { q.push([0, 0, 0], [0, 0, -PI / 2]); draw.hammer(q); q.pop(); }, undefined, undefined, 1.95);
  hang('alicate', -14, 27, 0.2, pl, draw.pliers); ham(-9.5, 28); hang('tesoura', 1, 27, 0.35, sn, draw.snips); hang('alicate', 8, 27, 0.2, pl, draw.pliers); hang('lima', 14.5, 19, 0.4, fl, draw.file, up); hang('pinça', 20.5, 17, 0.1, tw, draw.tweezers, up);
  hang('lima', -21, 19, 0.4, fl, draw.file, up); hang('tesoura', -13, 47, 0.35, sn, draw.snips); ham(-6.5, 48.5); hang('pinça', 5, 39, 0.1, tw, draw.tweezers, up); hang('alicate', 13, 47.5, 0.2, pl, draw.pliers);
  hang('régua', 0, 56, -0.3, [[-9, -1.13], [9, -1.13]], (q) => draw.ruler(q, 26), undefined, 1);
  at(b, 'puncoes', [2, 0.012, -20.4], undefined, (q) => lite(() => draw.punches(q, draw))).blob(18, 7, [2, 0, -20]);
  at(b, 'dobradeira', [-15.8, 0.012, -14.6], [0, 0.35, 0], draw.brake, 0.78).blob(20, 11, [-15.6, 0, -14.2]);
  at(b, 'morsa', [18.4, 0.012, -14.6], [0, -0.4, 0], draw.vise, 0.92).blob(12, 13, [18, 0, -13.6]);
  at(b, 'pote-aneis', [23, 0.012, -3], [0, -0.3, 0], (q) => draw.jar(q, 7, 2.8, LABEL.rubber)); b.name('recheio-aneis').push([23, 0, -3]); pile(b, 'rings', draw.ring, 0.9); b.pop().blob(9, 9, [23, 0, -3]);
}

export function buildStations(app, mats) {
  const frames = {}, all = [];
  for (const id of STATIONS) {
    const f = (frames[id] = frame(id)), b = new Batch(mats.std); app.scene.add(f);
    shell(b, id); ({ left, center, right })[id](b);
    b.name('luminaria').push(id !== 'center' ? [0, 82, -6] : [-9, 84, -6]); lite(() => draw.lamp(b)); b.pop();
    b.build(f, { cast: true }); f.children.forEach((m) => all.push(m));
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: '#3a2c22' })); floor.rotation.x = -PI / 2; floor.position.y = -78; app.scene.add(floor);

  // tapete magnético giratório: prato de alumínio torneado, aro com recartilha e parafusos
  const table = new THREE.Group(); table.name = 'turntable'; table.position.set(0, MAT_Y, MAT_Z); frames.center.add(table);
  const discTop = new THREE.Mesh(new THREE.CircleGeometry(MAT_R, seg(64, 40)).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: matTexture('disc'), roughness: 0.7, metalness: 0.05 })); discTop.receiveShadow = true;
  { const u = discTop.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.5 + (u.getX(i) - 0.5) * (MAT_R / 16), 0.5 + (u.getY(i) - 0.5) * (MAT_R / 16)); }
  const rb = new Batch(mats.std), R = MAT_R; rb.name('prato').lathe([[0, -0.6], [R - 0.6, -0.6, 0.05], [R + 0.35, -0.5, 0.1], [R + 0.6, -0.3, 0.1], [R + 0.6, -0.1, 0.06], [R + 0.45, 0.05, 0.05], [R + 0.02, 0.05, 0.03], [R, -0.02], [0, -0.02]], 'steel', '#c3c8cc', undefined, undefined, 96, 3);
  for (let i = 0; i < seg(90, 36); i++) { const a = i / seg(90, 36) * PI * 2; rb.box(0.1, 0.16, 0.08, 'iron', '#73797e', [Math.sin(a) * (R + 0.59), -0.2, Math.cos(a) * (R + 0.59)], [0, a, 0]); }
  for (let i = 0; i < 12; i++) rb.cyl(0.13, 0.13, 0.05, 'brass', '#a07c36', [Math.sin(i * PI / 6 + 0.26) * (R + 0.23), 0.06, Math.cos(i * PI / 6 + 0.26) * (R + 0.23)], undefined, 10);
  rb.build(table); table.add(discTop);
  const cutMat = new THREE.Mesh(new THREE.PlaneGeometry(28, 27).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: matTexture('rect'), roughness: 0.78 })); cutMat.position.set(...CUTMAT); cutMat.receiveShadow = true; frames.right.add(cutMat);

  // relógio de parede com ponteiros vivos
  const face = texture(canvas(256, 256, (g) => { g.fillStyle = '#f4ecd8'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = '#2b2118'; for (let i = 0; i < 60; i++) { g.save(); g.translate(128, 128); g.rotate(i * PI / 30); g.fillRect(-1.5, -118, i % 5 ? 2 : 5, i % 5 ? 7 : 17); g.restore(); } g.font = '700 17px system-ui'; g.textAlign = 'center'; g.fillText('CANFORGE', 128, 88); }));
  const clock = new THREE.Group(); clock.name = 'relogio'; clock.position.set(40, 48, WALL + 0.62); frames.center.add(clock);
  { const c = new Batch(mats.std); c.name('relogio').lathe([[6.9, -0.6], [7.9, -0.6, 0.1], [7.9, 0.2, 0.3], [7.3, 0.7, 0.2], [6.95, 0.35, 0.05], [6.9, 0.02]], 'brass', '#c79a4b', undefined, [PI / 2, 0, 0], 48, 4).cyl(0.32, 0.32, 0.3, 'brass', '#c79a4b', [0, 0, 0.5], [PI / 2, 0, 0], 16); c.build(clock); }
  clock.add(new THREE.Mesh(new THREE.CircleGeometry(6.95, 40), new THREE.MeshStandardMaterial({ map: face, roughness: 0.6 })));
  const hand = (w, l, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, l, 0.06).translate(0, l / 2 - 0.5, z), new THREE.MeshBasicMaterial({ color: c })); clock.add(m); return m; };
  const hands = [hand(0.5, 4, 0.15, '#2b2118'), hand(0.35, 5.8, 0.25, '#2b2118'), hand(0.14, 6.2, 0.35, '#b3281f')];
  return { frames, table, disc: discTop, cutMat, batches: all, tick() { const d = new Date(), s = d.getSeconds(), m = d.getMinutes() + s / 60; hands[2].rotation.z = -s * PI / 30; hands[1].rotation.z = -m * PI / 30; hands[0].rotation.z = -((d.getHours() % 12) + m / 60) * PI / 6; } };
}

// Posição de cada lata na estante (4 por fileira, as altas em cima).
export function canSlots() {
  const s = [...CANS].sort((a, b) => a.h - b.h || a.unlock - b.unlock), rows = [[], [], [], []];
  const tall = s.filter((c) => c.h > 15), rest = s.filter((c) => c.h <= 15).sort((a, b) => a.unlock - b.unlock);
  rows[3] = tall.slice(0, 4); rest.push(...tall.slice(4)); rest.forEach((c, i) => rows[Math.min(3, Math.floor(i / 4))].push(c));
  // as primeiras a chegar ficam no meio de cada prateleira
  const MID = [1, 2, 0, 3], out = {}; rows.forEach((r, y) => r.forEach((c, k) => { const i = r.length === 4 ? MID[k] : k; out[c.id] = [(i - (r.length - 1) / 2) * (r.length > 4 ? 7.6 : 8.6), CAN_ROWS[y] - 0.008, -21.8 + (i % 2) * 0.7]; }));
  return out;
}

// Potes de ferragens da esquerda: cada um alimenta um tipo de peça.
export const JARS = [
  { id: 'caps', pos: [-9, 0, -15.6], types: ['capWheel', 'canWheel', 'hubcap'], fill: (b) => pile(b, 'caps', (q, k) => draw.cap(q, ['#e8e8e4', '#c0392b', '#2a6fc1', '#e2a92b'][k]), 0.7) },
  { id: 'tabs', pos: [-3, 0, -16], types: ['tab', 'canTop', 'canBottom', 'thread'], fill: (b) => pile(b, 'tabs', draw.tab, 0.8) },
  { id: 'screws', pos: [3, 0, -16], types: ['screw', 'rivet', 'rod', 'knob', 'headlight'], fill: (b) => pile(b, 'screws', draw.screw, 0.9) },
  { id: 'gears', pos: [9, 0, -15.6], types: ['gear', 'spring', 'ring', 'propeller', 'turbine', 'cone', 'cylinder', 'canBody', 'mesh', 'bubble', 'tube', 'wire'], fill: (b) => pile(b, 'gears', (q, k) => [draw.gear, draw.spring, draw.ring][k](q), 0.85) },
];

export { makeTool };
