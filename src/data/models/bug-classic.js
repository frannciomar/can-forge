import { model } from './lib/build.js';
import * as G from './lib/geo.js';
import { bottomLine, bowlFender, bumper, seatOn, shapedSide, stripGlass, stripWindow } from './lib/shapes.js';

const m = model('bug-classic', 'car', 3, [9.5, 9, 19.5], 'Besouro clássico|Escarabajo clásico|Classic Beetle',
  'Painéis abaulados não são só bonitos: a curva deixa a chapa fina muito mais rígida. Por isso carros antigos têm para-lamas tão redondos.|Los paneles abombados no son solo bonitos: la curva vuelve mucho más rígida la chapa fina. Por eso los coches antiguos tienen guardabarros tan redondos.|Domed panels are not just pretty: curvature makes thin sheet far stiffer. That is why old cars have such round fenders.',
  ['verdant-lager', 'lima-splash', 'ruby-cola']);
const wz = 5.7, wr = 1.95;
for (const [k, z] of [['f', wz], ['b', -wz]]) for (const s of ['R', 'L']) m.grp('w' + k + s, 'wheel', [s === 'R' ? 3.25 : -3.25, wr, z]);

const P = [[8.7, 1.8], [8.75, 3.5], [7.2, 5.2], [2.7, 5.95], [0.9, 8.35], [-2.6, 8.75], [-6.1, 7.0], [-8.6, 4], [-9, 1.8]];
const R = [1.6, 2.6, 0.5, 1.3, 4.2, 4.5, 2.5], path = G.profilePath(P, R, 8);
const TF = 10, TB = 11, ops = [{ type: 'fold', line: [[-2.7, 0], [-2.7, 9]], angle: -TF, radius: 4 }, { type: 'fold', line: [[3.6, 9], [3.6, 0]], angle: -TB, radius: 5 }, { type: 'curl', axis: 'y', radius: -15, center: 4.2 }];
const door = G.round([[1.75, 5.95], [0.45, 7.75], [-1.6, 7.95], [-1.75, 5.85]], 0.4), quarter = G.round([[-2.35, 5.85], [-2.2, 7.9], [-4.4, 7.2], [-5.5, 5.8]], [0.4, 0.4, 0.9, 0.7]);
const S = shapedSide({ x: 3, ops, path, bottom: bottomLine(-9, 8.7, 1.8, [{ z: -wz, y: wr, r: 2.5 }, { z: wz, y: wr, r: 2.5 }]), holes: [door, quarter] });
const hw = P.map(([z, y]) => S.at(z, y));
const part = (a, b, o) => G.strip(P.slice(a, b + 1), { r: R.slice(a, b - 1), hw: hw.slice(a, b + 1).map((w) => w + 0.04), ...o });

