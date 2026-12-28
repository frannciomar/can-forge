import { model } from './lib/build.js';
import * as G from './lib/geo.js';
import { doubled } from './lib/shapes.js';

const m = model('aero-monoplane', 'plane', 3, [24, 9, 22], 'Monoplano a hélice|Monoplano de hélice|Propeller monoplane',
  'Uma lata fechada quase não amassa quando você aperta pelas pontas. Fuselagens de avião usam o mesmo truque: casca fina em forma de tubo.|Una lata cerrada casi no se aplasta si la aprietas por las puntas. Los fuselajes de avión usan el mismo truco: cáscara fina en forma de tubo.|A closed can barely crushes when pressed end to end. Aircraft fuselages use the same trick: a thin skin shaped as a tube.',
  ['cobbler-xpa', 'polar-cola', 'ram-rush']);
const Y = 4.6, R = 2.1;
m.grp('prop', 'prop', [0, Y, 8.1], [0, 0, 1]);
m.grp('wR', 'wheel', [2.6, 1, 4.1]); m.grp('wL', 'wheel', [-2.6, 1, 4.1]);

m.between('fuselage', 'Fuselagem|Fuselaje|Fuselage', 'canBody', 'canBody', [0, Y, -3.6], [0, Y, 4.6], { r: R }, { material: 'print', action: 'sand' });
m.sheet('cowl', 'Capota do motor|Capota del motor|Engine cowl', 'cone', G.tube([0, Y, 3.7], [0, Y, 7.3], R + 0.04, 1.35));
m.hw('cowl-face', 'Frente do motor|Frente del motor|Engine face', 'bottom', 'canBottom', { r: 1.36, depth: 0.4 }, G.F.front([0, Y, 7.35]), { action: 'sand' });
m.sheet('tailcone', 'Cone de cauda|Cono de cola|Tail cone', 'Marque a emenda com fita antes de colar. Emenda torta entorta a cauda inteira.|Marca la unión con cinta antes de pegar. Una unión torcida tuerce toda la cola.|Tape the seam before gluing. A crooked seam skews the whole tail.', G.tube([0, Y, -3.15], [0, Y + 0.75, -11.3], R + 0.04, 0.45));
for (let i = 0; i < 5; i++) {
  const a = (90 + i * 72) * G.D, d = [Math.cos(a), Math.sin(a), 0], p = G.add([0, Y, 6.1], G.mul(d, 2.1));
  m.hw('cyl-' + (i + 1), `Cilindro ${i + 1}|Cilindro ${i + 1}|Cylinder ${i + 1}`, ['tabs', 'spring', 'Distribua os cilindros a 72 graus um do outro: cinco fatias iguais de uma volta completa.|Reparte los cilindros a 72 grados uno del otro: cinco partes iguales de una vuelta.|Space the cylinders 72 degrees apart: five equal slices of a full turn.', 'screw', 'Motor radial esfria com o vento da hélice. As aletas aumentam a área que toca o ar.|El motor radial se enfría con el viento de la hélice. Las aletas aumentan el área en contacto con el aire.|A radial engine is cooled by propeller wash. Fins add surface for the air to touch.'][i], 'fins', { r: 0.52, len: 0.95, n: 7, head: true }, G.aim(p, d, [0, 0, 1]), { material: 'alu', action: 'twist' });
}
// asa: aba do bordo de ataque enrolada + curvatura do perfil. local: +y = frente, x=-X
const dih = 5 * G.D, wing = { outline: G.round([[0, -2.1], [0, 2.75], [-8.6, 2.45], [-10.3, 1.2], [-10.2, -0.6], [-8.8, -1.8]], [0, 0, 0.7, 1.1, 1.1, 1]),
  ops: [{ type: 'fold', line: [[0, 2.15], [-10.4, 1.85]], angle: -155, radius: 0.14 }, { type: 'curl', axis: 'y', radius: -8, center: 0.3 }],
  label: { u: 0.25, v: 0.5, rot: 0 }, place: G.axes([1.35, 3.15, 1.6], [-Math.cos(dih), -Math.sin(dih), 0], [0, 0, 1]) };
