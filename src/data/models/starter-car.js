import { model } from './lib/build.js';
import * as G from './lib/geo.js';
import { bottomLine, side, stripWindow } from './lib/shapes.js';

const m = model('starter-car', 'car', 1, [8, 6.5, 14], 'Primeiro carrinho|Primer cochecito|First little car',
  'Uma chapa fina e reta é mole. Dobrada em forma de caixa, ela sustenta peso: é assim que a carroceria de um carro de verdade funciona.|Una chapa fina y plana es blanda. Doblada en forma de caja soporta peso: así funciona la carrocería de un coche real.|A thin flat sheet is floppy. Folded into a box it carries weight, which is exactly how a real car body works.',
  ['ruby-cola', 'lima-splash', 'solaro-orange']);
const P = [[6.6, 1.2], [6.9, 3.1], [2.7, 3.75], [0.7, 6.3], [-3.9, 6.3], [-6.3, 3.5], [-6.5, 1.2]], R = [0.7, 0.5, 0.7, 0.9, 0.5];
const wz = [-4, 4], wr = 1.53;
for (const [k, z] of [['f', 4], ['b', -4]]) for (const s of ['R', 'L']) m.grp('w' + k + s, 'wheel', [s === 'R' ? 3.55 : -3.55, wr, z]);

const shell = strip();
function strip() { const s = G.strip(P, { r: R, hw: 3, base: 3 }); s.label = { u: 0.25, v: 0.5, rot: 90 }; s.holes = [stripWindow(s, 2, 0.45, 0.45), stripWindow(s, 4, 0.6, 0.7)]; return s; }
m.sheet('shell', 'Capô, teto e traseira|Capó, techo y trasera|Hood, roof and tail', 'Uma só tira vira o carro inteiro. Comece pelos vincos do teto e avance para as pontas.|Una sola tira forma todo el coche. Empieza por los pliegues del techo y avanza hacia las puntas.|One strip becomes the whole car. Start with the roof folds and work out to the ends.', shell);
const wins = [G.round([[2.05, 3.95], [0.45, 5.75], [-1.1, 5.75], [-1.1, 3.95]], 0.3), G.round([[-1.6, 3.95], [-1.6, 5.75], [-3.65, 5.75], [-5, 3.95]], 0.3)];
m.sheetPair('side', 'Lateral|Lateral|Side panel', 'cutHole', side(G.profilePath(P, R), bottomLine(-6.5, 6.6, 1.2, [{ z: -4, y: wr, r: 1.85 }, { z: 4, y: wr, r: 1.85 }]), 3, wins));
m.sheet('floor', 'Assoalho|Piso|Floor pan', 'cutStraight', { stock: 'inner', outline: G.rrect(5.94, 12.6, 0.2), ops: [], place: G.F.bottom([0, wr + 0.17, 0.1]) });
m.sheet('bench', 'Banco e bagagito|Asiento y bandeja|Seat and parcel shelf', 'foldBack', { stock: 'inner', ...G.strip([[-0.5, 1.74], [-0.65, 2.75], [-2.0, 2.65], [-2.6, 3.85], [-5.85, 3.8]], { r: [0.3, 0.4, 0.4], hw: 2.9, base: 1 }) });
m.sheet('dash', 'Painel|Tablero|Dashboard', 'foldOnce', { stock: 'inner', ...G.strip([[3.2, 3.55], [2.15, 3.72], [2.05, 1.74]], { r: 0.3, hw: 2.9, base: 1 }) });
for (const [k, z, n] of [['f', 4, 'dianteiro|delantero|front'], ['b', -4, 'traseiro|trasero|rear']]) {
  const [a, b, c] = n.split('|');
  m.between('axle-' + k, `Eixo ${a}|Eje ${b}|${c[0].toUpperCase() + c.slice(1)} axle`, k === 'f' ? 'axle' : 'rod', 'rod', [-3.6, wr, z], [3.6, wr, z], { r: 0.14 }, { material: 'steel', action: 'snip' });
}
for (const [k, z, n, t, t2] of [['f', 4, 'Roda dianteira|Rueda delantera|Front wheel', 'capWheel', 'wheel2'], ['b', -4, 'Roda traseira|Rueda trasera|Rear wheel', 'wheel3', 'wheel4']])
  m.hwPair('wheel-' + k, n, t, 'capWheel', { r: wr, w: 0.8 }, G.F.right([3.55, wr, z]), { action: 'punch', material: 'plasticWhite', group: 'w' + k }, t2);
m.hwPair('lamp', 'Farol|Faro|Headlight', 'rivet', 'rivet', { r: 0.42, ring: 'chrome' }, G.aim([2.15, 2.3, 6.77], [0, -0.156, 0.988]), { material: 'plasticYellow', action: 'punch' });
m.hwPair('tail-lamp', 'Lanterna|Luz trasera|Tail light', 'glue', 'rivet', { r: 0.3, ring: 'chrome' }, G.aim([2.35, 2.55, -6.38], [0, 0.087, -0.996]), { material: 'plasticRed', action: 'punch' });
void wz;
export default m.done();
