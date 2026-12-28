import { model } from './lib/build.js';
import * as G from './lib/geo.js';
import { arcFender } from './lib/shapes.js';

const m = model('farm-tractor', 'vehicle', 3, [9.5, 9.5, 14.5], 'Trator de fazenda|Tractor de granja|Farm tractor',
  'A roda de trás é grande por dois motivos: espalha o peso na terra fofa e age como alavanca, trocando velocidade por força.|La rueda trasera es grande por dos motivos: reparte el peso en tierra blanda y actúa como palanca, cambiando velocidad por fuerza.|The rear wheels are big for two reasons: they spread weight on soft soil and act as levers, trading speed for pull.',
  ['nonna-tomato', 'ruby-cola', 'lima-splash']);
const RW = 3.3, FW = 1.65, zb = -3.4, zf = 4.9;
for (const s of ['R', 'L']) { const k = s === 'R' ? 1 : -1; m.grp('wb' + s, 'wheel', [3.55 * k, RW, zb], [1, 0, 0], { ratio: 0.5 }); m.grp('wf' + s, 'wheel', [2.45 * k, FW, zf]); }
m.grp('pulley', 'gear', [1.95, 4.1, 0.2], [1, 0, 0]);

m.sheet('chassis', 'Chassi|Chasis|Chassis', 'foldRule', { stock: 'inner', ...G.boxNet(2, 10.2, 1.5, 2, 10.2, 0.12), place: G.F.bottom([0, 1.85, 0.9]) });
const H = [[1.55, 3.2], [1.55, 6], [-1.55, 6], [-1.55, 3.2]];
const hood = G.strip(H, { r: 0.75, hw: 3.4, U: [1, 0, 0], O: [0, 0, 2.7] });
m.sheet('hood', 'Capô do motor|Capó del motor|Engine hood', 'softBend', hood);
const face = [...G.profilePath(H, 0.75, 7)], ff = face.map(([x, y]) => [x, y]);
m.sheet('front', 'Moldura da grade|Marco de la parrilla|Grille surround', 'cutHole', { stock: 'inner', outline: G.clean(ff), holes: [G.round([[1.15, 3.55], [1.15, 5.6], [-1.15, 5.6], [-1.15, 3.55]], 0.45)], ops: [], place: G.F.front([0, 0, 6.1]) });
m.sheet('grille', 'Grade|Parrilla|Grille', 'mesh', { stock: 'mesh', outline: G.rrect(2.6, 2.4, 0.3, 0, 4.57), ops: [], place: G.F.front([0, 0, 6.03]) });
m.sheet('dash', 'Painel|Tablero|Dashboard', 'dryFit', { outline: G.clean(ff.map(([x, y]) => [-x, y])), ops: [], place: G.F.back([0, 0, -0.7]) });
m.sheet('floor', 'Plataforma|Plataforma|Footplate', 'hem', { stock: 'inner', outline: G.rrect(4.9, 2.6, 0.3), ops: [{ type: 'fold', line: [[-2.45, 0.95], [2.45, 0.95]], angle: 50, radius: 0.2 }], place: G.F.top([0, 3.38, -1.6]) });
m.between('rear-axle', 'Eixo traseiro|Eje trasero|Rear axle housing', 'grain', 'cylinder', [-2.75, RW, zb], [2.75, RW, zb], { r: 0.95 }, { material: 'tin' });
m.between('front-axle', 'Eixo dianteiro|Eje delantero|Front axle', 'axle', 'rod', [-2.4, FW + 0.2, zf], [2.4, FW + 0.2, zf], { r: 0.22 }, { material: 'steel', action: 'snip' });
const fd = arcFender([3.55, RW, zb], 3.75, 22, 172, 2.1);
m.sheetPair('fender', 'Para-lama|Guardabarros|Fender', 'curl', fd);
const ar = (r, a, b, n) => G.arc(-zb, RW, r, r, 180 - a, 180 - b, n);
m.sheetPair('fender-side', 'Lateral do para-lama|Lateral del guardabarros|Fender side', 'cutCurve', { outline: G.clean([...ar(3.75, 22, 172, 24), ...G.round([[-zb + 3.4, 3.3], [-zb - 1, 3.3], [-zb - 2.2, 3.4]], [0, 0, 0])]), ops: [], place: G.F.right([2.5, 0, 0]) }, {}, 'pair');
m.hw('seat-spring', 'Mola do banco|Muelle del asiento|Seat spring', 'spring', 'spring', { r: 0.42, len: 1.15, turns: 5 }, G.aim([0, 4.8, -2.9], [0, 1, 0]), { action: 'twist', material: 'steel' });
m.sheet('seat', 'Banco|Asiento|Seat', 'Banco de trator antigo é uma concha de metal sobre uma mola: conforto simples que ninguém precisa estofar.|El asiento de un tractor antiguo es una concha de metal sobre un muelle: comodidad simple sin tapizado.|An old tractor seat is a metal scoop on a spring: simple comfort with no upholstery.',
  { ...G.strip([[-1.9, 5.3], [-3.3, 5.35], [-4, 7]], { r: 0.7, hw: [1.0, 1.15, 0.85], endR: 0.7, base: 0 }) });