wing.ops[0].line.reverse();
m.sheetPair('wing', 'Asa|Ala|Wing', 'A asa precisa de barriga: a curva de cima acelera o ar e cria sustentação.|El ala necesita panza: la curva superior acelera el aire y crea sustentación.|A wing needs camber: the curved top speeds up the air and creates lift.', wing);
const stab = { outline: G.round([[0, -1.1], [0, 1.6], [-3.4, 0.5], [-3.9, -0.4], [-3.5, -1.2]], [0, 0, 0.6, 0.6, 0.5]), ops: [{ type: 'fold', line: [[0, -0.2], [-4, -0.45]], angle: -7, radius: 0.3 }], place: G.axes([0.35, Y + 0.75, -10.2], [-1, 0, 0], [0, 0, 1]) };
m.sheetPair('stab', 'Estabilizador|Estabilizador|Stabiliser', 'rib', stab);
m.sheet('fin', 'Leme|Timón de cola|Tail fin', 'Corte a peça dobrada, com a chapa ao meio: os dois lados saem idênticos e o rótulo aparece dos dois.|Corta la pieza con la chapa doblada por la mitad: los dos lados salen idénticos y la etiqueta se ve en ambos.|Cut it from sheet folded in half: both faces come out identical and the print shows on each.', { ...doubled([[11.7, Y + 0.7], [11.95, Y + 4.1], [10.9, Y + 4.7], [9.9, Y + 3.5], [9.1, Y + 1.9], [7.9, Y + 1.25]], { r: [0.6, 0.6, 0.7, 0] }), label: { u: 0.25, v: 0.5, scale: 0.6, rot: 0 }, place: G.F.right([0.04, 0, 0]) });
m.hw('collector', 'Coletor de escape|Colector de escape|Exhaust collector', 'ring', 'ring', { r: 1.84, t: 0.1 }, G.F.front([0, Y, 5.15]), { material: 'copper' });
m.between('prop-shaft', 'Eixo da hélice|Eje de la hélice|Propeller shaft', 'axle', 'rod', [0, Y, 6.9], [0, Y, 7.95], { r: 0.2 }, { action: 'snip', material: 'steel' });
m.hw('propeller', 'Hélice|Hélice|Propeller', 'prop', 'propeller', { len: 8.6, blades: 2, chord: 0.95 }, G.F.front([0, Y, 7.95]), { action: 'twist', material: 'alu', group: 'prop' });
m.hw('spinner', 'Cone da hélice|Cono de la hélice|Spinner', 'cone', 'cone', { r: 0.8, len: 1.95 }, G.F.front([0, Y, 7.45]), { material: 'aluPolished', group: 'prop' });
const shield = (w, h) => ({ stock: 'pet', outline: G.round([[-w, 0], [w, 0], [w * 0.8, h], [-w * 0.8, h]], [0, 0, 0.35, 0.35]), ops: [{ type: 'fold', line: [[0.55, 3], [0.55, -1]].reverse().reverse(), angle: -38, radius: 0.12 }, { type: 'fold', line: [[-0.55, -1], [-0.55, 3]], angle: -38, radius: 0.12 }] });
m.sheet('shield-f', 'Para-brisa dianteiro|Parabrisas delantero|Front windshield', 'petFold', { ...shield(1.25, 1.5), place: G.axes([0, Y + R - 0.12, 2.2], [1, 0, 0], [0, 0.82, -0.57]) });
m.sheet('shield-b', 'Para-brisa traseiro|Parabrisas trasero|Rear windshield', 'pet', { ...shield(1.25, 1.5), place: G.axes([0, Y + R - 0.12, -0.9], [1, 0, 0], [0, 0.82, -0.57]) });
// montante: tira dobrada do corpo até a asa
const a = [1.72, Y + 1.35, 1.7], b = [5.4, 3.72, 1.7], d = G.norm(G.sub(b, a)), LL = G.len(G.sub(b, a));
m.sheetPair('strut', 'Montante da asa|Montante del ala|Wing strut', 'hem', { stock: 'inner', outline: G.rrect(0.75, LL + 0.5, 0.35, 0, LL / 2), ops: [{ type: 'fold', line: [[0.16, LL + 1], [0.16, -1]], angle: -55, radius: 0.08 }, { type: 'fold', line: [[-0.16, -1], [-0.16, LL + 1]], angle: -55, radius: 0.08 }], place: G.axes(a, G.cross(d, G.norm(G.cross([0, 0, 1], d))), d) }, {}, 'pair');
m.line('wires', 'Cabos de tensão|Cables tensores|Rigging wires', 'thread', 'thread', [[7.6, 4.0, 2.6], [1.3, Y + 1.65, 1.8], [7.4, 3.95, 0.2], [0, Y + R + 0.02, 1.0], [-7.4, 3.95, 0.2], [-1.3, Y + 1.65, 1.8], [-7.6, 4.0, 2.6]], 0.035, { action: 'twist' });
m.linePair('leg', 'Perna do trem|Pata del tren|Landing leg', 'wire', 'wire', [[1.2, 2.95, 4.35], [1.95, 1.27, 4.2], [1.95, 1.27, 4.0], [1.2, 3.0, 2.2]], 0.14);
m.between('axle', 'Eixo das rodas|Eje de las ruedas|Wheel axle', 'axle', 'rod', [-2.5, 1, 4.1], [2.5, 1, 4.1], { r: 0.14 }, { action: 'snip', material: 'steel' });
m.hwPair('wheel', 'Roda|Rueda|Wheel', 'capWheel', 'capWheel', { r: 1, w: 0.7 }, G.F.right([2.6, 1, 4.1]), { action: 'punch', material: 'plasticWhite', group: 'w' }, 'wheel4');
m.hw('tail-cap', 'Fecho da cauda|Cierre de la cola|Tail cap', 'rivet', 'rivet', { r: 0.47 }, G.aim([0, Y + 0.75, -11.29], [0, 0.09, -1]), { action: 'punch' });
m.studs('cockpits', 'Bordas das cabines|Bordes de las cabinas|Cockpit rims', 'ring', [1.15, -2.0].map((z) => [0, Y + R - 0.04, z, 0, 1, 0]), 0.78, { port: true, material: 'plasticBlack' });
m.line('skid', 'Bequilha|Patín de cola|Tail skid', 'wire', 'wire', [[0, Y + 0.2, -9.4], [0, 3.1, -10.1], [0, 2.7, -10.9]], 0.13);
export default m.done();