m.sheetPair('side', 'Lateral com janelas|Lateral con ventanas|Side with windows', 'print', S);
const roof = part(3, 6, { base: 1, crown: 0.5 }); roof.holes = [stripWindow(roof, 0, 0.42, 0.4, 0.5)];
const hood = part(0, 3, { base: 2, crown: 0.6 });
m.sheet('hood', 'Capô|Capó|Hood', 'dome', hood);
m.sheet('roof', 'Teto e moldura do para-brisa|Techo y marco del parabrisas|Roof and windscreen frame', 'softBend', roof);
const rear = part(5, 8, { base: 1, crown: 0.5 }), rw = rear.ys[0], cut = (sx) => G.round([[sx * 0.18, rw + 0.9], [sx * 1.3, rw + 0.95], [sx * 1.15, rw + 1.95], [sx * 0.18, rw + 2.1]], [0.1, 0.45, 0.5, 0.1]);
rear.holes = [cut(1), cut(-1)];
m.sheet('tail', 'Traseira com vidro bipartido|Trasera con luneta partida|Tail with split window', 'Dois recortes pequenos com uma coluna no meio: era assim nos primeiros anos, porque vidro curvo custava caro.|Dos recortes pequeños con una columna en medio: así era en los primeros años, porque el vidrio curvo era caro.|Two small cut-outs with a bar between: early cars had this because curved glass was expensive.', rear);
m.sheet('windscreen', 'Para-brisa|Parabrisas|Windscreen', 'pet', stripGlass(roof, 0, 0.2, 0.15));
m.sheetPair('glass', 'Vidros laterais|Vidrios laterales|Side glass', 'pet', S.pane(G.round([[2.0, 5.75], [0.5, 8.0], [-2, 8.15], [-4.6, 7.4], [-5.8, 5.6]], 0.4)), {}, 'petFold');
const fender = (rx, ry) => ({ outline: bowlFender(rx, ry, 2.2, 0, -0.35), ops: [{ type: 'dome', rx, ry, depth: 3.7 }] });
const yaw = (x, z, deg) => { const a = deg * G.D; return G.axes([x, wr, z], [Math.sin(a), 0, -Math.cos(a)], [0, 1, 0]); }; // acompanha o afunilamento do corpo
m.sheetPair('fender-f', 'Para-lama dianteiro|Guardabarros delantero|Front fender', 'dome', { ...fender(3.35, 3.3), place: yaw(5.75, wz, TF) }, {}, 'pair');
m.sheetPair('fender-b', 'Para-lama traseiro|Guardabarros trasero|Rear fender', 'Trabalhe a colher em espiral e vire a peça sempre: um ponto só esticado demais rasga.|Trabaja la cuchara en espiral y gira siempre la pieza: un punto demasiado estirado se rompe.|Work the spoon in a spiral and keep turning the part: over-stretch one spot and it tears.', { ...fender(3.3, 3.25), place: yaw(5.8, -wz, -TB) }, {}, 'pair');
m.sheetPair('board', 'Estribo|Estribo|Running board', 'foldRule', { stock: 'inner', outline: G.rrect(6.4, 2, 0.15), ops: [{ type: 'fold', line: [[3.2, -0.55], [-3.2, -0.55]], angle: -80, radius: 0.12 }], place: G.axes([3.45, 1.75, 0], [0, 0, -1], [-1, 0, 0]) });
m.sheet('bumper-f', 'Para-choque dianteiro|Parachoques delantero|Front bumper', 'Use o verso prateado da lata: polido com palha de aço ele imita cromo.|Usa el reverso plateado de la lata: pulido con lana de acero imita el cromo.|Use the bare inside of the can: polished with steel wool it passes for chrome.', bumper(9.4, 0.75, 7.5, G.F.front([0, 2, 9.35])));
m.sheet('bumper-b', 'Para-choque traseiro|Parachoques trasero|Rear bumper', 'hem', bumper(9, 0.75, 7.5, G.F.back([0, 2, -9.45])));
m.hwPair('lamp', 'Farol|Faro|Headlight', 'headlight', 'headlight', { r: 0.85 }, G.aim([3.05, 3.95, 7.75], [0.08, 0.1, 1]), { material: 'chrome', action: 'punch' });
const tl = seatOn({ ...fender(3.3, 3.25), place: yaw(5.8, -wz, -TB) }, 2.15, 1.75);
m.hwPair('tail-lamp', 'Lanterna|Luz trasera|Tail light', 'rivet', 'rivet', { r: 0.42 }, G.aim(tl.p, tl.n), { material: 'plasticRed' });
m.linePair('handle', 'Maçaneta|Manija|Door handle', 'wire', 'wire', [[2.98, 5.05, -1.55], [3.16, 5.05, -1.5], [3.16, 5.05, -0.75], [2.98, 5.05, -0.7]], 0.07, { material: 'chrome' });
m.hwPair('wheel-f', 'Roda dianteira|Rueda delantera|Front wheel', 'wheel', 'canWheel', { r: wr, w: 1.15 }, G.F.right([3.25, wr, wz]), { action: 'punch', group: 'wf' }, 'wheel2');
m.hwPair('wheel-b', 'Roda traseira|Rueda trasera|Rear wheel', 'wheel3', 'canWheel', { r: wr, w: 1.15 }, G.F.right([3.25, wr, -wz]), { action: 'punch', group: 'wb' }, 'wheel4');
export default m.done();
