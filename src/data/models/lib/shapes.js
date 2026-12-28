import * as G from './geo.js';

// linha de baixo (trás->frente) com arcos de roda: arches [{z,y,r}] ordenados de trás para a frente
export function bottomLine(zBack, zFront, y, arches = [], n = 12) {
  const out = [[zBack, y]];
  for (const a of arches) {
    const h = Math.asin(Math.max(-1, Math.min(1, (y - a.y) / a.r))) / G.D;
    out.push(...G.arc(a.z, a.y, a.r, a.r, 180 - h, h, n));
  }
  out.push([zFront, y]);
  return out;
}
// painel lateral direito cujo contorno acompanha o perfil [[z,y]...] (frente->trás) + linha de baixo (trás->frente)
export function side(path, bottom, x, holes = []) {
  const f = (p) => [-p[0], p[1]];
  return { outline: G.clean([...path, ...bottom].map(f)), holes: holes.map((h) => G.ccw(h.map(f))), ops: [], place: G.F.right([x, 0, 0]) };
}
// janela no segmento i de uma tira
export function stripWindow(s, i, mx = 0.5, my = 0.5, r = 0.35) {
  const a = s.ys[i], b = s.ys[i + 1], w0 = s.W[i], w1 = s.W[i + 1], at = (y) => w0 + (w1 - w0) * (y - a) / (b - a) - mx;
  const y0 = a + my, y1 = b - my;
  return G.round([[-at(y0), y0], [at(y0), y0], [at(y1), y1], [-at(y1), y1]], r);
}
// vidro PET plano de uma janela da tira
export function stripGlass(s, i, mx = 0.25, my = 0.25, off = 0.06) {
  const o = stripWindow(s, i, mx, my, 0.3), ym = (s.ys[i] + s.ys[i + 1]) / 2;
  const c = G.world(s, 0, ym), X = G.sub(G.world(s, 0.5, ym), G.world(s, -0.5, ym)), Y = G.sub(G.world(s, 0, ym + 0.05), G.world(s, 0, ym - 0.05));
  const n = G.norm(G.cross(X, Y)), dome = s.ops.find((q) => q.type === 'dome');
  return { stock: 'pet', outline: G.move(o, 0, -ym), ops: dome ? [{ ...dome }] : [], place: G.axes(G.sub(c, G.mul(n, off)), X, Y) };
}
// para-lama abaulado: arco elíptico com recorte da roda. rx,ry: semieixos; wr: raio do recorte; cy: altura do centro da roda relativa ao centro da elipse
export function bowlFender(rx, ry, wr, wy, yb, n = 20) {
  // contorno: elipse superior de um lado ao outro até y=yb, volta pelo arco da roda (centro (0,wy))
  const ae = Math.asin(yb / ry) / G.D, aw = Math.asin(Math.max(-1, Math.min(1, (yb - wy) / wr))) / G.D;
  return G.clean([...G.arc(0, 0, rx, ry, ae, 180 - ae, n), ...G.arc(0, wy, wr, wr, 180 - aw, aw, n)]);
}
// para-lama cilíndrico: tira enrolada sobre a roda. centro (y,z), ângulos em graus medidos do +Z para cima; x0..x1 largura
export function arcFender(c, R, a0, a1, w, { hwEnds, crown = 0, stock, endR = 0.5 } = {}) {
  // centro da tira no ângulo médio; +y local aponta para trás (a cresce)
  const am = (a0 + a1) / 2 * G.D, L = Math.abs(a1 - a0) * G.D * R, h = L / 2;
  const n = [0, Math.sin(am), Math.cos(am)], y = [0, Math.cos(am), -Math.sin(am)];
  const we = hwEnds ?? [w / 2, w / 2];
  const out = G.round([[-we[0], -h], [we[0], -h], [w / 2, 0], [we[1], h], [-we[1], h], [-w / 2, 0]], [endR, endR, 1, endR, endR, 1]);
  const ops = [];
  if (crown) ops.push({ type: 'dome', rx: w / 2, ry: 1000, depth: crown });
  ops.push({ type: 'curl', axis: 'y', radius: -R, center: 0 });
  return { stock, outline: G.clean(out), ops, place: G.axes(G.add(c, G.mul(n, R)), G.cross(y, n), y) };
}
// disco liso abaulado
export const disc = (r, place, { depth = 0, holes, stock, n = 32 } = {}) => ({ stock, outline: G.ellipse(r, r, n), holes, ops: depth ? [{ type: 'dome', rx: r, ry: r, depth }] : [], place });
// asa: planta meia-envergadura. pontos [[x,y]...]; vinco de reforço opcional
export function fringe(w, h, n, { spine = 0.8, taper = 0.25, gap = 0.12, lens } = {}) {
  // franja: base y=0..spine, tiras até h (ou lens(i))
  const top = [], sw = w / n;
  for (let i = n - 1; i >= 0; i--) {
    const x0 = -w / 2 + sw * i + gap / 2, x1 = x0 + sw - gap, H = lens ? lens((i + 0.5) / n) : h, t = (x1 - x0) * taper;
    top.push([x1, spine], [x1 - t, H], [x0 + t, H], [x0, spine]);
  }
  return G.clean([[-w / 2, 0], [w / 2, 0], ...top]);
}
// costado de casco: chapa enrolada e inclinada, aparada na proa (x=0) e no espelho de popa (z=zs) ou popa fina.
// alturas y0,y1 são do modelo; edge(y) devolve a borda horizontal exata naquela altura.
export function hull({ R, flare, y0, y1, beam, zMid, zs, sheer = 0, rows = 6, power = 2, bottomRise = 0 }) {
  const t = flare * G.D, part = { outline: [[-9, 0], [9, 0], [9, 4], [-9, 4]], ops: [{ type: 'curl', axis: 'x', radius: -R, center: 0 }], place: G.axes([beam, y0, zMid], [0, 0, -1], [Math.sin(t), Math.cos(t), 0]) };
  const gy = (y) => (y - y0) / Math.cos(t);
  const bowAt = (y) => G.flatten(part, [[0, y]], (w) => [w[0], w[1]], () => [-R * 0.45, gy(y)])[0];
  const sternAt = (y) => zs === undefined ? G.flatten(part, [[0, y]], (w) => [w[0], w[1]], () => [R * 0.45, gy(y)])[0] : G.flatten(part, [[zs, y]], undefined, () => [zMid - zs, gy(y)])[0];
  // linha horizontal/arqueada: h(s) altura, s=0 popa, 1 proa
  const run = (h, n) => {
    const a = bowAt(h(1)), b = sternAt(h(0)), za = G.world(part, ...a)[2], zb = G.world(part, ...b)[2];
    return [a, ...G.flatten(part, Array.from({ length: n - 1 }, (_, i) => { const s = 1 - (i + 1) / n; return [zb + (za - zb) * s, h(s)]; }), undefined, (q) => [zMid - q[0], gy(q[1])]), b];
  };
  const mid = zs === undefined ? 0.5 : 0.35, top = (s) => y1 + sheer * Math.max(0, (s - mid) / (1 - mid)) ** power, low = (s) => y0 + bottomRise * Math.max(0, (s - 0.55) / 0.45) ** 2;
  const T = run(top, 18), B = run(low, 18), ys = (a, b) => Array.from({ length: rows - 1 }, (_, i) => a + (b - a) * (i + 1) / rows);
  part.outline = G.clean([...T, ...ys(top(0), low(0)).map(sternAt), ...B.reverse(), ...ys(low(1), top(1)).map(bowAt)]);
  part.edge = (y, n = 18) => run(() => y, n).map((q) => G.world(part, ...q));
  part.topEdge = (n = 18) => run(top, n).map((q) => G.world(part, ...q));
  part.lowEdge = (n = 18) => run(low, n).map((q) => G.world(part, ...q));
  return part;
}
// chapa horizontal (planta) a partir da borda de um costado: pontos mundiais do lado +X (proa->popa)
export function plateFrom(edge, y, up = true) {
  const pts = [...edge.map((p) => [p[0], p[2]]), ...edge.slice().reverse().map((p) => [-p[0], p[2]])];
  return up ? { outline: G.clean(pts.map((p) => [-p[0], p[1]])), ops: [], place: G.F.top([0, y, 0]) } : { outline: G.clean(pts), ops: [], place: G.F.bottom([0, y, 0]) };
}
export { G };
// lateral direita conformada: base {x, ops}; path/bottom/holes em [z,y] do modelo
export function shapedSide({ x, ops, path, bottom, holes = [] }) {
  const part = { outline: [[-9, 0], [9, 0], [9, 9], [-9, 9]], ops, place: G.F.right([x, 0, 0]) };
  const f = (a) => G.flatten(part, a);
  return { ...part, outline: G.clean(f([...path, ...bottom])), holes: holes.map((h) => G.ccw(f(h))), at: (z, y) => G.world(part, ...f([[z, y]])[0])[0], pane: (h, off = 0.08) => ({ stock: 'pet', outline: G.clean(f(h)), ops, place: G.F.right([x - off, 0, 0]) }) };
}
// tampa abaulada de um tubo
export const cap = (pos, dir, r, depth = 0.4, up) => ({ outline: G.ellipse(r, r, 28), ops: [{ type: 'dome', rx: r, ry: r, depth }], place: G.aim(G.add(pos, G.mul(G.norm(dir), depth)), dir, up) });
// para-choque: canal dobrado e curvado. w comprimento total, h altura, R raio da curva em planta
export const bumper = (w, h, R, place, lip = 0.3, stock = 'inner') => ({
  stock, outline: G.rrect(w, h + lip * 2, 0.35), place,
  ops: [{ type: 'fold', line: [[-w / 2, h / 2], [w / 2, h / 2]], angle: -75, radius: 0.12 }, { type: 'fold', line: [[w / 2, -h / 2], [-w / 2, -h / 2]], angle: -75, radius: 0.12 }, { type: 'curl', axis: 'x', radius: -R, center: 0 }],
});
// chapa dupla: reflete o contorno na aresta pts[0]->pts[1] e dobra ao meio (estampa dos dois lados)
export function doubled(pts, { r = 0, angle = -177 } = {}) {
  let p = G.ccw(pts); if (p !== pts) { const i = p.indexOf(pts[1]); p = [...p.slice(i), ...p.slice(0, i)]; }
  const [a, b] = p, L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
  const m = (q) => { const d = (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]; return [q[0] - 2 * d * n[0], q[1] - 2 * d * n[1]]; };
  const rest = p.slice(2), rr = r ? G.round([a, b, ...rest], [0, 0, ...(Array.isArray(r) ? r : rest.map(() => r))]).slice(2) : rest;
  return { outline: G.clean([b, ...rr, a, ...rr.slice().reverse().map(m)]), ops: [{ type: 'fold', line: [b, a].map((q) => q.map((v) => Math.round(v * 1000) / 1000)), angle, radius: 0.03 }] };
}
// volante de um fio só: coluna -> cubo -> raio -> aro completo -> raio oposto
export function steeringWire(base, hub, r) {
  const n = G.norm(G.sub(hub, base)), u = G.norm(G.cross([0, 1, 0], n)), v = G.cross(n, u), at = (a, q = r) => G.add(hub, G.add(G.mul(u, Math.cos(a * G.D) * q), G.mul(v, Math.sin(a * G.D) * q)));
  return [base, hub, at(0), ...Array.from({ length: 24 }, (_, i) => at((i + 1) * 15)), at(180, 0.02), at(180)];
}
// ponto e normal (mundo) de uma chapa conformada, para assentar ferragens sobre ela
export function seatOn(part, x, y, lift = 0) {
  const p = G.world(part, x, y), a = G.sub(G.world(part, x + 0.02, y), p), b = G.sub(G.world(part, x, y + 0.02), p), n = G.norm(G.cross(a, b));
  return { p: G.add(p, G.mul(n, lift)), n };
}
// pontos [x,y,z,nx,ny,nz] assentados na face impressa (inner: na face de trás) de uma chapa, a partir de coordenadas planas
export const studs = (part, flat, inner = false) => flat.map(([x, y]) => { const { p, n } = seatOn(part, x, y, 0.018), k = inner ? -1 : 1; return [...(inner ? G.add(p, G.mul(n, -0.036)) : p), ...G.mul(n, k)]; });
// n pontos igualmente espaçados entre dois pontos planos
export const row = (a, b, n) => Array.from({ length: n }, (_, i) => { const t = n < 2 ? 0.5 : i / (n - 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; });
// borda lateral de uma tira acompanhando a lateral curva ponto a ponto (sem isso, entre dois vincos sobra fresta)
export function fitStrip(s, prof, widthAt, over = 0.03, step = 0.45) {
  const R = [];
  for (let i = 0; i < prof.length - 1; i++) { const a = prof[i], b = prof[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n; R.push([widthAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) + over, s.ys[i] + (s.ys[i + 1] - s.ys[i]) * t]); } }
  s.outline = G.clean([...R, ...R.slice().reverse().map(([x, y]) => [-x, y])]); return s;
}
// afasta o perfil da lateral pela sobra do abaulado da tira de cima (onde a tira é mais estreita, o abaulado a levanta)
export function crownPath(path, lift) {
  return path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...t) || 1, d = lift(p); return [p[0] - (t[1] / l) * -d, p[1] + (t[0] / l) * -d]; });
}
// apara a borda externa de um para-lama abaulado exatamente onde ele encontra a lateral; wallX(z,y) = x da lateral
export function trimBowl({ rx, ry, depth, wr, yb, place, wallX, sink = -0.02, n = 26 }) {
  const part = { outline: [[-rx, 0], [rx, 0], [0, ry]], ops: [{ type: 'dome', rx, ry, depth }], place };
  const at = (a) => { let lo = 0.5, hi = 1.4; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2, w = G.world(part, Math.cos(a) * rx * m, Math.sin(a) * ry * m); w[0] > wallX(w[2], w[1]) - sink ? (lo = m) : (hi = m); } return [Math.cos(a) * rx * lo, Math.sin(a) * ry * lo]; };
  const a0 = -Math.asin(Math.min(1, -yb / ry)) , outer = Array.from({ length: n + 1 }, (_, i) => at(a0 + (Math.PI - 2 * a0) * i / n)), aw = Math.asin(yb / wr) / G.D;
  return { outline: G.clean([...outer, ...G.arc(0, 0, wr, wr, 180 - aw, aw, 18)]), ops: part.ops, place };
}
// recorta uma tira simétrica: minX(mundo) devolve o x mundial mínimo permitido naquele ponto (abre o encaixe em torno do corpo)
export function clipX(s, minX, step = 0.12) {
  const N = s.outline.length, out = [];
  s.outline.forEach((p, i) => { const q = s.outline[(i + 1) % N], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step)); for (let k = 0; k < n; k++) { let x = p[0] + (q[0] - p[0]) * k / n; const y = p[1] + (q[1] - p[1]) * k / n, w = G.world(s, x, y), m = minX(w), d = Math.sign(G.world(s, x + 0.1, y)[0] - w[0]); if (w[0] < m) x += d * (m - w[0]); out.push([x, y]); } });
  // tira os pontos alinhados que a subdivisão criou
  s.outline = G.clean(out.filter((p, i) => { const a = out[(i + out.length - 1) % out.length], b = out[(i + 1) % out.length]; return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) > 1e-4; })); return s;
}
