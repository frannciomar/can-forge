import { model } from './lib/build.js';
import * as G from './lib/geo.js';
import { bottomLine, bumper, crownPath, fitStrip, seatOn, shapedSide, steeringWire, stripGlass, stripWindow, trimBowl } from './lib/shapes.js';

const m = model('bug-classic', 'car', 3, [9.5, 9, 19.5], 'Besouro clássico|Escarabajo clásico|Classic Beetle',
  'Painéis abaulados não são só bonitos: a curva deixa a chapa fina muito mais rígida. Por isso carros antigos têm para-lamas tão redondos.|Los paneles abombados no son solo bonitos: la curva vuelve mucho más rígida la chapa fina. Por eso los coches antiguos tienen guardabarros tan redondos.|Domed panels are not just pretty: curvature makes thin sheet far stiffer. That is why old cars have such round fenders.',
  ['verdant-lager', 'lima-splash', 'ruby-cola']);
const wz = 5.7, wr = 1.95;
for (const [k, z] of [['f', wz], ['b', -wz]]) for (const s of ['R', 'L']) m.grp('w' + k + s, 'wheel', [s === 'R' ? 3.25 : -3.25, wr, z]);

const P = [[8.7, 1.8], [8.75, 3.5], [7.2, 5.2], [2.7, 5.95], [0.9, 8.35], [-2.6, 8.75], [-6.1, 7.0], [-8.6, 4], [-9, 1.8]];
const R = [1.6, 2.6, 0.5, 1.3, 4.2, 4.5, 2.5], path = G.profilePath(P, R, 8);
const TF = 10, TB = 11, ops = [{ type: 'fold', line: [[-2.7, 0], [-2.7, 9]], angle: -TF, radius: 4 }, { type: 'fold', line: [[3.0, 9], [3.0, 0]], angle: -TB, radius: 5 }, { type: 'curl', axis: 'y', radius: -15, center: 4.2 }];
const door = G.round([[1.75, 5.95], [0.45, 7.75], [-1.6, 7.95], [-1.75, 5.85]], 0.4), quarter = G.round([[-2.35, 5.85], [-2.2, 7.9], [-4.4, 7.2], [-5.5, 5.8]], [0.4, 0.4, 0.9, 0.7]);
const bottom = bottomLine(-9, 8.7, 1.8, [{ z: -wz, y: wr, r: 2.28 }, { z: wz, y: wr, r: 2.28 }]), at = shapedSide({ x: 3, ops, path, bottom }).at;
const CR = [0.6, 0.5, 0.5], wmax = (a, b) => Math.max(...P.slice(a, b + 1).map(([z, y]) => at(z, y))) + 0.03, WM = [wmax(0, 3), wmax(3, 6), wmax(3, 6)], sec = (z) => (z > 2.72 ? 0 : z > -4.3 ? 1 : 2);
const S = shapedSide({ x: 3, ops, path: crownPath(path, (p) => CR[sec(p[0])] * (1 - (at(...p) / WM[sec(p[0])]) ** 2)), bottom, holes: [door, quarter] });
const part = (a, b, o) => { const Q = P.slice(a, b + 1), s = G.strip(Q, { r: R.slice(a, b - 1), hw: Q.map(([z, y]) => at(z, y) + 0.03), ...o }); return fitStrip(s, Q, at); };

