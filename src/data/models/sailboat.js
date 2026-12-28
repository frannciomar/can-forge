import { model } from './lib/build.js';
import * as G from './lib/geo.js';
import { hull, plateFrom, seatOn } from './lib/shapes.js';

const m = model('sailboat', 'boat', 2, [6, 19, 16], 'Veleiro|Velero|Sailboat',
  'A vela curva funciona como a asa de um avião em pé: o ar corre mais rápido do lado de fora e puxa o barco para a frente.|La vela curva funciona como un ala de avión en vertical: el aire corre más rápido por fuera y tira del barco hacia delante.|A curved sail is an aeroplane wing stood on end: air moves faster around the outside and pulls the boat forward.',
  ['polar-cola', 'lima-splash', 'sunleaf-tea']);
const h = hull({ R: 18, flare: 14, y0: 3, y1: 5.6, beam: 1.95, zMid: -1.2, zs: -6.6, sheer: 0.7 });
m.sheetPair('hull', 'Costado|Costado|Hull side', 'Curve a chapa inteira de uma vez, com as duas mãos. Vinco no casco vira marca que aparece no brilho.|Curva la chapa entera de una vez, con las dos manos. Un quiebre en el casco se nota en el brillo.|Curve the whole panel in one go with both hands. Any kink in a hull shows up in the reflections.', { ...h, fine: true });
const top = h.edge(5.3), bot = h.edge(3), bb = bot[bot.length - 1], tp = h.topEdge(4)[4];
m.sheet('bottom', 'Fundo do casco|Fondo del casco|Hull bottom', 'cutCurve', plateFrom(bot, 3, false));
m.sheet('transom', 'Espelho de popa|Espejo de popa|Transom', 'dryFit', { outline: G.round([[-bb[0], 3], [bb[0], 3], [tp[0], tp[1]], [-tp[0], tp[1]]], 0.08), ops: [], place: G.F.back([0, 0, -6.6]) });
m.sheet('deck', 'Convés|Cubierta|Deck', 'Trace o convés apoiando o casco montado sobre a chapa: o molde sai do próprio barco.|Traza la cubierta apoyando el casco montado sobre la chapa: la plantilla sale del propio barco.|Trace the deck by standing the assembled hull on the sheet: the boat makes its own template.', { ...plateFrom(top, 5.3), stock: 'inner', fine: true });
m.sheet('cabin', 'Cabine|Cabina|Cabin', 'foldRule', { ...G.boxNet(2.5, 3.4, 1, 2.5, 3.4, 0.15), place: G.F.top([0, 6.3, -1.9]) });
m.sheet('keel', 'Quilha|Quilla|Keel', 'Quilha é peso embaixo: é ela que impede o vento de deitar o barco.|La quilla es peso abajo: es lo que impide que el viento tumbe el barco.|A keel is weight down low: it stops the wind from laying the boat flat.', { stock: 'inner', outline: G.round([[-2.2, 3.05], [-1.2, 0.88], [1.3, 0.88], [2, 3.05]], [0, 0.4, 0.4, 0]), ops: [], place: G.F.right([0, 0, -0.4]) });
const rail = h.topEdge(12).map((p) => [Math.max(0.03, p[0] + 0.04), p[1] + 0.02, p[2]]);
m.linePair('rail', 'Friso da borda|Regala|Gunwale rail', 'Dobre o arame encostado no casco pronto, da proa para a popa. Ele esconde a borda cortada.|Dobla el alambre apoyado en el casco terminado, de proa a popa. Oculta el borde cortado.|Shape the wire against the finished hull, bow to stern. It hides the cut edge.', 'wire', rail, 0.08, { material: 'brass' });
const ports = [-4.4, -2.7, -1.0].map((z) => { const [f] = G.flatten(h, [[z, 4.55]], undefined, () => [-1.2 - z, 1.6]), q = seatOn(h, ...f, 0.02); return [...q.p, ...q.n]; });
m.studsPair('port', 'Escotilhas|Ojos de buey|Portholes', 'rivet', ports, 0.34, { port: true, material: 'brass' });
m.hw('base', 'Base de fundo de lata|Base de fondo de lata|Can-bottom stand', 'bottom', 'canBottom', { r: 3, depth: 0.8 }, G.F.bottom([0, 0.06, -0.4]), { action: 'sand' });
m.sheet('rudder', 'Leme|Timón|Rudder', 'rib', { outline: G.round([[6.62, 5.9], [6.62, 1.9], [7.7, 1.7], [7.6, 3.6], [7.1, 5.9]], [0, 0.3, 0.4, 0.8, 0.2]), ops: [], place: G.F.right([0, 0, 0]) });
m.line('tiller', 'Cana do leme|Caña del timón|Tiller', 'wire', 'wire', [[0.07, 5.55, -7.0], [0.07, 6.1, -6.75], [0.07, 6.2, -6.0], [0.07, 6.25, -4.6]], 0.09, { material: 'brass' });
const mz = 0.9;
m.between('mast', 'Mastro|Mástil|Mast', 'rod', 'rod', [0, 5.31, mz], [0, 18, mz], { r: 0.16, flange: 0.42 }, { action: 'snip', material: 'steel' });
const bx = -11 * (1 - Math.cos(5.7 / 11)), bz = mz - 0.2 - 11 * Math.sin(5.7 / 11);
m.between('boom', 'Retranca|Botavara|Boom', 'rod', 'rod', [0, 7.1, mz], [bx, 7.1, bz], { r: 0.12 }, { action: 'snip', material: 'steel' });
m.sheet('mainsail', 'Vela grande|Vela mayor|Mainsail', 'Curve a vela de leve sobre uma garrafa grande. Vela reta não empurra: é a barriga que gera força.|Curva la vela suavemente sobre una botella grande. Una vela plana no empuja: la panza genera la fuerza.|Curve the sail gently over a large bottle. A flat sail does no work: the belly makes the force.',
  { outline: G.clean([[0, 0], ...G.smooth([[5.7, 0], [4.55, 3.1], [2.75, 7], [0.35, 10.3]], 5, false), [0, 10.3]]), ops: [{ type: 'curl', axis: 'x', radius: -11, center: 0 }], place: G.F.right([0, 7.3, mz - 0.2]) });
