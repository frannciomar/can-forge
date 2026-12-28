import { model } from './lib/build.js';
import * as G from './lib/geo.js';
import { doubled, seatOn, studs } from './lib/shapes.js';

const m = model('jet-fighter', 'plane', 5, [16, 8, 25], 'Caça a jato|Caza a reacción|Jet fighter',
  'Painéis planos com vincos retos espalham ondas de radar em direções previsíveis. Dobrar metal em facetas é, literalmente, técnica furtiva.|Los paneles planos con pliegues rectos dispersan las ondas de radar en direcciones previsibles. Doblar metal en facetas es, literalmente, técnica furtiva.|Flat panels with straight creases scatter radar in predictable directions. Folding metal into facets is, quite literally, stealth technique.',
  ['ruby-cola', 'ram-rush', 'voltrage']);
for (const [s, k] of [['R', 1], ['L', -1]]) { m.grp('jet' + s, 'turbine', [1.3 * k, 3.9, -7.1], [0, 0, 1]); m.grp('w' + s, 'wheel', [2.05 * k, 0.62, -2.2]); }
m.grp('wn', 'wheel', [0, 0.55, 6.4]);

const sec = (pts, k, z, y0) => pts.map(([x, y]) => [x * k, y0 + (y - y0) * k, z]);
const TOP = [[2.75, 3.4], [1.55, 5.35], [-1.55, 5.35], [-2.75, 3.4]], LOW = [[-2.75, 3.4], [-1.75, 2.45], [1.75, 2.45], [2.75, 3.4]];
const zf = 4.8, zb = -6.8, kf = 0.72, kb = 0.94;
m.sheet('body', 'Dorso da fuselagem|Dorso del fuselaje|Upper fuselage', 'Os vincos convergem para o nariz. Risque todos com a régua antes da primeira dobra.|Los pliegues convergen hacia la nariz. Márcalos todos con regla antes del primer doblez.|The creases converge toward the nose. Score them all with a ruler before the first bend.', { ...G.loft(sec(TOP, kb, zb, 3.4), sec(TOP, kf, zf, 3.4), { base: 1, radius: 0.1 }), label: { u: 0.25, v: 0.5, rot: 90 } });
m.sheet('belly', 'Ventre|Vientre|Belly', 'mirror', { ...G.loft(sec(LOW, kb, zb, 3.4), sec(LOW, kf, zf, 3.4), { base: 1, radius: 0.1 }), label: { u: 0.75, v: 0.5, rot: 90 } });
const bd = G.loft(sec(TOP, kb, zb, 3.4), sec(TOP, kf, zf, 3.4), { base: 1, radius: 0.1 }), onBody = (u, v) => { const q = (f) => G.lerp([...f[1], 0], [...f[2], 0], u), p = G.lerp(q(bd.fa), q(bd.fb), v); return [p[0], p[1]]; };
m.studs('rivets', 'Rebites do dorso|Remaches del dorso|Spine rivets', 'Marque os furos com a régua e um prego antes de colar. Rebite fora de linha é a primeira coisa que o olho vê.|Marca los agujeros con regla y un clavo antes de pegar. Un remache fuera de línea es lo primero que ve el ojo.|Mark the holes with a ruler and a nail before gluing. A rivet out of line is the first thing the eye catches.', studs(m.parts[0], [0.03, 0.18, 0.34, 0.5, 0.66, 0.82, 0.97].flatMap((v) => [0.06, 0.94].map((u) => onBody(u, v)))), 0.08, { material: 'steel' });
const hex = (k) => G.clean([...TOP, ...LOW.slice(1, 3)].map(([x, y]) => [x * k, 3.4 + (y - 3.4) * k]));
m.sheet('bulkhead', 'Parede dianteira|Mamparo delantero|Front bulkhead', 'dryFit', { outline: hex(kf), ops: [], place: G.F.front([0, 0, zf]) });
m.sheet('tailplate', 'Parede traseira|Mamparo trasero|Rear bulkhead', 'dryFit', { stock: 'inner', outline: G.flipX(hex(kb)), ops: [], place: G.F.back([0, 0, zb]) });
m.sheet('nose', 'Nariz cônico|Nariz cónica|Nose cone', 'Comece a enrolar pela ponta fina, em volta de um lápis. Se a ponta abrir, recomece: cola não fecha cone torto.|Empieza a enrollar por la punta fina, alrededor de un lápiz. Si la punta se abre, empieza de nuevo.|Start rolling from the thin end around a pencil. If the tip opens, start again: glue will not fix a crooked cone.', { ...G.tube([0, 3.76, 4.83], [0, 3.55, 12.9], 1.02, 0.09, { flat: true }), label: { u: 0.25, v: 0.5, rot: 90 } });
m.between('pitot', 'Tubo de Pitot|Tubo de Pitot|Pitot tube', 'Este tubinho mede a velocidade: quanto mais rápido o avião, maior a pressão do ar que entra nele.|Este tubito mide la velocidad: cuanto más rápido el avión, mayor la presión del aire que entra.|This tiny tube measures speed: the faster the jet, the higher the pressure of the air it swallows.', 'rod', [0, 3.56, 12.6], [0, 3.5, 14], { r: 0.06 }, { action: 'snip', material: 'steel' });
const SP = [[0.95, 5.3], [0.5, 6.15], [-0.5, 6.15], [-0.95, 5.3]].map(([x, y]) => [x, y]);
m.sheet('spine', 'Espinha dorsal|Espina dorsal|Dorsal spine', 'foldOnce', { ...G.loft(SP.map(([x, y]) => [x * 0.45, 5.15 + (y - 5.3) * 0.35, -5.6]), SP.map(([x, y]) => [x * 0.95, 4.85 + (y - 5.3) * 0.9, 3.6]), { base: 1, radius: 0.1 }), label: { u: 0.5, v: 0.5, rot: 90 } });
m.sheet('spine-cap', 'Fecho da cabine|Cierre de la cabina|Canopy fairing', 'overlap', { stock: 'inner', outline: SP.map(([x, y]) => [x * 0.95, 4.85 + (y - 5.3) * 0.9]).reverse(), ops: [], place: G.F.front([0, 0, 3.6]) });
m.hw('pilot', 'Piloto|Piloto|Pilot', 'knob', 'knob', { r: 0.38 }, G.aim([0, 4.3, 5.2], [0, 1, 0.1]), { material: 'plasticWhite' });
m.hw('canopy', 'Cúpula|Cúpula|Canopy', 'bubble', 'bubble', { rx: 0.72, ry: 1.25, rz: 2.0 }, { pos: [0, 4.25, 5.65], rot: [0, 0, 0] }, { material: 'pet', action: 'press' });
// tomadas de ar
const iA = [[1.5, 2.7, 0.2], [2.6, 3.0, 0.2], [2.6, 4.3, 0.2], [1.7, 4.9, 0.2]], iB = [[1.2, 2.72, 5.0], [2.62, 3.02, 5.0], [2.62, 4.3, 5.0], [1.2, 4.85, 5.0]];
m.sheetPair('intake', 'Tomada de ar|Toma de aire|Air intake', 'Vire a borda da boca 1 mm para dentro. Fica seguro para os dedos e parece entrada de turbina de verdade.|Dobla el borde de la boca 1 mm hacia dentro. Queda seguro para los dedos y parece una toma real.|Hem the mouth 1 mm inward. It is safer on fingers and looks like a real intake lip.', G.loft(iA, iB, { base: 1, radius: 0.1 }));
// asa delta dupla (dobrada no bordo de ataque). local x=-X, y=+Z
const an = -3 * G.D, wing = doubled([[-2.0, 2.6], [-7.6, -3.3], [-7.7, -5.2], [-2.0, -5.4]].map(([x, y]) => [x, y]), { r: [0.1, 0] });
m.sheetPair('wing', 'Asa delta|Ala delta|Delta wing', 'Dobre a chapa ao meio pelo bordo de ataque: a asa sai com duas faces impressas e a frente sem corte.|Dobla la chapa por el borde de ataque: el ala queda con dos caras impresas y el frente sin filo.|Fold the sheet along the leading edge: you get print on both faces and no sharp front.', { ...wing, label: { u: 0.25, v: 0.5, rot: 30 }, place: G.axes([0, 3.55, 0], [-Math.cos(an), -Math.sin(an), 0], [0, 0, 1]) });
const c = G.D * 16, fin = doubled([[2.6, 0], [5.4, 3.5], [7.0, 3.5], [6.7, 0]].map(([x, y]) => [x, y]), { r: [0.2, 0] });
m.sheetPair('fin', 'Deriva vertical|Deriva vertical|Tail fin', 'Incline as duas derivas com o mesmo calço de papelão. O olho percebe um grau de diferença.|Inclina las dos derivas con la misma cuña de cartón. El ojo nota un grado de diferencia.|Tilt both fins against the same cardboard wedge. The eye catches one degree of difference.', { ...fin, label: { u: 0.25, v: 0.5, scale: 0.6, rot: 0 }, place: G.axes([1.4, 5.0, 0], [0, 0, -1], [Math.sin(c), Math.cos(c), 0]) });
const stab = doubled([[-2.54, -5.67], [-5.3, -7.9], [-5.3, -9.3], [-2.54, -8.5]], { r: [0.2, 0.1] });
m.sheetPair('stab', 'Estabilizador|Estabilizador|Stabilator', 'rib', { ...stab, label: { u: 0.75, v: 0.5, scale: 0.7 }, place: G.F.top([0, 3.5, 0]) });
m.sheetPair('nozzle', 'Bocal do motor|Tobera del motor|Engine nozzle', 'cone', { stock: 'inner', ...G.tube([1.3, 3.9, -6.82], [1.3, 3.9, -9.0], 1.24, 0.98, { flat: true }) });
m.hwPair('turbine', 'Turbina|Turbina|Turbine', 'turbine', 'turbine', { r: 1.09, blades: 14 }, G.F.back([1.3, 3.9, -7.5]), { action: 'twist', group: 'jet' });
m.betweenPair('missile', 'Míssil de ponta de asa|Misil de punta de ala|Wingtip missile', 'tubeRod', 'cylinder', [7.75, 3.15, -5.9], [7.75, 3.15, -1.9], { r: 0.24 }, { material: 'print', action: 'bend' });
m.hwPair('missile-tip', 'Ogiva|Ojiva|Missile nose', 'cone', 'cone', { r: 0.25, len: 0.95 }, G.F.front([7.75, 3.15, -1.92]), { material: 'chrome' });
m.betweenPair('tank', 'Tanque externo|Depósito externo|Drop tank', 'canBody', 'canBody', [4.1, 2.35, -4.4], [4.1, 2.35, -0.2], { r: 0.55 }, { material: 'print', action: 'sand' });
m.hwPair('tank-nose', 'Bico do tanque|Punta del depósito|Tank nose', 'dome', 'cone', { r: 0.52, len: 1.1 }, G.F.front([4.1, 2.35, -0.3]), { material: 'aluPolished' });
m.sheetPair('pylon', 'Suporte do tanque|Soporte del depósito|Tank pylon', 'cutStraight', { stock: 'inner', outline: G.round([[1.2, 2.8], [3.6, 2.8], [3.9, 3.4], [0.8, 3.4]], 0.08), ops: [], place: G.F.right([4.1, 0, 0]) }, {}, 'glue');
m.studsPair('nav-light', 'Luz de navegação|Luz de navegación|Navigation light', 'rivet', studs(m.parts.find((p) => p.id === 'wing-r'), [[-7.2, -4.3]]), 0.16, { material: 'plasticRed' });
m.sheetPair('gear-door', 'Porta do trem|Compuerta del tren|Gear door', 'cutStraight', { stock: 'inner', outline: G.round([[1.1, 2.6], [1.1, 1.75], [1.3, 1.55], [2.3, 1.55], [2.5, 1.75], [2.5, 2.58]], [0, 0.1, 0.1, 0.1, 0.1, 0]), ops: [], place: G.F.right([1.24, 0, 0]) }, {}, 'glue');
m.linePair('brace', 'Escora do trem|Tornapunta del tren|Gear brace', 'rod', 'wire', [[1.5, 2.6, -0.4], [1.62, 1.75, -1.85]], 0.08, { material: 'chrome' });
m.line('nose-leg', 'Trem dianteiro|Tren delantero|Nose gear leg', 'wire', 'wire', [[0, 3.0, 5.6], [0, 1.25, 6.3], [0.42, 1.15, 6.4], [0.42, 0.55, 6.4], [-0.1, 0.55, 6.4]], 0.12, { material: 'chrome' });
m.hw('nose-wheel', 'Roda dianteira|Rueda delantera|Nose wheel', 'capWheel', 'canWheel', { r: 0.55, w: 0.4 }, G.F.right([0, 0.55, 6.4]), { action: 'punch', group: 'wn' });
m.linePair('leg', 'Trem principal|Tren principal|Main gear leg', 'wire', 'wire', [[1.5, 2.6, -1.6], [1.65, 1.6, -2.0], [1.65, 0.62, -2.2], [2.1, 0.62, -2.2]], 0.14, { material: 'chrome' });
m.hwPair('wheel', 'Roda principal|Rueda principal|Main wheel', 'wheel', 'canWheel', { r: 0.62, w: 0.45 }, G.F.right([2.05, 0.62, -2.2]), { action: 'punch', group: 'w' }, 'wheel3');
export default m.done();
