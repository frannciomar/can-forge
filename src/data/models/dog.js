import { model } from './lib/build.js';
import * as G from './lib/geo.js';
import { cap } from './lib/shapes.js';

const m = model('dog', 'animal', 2, [5, 11, 13], 'Cachorro|Perro|Dog',
  'Escultura com lata trabalha com volumes simples: tubos, cones e discos. Olhe um bicho e tente achar os cilindros dentro dele.|La escultura en lata usa volúmenes simples: tubos, conos y discos. Mira un animal y busca los cilindros que lleva dentro.|Tin sculpture is built from simple volumes: tubes, cones and discs. Look at any animal and find the cylinders inside.',
  ['solaro-orange', 'nonna-tomato', 'ruby-cola']);
m.grp('tail', 'joint', [0, 5.7, -3], [0, 0, 1], { amp: 16 });
m.grp('head', 'joint', [0, 7.4, 3.1], [0, 1, 0], { amp: 10 });
const H = { group: 'head' };

m.sheet('body', 'Corpo|Cuerpo|Body', 'grain', G.tube([0, 4.7, -3.2], [0, 5, 2.8], 1.6, 1.85));
m.sheet('chest', 'Peito|Pecho|Chest', 'dome', cap([0, 5, 2.78], [0, 0.05, 1], 1.85, 0.75));
m.sheet('rump', 'Garupa|Grupa|Rump', 'hem', cap([0, 4.7, -3.18], [0, 0.05, -1], 1.6, 0.6));

// patas em U: uma chapa passa por cima do corpo e desce dos dois lados. local +x = trás
function legs(z, top, gap, shape) {
  const P = [[gap + 0.25, 0.02], [gap, top - 1.5], [gap - 0.05, top], [-gap + 0.05, top], [-gap, top - 1.5], [-gap - 0.25, 0.02]];
  const s = G.strip(P, { r: [2, gap * 0.98, gap * 0.98, 2], hw: 1, base: 2, U: [1, 0, 0], O: [0, 0, z], crown: 0.4 });
  const y0 = s.ys[0], y1 = s.ys[5], N = shape.length; // [distância do pé, frente, trás]
  const back = [...shape.map(([d, , b]) => [b, y0 + d]), ...shape.map((_, i) => shape[N - 1 - i]).map(([d, , b]) => [b, y1 - d])];
  const front = [...shape.map(([d, a]) => [-a, y1 - d]), ...shape.map((_, i) => shape[N - 1 - i]).map(([d, a]) => [-a, y0 + d])];
  s.outline = G.clean([...G.smooth(back, 4, false), ...G.smooth(front, 4, false)]);
  return s;
}
m.sheet('forelegs', 'Patas da frente|Patas delanteras|Front legs', 'Uma chapa só passa por cima do corpo e vira as duas patas: menos emendas, mais firmeza.|Una sola chapa pasa por encima del cuerpo y forma las dos patas: menos uniones, más firmeza.|One sheet wraps over the body and becomes both legs: fewer joints, more strength.',
  legs(1.55, 6.75, 1.72, [[0.02, 1.15, 0.45], [0.5, 1.05, 0.5], [0.95, 0.5, 0.42], [2.4, 0.45, 0.45], [4.2, 0.8, 0.8], [5.8, 0.95, 0.95]]));
m.sheet('hindlegs', 'Patas de trás|Patas traseras|Hind legs', 'Repare no jarrete: a pata de trás de um cão dobra para trás. Esse recorte dá vida à silhueta.|Fíjate en el corvejón: la pata trasera del perro dobla hacia atrás. Ese recorte da vida a la silueta.|Notice the hock: a dog\'s hind leg bends backwards. That one cut brings the silhouette to life.',
  legs(-2.1, 6.2, 1.5, [[0.02, 0.7, 0.85], [0.45, 0.6, 0.9], [0.9, 0.0, 0.95], [1.9, -0.05, 1.05], [2.9, 0.55, 0.85], [4.1, 1.15, 0.85], [5.4, 1.0, 0.85]]));
m.sheet('neck', 'Pescoço|Cuello|Neck', 'cone', G.tube([0, 5.6, 2.1], [0, 8.5, 3.5], 1.4, 1.02, { up: [0, 0, 1] }));
m.sheet('skull', 'Cabeça|Cabeza|Head', 'curl', G.tube([0, 9, 2.5], [0, 8.95, 4.75], 1.25, 1.2), H);
m.sheet('skull-back', 'Nuca|Nuca|Back of the head', 'dome', cap([0, 9, 2.52], [0, 0, -1], 1.25, 0.5), H);
m.sheet('brow', 'Testa|Frente|Brow', 'dome', cap([0, 8.95, 4.73], [0, 0, 1], 1.2, 0.55), H);
m.sheet('muzzle', 'Focinho|Hocico|Muzzle', 'overlap', G.tube([0, 8.76, 4.75], [0, 8.5, 6.7], 0.8, 0.66), H);
m.sheet('muzzle-cap', 'Ponta do focinho|Punta del hocico|Muzzle tip', 'hem', { ...cap([0, 8.5, 6.68], [0, -0.13, 1], 0.67, 0.32), stock: 'inner' }, H);
m.hw('nose', 'Nariz|Nariz|Nose', 'knob', 'knob', { r: 0.34 }, G.aim([0, 8.72, 6.78], [0, 0.3, 1]), { material: 'plasticBlack', ...H });
const ear = { outline: G.smooth([[-0.55, 0], [0.55, 0], [0.95, 1.1], [0.75, 2.1], [0.1, 2.75], [-0.6, 2.1], [-0.85, 1.1]], 4),
  ops: [{ type: 'curl', axis: 'y', radius: -2.6, center: 0.6 }, { type: 'dome', rx: 2, ry: 1000, depth: 0.7 }],
  place: G.axes([1.0, 9.95, 3.35], [0, 0, 1], [0.42, -0.9, 0]) };
m.sheetPair('ear', 'Orelha|Oreja|Ear', 'softBend', ear);
for (const p of m.parts.slice(-2)) p.group = 'head';
m.hwPair('eye', 'Olho|Ojo|Eye', 'Olhos no mesmo nível e um pouco à frente deixam o cão atento. Marque os dois furos antes de furar.|Ojos al mismo nivel y algo adelantados dan una mirada atenta. Marca los dos agujeros antes de perforar.|Level eyes set slightly forward give an alert look. Mark both holes before you punch.', 'rivet', { r: 0.27, ring: 'plasticWhite' }, G.aim([0.62, 9.4, 5.0], [0.45, 0.25, 1]), { material: 'plasticBlack', action: 'punch' });
for (const p of m.parts.slice(-2)) p.group = 'head';
m.hw('collar', 'Coleira|Collar|Collar', 'ring', 'ring', { r: 1.24, t: 0.17 }, G.aim([0, 7.25, 2.9], [0, 0.9, 0.43]), { material: 'rubber' });
m.hw('tag', 'Plaquinha|Chapita|Name tag', 'tab', 'tab', { s: 0.95 }, G.aim([0, 6.58, 4.27], [0, 0.12, 1]), { material: 'brass', action: 'twist' });
m.sheet('tail', 'Rabo|Cola|Tail', 'tubeRod', G.tube([0, 5.6, -3.2], [0, 8.6, -4.8], 0.34, 0.1, { up: [0, 0, -1] }), { group: 'tail' });
export default m.done();