const bw = h.topEdge()[0], tk = [0, bw[1] - 0.05, bw[2] - 0.25], hd = [0, 16.6, mz + 0.12], ld = G.sub(hd, tk), L = G.len(ld), y = G.norm(ld), x = G.norm(G.sub([0, 0, -1], G.mul(y, -y[2])));
m.sheet('jib', 'Bujarrona|Foque|Jib', 'curl', { stock: 'inner', outline: G.clean([[0, 0.3], ...G.smooth([[4.7, 3.9], [2.4, 6.6], [0.1, L - 0.6]], 5, false), [0, L - 0.6]]), ops: [{ type: 'curl', axis: 'x', radius: -8, center: 0 }], place: G.axes(tk, x, y) });
m.line('forestay', 'Estai de proa|Estay de proa|Forestay', 'thread', 'thread', [tk, hd], 0.04, { action: 'twist' });
m.line('shrouds', 'Brandais|Obenques|Shrouds', 'thread', 'thread', [[2.35, 5.65, -0.4], [0, 16, mz], [-2.35, 5.65, -0.4]], 0.04, { action: 'twist' });
m.sheet('pennant', 'Flâmula|Banderín|Pennant', 'cutStraight', { outline: G.clean([[0, 0], [2, 0.45], [0, 0.95]]), ops: [{ type: 'curl', axis: 'x', radius: 1.4, center: 0 }], place: G.F.right([0, 17, mz - 0.1]) });
export default m.done();
