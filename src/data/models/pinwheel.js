import { model } from './lib/build.js';
import * as G from './lib/geo.js';

const m = model('pinwheel', 'toy', 1, [12, 20, 7], 'Cata-vento|Molinete|Pinwheel',
  'O vento empurra a face inclinada de cada pá e a força vira giro. É o mesmo princípio dos moinhos e das turbinas eólicas.|El viento empuja la cara inclinada de cada aspa y la fuerza se vuelve giro. Es el mismo principio de los molinos y aerogeneradores.|Wind pushes on the slanted face of each blade and that push becomes spin. Windmills and wind turbines work the same way.',
  ['ruby-cola', 'lima-splash']);
m.grp('rotor', 'prop', [0, 14, 1.4], [0, 0, 1], { ratio: 0.16 });

const blades = (R, w, n = 4) => {
  const o = [];
  for (let i = 0; i < n; i++) {
    const a = i * 360 / n * G.D, r = ([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    o.push(...[[0.55, -0.45], [R * 0.45, -0.55], [R * 0.82, -0.35], [R, 0.25], [R * 1.03, w * 0.5], [R * 0.98, w], [R * 0.8, w * 0.98], [R * 0.5, w * 0.72], [0.9, 0.62]].map(r));
  }
  return G.clean(o);
};
const tipFold = (d, skew, ang, rad) => [0, 1, 2, 3].map((i) => {
  const a = (i * 90 + skew) * G.D, n = [Math.cos(a), Math.sin(a)], t = [-n[1], n[0]], c = G.mul([...n, 0], d);
  // pontos além da linha (longe do centro) ficam à esquerda
  return { type: 'fold', line: [[c[0] + t[0] * 3, c[1] + t[1] * 3], [c[0] - t[0] * 3, c[1] - t[1] * 3]], angle: ang, radius: rad };
});

m.hw('base', 'Base de fundo de lata|Base de fondo de lata|Can-bottom base', 'bottom', 'canBottom', { r: 3.3, depth: 1 }, G.F.bottom([0, 0.06, 0]), { action: 'sand' });
m.between('stem', 'Haste|Varilla|Stem', 'rod', 'rod', [0, 1.07, 0], [0, 14.9, 0], { r: 0.2, flange: 0.62 }, { material: 'steel', action: 'snip' });
const leaf = { outline: G.smooth([[0, 0], [0.75, 1.1], [0.95, 2.4], [0.55, 3.6], [0, 4.7], [-0.55, 3.6], [-0.95, 2.4], [-0.75, 1.1]], 4),
  ops: [{ type: 'fold', line: [[0, 0], [0, 4.7]], angle: 38, radius: 0.2 }, { type: 'curl', axis: 'y', radius: -4.5, center: 0 }],
  place: G.axes([0.12, 5.6, 0], [0, 0, 1], [0.72, 0.7, 0]) };
m.sheetPair('leaf', 'Folha|Hoja|Leaf', 'rib', leaf);
m.sheet('rotor-back', 'Pás grandes|Aspas grandes|Large blades', 'Corte em curva sem fechar a tesoura no centro: o miolo inteiro é o que segura as quatro pás.|Corta en curva sin cerrar la tijera en el centro: el núcleo entero sostiene las cuatro aspas.|Cut the curves without closing the snips at the centre: the solid middle is what holds all four blades.',
  { outline: blades(5.6, 3.1), ops: tipFold(4.15, 24, 78, 1.5), group: 'rotor', place: G.F.front([0, 14, 0.75]) });
m.sheet('rotor-front', 'Pás pequenas|Aspas pequeñas|Small blades', 'Use o lado prateado para contrastar e dobre as pontas sobre um lápis: curva suave pega mais vento.|Usa el lado plateado para contrastar y dobla las puntas sobre un lápiz: la curva suave toma más viento.|Use the silver side for contrast and bend the tips over a pencil: a soft curve catches more wind.',
  { stock: 'inner', outline: blades(3.7, 2.1), ops: tipFold(2.75, 24, 75, 1), group: 'rotor', place: { pos: [0, 14, 1.15], rot: [0, 0, 45] } });
m.hw('hub', 'Miolo de tampinha|Centro de chapa|Bottle-cap hub', 'capWheel', 'capWheel', { r: 1.15, w: 0.55 }, G.F.front([0, 14, 1.5]), { action: 'punch', material: 'tin', group: 'rotor' });
m.hw('pin', 'Parafuso-eixo|Tornillo eje|Axle screw', 'Ponha uma miçanga entre o cata-vento e a haste. Sem ela, metal raspa em metal e o giro para.|Pon una cuenta entre el molinete y la varilla. Sin ella, metal roza con metal y el giro se detiene.|Put a bead between pinwheel and stem. Without it metal scrapes metal and the spin dies.', 'screw', { r: 0.28, len: 1.95, bead: [-1.38, 0.29] }, G.F.front([0, 14, 1.85]), { action: 'screw', material: 'brass' });
export default m.done();
