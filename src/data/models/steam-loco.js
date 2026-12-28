import { model } from './lib/build.js';
import * as G from './lib/geo.js';

const m = model('steam-loco', 'train', 5, [7.5, 11.5, 23], 'Locomotiva a vapor|Locomotora de vapor|Steam locomotive',
  'A caldeira é uma lata sob pressão. O cilindro resiste porque a força se distribui por igual em toda a volta: não há canto para rasgar.|La caldera es una lata a presión. El cilindro resiste porque la fuerza se reparte por igual en toda la vuelta: no hay esquina que rasgar.|A boiler is a can under pressure. A cylinder survives because the force spreads evenly all the way round: there is no corner to tear.',
  ['roadking-oil', 'granny-cocoa', 'nonna-tomato']);
const R = 1.95, r2 = 1.0, ax = [4.2, 0.1, -4.0], gx = 2.05, by = 5.6;
ax.forEach((z, i) => { for (const s of ['R', 'L']) m.grp(`w${i + 1}${s}`, 'wheel', [s === 'R' ? gx : -gx, R, z]); });
for (const s of ['R', 'L']) m.grp('wl' + s, 'wheel', [s === 'R' ? 1.95 : -1.95, r2, 8.6], [1, 0, 0], { ratio: 1.95 });

m.sheet('frame', 'Chassi|Chasis|Frame', 'foldRule', { stock: 'inner', ...G.boxNet(3.1, 19, 1.5, 3.1, 19, 0.1), place: G.F.bottom([0, 1.9, 0.6]) });
m.between('boiler', 'Caldeira|Caldera|Boiler', 'canBody', 'canBody', [0, by, -3], [0, by, 8.4], { r: 2.15 }, { material: 'print', action: 'sand' });
m.between('smokebox', 'Caixa de fumaça|Caja de humo|Smokebox', 'curl', 'cylinder', [0, by, 7.9], [0, by, 10.1], { r: 2.2 }, { material: 'steelDark' });
m.hw('door', 'Porta da caixa de fumaça|Puerta de la caja de humo|Smokebox door', 'bottom', 'canBottom', { r: 1.85, depth: -0.45 }, G.F.front([0, by, 10.15]), { action: 'sand' });
m.hw('door-knob', 'Trava da porta|Cierre de la puerta|Door handle', 'knob', 'knob', { r: 0.28 }, G.F.front([0, by, 10.5]), { material: 'brass', action: 'screw' });
[[4.9, 'rivet']].forEach(([z, t], i) => m.hw('band-' + (i + 1), 'Cinta da caldeira|Banda de la caldera|Boiler band', t, 'ring', { r: 2.17, t: 0.08 }, G.F.front([0, by, z]), { material: 'brass' }));
m.between('chimney', 'Chaminé|Chimenea|Chimney', 'Alargue a boca da chaminé girando um cone de madeira por dentro, sem bater.|Abocina la boca de la chimenea girando un cono de madera por dentro, sin golpear.|Flare the chimney mouth by twisting a wooden cone inside it, no hammering.', 'cylinder', [0, 7.4, 8.9], [0, 10.6, 8.9], { r: 0.58, r2: 0.98, open: true }, { material: 'steelDark', action: 'bend' });
m.hw('dome-1', 'Domo de vapor|Domo de vapor|Steam dome', 'knob', 'dome', { r: 0.9, h: 1.55, skirt: 0.3 }, G.aim([0, 7.73, 3.0], [0, 1, 0]), { material: 'brass' });
m.hw('dome-2', 'Areeiro|Arenero|Sand dome', 'O areeiro soltava areia nos trilhos para as rodas não patinarem na subida.|El arenero soltaba arena en los rieles para que las ruedas no patinaran cuesta arriba.|The sand dome dropped sand on the rails so the wheels would not slip uphill.', 'dome', { r: 0.72, h: 1.15, skirt: 0.22 }, G.aim([0, 7.73, 0.2], [0, 1, 0]), { material: 'copper' });
m.hw('bell', 'Sino|Campana|Bell', 'capWheel', 'bell', { r: 0.52, h: 0.95 }, G.aim([0, 7.93, 6.4], [0, 1, 0]), { material: 'brass' });
m.line('bell-frame', 'Suporte do sino|Soporte de la campana|Bell frame', 'wire', 'wire', [[0.7, 7.5, 6.4], [0.7, 8.7, 6.4], [0.5, 8.95, 6.4], [-0.5, 8.95, 6.4], [-0.7, 8.7, 6.4], [-0.7, 7.5, 6.4]], 0.08);
// cabine
const cz0 = -8.3, cz1 = -2.7, cx = 2.75;
m.sheet('cab-front', 'Parede da cabine|Pared de la cabina|Cab front wall', 'cutHole', { outline: G.clean([[-cx, 4.02], [cx, 4.02], [cx, 8.9], ...G.arc(0, 8.9, cx, 0.95, 0, 180, 16), [-cx, 8.9]]), holes: [G.ellipse(0.55, 0.62, 20, 1.85, 8.25), G.ellipse(0.55, 0.62, 20, -1.85, 8.25)], ops: [], place: G.F.front([0, 0, cz1]) });
m.sheetPair('cab-side', 'Lateral da cabine|Lateral de la cabina|Cab side', 'cutHole', { outline: G.round([[-cz1, 4.02], [-cz1, 8.92], [-cz0, 8.92], [-cz0, 6.1], [-cz0 - 0.9, 5.4], [-cz0 - 0.9, 4.02]], [0, 0, 0, 0.6, 0.6, 0]), holes: [G.rrect(2.2, 1.9, 0.3, 4.5, 7.35)], ops: [], label: { u: 0.25, v: 0.5, scale: 0.6, rot: 0 }, place: G.F.right([cx, 0, 0]) });
const ra = Math.asin(3.1 / 5.6);
m.sheet('roof', 'Teto da cabine|Techo de la cabina|Cab roof', 'curl', { outline: G.rrect(2 * 5.6 * ra, 6.6, 0.2), ops: [{ type: 'curl', axis: 'x', radius: -5.6, center: 0 }], place: G.F.top([0, 9.92, -5.6]) });
m.sheet('cab-floor', 'Piso e carvoeira|Piso y carbonera|Floor and bunker', 'foldRule', { stock: 'inner', ...G.strip([[cz1, 4.06], [-9.4, 4.06], [-9.4, 6.2]], { r: 0.15, hw: 2.7, base: 0 }) });
m.sheet('bunker', 'Traseira|Trasera|Rear panel', 'print', { ...G.strip([[-8.2, 6.1], [-9.45, 6.25], [-9.55, 2.6]], { r: 0.4, hw: 2.75, base: 1 }), label: { u: 0.25, v: 0.5, scale: 0.6 } });
m.sheetPair('board', 'Passadiço|Pasarela|Running board', 'hem', { stock: 'inner', outline: G.rrect(1.5, 11.6, 0.15), holes: [G.ellipse(0.25, 0.25, 16, -0.19, 4.08)], ops: [{ type: 'fold', line: [[-0.5, -7], [-0.5, 7]], angle: -85, radius: 0.1 }], place: G.F.top([2.3, 4.15, 3.1]) });
m.betweenPair('cylinder', 'Cilindro a vapor|Cilindro de vapor|Steam cylinder', 'grain', 'cylinder', [2.45, 2.75, 6.25], [2.45, 2.75, 8.1], { r: 0.8 }, { material: 'print', action: 'bend' });
m.betweenPair('piston', 'Haste do pistão|Vástago del pistón|Piston rod', 'rod', 'cylinder', [2.75, 2.67, 6.3], [2.75, 1.75, 0.2], { r: 0.13 }, { material: 'chrome', action: 'snip' });
const bar = G.clean([...G.arc(-ax[0], 0, 0.42, 0.42, 90, 270, 8), ...[[-ax[1] - 0.4, -0.17], [-ax[1], -0.42], [-ax[1] + 0.4, -0.17]], ...G.arc(-ax[2], 0, 0.42, 0.42, -90, 90, 8), ...[[-ax[1] + 0.4, 0.17], [-ax[1], 0.42], [-ax[1] - 0.4, 0.17]]].map(([x, y]) => [x, y]));
m.sheetPair('siderod', 'Biela de acoplamento|Biela de acoplamiento|Coupling rod', 'Meça a distância entre os centros das rodas com compasso. Um milímetro errado e o conjunto trava.|Mide la distancia entre centros de rueda con un compás. Un milímetro de error y todo se traba.|Measure wheel-centre spacing with dividers. One millimetre off and the whole set locks up.', { stock: 'inner', outline: bar, ops: [], place: G.F.right([2.88, R, 0]) }, {}, 'rivet');
m.sheet('beam', 'Viga dianteira|Viga delantera|Buffer beam', 'foldBack', { ...G.boxNet(5.6, 1.3, 0.7, 5.6, 1.3, 0.1), place: G.F.front([0, 3.3, 10.8]) });
// limpa-trilhos: cunha de duas faces inclinadas, com bordas inferior e superior niveladas
const pa = 38 * G.D, pt = 28 * G.D, lift = (x) => Math.abs(x) * Math.sin(pa) * Math.tan(pt), at = (x, y) => [x, y + lift(x)];
const slots = [0.7, 1.35, 2.0, 2.65].flatMap((x) => [1, -1].map((s) => G.ccw([at(s * (x - 0.17), 0.35), at(s * (x + 0.17), 0.35), at(s * (x + 0.12), 1.85), at(s * (x - 0.12), 1.85)])));
const pw = { outline: G.clean([at(-3.3, 0), [0, 0], at(3.3, 0), at(3.0, 2.3), [0, 2.3], at(-3.0, 2.3)]), holes: slots, ops: [{ type: 'fold', line: [[0, 6], [0, -2]], angle: -76, radius: 0.12 }],
  place: G.axes([0, 0.4, 12.5], [Math.cos(pa), Math.sin(pa) * Math.sin(pt), Math.sin(pa) * Math.cos(pt)], [0, Math.cos(pt), -Math.sin(pt)]) };