m.sheet('floor', 'Assoalho|Piso|Floor pan', 'Trace o assoalho apoiando a lateral pronta sobre a chapa: a curva do corpo vira o próprio gabarito.|Traza el piso apoyando el lateral terminado sobre la chapa: la curva del cuerpo sirve de plantilla.|Trace the floor by standing the finished side on the sheet: the body curve is its own template.', { stock: 'inner', outline: G.clean([...Array.from({ length: 25 }, (_, i) => { const z = 8.55 - i * 17.35 / 24; return [at(z, 2.3) - 0.05, z]; }), ...Array.from({ length: 25 }, (_, i) => { const z = -8.8 + i * 17.35 / 24; return [-at(z, 2.3) + 0.05, z]; })]), ops: [], place: G.F.bottom([0, 2.32, 0]) });
for (const [k, z, n, d] of [['f', wz, 'dianteiro|delantero|Front'], ['b', -wz, 'traseiro|trasero|Rear', 0.5]]) { const [a, b, c] = n.split('|'); m.between('axle-' + k, `Eixo ${a}|Eje ${b}|${c} axle`, k === 'f' ? 'axle' : 'rod', 'rod', [-3.25, wr, z], [3.25, wr, z], { r: 0.13, diff: d, leaf: { x: 1.75, len: 2.6, h: 0.2 } }, { action: 'snip', material: 'steel' }); }
const bench = (z) => G.strip([[z + 1.2, 2.35], [z + 1.15, 3.55], [z - 0.75, 3.35], [z - 1.55, 5.75]], { r: [0.35, 0.5], hw: [2.35, 2.35, 2.35, 2.15], base: 1, endR: [0, 0.6] });
m.sheet('seat-f', 'Banco dianteiro|Asiento delantero|Front seat', 'foldBack', { stock: 'inner', ...bench(0.1) });
m.sheet('seat-b', 'Banco traseiro|Asiento trasero|Rear seat', 'score', { stock: 'inner', ...bench(-3.0) });
m.line('steering', 'Volante|Volante|Steering wheel', 'Um fio só faz a coluna, o raio e o aro. Enrole o aro em volta de um tubo de cola para sair redondo.|Un solo alambre hace la columna, el radio y el aro. Enrolla el aro en un tubo de pegamento para que salga redondo.|One wire makes the column, spoke and rim. Wind the rim around a glue tube to keep it round.', 'wire', steeringWire([1.1, 2.35, 2.6], [1.1, 5.0, 1.75], 0.72), 0.075, { material: 'plasticBlack' });
m.sheetPair('side', 'Lateral com janelas|Lateral con ventanas|Side with windows', 'print', S);
const roof = part(3, 6, { base: 1, crown: CR[1] }); roof.holes = [stripWindow(roof, 0, 0.42, 0.4, 0.5)];
const hood = part(0, 3, { base: 2, crown: CR[0] });
m.sheet('hood', 'Capô|Capó|Hood', 'dome', hood);
m.sheet('roof', 'Teto e moldura do para-brisa|Techo y marco del parabrisas|Roof and windscreen frame', 'softBend', roof);
const rear = part(5, 8, { base: 1, crown: CR[2] }), rw = rear.ys[0], cut = (sx) => G.round([[sx * 0.18, rw + 0.9], [sx * 1.3, rw + 0.95], [sx * 1.15, rw + 1.95], [sx * 0.18, rw + 2.1]], [0.1, 0.45, 0.5, 0.1]);
rear.ops[0].rx = WM[1]; // mesmo abaulado do teto: as duas chapas assentam uma na outra
rear.holes = [cut(1), cut(-1)];
m.sheet('tail', 'Traseira com vidro bipartido|Trasera con luneta partida|Tail with split window', 'Dois recortes pequenos com uma coluna no meio: era assim nos primeiros anos, porque vidro curvo custava caro.|Dos recortes pequeños con una columna en medio: así era en los primeros años, porque el vidrio curvo era caro.|Two small cut-outs with a bar between: early cars had this because curved glass was expensive.', rear);
m.sheet('windscreen', 'Para-brisa|Parabrisas|Windscreen', 'pet', stripGlass(roof, 0, 0.2, 0.15, 0.04));
m.sheetPair('glass', 'Vidros laterais|Vidrios laterales|Side glass', 'pet', S.pane(G.round([[2.0, 5.75], [0.5, 7.95], [-2, 8.1], [-4.6, 7.35], [-5.75, 5.6]], 0.4), 0.04), {}, 'petFold');
const yaw = (x, z, deg) => { const a = deg * G.D, k = Math.sin(a) * 1.6; return G.axes([x, wr, z + k], [Math.sin(a), 0, -Math.cos(a)], [0, 1, 0]); }; // acompanha o afunilamento do corpo; o recorte fica centrado na roda
const FF = trimBowl({ rx: 3.35, ry: 3.3, depth: 3.7, wr: 2.2, yb: -0.2, place: yaw(5.75, wz, TF), wallX: at }), FB = trimBowl({ rx: 3.3, ry: 3.25, depth: 3.7, wr: 2.2, yb: -0.2, place: yaw(5.8, -wz, -TB), wallX: at });
m.sheetPair('fender-f', 'Para-lama dianteiro|Guardabarros delantero|Front fender', 'dome', FF, {}, 'pair');
m.sheetPair('fender-b', 'Para-lama traseiro|Guardabarros trasero|Rear fender', 'Trabalhe a colher em espiral e vire a peça sempre: um ponto só esticado demais rasga.|Trabaja la cuchara en espiral y gira siempre la pieza: un punto demasiado estirado se rompe.|Work the spoon in a spiral and keep turning the part: over-stretch one spot and it tears.', FB, {}, 'pair');
m.sheetPair('board', 'Estribo|Estribo|Running board', 'foldRule', { stock: 'inner', outline: G.rrect(4.5, 2, 0.15), ops: [{ type: 'fold', line: [[3.2, -0.55], [-3.2, -0.55]], angle: -80, radius: 0.12 }], place: G.axes([3.5, 1.78, 0.02], [0, 0, -1], [-1, 0, 0]) });
m.sheet('bumper-f', 'Para-choque dianteiro|Parachoques delantero|Front bumper', 'Use o verso prateado da lata: polido com palha de aço ele imita cromo.|Usa el reverso plateado de la lata: pulido con lana de acero imita el cromo.|Use the bare inside of the can: polished with steel wool it passes for chrome.', bumper(9.4, 0.75, 7.5, G.F.front([0, 2, 9.45])));
m.sheet('bumper-b', 'Para-choque traseiro|Parachoques trasero|Rear bumper', 'hem', bumper(9, 0.75, 7.5, G.F.back([0, 2, -9.82])));
for (const [k, z, e, nm] of [['f', 9.43, 7.6, 'Suportes do para-choque dianteiro|Soportes del parachoques delantero|Front bumper irons'], ['b', -9.8, -7.7, 'Suportes do para-choque traseiro|Soportes del parachoques trasero|Rear bumper irons']]) { const s = Math.sign(z), q = z - s * 0.12; m.line('irons-' + k, nm, 'wire', 'wire', [[1.15, 2.27, e], [1.15, 1.7, e], [1.15, 1.7, q], [-1.15, 1.7, q], [-1.15, 1.7, e], [-1.15, 2.27, e]], 0.09); }
const L = seatOn(FF, -2.0, 1.35), ld = G.norm([0.06, 0.08, 1]);
m.hwPair('lamp', 'Farol|Faro|Headlight', 'headlight', 'headlight', { r: 0.85 }, G.aim(G.sub(L.p, G.mul(ld, 0.2)), ld), { material: 'chrome', action: 'punch' });
const sg = seatOn(FF, -0.5, 2.0, -0.02); // pisca em gota no alto do para-lama
m.hwPair('signal', 'Pisca|Intermitente|Turn signal', 'rivet', 'rivet', { r: 0.24, ring: 'chrome' }, G.aim(sg.p, sg.n), { material: 'plasticAmber', action: 'punch' });
const tl = seatOn(FB, 2.05, 1.6, -0.02);
m.hwPair('tail-lamp', 'Lanterna|Luz trasera|Tail light', 'rivet', 'rivet', { r: 0.42, ring: 'chrome' }, G.aim(tl.p, tl.n), { material: 'plasticRed' });
m.linePair('handle', 'Maçaneta|Manija|Door handle', 'wire', 'wire', [[2.98, 5.05, -1.55], [3.16, 5.05, -1.5], [3.16, 5.05, -0.75], [2.98, 5.05, -0.7]], 0.07, { material: 'chrome' });
m.hw('emblem', 'Emblema do capô|Emblema del capó|Hood badge', 'knob', 'hubcap', { r: 0.42, spokes: 0 }, (() => { const q = seatOn(hood, 0, -2.6, 0); return G.aim(q.p, q.n); })(), { material: 'chrome', action: 'press' });
m.hwPair('wheel-f', 'Roda dianteira|Rueda delantera|Front wheel', 'wheel', 'canWheel', { r: wr, w: 1.15 }, G.F.right([3.25, wr, wz]), { action: 'punch', group: 'wf' }, 'wheel2');
m.hwPair('wheel-b', 'Roda traseira|Rueda trasera|Rear wheel', 'wheel3', 'canWheel', { r: wr, w: 1.15 }, G.F.right([3.25, wr, -wz]), { action: 'punch', group: 'wb' }, 'wheel4');
export default m.done();
