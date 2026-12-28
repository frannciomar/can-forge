import { model } from './lib/build.js';
import * as G from './lib/geo.js';
import { cap } from './lib/shapes.js';

const m = model('dragon', 'creature', 5, [22, 16, 22], 'Dragão|Dragón|Dragon',
  'Origami metálico usa vales e montanhas alternados. Cada vinco vira uma nervura, e uma folha mole passa a segurar o próprio peso.|El origami metálico alterna valles y montañas. Cada pliegue se vuelve una nervadura y una hoja blanda sostiene su propio peso.|Metal origami alternates valleys and mountains. Every crease becomes a rib, and a floppy sheet starts to hold its own weight.',
  ['lima-splash', 'voltrage', 'cobbler-xpa', 'aurea-pils']);
m.grp('wingR', 'joint', [1.2, 7.9, 1.4], [0, 0, 1], { amp: 14, phase: 0 }); m.grp('wingL', 'joint', [-1.2, 7.9, 1.4], [0, 0, -1], { amp: 14, phase: 0 });
m.grp('jaw', 'joint', [0, 13.15, 5.2], [1, 0, 0], { amp: 7 });
const S = { chest: [0, 6.6, 2.5], hip: [0, 5.2, -2.6] };
m.sheet('body', 'Tronco|Tronco|Body', 'grain', { ...G.tube(S.hip, S.chest, 1.7, 1.95), label: { u: 0.25, v: 0.5, rot: 90, scale: 0.8 } });
m.sheet('chest', 'Peito|Pecho|Chest', 'dome', cap([0, 6.58, 2.45], [0, -0.05, 1], 1.98, 1.35));
m.sheet('rump', 'Garupa|Grupa|Rump', 'dome', cap([0, 5.21, -2.58], [0, -0.35, -1], 1.72, 0.8));
// segmentos: cada anel começa maior que o fim do anterior, como telhas
const chain = (id, nm, tips, pts, over = 0.35) => { for (let i = 0; i < pts.length - 1; i++) { const [a, r] = pts[i], [b, q] = pts[i + 1], d = G.norm(G.sub(b, a)), p = nm.split('|'); m.sheet(`${id}-${i + 1}`, p.map((s) => `${s} ${i + 1}`).join('|'), tips[i % tips.length], G.tube(i ? G.sub(a, G.mul(d, over)) : a, b, r * (i ? 1.13 : 1), q, { up: id === 'neck' ? [0, 0.2, -1] : [0, 1, 0] })); } };
chain('neck', 'Pescoço, anel|Cuello, anillo|Neck ring', ['cone', 'Cada anel entra dois milímetros no anterior. A sobreposição esconde a cola e imita escamas.|Cada anillo entra dos milímetros en el anterior. El solape oculta el pegamento e imita escamas.|Each ring slides two millimetres into the last. The overlap hides glue and reads as scales.', 'overlap', 'scale'],
  [[[0, 7.2, 2.6], 1.6], [[0, 9.0, 4.0], 1.22], [[0, 10.9, 4.2], 0.98], [[0, 12.4, 3.5], 0.84], [[0, 13.5, 3.7], 0.8]]);
chain('tail', 'Cauda, anel|Cola, anillo|Tail ring', ['cone', 'scale', 'Mude a direção um pouco em cada anel. Curva feita aos poucos parece viva.|Cambia un poco la dirección en cada anillo. Una curva gradual parece viva.|Shift direction slightly at every ring. A curve built in small steps looks alive.', 'tubeRod', 'joint'],
  [[[0, 5.0, -2.7], 1.5], [[0.1, 3.5, -5.2], 1.12], [[0.7, 2.2, -7.6], 0.82], [[2.0, 1.35, -9.7], 0.58], [[4.0, 1.25, -11.0], 0.38], [[6.2, 1.9, -11.2], 0.14]]);