m.sheet('cowcatcher', 'Limpa-trilhos|Quitapiedras|Cowcatcher', 'Abra primeiro as frestas, com a chapa ainda plana. Depois de dobrada não há apoio para o estilete.|Abre primero las ranuras con la chapa aún plana. Una vez doblada no hay apoyo para el cúter.|Cut the slots first while the sheet is flat. Once folded there is nothing to support the knife.', { stock: 'inner', ...pw });
m.studs('smokebox-rivets', 'Rebites da caixa de fumaça|Remaches de la caja de humo|Smokebox rivets', 'rivet', [8.12, 9.9].flatMap((z) => Array.from({ length: 16 }, (_, i) => (i * 22.5 + 11.25) * G.D).map((a) => [Math.cos(a) * 2.2, by + Math.sin(a) * 2.2, z, Math.cos(a), Math.sin(a), 0])), 0.085, { material: 'steel' });
m.studsPair('cab-rivets', 'Rebites da cabine|Remaches de la cabina|Cab rivets', 'rivet', [...[-3.1, -4.35, -5.6, -6.85, -8.1, -8.9].map((z) => [2.768, 4.3, z, 1, 0, 0]), ...[5.5, 6.7, 7.9].map((y) => [2.768, y, -2.95, 1, 0, 0])], 0.08, { material: 'brass' });
m.sheet('firebox', 'Fornalha|Hogar|Firebox', 'foldRule', { stock: 'inner', ...G.boxNet(2.9, 5.6, 0.64, 2.9, 5.6, 0.1), place: G.F.bottom([0, 3.4, -5.7]) });
m.hwPair('buffer', 'Para-choque|Tope|Buffer', 'knob', 'knob', { r: 0.42 }, G.F.front([2.1, 3.3, 10.8]), { material: 'steel', action: 'screw' });
m.line('coupler', 'Engate traseiro|Enganche trasero|Rear coupler', 'wire', 'wire', [[0.3, 2.5, -8.8], [0.3, 2.5, -9.9], [0, 2.5, -10.3], [-0.3, 2.5, -9.9], [-0.3, 2.5, -8.8]], 0.12, { material: 'steelDark' });
m.hw('lamp', 'Farol|Faro|Headlamp', 'headlight', 'headlight', { r: 0.7 }, G.F.front([0, 8.05, 9.95]), { material: 'brass', action: 'punch' });
m.linePair('handrail', 'Corrimão|Pasamanos|Handrail', 'wire', 'wire', [[2.05, 6.55, 9.6], [2.3, 6.6, 9.4], [2.3, 6.6, -2.4], [2.2, 6.55, -2.68]], 0.07, { material: 'brass' });
m.linePair('steampipe', 'Tubo de vapor|Tubo de vapor|Steam pipe', 'hose', 'tube', [[0.95, 7.5, 7.5], [1.9, 7.0, 7.4], [2.5, 5.6, 7.3], [2.5, 4.3, 7.2], [2.45, 3.4, 7.1]], 0.18, { material: 'copper' });
const wt = ['wheel', 'wheel2', 'wheel3'], wn = ['Roda motriz dianteira|Rueda motriz delantera|Front driving wheel', 'Roda motriz central|Rueda motriz central|Middle driving wheel', 'Roda motriz traseira|Rueda motriz trasera|Rear driving wheel'];
ax.forEach((z, i) => m.hwPair('wheel-' + (i + 1), wn[i], wt[i], 'canWheel', { r: R, w: 0.95, hub: 'spokes', tread: 'rail' }, G.F.right([gx, R, z]), { action: 'punch', group: 'w' + (i + 1) }, ['wheel4', 'pair', 'mirror'][i]));
m.hwPair('wheel-l', 'Roda guia|Rueda guía|Leading wheel', 'capWheel', 'canWheel', { r: r2, w: 0.75, hub: 'spokes', tread: 'rail' }, G.F.right([1.95, r2, 8.6]), { action: 'punch', group: 'wl' }, 'axle');
export default m.done();