m.between('column', 'Coluna de direção|Columna de dirección|Steering column', 'rod', 'rod', [0, 5.2, -0.6], [0, 6.75, -1.45], { r: 0.13 }, { material: 'steel', action: 'snip' });
m.hw('steering', 'Volante|Volante|Steering wheel', 'ring', 'ring', { r: 0.95, t: 0.13 }, G.aim([0, 6.8, -1.48], [0, 0.88, -0.48]), { material: 'plasticBlack' });
m.hw('steering-hub', 'Raios do volante|Radios del volante|Steering spokes', 'tab', 'tab', { s: 1.75 }, G.aim([0, 6.78, -1.47], [0, 0.88, -0.48]), { material: 'chrome', action: 'twist' });
m.between('exhaust', 'Escapamento|Escape|Exhaust stack', 'tubeRod', 'cylinder', [0.75, 5.9, 4.1], [0.75, 8.8, 4.1], { r: 0.38, r2: 0.2 }, { material: 'steel' });
m.between('air-cleaner', 'Filtro de ar|Filtro de aire|Air cleaner', 'capWheel', 'cylinder', [-0.75, 5.9, 3.2], [-0.75, 7.1, 3.2], { r: 0.36 }, { material: 'brass' });
m.line('manifold', 'Tubo do motor|Tubo del motor|Engine pipe', 'hose', 'tube', [[1.5, 4.2, 4.7], [2.0, 4.0, 4.5], [2.05, 3.3, 3.7], [1.85, 2.9, 2.4], [1, 2.7, 1.6]], 0.17, { material: 'copper' });
m.hwPair('lamp', 'Farol|Faro|Headlight', 'headlight', 'headlight', { r: 0.58 }, G.F.front([2.0, 5.35, 5.6]), { material: 'chrome', action: 'punch' });
m.hw('pulley', 'Polia|Polea|Belt pulley', 'gear', 'gear', { r: 0.85, teeth: 14, t: 0.5 }, G.F.right([1.85, 4.1, 0.2]), { material: 'brass', action: 'sand', group: 'pulley' });
m.hwPair('wheel-f', 'Roda dianteira|Rueda delantera|Front wheel', 'wheel', 'canWheel', { r: FW, w: 0.95 }, G.F.right([2.45, FW, zf]), { action: 'punch', group: 'wf' }, 'wheel2');
m.hwPair('wheel-b', 'Roda grande|Rueda grande|Big rear wheel', 'wheel3', 'canWheel', { r: RW, w: 1.7 }, G.F.right([3.55, RW, zb]), { action: 'punch', group: 'wb' }, 'wheel4');
export default m.done();
