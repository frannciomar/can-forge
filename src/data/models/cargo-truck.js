import { model } from './lib/build.js';
import * as G from './lib/geo.js';
import { bumper, side, stripGlass, stripWindow } from './lib/shapes.js';

const m = model('cargo-truck', 'vehicle', 4, [8.5, 9.5, 23], 'Caminhão baú|Camión de carga|Cargo truck',
  'O baú de caminhão é uma lata gigante: chapas finas de alumínio que só ficam firmes porque o teto é curvo e as quinas são dobradas.|La caja de un camión es una lata gigante: chapas finas de aluminio que solo son firmes por el techo curvo y las esquinas dobladas.|A truck box is one giant can: thin aluminium sheets made rigid by a curved roof and folded corners.',
  ['mango-grove', 'polar-cola', 'nonna-tomato']);
const wr = 1.75, wx = 3.15, axles = { f: 7.1, m: -4.2, b: -7.9 };
for (const [k, z] of Object.entries(axles)) for (const s of ['R', 'L']) m.grp('w' + k + s, 'wheel', [s === 'R' ? wx : -wx, wr, z]);

m.sheet('frame', 'Longarinas|Largueros|Frame rails', 'foldRule', { stock: 'inner', ...G.boxNet(2.4, 19, 1.7, 2.4, 19, 0.1), place: G.F.bottom([0, 2.1, -0.6]) });
const sec = (k, z) => { const h = [[2.35, 2.9], [2.35, 5], [1.5, 5.75]].map(([x, y]) => [x * k, 2.9 + (y - 2.9) * k, z]); return [...h, ...h.slice().reverse().map(([x, y, q]) => [-x, y, q])]; };
m.sheet('hood', 'Capô|Capó|Hood', 'Capô mais estreito na frente dá impressão de força. Confira os dois lados com o mesmo gabarito.|Un capó más estrecho delante da impresión de fuerza. Comprueba ambos lados con la misma plantilla.|A hood that narrows forward looks powerful. Check both sides against one template.', G.loft(sec(1, 5), sec(0.86, 9.5), { base: 2, radius: 0.3 }));
const face = sec(0.86, 0).map(([x, y]) => [x, y]);
m.sheet('surround', 'Moldura da grade|Marco de la parrilla|Grille surround', 'cutHole', { stock: 'inner', outline: G.round(face, [0, 0, 0.2, 0.2, 0, 0]), holes: [G.rrect(2.9, 1.75, 0.3, 0, 4.1)], ops: [], place: G.F.front([0, 0, 9.55]) });
m.sheet('grille', 'Grade|Parrilla|Grille', 'mesh', { stock: 'mesh', outline: G.rrect(3.3, 2.1, 0.3, 0, 4.1), ops: [], place: G.F.front([0, 0, 9.48]) });
const P = [[5.2, 2.8], [5.2, 5.8], [4.3, 8.4], [1.4, 8.6], [1.1, 2.8]], R = [0.25, 0.8, 0.9];
const cab = G.strip(P, { r: R, hw: 3.1, base: 2, crown: 0.15 }); cab.holes = [stripWindow(cab, 1, 0.45, 0.4, 0.4), G.rrect(2.6, 1.3, 0.4, 0, cab.ys[3] + 1.6)];
m.sheet('cab', 'Casco da cabine|Casco de la cabina|Cab shell', 'foldBack', cab);
m.sheetPair('cab-side', 'Porta|Puerta|Cab door', 'cutHole', { ...side(G.profilePath(P, R), [[1.1, 2.8], [5.2, 2.8]], 3.1, [G.round([[4.75, 5.8], [4.05, 7.8], [1.95, 7.9], [1.85, 5.8]], 0.3)]), label: { u: 0.25, v: 0.5, scale: 0.5 } });
m.sheet('windscreen', 'Para-brisa|Parabrisas|Windscreen', 'pet', stripGlass(cab, 1, 0.25, 0.2));
const FP = [[9.5, 2.0], [9.2, 3.7], [7.4, 4.35], [5.4, 3.8], [4.3, 1.75], [1.1, 1.65]], fen = G.strip(FP, { r: [1, 1.8, 1.8, 0.8], hw: 1.0, base: 2, O: [3.2, 0, 0], endR: 0.35, crown: 0.12 });
m.sheetPair('fender', 'Para-lama com estribo|Guardabarros con estribo|Fender and step', 'Para-lama e estribo saem de uma tira só. Dobras largas, sobre um cabo de vassoura.|Guardabarros y estribo salen de una sola tira. Pliegues amplios, sobre un palo de escoba.|Fender and step come from a single strip. Make wide bends over a broom handle.', fen);
m.sheet('bumper', 'Para-choque|Parachoques|Bumper', 'hem', bumper(7.6, 0.8, 16, G.F.front([0, 2.35, 10.1])));
m.hwPair('lamp', 'Farol|Faro|Headlight', 'headlight', 'headlight', { r: 0.72 }, G.F.front([2.75, 4.55, 8.9]), { material: 'chrome', action: 'punch' });
m.hw('mascot', 'Enfeite do capô|Adorno del capó|Hood ornament', 'knob', 'knob', { r: 0.2 }, G.aim([0, 5.35, 9.2], [0, 1, 0.1]), { material: 'chrome' });
m.betweenPair('stack', 'Escapamento vertical|Escape vertical|Exhaust stack', 'tubeRod', 'cylinder', [2.35, 2.9, 0.72], [2.35, 10, 0.72], { r: 0.24 }, { material: 'chrome', action: 'bend' });
m.sheet('floor', 'Assoalho do baú|Piso de la caja|Box floor', 'dryFit', { stock: 'inner', ...G.boxNet(6.2, 10.6, 0.5, 6.2, 10.6, 0.1), place: G.F.bottom([0, 3.72, -5.2]) });
const BX = [[3.2, 3.9], [3.2, 9], [-3.2, 9], [-3.2, 3.9]];
m.sheet('box', 'Baú|Caja|Cargo box', 'print', { ...G.strip(BX, { r: 1.3, hw: 5.45, U: [1, 0, 0], O: [0, 0, -5.2] }), label: { u: 0.25, v: 0.5, rot: 90 } });
const end = G.clean(G.profilePath(BX, 1.3, 8));
m.sheet('box-front', 'Frente do baú|Frente de la caja|Box front', 'cutCurve', { outline: end, ops: [], place: G.F.front([0, 0, 0.23]) });
m.sheet('box-doors', 'Portas traseiras|Puertas traseras|Rear doors', 'rib', { stock: 'inner', outline: G.flipX(end), ops: [{ type: 'fold', line: [[0, 3], [0, 10]], angle: 4, radius: 0.1 }], place: G.F.back([0, 0, -10.63]) });
m.line('latch', 'Trinco|Cerrojo|Door latch', 'wire', 'wire', [[-0.35, 8.2, -10.62], [-0.35, 8.1, -10.85], [-0.35, 6.4, -10.85], [0.35, 6.4, -10.85], [0.35, 4.8, -10.85], [0.35, 4.7, -10.62]], 0.08, { material: 'chrome' });
m.betweenPair('tank', 'Tanque|Depósito|Fuel tank', 'canBody', 'canBody', [2.35, 2.75, -2.1], [2.35, 2.75, 0.4], { r: 0.85 }, { material: 'print', action: 'sand' });
m.hwPair('tail-lamp', 'Lanterna|Luz trasera|Tail light', 'knob', 'knob', { r: 0.26 }, G.aim([2.6, 4.3, -10.65], [0, 0, -1]), { material: 'plasticRed' });
for (const [k, z] of Object.entries(axles)) m.between('axle-' + k, { f: 'Eixo dianteiro|Eje delantero|Front axle', m: 'Eixo do meio|Eje central|Middle axle', b: 'Eixo traseiro|Eje trasero|Rear axle' }[k], { f: 'axle', m: 'rod', b: 'wheel2' }[k], 'rod', [-wx, wr, z], [wx, wr, z], { r: 0.38 }, { action: 'snip', material: 'steel' });
m.hwPair('wheel-f', 'Roda dianteira|Rueda delantera|Front wheel', 'wheel', 'canWheel', { r: wr, w: 1 }, G.F.right([wx, wr, axles.f]), { action: 'punch', group: 'wf' }, 'wheel4');
m.hwPair('wheel-m', 'Roda do meio|Rueda central|Middle wheel', 'wheel3', 'canWheel', { r: wr, w: 1.1 }, G.F.right([wx, wr, axles.m]), { action: 'punch', group: 'wm' });
m.hwPair('wheel-b', 'Roda traseira|Rueda trasera|Rear wheel', 'wheel2', 'canWheel', { r: wr, w: 1.1 }, G.F.right([wx, wr, axles.b]), { action: 'punch', group: 'wb' });
export default m.done();
