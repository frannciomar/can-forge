import { model } from './lib/build.js';
import * as G from './lib/geo.js';
import { arcFender, steeringWire } from './lib/shapes.js';

const m = model('roadster-1928', 'car', 4, [10, 8, 23], 'Roadster 1928|Roadster 1928|1928 Roadster',
  'Nos anos 20 cada carroceria era batida à mão sobre moldes de madeira. Seu roadster segue a mesma ordem: chassi, capô, cabine, para-lamas.|En los años 20 cada carrocería se batía a mano sobre moldes de madera. Tu roadster sigue el mismo orden: chasis, capó, cabina, guardabarros.|In the 1920s every body was hand-beaten over wooden forms. Your roadster follows the same order: chassis, hood, cabin, fenders.',
  ['bradwell-lager', 'aurea-pils', 'granny-cocoa']);
const wr = 2.3, zf = 6.6, zb = -6.4, wx = 3.95;
for (const [k, z] of [['f', zf], ['b', zb]]) for (const s of ['R', 'L']) m.grp('w' + k + s, 'wheel', [s === 'R' ? wx : -wx, wr, z]);

m.sheet('chassis', 'Chassi|Chasis|Chassis', 'Dobre primeiro os lados compridos: eles formam as longarinas, que dão a resistência do chassi.|Dobla primero los lados largos: forman los largueros, que dan la resistencia del chasis.|Fold the long sides first: they become the rails that give the chassis its strength.', { stock: 'inner', ...G.boxNet(3.2, 17.3, 0.45, 3.2, 17.3, 0.1), place: G.F.bottom([0, 2.8, -0.36]) });
const sec = (k, z, y0 = 2.75) => { const h = [[2.3, 0], [2.3, 2.2], [1.15, 3.35], [0, 3.65]]; const r = h.map(([x, y]) => [x * k, y0 + y * k, z]); return [...r, ...r.slice(0, 3).reverse().map(([x, y, q]) => [-x, y, q])]; };
const back = sec(1, 1), front = sec(0.76, 8.3);
const hood = G.loft(back, front, { base: 2, radius: 0.12 });
m.sheet('hood', 'Capô facetado|Capó facetado|Faceted hood', 'Vinque as cinco linhas antes de dobrar qualquer uma: depois de curva, a chapa não aceita mais a régua.|Marca las cinco líneas antes de doblar ninguna: una vez curva, la chapa ya no acepta la regla.|Score all five lines before bending any: once it is curved, the sheet will not lie under a ruler.', hood);
const flat = (s) => s.map(([x, y]) => [x, y]);
const f2 = flat(front), inset = (s, k, c) => s.map(([x, y]) => [x * k, c + (y - c) * k]);
m.sheet('surround', 'Moldura do radiador|Marco del radiador|Radiator surround', 'cutHole', { stock: 'inner', outline: G.clean(f2), holes: [G.clean(inset(f2, 0.8, 4))], ops: [], place: G.F.front([0, 0, 8.36]) });
m.sheet('grille', 'Grade de malha|Parrilla de malla|Mesh grille', 'mesh', { stock: 'mesh', outline: G.clean(inset(f2, 0.92, 4)), ops: [], place: G.F.front([0, 0, 8.28]) });
m.sheet('cowl', 'Torpedo do painel|Torpedo del tablero|Scuttle', 'overlap', G.loft(sec(1.015, -0.6), sec(1.015, 1.15), { base: 2 }));
m.sheet('dash', 'Painel|Tablero|Dashboard', 'dryFit', { stock: 'inner', outline: G.clean(flat(back)), ops: [], place: G.F.back([0, 0, -0.45]) });
const path = [[-0.55, 4.95], [-1.1, 4.5], [-2.6, 4.45], [-3.4, 5.1], [-3.7, 5.85], [-7.6, 5.2], [-8.9, 3.9], [-9, 2.75], [-0.55, 2.75]];
m.sheetPair('side', 'Lateral da cabine|Lateral de la cabina|Cabin side', 'cutCurve', { outline: G.round(path.map(([z, y]) => [-z, y]).reverse(), [0, 0, 0, 0.05, 0.2, 0.6, 0.5, 0.5, 0.1]), ops: [], label: { u: 0.25, v: 0.5, scale: 0.6 }, place: G.F.right([2.3, 0, 0]) });
m.sheet('trunk', 'Tampa traseira|Tapa trasera|Rear deck', 'softBend', G.strip([[-3.62, 3.6], [-3.7, 5.87], [-7.6, 5.22], [-8.92, 3.9], [-9.02, 2.75]], { r: [0.2, 0.6, 0.5], hw: 2.33, base: 1, crown: 0.12 }));
m.sheet('seat', 'Banco|Asiento|Seat', 'Vincos paralelos imitam os gomos do couro. Marque-os com um pente de dentes largos.|Pliegues paralelos imitan los gajos del cuero. Márcalos con un peine de dientes anchos.|Parallel creases mimic tufted leather. Press them in with a wide-toothed comb.', { stock: 'inner', ...G.strip([[-0.9, 2.9], [-1, 3.8], [-2.8, 3.6], [-3.5, 5.75]], { r: [0.25, 0.4], hw: 2.2, base: 1 }), });
m.line('hoops', 'Arcos do encosto|Arcos del respaldo|Headrest hoops', 'wire', 'wire', [[1.65, 5.8, -4.2], [1.65, 6.7, -4.15], [1.5, 7.15, -4.15], [1.05, 7.3, -4.15], [0.6, 7.15, -4.15], [0.45, 6.7, -4.15], [0.45, 5.96, -4.2], [-0.45, 5.96, -4.2], [-0.45, 6.7, -4.15], [-0.6, 7.15, -4.15], [-1.05, 7.3, -4.15], [-1.5, 7.15, -4.15], [-1.65, 6.7, -4.15], [-1.65, 5.8, -4.2]], 0.13, { material: 'chrome' });
m.line('steering', 'Volante|Volante|Steering wheel', 'Um fio só faz a coluna, o raio e o aro. Enrole o aro em volta de um tubo de cola para sair redondo.|Un solo alambre hace la columna, el radio y el aro. Enrolla el aro en un tubo de pegamento para que salga redondo.|One wire makes the column, spoke and rim. Wind the rim around a glue tube to keep it round.', 'wire', steeringWire([0.95, 4.6, -0.4], [0.95, 5.33, -1.7], 0.85), 0.09, { material: 'plasticBlack' });
const A = [2.05, 5.2, 0.55], C = [1.75, 7.6, -0.1];
m.line('screen-frame', 'Moldura do para-brisa|Marco del parabrisas|Windscreen frame', 'Faça a curva dos dois cantos na mesma marca do alicate: assim o arco sai simétrico.|Haz la curva de las dos esquinas en la misma marca del alicate: así el arco sale simétrico.|Bend both corners at the same mark on your pliers so the hoop comes out symmetrical.', 'wire', [A, [2.05, 7.2, 0.0], [1.95, 7.5, -0.08], C, [-1.75, 7.6, -0.1], [-1.95, 7.5, -0.08], [-2.05, 7.2, 0], [-2.05, 5.2, 0.55]], 0.12, { material: 'plasticBlack' });
const sl = Math.hypot(2.15, 0.6);
m.sheet('screen', 'Vidro do para-brisa|Vidrio del parabrisas|Windscreen glass', 'pet', { stock: 'pet', outline: G.round([[1.95, 0.0], [1.95, sl], [-1.95, sl], [-1.95, 0.0], [-1.17, 0.83], [0, 1.15], [1.17, 0.83]], [0.05, 0.25, 0.25, 0.05, 0.1, 0.1, 0.1]), ops: [], place: G.axes([0, 5.4, 0.5], [1, 0, 0], [0, 2.15, -0.6]) });
m.sheetPair('fender-f', 'Para-lama dianteiro|Guardabarros delantero|Front fender', 'curl', { ...arcFender([wx, wr, zf], 2.75, 12, 150, 1.9, { endR: 0.7 }), label: { u: 0.25, v: 0.5, scale: 0.7 } }, {}, 'pair');
m.sheetPair('fender-b', 'Para-lama traseiro|Guardabarros trasero|Rear fender', 'softBend', { ...arcFender([wx, wr, zb], 2.75, 25, 165, 1.9, { endR: 0.7 }), label: { u: 0.75, v: 0.5, scale: 0.7 } }, {}, 'pair');
for (const [k, z, n] of [['f', zf, 'dianteiro|delantero|Front'], ['b', zb, 'traseiro|trasero|Rear']]) {
  const [p, e, i] = n.split('|');
  m.between('axle-' + k, `Eixo ${p}|Eje ${e}|${i} axle`, 'axle', 'rod', [-wx, wr, z], [wx, wr, z], { r: 0.16, diff: k === 'b' ? 0.5 : undefined, leaf: { x: 1.3, len: 3, h: 0.12 } }, { action: 'snip', material: 'steel' });
  const bx = k === 'f' ? 1.86 : 2.28; m.linePair('stay-' + k, `Suporte do para-lama ${p}|Soporte del guardabarros ${e}|${i} fender stay`, 'wire', 'wire', [[4.5, wr + 2.6, z], [3.1, wr + 2.6, z], [2.75, 4.2, z], [bx + 0.45, 3.5, z], [bx, 3.5, z]], 0.1, { material: 'plasticBlack' }); m.parts.at(-2).id = 'stay-' + k; // id antigo, já gravado em projetos salvos
}
m.sheet('apron', 'Avental dianteiro|Faldón delantero|Front apron', 'hem', { outline: G.clean([[-2.1, 0], ...G.arc(0, 0, 2.1, 2.5, 180, 360, 20).map(([x, y]) => [x, -y]).reverse().slice(1, -1).reverse(), [2.1, 0]]), ops: [{ type: 'curl', axis: 'y', radius: -5, center: 0 }], place: G.F.top([0, 2.78, 8.38]) });
m.hwPair('lamp', 'Farol de latão|Faro de latón|Brass headlight', 'headlight', 'headlight', { r: 0.95 }, G.aim([1.5, 3.9, 9.6], [0.05, 0.06, 1]), { material: 'brass', action: 'punch' });
m.linePair('lamp-post', 'Haste do farol|Soporte del faro|Headlight post', 'wire', 'wire', [[1.5, 2.72, 9.05], [1.5, 3.2, 9.2], [1.5, 3.7, 9.35], [1.5, 3.9, 9.62]], 0.13, { material: 'brass' });
m.hw('cap', 'Tampa do radiador|Tapón del radiador|Radiator cap', 'knob', 'knob', { r: 0.42 }, G.aim([0, 5.52, 8.0], [0, 1, 0]), { material: 'brass', action: 'screw' });
m.linePair('pipe', 'Escapamento flexível|Escape flexible|Flexible exhaust', 'hose', 'tube', [[1.98, 4.0, 5.2], [2.4, 4.0, 5.15], [2.8, 3.6, 4.4], [2.88, 2.9, 2.8], [2.8, 2.45, 0.6], [2.72, 2.4, -3.2]], 0.24, { material: 'plasticBlack' });
m.studsPair('rivets', 'Rebites do torpedo|Remaches del torpedo|Scuttle rivets', 'rivet', [[-0.45, 3.1], [-0.45, 3.9], [-0.45, 4.7], [1.0, 3.1], [1.0, 3.9], [1.0, 4.7]].map(([z, y]) => [2.355, y, z, 1, 0, 0]), 0.1, { material: 'brass', bolt: true });
const rl = (() => { const a = 38 * G.D; return [wx, wr + 2.77 * Math.sin(a), zb - 2.77 * Math.cos(a)]; })();
m.hwPair('tail-lamp', 'Lanterna|Luz trasera|Tail light', 'knob', 'rivet', { r: 0.3, ring: 'brass' }, G.aim(rl, [0, 0.62, -0.79]), { material: 'plasticRed', action: 'punch' });
m.hw('spare', 'Estepe|Rueda de auxilio|Spare wheel', 'wheel', 'canWheel', { r: 2.05, w: 0.9, hub: 'spokes', band: 'plasticWhite' }, G.F.back([0, 4.2, -9.5]), { action: 'punch' });
m.hwPair('wheel-f', 'Roda dianteira|Rueda delantera|Front wheel', 'wheel2', 'canWheel', { r: wr, w: 1.15, hub: 'spokes', band: 'plasticWhite' }, G.F.right([wx, wr, zf]), { action: 'punch', group: 'wf' }, 'wheel4');
m.hwPair('wheel-b', 'Roda traseira|Rueda trasera|Rear wheel', 'wheel3', 'canWheel', { r: wr, w: 1.15, hub: 'spokes', band: 'plasticWhite' }, G.F.right([wx, wr, zb]), { action: 'punch', group: 'wb' }, 'pair');
export default m.done();
