import { model } from './lib/build.js';
import * as G from './lib/geo.js';
import { cap, fringe } from './lib/shapes.js';

const m = model('horse', 'animal', 4, [5, 16, 16], 'Cavalo|Caballo|Horse',
  'Antes de cortar, estude a pose: um cavalo ao trote apoia duas patas em diagonal. É esse detalhe que dá movimento a uma escultura parada.|Antes de cortar, estudia la pose: un caballo al trote apoya dos patas en diagonal. Ese detalle da movimiento a una escultura quieta.|Study the pose before cutting: a trotting horse lands on a diagonal pair of legs. That detail gives motion to a still sculpture.',
  ['granny-cocoa', 'aurea-pils', 'solaro-orange']);
m.grp('head', 'joint', [0, 13, 5.1], [1, 0, 0], { amp: 5 }); m.grp('tail', 'joint', [0, 9.3, -4.4], [0, 0, 1], { amp: 9 });
const H = { group: 'head' };
m.sheet('barrel', 'Tronco|Tronco|Barrel', 'grain', { ...G.tube([0, 7.9, -2.9], [0, 7.95, 2.4], 1.85, 1.95), label: { u: 0.25, v: 0.5, rot: 90, scale: 0.8 } });
m.sheet('croup', 'Garupa|Grupa|Croup', 'dome', cap([0, 7.9, -2.88], [0, 0.12, -1], 1.85, 1.25));
m.sheet('chest', 'Peito|Pecho|Chest', 'Bata a cúpula do centro para a borda, em círculos, com o cabo de uma colher sobre um pano dobrado.|Golpea la cúpula del centro al borde, en círculos, con el mango de una cuchara sobre un paño doblado.|Work the dome from centre to rim in circles, using a spoon handle over a folded cloth.', cap([0, 7.95, 2.38], [0, 0.1, 1], 1.95, 1.2));
m.sheet('neck', 'Pescoço|Cuello|Neck', 'cone', G.tube([0, 8.4, 2.0], [0, 13.0, 4.8], 1.7, 0.92, { up: [0, 0.4, -1] }));
m.sheet('head', 'Cabeça|Cabeza|Head', 'overlap', G.tube([0, 13.55, 4.2], [0, 11.55, 7.6], 1.0, 0.55), H);
m.sheet('poll', 'Nuca|Nuca|Poll', 'dome', cap([0, 13.54, 4.22], [0, 0.5, -0.86], 1.0, 0.5), H);
m.sheet('muzzle', 'Focinho|Hocico|Muzzle', 'hem', { ...cap([0, 11.56, 7.58], [0, -0.5, 0.86], 0.55, 0.3), stock: 'inner' }, H);
m.sheetPair('ear', 'Orelha|Oreja|Ear', 'cone', G.tube([0.45, 14.2, 4.0], [0.62, 15.7, 4.1], 0.32, 0.05, { up: [0, 0, -1], wrap: 0.75 }));
m.hwPair('eye', 'Olho|Ojo|Eye', 'O olho do cavalo fica na lateral, bem alto: ele quase enxerga as próprias costas.|El ojo del caballo está al costado y alto: casi puede ver su propia espalda.|A horse\'s eye sits high on the side of the head: it can almost see its own back.', 'rivet', { r: 0.24 }, G.aim([0.8, 13.15, 5.15], [1, 0.3, 0.15]), { material: 'plasticBlack', action: 'punch' });
for (const p of m.parts.slice(-4)) p.group = 'head';
const nd = G.norm([0, 4.6, 2.8]), nb = [0, 2.8 / 5.385, -4.6 / 5.385]; // eixo e nuca do pescoço
const mane = fringe(6.6, 1.9, 13, { spine: 0.35, taper: 0.3, gap: 0.08, lens: (t) => 1.5 + 0.7 * Math.sin(t * Math.PI) });
m.sheetPair('mane', 'Crina|Crin|Mane', 'fringe', { stock: 'inner', outline: mane, ops: [{ type: 'curl', axis: 'y', radius: -1.5, center: 0 }], place: G.axes(G.add(G.add([0, 8.4, 2.0], G.mul(nd, 3.1)), G.mul(nb, 1.42)), nd, G.sub([0.95, 0, 0], G.mul(nb, 0.15))) }, {}, 'pair');
m.sheet('forelock', 'Topete|Tupé|Forelock', 'fringe', { stock: 'inner', outline: fringe(0.9, 1.9, 4, { spine: 0.3, taper: 0.35, gap: 0.05 }), ops: [{ type: 'curl', axis: 'y', radius: -2.2, center: 0 }], place: G.axes([0, 14.5, 4.25], [-1, 0, 0], [0, -0.35, 1]) }, H);
m.sheet('tail', 'Cauda|Cola|Tail', 'Enrole a base num prego e abra as tiras em leque. Cada fio com uma curva diferente parece natural.|Enrolla la base en un clavo y abre las tiras en abanico. Cada tira con una curva distinta parece natural.|Roll the base around a nail and fan the strips out. Give every strand its own curve so it looks natural.', { stock: 'inner', outline: fringe(2.4, 7.2, 9, { spine: 1.2, taper: 0.35, gap: 0.05, lens: (t) => 6 + 1.6 * Math.sin(t * Math.PI) }), ops: [{ type: 'curl', axis: 'x', radius: -0.75, center: 0 }, { type: 'curl', axis: 'y', radius: -3.6, center: 0.5 }], place: G.axes([0, 9.3, -3.35], [1, 0, 0], [0, 0.35, -1]) }, { group: 'tail' });
// patas: coxa + canela + casco. trote: diagonal levantada
const legs = {
  'fore-r': [[0.92, 7.6, 1.9], [1.15, 4.1, 2.0], [1.15, 1.0, 1.9], 1.05, 'Pata dianteira direita|Pata delantera derecha|Right foreleg'],
  'fore-l': [[-0.85, 7.7, 2.0], [-1.2, 5.0, 4.4], [-1.2, 2.5, 3.0], 1.15, 'Pata dianteira esquerda|Pata delantera izquierda|Left foreleg'],
  'hind-l': [[-0.7, 7.9, -2.6], [-1.2, 4.2, -4.0], [-1.2, 1.03, -3.4], 1.4, 'Pata traseira esquerda|Pata trasera izquierda|Left hind leg'],
  'hind-r': [[0.7, 7.9, -2.6], [1.2, 4.6, -2.3], [1.2, 1.7, -3.9], 1.4, 'Pata traseira direita|Pata trasera derecha|Right hind leg'],
};
const sfx = (nm, a) => { const p = nm.split('|'), q = a.split('|'); return p.map((s, i) => q[i].replace('%', s.toLowerCase())).join('|'); };
const tU = ['cone', 'mirror', 'Deixe a coxa mais larga em cima e enfie a borda por baixo do tronco: a emenda some.|Deja el muslo más ancho arriba y mete el borde bajo el tronco: la unión desaparece.|Leave the thigh wide at the top and tuck its edge under the barrel: the joint disappears.', 'pair'];
const tD = ['tubeRod', 'overlap', 'joint', 'glue'], tH = ['capWheel', 'hem', 'dryFit', 'tack'];
Object.entries(legs).forEach(([k, [a, b, c, r, nm]], i) => {
  const d = G.norm(G.sub(c, b));
  m.sheet(k + '-upper', sfx(nm, 'Coxa da %|Muslo de la %|Upper %'), tU[i], G.tube(a, b, r, 0.52, { up: [Math.sign(a[0]), 0, 0] }));
  m.sheet(k + '-lower', sfx(nm, 'Canela da %|Caña de la %|Lower %'), tD[i], G.tube(G.add(b, G.mul(d, 0.3)), c, 0.47, 0.36, { up: [Math.sign(a[0]), 0, 0] }));
  m.between(k + '-knee', sfx(nm, 'Joelho da %|Rodilla de la %|Joint, %'), 'axle', 'cylinder', [b[0] - 0.43, b[1], b[2]], [b[0] + 0.43, b[1], b[2]], { r: 0.46 }, { material: 'steelDark', action: 'snip' });
  m.between(k + '-hoof', sfx(nm, 'Casco da %|Casco de la %|Hoof, %'), tH[i], 'cylinder', G.add(c, G.mul(d, 0.93)), G.sub(c, G.mul(d, 0.05)), { r: 0.6, r2: 0.42 }, { material: 'plasticBlack' });
});
m.sheet('saddle', 'Manta da sela|Mantilla|Saddle cloth', 'softBend', { ...G.strip([[1.97, 7.4], [1.97, 9.89], [-1.97, 9.89], [-1.97, 7.4]], { r: 1.9, hw: 1.35, U: [1, 0, 0], O: [0, 0, -0.4], endR: 0.4 }), stock: 'inner' });
m.sheet('saddle-seat', 'Sela|Silla|Saddle', 'Curve primeiro o assento sobre um cabo grosso e só depois levante o cepilho e a patilha.|Curva primero el asiento sobre un mango grueso y solo después levanta el borrén delantero y trasero.|Curve the seat over a thick handle first, and only then raise the pommel and cantle.', { outline: G.smooth([[0.55, -1.25], [1.15, -0.9], [1.5, 0], [1.05, 0.75], [0.35, 1.25], [-0.35, 1.25], [-1.05, 0.75], [-1.5, 0], [-1.15, -0.9], [-0.55, -1.25]], 4), ops: [{ type: 'curl', axis: 'x', radius: -2.1, center: 0 }, { type: 'fold', line: [[-2, 0.8], [2, 0.8]], angle: 38, radius: 0.5 }, { type: 'fold', line: [[2, -0.7], [-2, -0.7]], angle: 38, radius: 0.5 }], label: { u: 0.25, v: 0.5, scale: 0.5 }, place: G.F.top([0, 10.12, -0.4]) });
m.linePair('stirrup', 'Estribo|Estribo|Stirrup', 'wire', 'wire', [[1.98, 8.6, -0.35], [2.12, 7.6, -0.35], [2.12, 6.3, -0.35], [2.12, 6.1, -0.35], [2.12, 5.7, -0.02], [2.12, 5.45, -0.02], [2.12, 5.45, -0.68], [2.12, 5.7, -0.68], [2.12, 6.1, -0.35]], 0.06, { material: 'brass' });
m.hw('noseband', 'Focinheira|Muserola|Noseband', 'ring', 'ring', { r: 0.72, t: 0.08 }, G.aim([0, 12.2, 6.5], [0, -0.5, 0.86]), { material: 'brass', ...H });
m.line('reins', 'Rédeas|Riendas|Reins', 'wire', 'wire', [[0.72, 12.2, 6.5], [1.25, 11.2, 5.2], [1.5, 10.6, 3], [1.1, 10.1, 1.1], [0, 10.15, 0.75], [-1.1, 10.1, 1.1], [-1.5, 10.6, 3], [-1.25, 11.2, 5.2], [-0.72, 12.2, 6.5]], 0.05, { material: 'plasticBlack' });
export default m.done();
