import { model } from './lib/build.js';
import * as G from './lib/geo.js';
import { arcFender, cap } from './lib/shapes.js';

const m = model('cafe-racer', 'motorcycle', 4, [6, 10.5, 19.5], 'Moto café racer|Moto café racer|Café racer motorcycle',
  'Café racers nasceram nos anos 50: motos comuns aliviadas ao máximo para correr de um café a outro. Menos peças, menos peso.|Las café racer nacieron en los años 50: motos comunes aligeradas al máximo para correr de un café a otro. Menos piezas, menos peso.|Café racers were born in the 1950s: ordinary bikes stripped bare to race between cafés. Fewer parts, less weight.',
  ['aurea-pils', 'voltrage', 'ruby-cola']);
const wr = 3.1, zf = 6.4, zb = -6.2;
m.grp('wf', 'wheel', [0, wr, zf]); m.grp('wb', 'wheel', [0, wr, zb]);
const tr = (id, nm, tip, a, b, p, x) => m.between(id, nm, tip, 'cylinder', a, b, p, x);

m.linePair('frame', 'Berço do quadro|Cuna del chasis|Frame cradle', 'Desenhe a curva em tamanho real no papel e vá conferindo o arame sobre ela.|Dibuja la curva a tamaño real en papel y ve comprobando el alambre encima.|Draw the curve full size on paper and keep checking the wire against it.', 'wire', [[0.17, 8.1, 3.95], [0.2, 7.2, 4.32], [0.45, 6.0, 3.6], [0.55, 4.6, 2.75], [0.62, 2.6, 2.15], [0.85, 2.17, 1.3], [0.85, 2.17, -1.2], [0.85, 3.2, -2.1], [0.85, 5.6, -2.3], [0.85, 7.1, -3.2], [0.85, 7.42, -4], [0.88, 7.53, -2.4], [0.9, 7.67, -1.3], [0.95, 7.55, 0], [0.95, 7.25, 2.75], [0.6, 7.25, 3.6], [0.24, 7.32, 4.24]], 0.15, { material: 'plasticBlack' });
tr('crankcase', 'Cárter|Cárter|Crankcase', 'grain', [-1.15, 3.7, 0.7], [1.15, 3.7, 0.7], { r: 1.35 }, { material: 'tin' });
tr('gearbox', 'Câmbio|Caja de cambios|Gearbox', 'capWheel', [-0.62, 3.7, -1.2], [0.95, 3.7, -1.2], { r: 0.8 }, { material: 'tin' });
m.hwPair('cover', 'Tampa do motor|Tapa del motor|Engine cover', 'bottom', 'canBottom', { r: 1.15, depth: 0.25 }, G.F.right([1.3, 3.7, 0.7]), { action: 'sand' });
tr('barrel', 'Cilindro|Cilindro|Cylinder barrel', 'dryFit', [0, 4.7, 0.9], [0, 7.05, 1.35], { r: 0.8 }, { material: 'steelDark' });
m.between('fins', 'Aletas|Aletas|Cooling fins', 'Aletas aumentam a área que toca o ar: sem elas o motor cozinharia o próprio óleo.|Las aletas aumentan el área que toca el aire: sin ellas el motor cocinaría su propio aceite.|Fins add surface for the air to touch: without them the engine would cook its own oil.', 'fins', [0, 5.0, 0.955], [0, 6.75, 1.29], { r: 0.98, n: 9, sq: true, core: 0.8 }, { action: 'twist', material: 'alu' });
m.hw('head', 'Cabeçote|Culata|Cylinder head', 'capWheel', 'fins', { r: 0.96, len: 0.4, n: 2, sq: true, core: 0.9, head: true }, G.aim([0, 6.93, 1.325], [0, 1, 0.19]), { action: 'punch', material: 'alu' });
m.sheet('tank', 'Tanque|Depósito|Fuel tank', 'cone', { ...G.tube([0, 8.3, -1.35], [0, 8.55, 2.75], 0.95, 1.45), label: { u: 0.25, v: 0.5, scale: 0.7, rot: 90 } });
m.sheet('tank-nose', 'Frente do tanque|Frente del depósito|Tank nose', 'dome', cap([0, 8.55, 2.73], [0, 0.07, 1], 1.45, 0.55));
m.sheet('tank-tail', 'Fundo do tanque|Fondo del depósito|Tank tail', 'dome', cap([0, 8.3, -1.33], [0, -0.07, -1], 0.95, 0.35));
m.hw('filler', 'Tampa do tanque|Tapón del depósito|Filler cap', 'knob', 'hubcap', { r: 0.42 }, G.aim([0, 9.98, 1.9], [0, 1, 0.1]), { material: 'chrome', action: 'screw' });
const seat = G.strip([[-1.3, 7.9], [-4.7, 7.65], [-5.7, 9.0], [-7.9, 8.1], [-7.7, 7.4]], { r: [0.7, 0.8, 0.3], hw: [0.8, 1.15, 1.15, 0.7, 0.5], base: 1, crown: 0.4, endR: [0.4, 0.2] });
m.sheet('seat', 'Banco com rabeta|Asiento con cola|Seat with hump', 'A rabeta segura o piloto na arrancada. Faça a dobra do encosto por último, já no lugar.|La cola sujeta al piloto al acelerar. Haz el pliegue del respaldo al final, ya en su sitio.|The hump holds the rider under acceleration. Make that bend last, with the seat in place.', seat);
m.sheetPair('plate', 'Placa de número|Placa de número|Number plate', 'cutCurve', { stock: 'inner', outline: G.ellipse(1.35, 1.0, 30), ops: [{ type: 'curl', axis: 'x', radius: -5, center: 0 }], place: G.F.right([1.05, 6.4, -3.1]) }, {}, 'pair');
m.betweenPair('fork', 'Garfo|Horquilla|Front fork', 'rod', 'cylinder', [0.82, 8.6, 4.12], [0.82, wr, zf], { r: 0.2 }, { material: 'chrome', action: 'snip' });
m.line('bars', 'Guidão|Manillar|Handlebar', 'wire', 'wire', [[2.7, 8.5, 3.0], [1.7, 8.68, 3.7], [0.9, 8.76, 4.1], [-0.9, 8.76, 4.1], [-1.7, 8.68, 3.7], [-2.7, 8.5, 3.0]], 0.13, { material: 'chrome' });
const fk = G.norm([0, 5.5, zf * -1 + 4.12]), yk = (y) => 4.12 + (8.6 - y) * (zf - 4.12) / 5.5; // eixo do garfo
for (const [id, y, nm] of [['yoke', 8.35, 'Mesa superior do garfo|Tija superior de la horquilla|Upper fork yoke'], ['yoke-low', 7.0, 'Mesa inferior do garfo|Tija inferior de la horquilla|Lower fork yoke']]) m.sheet(id, nm, 'Fure primeiro, corte o contorno depois: a chapa grande não gira na mão enquanto você fura.|Perfora primero y corta el contorno después: la chapa grande no gira en la mano al perforar.|Drill first and cut the outline after: a big sheet will not spin in your hand under the drill.', { stock: 'inner', outline: G.round([[-1.15, -0.3], [-0.4, -0.55], [0.4, -0.55], [1.15, -0.3], [1.15, 0.3], [-1.15, 0.3]], 0.2), holes: [0.82, -0.82].map((x) => G.ellipse(0.215, 0.215, 16, x)), ops: [], place: G.axes([0, y, yk(y)], [1, 0, 0], G.cross([-1, 0, 0], fk)) });
m.between('steering-head', 'Coluna de direção|Pipa de dirección|Steering head', 'tubeRod', 'cylinder', [0, 7.03, yk(7.03)], [0, 8.32, yk(8.32)], { r: 0.28 }, { material: 'steelDark', action: 'bend' });
m.line('lamp-bracket', 'Suporte do farol|Soporte del faro|Lamp bracket', 'wire', 'wire', [[0.72, 7.75, 4.6], [0.5, 7.72, 4.88], [-0.5, 7.72, 4.88], [-0.72, 7.75, 4.6]], 0.09, { material: 'chrome' });
m.hwPair('grip', 'Manopla|Puño|Handgrip', 'hose', 'tube', { points: [[2.05, 8.62, 3.47], [2.4, 8.56, 3.22], [2.78, 8.49, 2.94]], r: 0.2 }, { pos: [0, 0, 0], rot: [0, 0, 0] }, { material: 'rubber', action: 'twist' });
m.studs('gauges', 'Relógios|Relojes|Gauges', 'bottom', [0.42, -0.42].map((x) => [x, 8.9, 4.02, 0, 0.86, -0.5]), 0.3, { port: true, material: 'chrome' });
m.hw('lamp', 'Farol|Faro|Headlight', 'headlight', 'headlight', { r: 1.05 }, G.aim([0, 7.7, 4.72], [0, -0.05, 1]), { material: 'chrome', action: 'punch' });
m.betweenPair('swingarm', 'Balança|Basculante|Swingarm', 'rod', 'cylinder', [0.95, 3.4, -1.7], [0.95, wr, zb], { r: 0.17 }, { material: 'steelDark', action: 'snip' });
m.betweenPair('shock', 'Amortecedor|Amortiguador|Shock absorber', 'spring', 'spring', [1.18, 7.45, -3.9], [1.18, 3.32, -5.45], { r: 0.32, turns: 9 }, { material: 'chrome', action: 'twist' });
m.sheet('fender-f', 'Para-lama dianteiro|Guardabarros delantero|Front fender', 'curl', arcFender([0, wr, zf], 3.45, 45, 150, 1.25, { crown: 0.15 }));
m.sheet('fender-b', 'Para-lama traseiro|Guardabarros trasero|Rear fender', 'softBend', arcFender([0, wr, zb], 3.45, 55, 165, 1.35, { crown: 0.15 }));
m.linePair('header', 'Curva do escape|Codo del escape|Exhaust header', 'hose', 'tube', [[0.45, 6.5, 2.1], [0.75, 6.2, 2.9], [1.15, 4.9, 3.4], [1.4, 3.1, 2.7], [1.5, 2.1, 1.2], [1.55, 2.0, -1.4], [1.55, 2.1, -2.6]], 0.24, { material: 'chrome' });
m.betweenPair('muffler', 'Ponteira|Silenciador|Muffler', 'cone', 'cylinder', [1.55, 2.05, -2.3], [1.6, 2.7, -7.6], { r: 0.36, r2: 0.48 }, { material: 'chrome', action: 'bend' });
m.hw('rear-sprocket', 'Coroa|Corona|Rear sprocket', 'Conte os dentes: a coroa tem três vezes mais que o pinhão, então a roda gira três vezes mais devagar.|Cuenta los dientes: la corona tiene tres veces más que el piñón, así la rueda gira tres veces más lento.|Count the teeth: the rear has three times as many as the front, so the wheel turns three times slower.', 'gear', { r: 1.15, teeth: 24, t: 0.12 }, G.F.left([-0.7, wr, zb]), { material: 'brass', action: 'sand', group: 'wb' });
m.hw('pinion', 'Pinhão|Piñón|Front sprocket', 'gear', 'gear', { r: 0.36, teeth: 9, t: 0.12 }, G.F.left([-0.7, 3.7, -1.2]), { material: 'brass', action: 'sand' });
m.line('chain', 'Corrente|Cadena|Chain', 'thread', 'wire', [...G.arc(-zb, wr, 1.255, 1.255, 97, -97, 12), ...G.arc(1.2, 3.7, 0.45, 0.45, 263, 97, 8), ...G.arc(-zb, wr, 1.255, 1.255, 97, 90, 1)].map(([z, y]) => [-0.7, y, -z]), 0.075, { material: 'steelDark' });
for (const [k, z, a, t, t2] of [['f', zf, 'Roda dianteira|Rueda delantera|Front wheel', 'wheel', 'Cole as duas metades costas com costas: a roda fica bonita dos dois lados.|Pega las dos mitades espalda con espalda: la rueda luce bien por ambos lados.|Glue the two halves back to back so the wheel looks right from either side.'], ['b', zb, 'Roda traseira|Rueda trasera|Rear wheel', 'wheel2', 'wheel4']])
  m.hwPair('wheel-' + k, a, t, 'canWheel', { r: wr, w: 0.56, hub: 'spokes' }, G.F.right([0.28, wr, z]), { action: 'punch' }, t2), m.parts.slice(-2).forEach((p) => { p.group = 'w' + k; });
m.linePair('fender-stay', 'Haste do para-lama|Varilla del guardabarros|Fender stay', 'wire', 'wire', [[1.0, 3.25, -6.3], [0.95, 4.4, -7.1], [0.72, 5.9, -8.2]], 0.07, { material: 'chrome' });
m.linePair('peg', 'Pedaleira|Estribera|Foot peg', 'rod', 'wire', [[0.95, 2.3, -1.6], [1.0, 2.75, -1.7], [2.0, 2.75, -1.75]], 0.1, { material: 'chrome' });
m.hw('tail-lamp', 'Lanterna|Luz trasera|Tail light', 'rivet', 'rivet', { r: 0.34, ring: 'chrome' }, G.aim([0, 8.05, -7.93], [0, 0.1, -1]), { material: 'plasticRed', action: 'punch' });
m.line('stand', 'Descanso|Caballete|Stand', 'wire', 'wire', [[1.0, 2.35, -1.2], [1.8, 0.13, -2.0], [1.8, 0.13, -2.7], [0.95, 2.3, -1.3], [-0.95, 2.3, -1.3], [-1.8, 0.13, -2.7], [-1.8, 0.13, -2.0], [-1.0, 2.35, -1.2]], 0.12, { material: 'steelDark' });
export default m.done();
