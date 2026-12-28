import { model } from './lib/build.js';
import * as G from './lib/geo.js';
import { arcFender, cap } from './lib/shapes.js';

const m = model('cafe-racer', 'motorcycle', 4, [6, 10.5, 19.5], 'Moto café racer|Moto café racer|Café racer motorcycle',
  'Café racers nasceram nos anos 50: motos comuns aliviadas ao máximo para correr de um café a outro. Menos peças, menos peso.|Las café racer nacieron en los años 50: motos comunes aligeradas al máximo para correr de un café a otro. Menos piezas, menos peso.|Café racers were born in the 1950s: ordinary bikes stripped bare to race between cafés. Fewer parts, less weight.',
  ['aurea-pils', 'voltrage', 'ruby-cola']);
const wr = 3.1, zf = 6.4, zb = -6.2;
m.grp('wf', 'wheel', [0, wr, zf]); m.grp('wb', 'wheel', [0, wr, zb]); 
const tr = (id, nm, tip, a, b, p, x) => m.between(id, nm, tip, 'cylinder', a, b, p, x);

m.linePair('frame', 'Berço do quadro|Cuna del chasis|Frame cradle', 'Desenhe a curva em tamanho real no papel e vá conferindo o arame sobre ela.|Dibuja la curva a tamaño real en papel y ve comprobando el alambre encima.|Draw the curve full size on paper and keep checking the wire against it.', 'wire', [[0.12, 8.5, 3.9], [0.55, 7.3, 3.5], [0.85, 4.6, 2.7], [0.85, 2.6, 2.1], [0.85, 2.3, 1.2], [0.85, 2.3, -1.2], [0.85, 3.2, -2.1], [0.85, 5.6, -2.3], [0.8, 7.4, -3.2], [0.75, 7.5, -4], [0.7, 7.45, -2.2], [0.5, 7.4, 0], [0.3, 8.1, 3.4], [0.12, 8.5, 3.9]], 0.15, { material: 'plasticBlack' });
tr('crankcase', 'Cárter|Cárter|Crankcase', 'grain', [-1.15, 3.7, 0.7], [1.15, 3.7, 0.7], { r: 1.35 }, { material: 'tin' });
tr('gearbox', 'Câmbio|Caja de cambios|Gearbox', 'capWheel', [-0.95, 3.7, -0.9], [0.95, 3.7, -0.9], { r: 0.95 }, { material: 'tin' });
m.hwPair('cover', 'Tampa do motor|Tapa del motor|Engine cover', 'bottom', 'canBottom', { r: 1.15, depth: 0.25 }, G.F.right([1.3, 3.7, 0.7]), { action: 'sand' });
tr('barrel', 'Cilindro|Cilindro|Cylinder barrel', 'dryFit', [0, 4.7, 0.9], [0, 7.05, 1.35], { r: 0.8 }, { material: 'steelDark' });
m.between('fins', 'Aletas|Aletas|Cooling fins', 'spring', 'spring', [0, 4.95, 0.95], [0, 6.75, 1.3], { r: 1.02, turns: 9 }, { action: 'twist', material: 'alu' });
m.hw('head', 'Cabeçote|Culata|Cylinder head', 'capWheel', 'capWheel', { r: 1.0, w: 0.5 }, G.aim([0, 7.0, 1.35], [0, 1, 0.19]), { action: 'punch', material: 'tin' });
m.sheet('tank', 'Tanque|Depósito|Fuel tank', 'cone', { ...G.tube([0, 7.95, -1.35], [0, 8.25, 3.0], 0.95, 1.5), label: { u: 0.25, v: 0.5, scale: 0.7, rot: 90 } });
m.sheet('tank-nose', 'Frente do tanque|Frente del depósito|Tank nose', 'dome', cap([0, 8.25, 2.97], [0, 0.07, 1], 1.5, 0.75));
m.sheet('tank-tail', 'Fundo do tanque|Fondo del depósito|Tank tail', 'dome', cap([0, 7.95, -1.33], [0, -0.07, -1], 0.95, 0.35));
m.hw('filler', 'Tampa do tanque|Tapón del depósito|Filler cap', 'knob', 'hubcap', { r: 0.42 }, G.aim([0, 9.66, 1.9], [0, 1, 0.1]), { material: 'chrome', action: 'screw' });
const seat = G.strip([[-1.3, 7.9], [-4.7, 7.65], [-5.7, 9.0], [-7.9, 8.1], [-7.7, 7.4]], { r: [0.7, 0.8, 0.3], hw: [0.8, 1.15, 1.15, 0.7, 0.5], base: 1, crown: 0.4, endR: [0.4, 0.2] });
m.sheet('seat', 'Banco com rabeta|Asiento con cola|Seat with hump', 'A rabeta segura o piloto na arrancada. Faça a dobra do encosto por último, já no lugar.|La cola sujeta al piloto al acelerar. Haz el pliegue del respaldo al final, ya en su sitio.|The hump holds the rider under acceleration. Make that bend last, with the seat in place.', seat);
m.sheetPair('plate', 'Placa de número|Placa de número|Number plate', 'cutCurve', { stock: 'inner', outline: G.ellipse(1.35, 1.0, 30), ops: [{ type: 'curl', axis: 'x', radius: -5, center: 0 }], place: G.F.right([1.05, 6.4, -3.1]) }, {}, 'pair');
m.betweenPair('fork', 'Garfo|Horquilla|Front fork', 'rod', 'cylinder', [0.8, 9.0, 3.95], [0.8, wr, zf], { r: 0.2 }, { material: 'chrome', action: 'snip' });
m.line('bars', 'Guidão|Manillar|Handlebar', 'wire', 'wire', [[2.7, 8.5, 3.0], [1.7, 8.65, 3.7], [0.9, 8.75, 4.1], [-0.9, 8.75, 4.1], [-1.7, 8.65, 3.7], [-2.7, 8.5, 3.0]], 0.14, { material: 'chrome' });
m.hw('lamp', 'Farol|Faro|Headlight', 'headlight', 'headlight', { r: 1.05 }, G.aim([0, 7.7, 4.72], [0, -0.05, 1]), { material: 'chrome', action: 'punch' });
m.betweenPair('swingarm', 'Balança|Basculante|Swingarm', 'rod', 'cylinder', [0.95, 3.4, -1.7], [0.95, wr, zb], { r: 0.17 }, { material: 'steelDark', action: 'snip' });
m.betweenPair('shock', 'Amortecedor|Amortiguador|Shock absorber', 'spring', 'spring', [1.05, 7.45, -3.9], [1.05, 3.2, -5.5], { r: 0.34, turns: 9 }, { material: 'chrome', action: 'twist' });
m.sheet('fender-f', 'Para-lama dianteiro|Guardabarros delantero|Front fender', 'curl', arcFender([0, wr, zf], 3.45, 45, 150, 1.25, { crown: 0.15 }));
m.sheet('fender-b', 'Para-lama traseiro|Guardabarros trasero|Rear fender', 'softBend', arcFender([0, wr, zb], 3.45, 55, 165, 1.35, { crown: 0.15 }));
m.linePair('header', 'Curva do escape|Codo del escape|Exhaust header', 'hose', 'tube', [[0.45, 6.5, 2.1], [0.75, 6.2, 2.9], [1.15, 4.9, 3.4], [1.4, 3.1, 2.7], [1.5, 2.1, 1.2], [1.55, 2.0, -1.4], [1.55, 2.1, -2.6]], 0.24, { material: 'chrome' });
m.betweenPair('muffler', 'Ponteira|Silenciador|Muffler', 'cone', 'cylinder', [1.55, 2.05, -2.3], [1.6, 2.7, -7.6], { r: 0.36, r2: 0.48 }, { material: 'chrome', action: 'bend' });
m.hw('rear-sprocket', 'Coroa|Corona|Rear sprocket', 'Conte os dentes: a coroa tem três vezes mais que o pinhão, então a roda gira três vezes mais devagar.|Cuenta los dientes: la corona tiene tres veces más que el piñón, así la rueda gira tres veces más lento.|Count the teeth: the rear has three times as many as the front, so the wheel turns three times slower.', 'gear', { r: 1.15, teeth: 24, t: 0.14 }, G.F.left([-0.72, wr, zb]), { material: 'brass', action: 'sand', group: 'wb' });
m.line('chain', 'Corrente|Cadena|Chain', 'thread', 'wire', [[-1.0, 4.28, -0.9], [-0.74, 4.27, zb], [-0.74, 3.9, zb - 0.85], [-0.74, 3.1, zb - 1.18], [-0.74, 2.3, zb - 0.85], [-0.74, 1.94, zb], [-1.0, 3.13, -0.9], [-1.0, 3.35, -0.45], [-1.0, 3.7, -0.33], [-1.0, 4.1, -0.5], [-1.0, 4.28, -0.9]], 0.09, { material: 'steelDark' });
for (const [k, z, a, t, t2] of [['f', zf, 'Roda dianteira|Rueda delantera|Front wheel', 'wheel', 'Cole as duas metades costas com costas: a roda fica bonita dos dois lados.|Pega las dos mitades espalda con espalda: la rueda luce bien por ambos lados.|Glue the two halves back to back so the wheel looks right from either side.'], ['b', zb, 'Roda traseira|Rueda trasera|Rear wheel', 'wheel2', 'wheel4']])
  m.hwPair('wheel-' + k, a, t, 'canWheel', { r: wr, w: 0.56, hub: 'spokes' }, G.F.right([0.28, wr, z]), { action: 'punch' }, t2), m.parts.slice(-2).forEach((p) => { p.group = 'w' + k; });
m.line('stand', 'Descanso|Caballete|Stand', 'wire', 'wire', [[1.0, 2.35, -1.2], [1.8, 0.13, -2.0], [1.8, 0.13, -2.7], [0.95, 2.3, -1.3], [-0.95, 2.3, -1.3], [-1.8, 0.13, -2.7], [-1.8, 0.13, -2.0], [-1.0, 2.35, -1.2]], 0.12, { material: 'steelDark' });
export default m.done();