m.sheet('tail-spade', 'Ponta da cauda|Punta de la cola|Tail spade', 'rib', { stock: 'inner', outline: G.clean([[0, -0.4], [0.3, 0], [1.15, 0.2], [0.75, 1.2], [0, 2.7], [-0.75, 1.2], [-1.15, 0.2], [-0.3, 0]]), ops: [{ type: 'fold', line: [[0, -1], [0, 3]], angle: -40, radius: 0.08 }], place: G.axes([6.0, 1.85, -11.2], [0.1, 0, 1], [0.95, 0.3, -0.1]) });
// cabeça facetada com dentes recortados na própria borda
const jag = (s, n, d) => { // serrilha as bordas livres (primeira e última) de um loft
  const o = [], Z = (a, b, sg) => { const L = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...L), nr = [L[1] / l * sg, -L[0] / l * sg]; for (let i = 0; i <= n; i++) { const t = i / n; o.push([a[0] + L[0] * t, a[1] + L[1] * t]); if (i < n) { const u = (i + 0.5) / n; o.push([a[0] + L[0] * u + nr[0] * d, a[1] + L[1] * u + nr[1] * d]); } } };
  const N = s.fa.length - 1, rev = G.area([...s.fa, ...s.fb.slice().reverse()]) > 0 ? 1 : -1;
  for (let i = 0; i <= N; i++) if (i < N) o.push(s.fa[i]);
  Z(s.fa[N], s.fb[N], rev); for (let i = N - 1; i > 0; i--) o.push(s.fb[i]); Z(s.fb[0], s.fa[0], rev);
  return { ...s, outline: G.clean(o) };
};
const HA = [[1.0, 13.1, 3.2], [1.0, 13.9, 3.2], [0.5, 14.5, 3.2], [-0.5, 14.5, 3.2], [-1.0, 13.9, 3.2], [-1.0, 13.1, 3.2]], hb = (k, z, y) => HA.map(([x, q]) => [x * k, y + (q - 13.1) * k, z]);
m.sheet('head', 'Cabeça com dentes|Cabeza con dientes|Head with teeth', 'Os dentes nascem da borda da peça: recorte triângulos pequenos antes de dobrar o focinho.|Los dientes nacen del borde de la pieza: recorta triángulos pequeños antes de doblar el hocico.|The teeth grow from the edge itself: snip small triangles before folding the snout.', jag(G.loft(HA, hb(0.52, 7.9, 13.0), { base: 2, radius: 0.1 }), 9, 0.32));
m.sheet('snout', 'Focinho|Hocico|Snout', 'dryFit', { stock: 'inner', outline: hb(0.52, 0, 13.0).map(([x, y]) => [x, y]), holes: [G.ellipse(0.1, 0.13, 10, 0.24, 13.42), G.ellipse(0.1, 0.13, 10, -0.24, 13.42)], ops: [], place: G.F.front([0, 0, 7.88]) });
const JW = [[-0.9, 0], [-0.65, -0.5], [0.65, -0.5], [0.9, 0]], JA = JW.map(([x, y]) => [x * 0.86, 12.8 + y * 0.86, 4.42]), JB = JW.map(([x, y]) => [x * 0.5, 12.15 + y * 0.5, 7.3]);
m.sheet('jaw', 'Mandíbula|Mandíbula|Lower jaw', 'joint', jag(G.loft(JA, JB, { base: 1, radius: 0.1 }), 8, 0.26), { group: 'jaw' });
m.sheet('tongue', 'Língua bífida|Lengua bífida|Forked tongue', 'cutCurve', { stock: 'inner', outline: G.clean([[-0.3, 0], [0.3, 0], [0.26, 2.5], [0.5, 4.0], [0, 3.05], [-0.5, 4.0], [-0.26, 2.5]]), ops: [{ type: 'curl', axis: 'y', radius: 5, center: 2.2 }], place: G.axes([0, 12.2, 5.7], [-1, 0, 0], [0, -0.1625, 1]) }, { group: 'jaw' });
m.parts.at(-1).place = G.axes([0, 12.38, 4.62], [-1, 0, 0], [0, -0.1625, 1]);
m.sheetPair('horn', 'Chifre|Cuerno|Horn', 'cone', { stock: 'inner', ...G.tube([0.62, 14.1, 3.7], [1.5, 15.9, 1.2], 0.36, 0.05) });
m.hwPair('eye', 'Olho|Ojo|Eye', 'knob', 'rivet', { r: 0.27, ring: 'brass' }, G.aim([0.84, 13.95, 4.7], [1, 0.45, 0.35]), { material: 'plasticRed', action: 'punch' });
m.sheetPair('crest', 'Crista lateral|Cresta lateral|Cheek frill', 'fringe', { outline: G.clean([[0, -0.5], [1.7, -1.1], [1.15, -0.35], [2.2, 0.0], [1.3, 0.45], [1.9, 1.2], [0, 0.7]]), ops: [{ type: 'curl', axis: 'x', radius: 3, center: 0 }], place: G.axes([0.92, 13.6, 3.5], [0.6, 0.05, -0.8], [0, 1, 0]) });
// asas: braço de arame + membrana com nervuras. local x=-vão, y=frente
const el = 38 * G.D, WP = { pos: [1.05, 7.9, 1.5] }, sx = [Math.cos(el), Math.sin(el), 0], pt = -15 * G.D, wn = [-Math.sin(el), Math.cos(el), 0], fw = G.add(G.mul([0, 0, 1], Math.cos(pt)), G.mul(wn, Math.sin(pt))), up = G.add(G.mul(wn, Math.cos(pt)), [0, 0, -Math.sin(pt)]), W3 = (s, f, h = 0) => G.add(G.add(WP.pos, G.mul(sx, s)), G.add(G.mul(fw, f), G.mul(up, h)));
const wr = [3.4, 2.3], t1 = [11.4, 0.4], t2 = [9.0, -4.4], t3 = [5.2, -6.2], root = [0, -3.4], sg = (a, b, k) => { const c = [(a[0] + b[0]) / 2 + (wr[0] - (a[0] + b[0]) / 2) * k, (a[1] + b[1]) / 2 + (wr[1] - (a[1] + b[1]) / 2) * k]; return [0.2, 0.4, 0.6, 0.8].map((t) => [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * c[i] + t * t * b[i])); };
const wo = [[0, 0.7], [1.6, 1.8], wr, [7.4, 1.9], t1, ...sg(t1, t2, 0.55), t2, ...sg(t2, t3, 0.55), t3, ...sg(t3, root, 0.4), root].map(([s, f]) => [-s, f]);
const L = (a, b, ang) => { const p = [-a[0], a[1]], q = [-b[0], b[1]]; return { type: 'fold', line: [p, q], angle: ang, radius: 0.1 }; };
const mid = (a, b) => [(a[0] + b[0]) / 2 + (wr[0] - (a[0] + b[0]) / 2) * 0.28, (a[1] + b[1]) / 2 + (wr[1] - (a[1] + b[1]) / 2) * 0.28];
const wing = { outline: G.clean(wo), ops: [L(t3, wr, -26), L(mid(t2, t3), wr, 24), L(t2, wr, -26), L(mid(t1, t2), wr, 24)], label: { u: 0.25, v: 0.5, rot: 20 }, place: G.axes(WP.pos, G.mul(sx, -1), fw) };
m.sheetPair('wing', 'Asa de membrana|Ala de membrana|Membrane wing', 'Alterne vinco para cima e vinco para baixo saindo sempre do mesmo ponto. O leque é que dá rigidez à asa.|Alterna pliegue hacia arriba y hacia abajo saliendo siempre del mismo punto. El abanico da rigidez al ala.|Alternate up and down creases, all starting from one point. The fan shape is what stiffens the wing.', { ...wing, group: 'wing' });
m.linePair('wing-arm', 'Osso da asa|Hueso del ala|Wing bone', 'wire', 'wire', [G.add(WP.pos, [-0.7, -0.6, -0.4]), W3(0.2, 0.7, 0.06), W3(1.6, 1.8, 0.08), W3(3.4, 2.3, 0.1), W3(4.4, 2.3, 0.08), W3(6, 2.05, 0.08)], 0.17, { material: 'steelDark' });
for (const [i, p] of m.parts.slice(-2).entries()) p.group = i ? 'wingL' : 'wingR';
// espinhos: tira em zigue-zague
const spikes = (n, w, h0, h1) => { const o = []; for (let i = n - 1; i >= 0; i--) { const h = h0 + (h1 - h0) * (i + 0.5) / n; o.push([(i + 0.95) * w - n * w / 2, 0.12], [(i + 0.25) * w - n * w / 2, h], [(i + 0.05) * w - n * w / 2, 0.12]); } return G.clean([[-n * w / 2, -0.25], [n * w / 2, -0.25], ...o]); };
const bd = G.norm(G.sub(S.hip, S.chest));
m.sheet('spikes-back', 'Espinhos do dorso|Púas del dorso|Back spikes', 'cutStraight', { stock: 'inner', outline: spikes(6, 0.85, 1.35, 1.0), ops: [], place: G.axes(G.add(G.lerp(S.chest, S.hip, 0.5), G.mul([0, 0.96, -0.27], 1.88)), bd, [0, 0.96, -0.27]) });
const nk = [[0, 9.0, 4.0], [0, 12.4, 3.5]], nv = G.norm(G.sub(nk[0], nk[1]));
m.sheet('spikes-neck', 'Espinhos do pescoço|Púas del cuello|Neck spikes', 'gloves', { stock: 'inner', outline: spikes(6, 0.72, 0.8, 1.2), ops: [{ type: 'curl', axis: 'x', radius: 1e4, center: 0 }], place: G.axes([0, 10.75, 3.0], nv, [0, 0.1, -1]) });
const legU = (id, nm, tip, a, b, r, q, t2) => m.sheetPair(id, nm, tip, G.tube(a, b, r, q, { up: [1, 0, 0] }), {}, t2);
legU('thigh', 'Coxa|Muslo|Thigh', 'cone', [0.55, 5.6, -2.3], [2.15, 2.9, -0.9], 1.0, 0.62, 'pair');
legU('shin', 'Canela|Espinilla|Shin', 'tubeRod', [2.15, 3.1, -0.75], [2.23, 1.0, -1.95], 0.54, 0.4, 'mirror');
legU('foreleg', 'Braço|Brazo|Upper foreleg', 'overlap', [0.85, 6.7, 2.6], [2.15, 3.2, 2.1], 1.08, 0.52, 'pair');
legU('forearm', 'Antebraço|Antebrazo|Lower foreleg', 'curl', [2.12, 3.45, 2.05], [2.18, 1.1, 3.14], 0.54, 0.38, 'glue');
const paw = { stock: 'inner', outline: G.clean([[-0.45, -0.6], [0.45, -0.6], [0.6, 0.5], [1.05, 1.5], [0.45, 0.95], [0.12, 1.85], [0, 1.0], [-0.12, 1.85], [-0.45, 0.95], [-1.05, 1.5], [-0.6, 0.5]]), ops: [{ type: 'curl', axis: 'y', radius: -2.6, center: -0.4 }, { type: 'dome', rx: 1, ry: 1000, depth: 0.25 }] };
m.sheetPair('foot-b', 'Pata traseira|Pata trasera|Hind claw', 'cutCurve', { ...paw, place: G.axes([2.25, 0.95, -2.1], [-1, 0, 0], [0.1, 0, 1]) }, {}, 'hem');
m.sheetPair('foot-f', 'Pata dianteira|Pata delantera|Fore claw', 'gloves', { ...paw, place: G.axes([2.2, 0.95, 3.45], [-1, 0, 0], [0.1, 0, 1]) }, {}, 'pair');
export default m.done();
