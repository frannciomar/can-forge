// Matemática das peças: avaliador das operações, referenciais e geradores. Resultado final: dados puros.
export const D = Math.PI / 180;
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
export const rnd = (p) => p.map(r3);
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(...a);
export const norm = (a) => mul(a, 1 / (len(a) || 1));
export const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// ---- referenciais -------------------------------------------------------
// eixos locais -> {pos, rot} (graus, ordem XYZ do three)
export function axes(pos, x, y) {
  x = norm(x);
  const z = norm(cross(x, y));
  y = cross(z, x);
  // matriz por colunas x,y,z
  const m13 = z[0], m23 = z[1], m33 = z[2], m12 = y[0], m11 = x[0], m32 = y[2], m22 = y[1];
  const ry = Math.asin(Math.max(-1, Math.min(1, m13)));
  let rx, rz;
  if (Math.abs(m13) < 0.9999999) { rx = Math.atan2(-m23, m33); rz = Math.atan2(-m12, m11); }
  else { rx = Math.atan2(m32, m22); rz = 0; }
  return { pos: rnd(pos), rot: rnd([rx / D, ry / D, rz / D]) };
}
// referencial com +Z local apontando para dir; up define +Y local
export function aim(pos, dir, up = [0, 1, 0]) {
  const z = norm(dir);
  if (Math.abs(dot(z, norm(up))) > 0.999) up = Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const x = norm(cross(up, z));
  return axes(pos, x, cross(z, x));
}
export const F = {
  front: (p) => axes(p, [1, 0, 0], [0, 1, 0]),
  back: (p) => axes(p, [-1, 0, 0], [0, 1, 0]),
  right: (p) => axes(p, [0, 0, -1], [0, 1, 0]), // olha para +X; frente do modelo = -x local
  left: (p) => axes(p, [0, 0, 1], [0, 1, 0]),
  top: (p) => axes(p, [-1, 0, 0], [0, 0, 1]),   // olha para cima; +y local = frente
  bottom: (p) => axes(p, [1, 0, 0], [0, 0, 1]),
};
export function matOf(rot) {
  const [a, b, c] = rot.map((v) => v * D);
  const [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
  return [
    [cb * cc, -cb * sc, sb],
    [ca * sc + sa * sb * cc, ca * cc - sa * sb * sc, -sa * cb],
    [sa * sc - ca * sb * cc, sa * cc + ca * sb * sc, ca * cb],
  ];
}
export function toWorld(place, p) {
  const m = matOf(place.rot);
  return m.map((r, i) => dot(r, p) + place.pos[i]);
}

// ---- avaliador das ops (igual ao contrato) ---------------------------------
const rotAbout = (p, o, u, a) => {
  const v = sub(p, o), c = Math.cos(a), s = Math.sin(a), k = cross(u, v), d = dot(u, v) * (1 - c);
  return [0, 1, 2].map((i) => o[i] + v[i] * c + k[i] * s + u[i] * d);
};
export function evalOps(part, x, y, n = (part.ops || []).length, sharp = false) {
  let p = [x, y, 0];
  for (let i = 0; i < n; i++) {
    const o = part.ops[i];
    if (o.type === 'fold') {
      const [a, b] = o.line, L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
      const s = dx * (y - a[1]) - dy * (x - a[0]), ang = o.angle * D, h = Math.max(0.05, (o.radius ?? 0.12) * Math.abs(ang)) / 2;
      if (sharp ? s <= 1e-7 : s <= -h) continue;
      const A = evalOps(part, ...a, i, true), B = evalOps(part, ...b, i, true), u = norm(sub(B, A)), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      let m = sub(evalOps(part, mx - dy * 0.01, my + dx * 0.01, i, true), evalOps(part, mx, my, i, true));
      m = norm(sub(m, mul(u, dot(m, u))));
      const nn = norm(cross(u, m)), hem = Math.max(0, (Math.abs(o.angle) - 150) / 30) * 0.07 * Math.sign(ang), ca = Math.cos(ang), sa = Math.sin(ang);
      if (sharp || s >= h) { p = add(rotAbout(p, A, u, ang), mul(nn, sharp ? 0 : hem)); continue; }
      const v = sub(p, A), k = (s + h) / (2 * h), c0 = -h * (1 - k) ** 2, c2 = h * k * k, t = Math.atan2(k * sa, 1 - k + k * ca), z = dot(v, nn);
      p = add(add(add(A, mul(u, dot(v, u))), mul(m, c0 + c2 * ca - Math.sin(t) * z)), mul(nn, c2 * sa + Math.cos(t) * z + hem * k * k * (3 - 2 * k)));
    } else if (o.type === 'curl') {
      const k = o.axis === 'y' ? 1 : 0, c0 = o.center || 0, th = (p[k] - c0) / o.radius;
      p = [...p]; p[k] = c0 + o.radius * Math.sin(th); p[2] += o.radius * (1 - Math.cos(th));
    } else if (o.type === 'cone') {
      const k = o.axis === 'y' ? 1 : 0, q = 1 - k, vs = part.outline.map((v) => v[q]);
      const lo = Math.min(...vs), hi = Math.max(...vs), R = o.r0 + (o.r1 - o.r0) * (([x, y][q] - lo) / (hi - lo));
      const c0 = o.center || 0, th = (p[k] - c0) / R;
      p = [...p]; p[k] = c0 + R * Math.sin(th); p[2] += R * (1 - Math.cos(th));
    } else if (o.type === 'dome') {
      p = [p[0], p[1], p[2] - o.depth * (((p[0] - (o.cx || 0)) / o.rx) ** 2 + ((p[1] - (o.cy || 0)) / o.ry) ** 2)];
    } else if (o.type === 'twist') {
      const vs = part.outline.map((v) => v[1]), lo = Math.min(...vs), hi = Math.max(...vs);
      const a = o.deg * D * ((y - (lo + hi) / 2) / (hi - lo));
      p = [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)];
    }
  }
  return p;
}
export const world = (part, x, y) => toWorld(part.place, evalOps(part, x, y));

// ---- contornos -----------------------------------------------------------
export const area = (o) => o.reduce((s, p, i) => { const q = o[(i + 1) % o.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
export const ccw = (o) => (area(o) < 0 ? [...o].reverse() : o);
export function clean(o) {
  const out = [];
  for (const p of o) { const q = out[out.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.012) out.push([r3(p[0]), r3(p[1])]); }
  const a = out[0], b = out[out.length - 1];
  if (out.length > 3 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.012) out.pop();
  return ccw(out);
}
export const move = (o, dx, dy = 0) => o.map((p) => [p[0] + dx, p[1] + dy]);
export const flipX = (o) => ccw(o.map((p) => [-p[0], p[1]]));
export const scale = (o, s, t = s) => o.map((p) => [p[0] * s, p[1] * t]);
export const rect = (w, h, cx = 0, cy = 0) => [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]];
export const arc = (cx, cy, rx, ry, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * D; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
export const ellipse = (rx, ry = rx, n = 28, cx = 0, cy = 0) => arc(cx, cy, rx, ry, 0, 360 - 360 / n, n - 1);
// arredonda vértices; r número ou lista
export function round(pts, r = 0.4, n = 5) {
  const out = [], N = pts.length;
  pts.forEach((p, i) => {
    const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], R = Array.isArray(r) ? r[i] ?? 0 : r;
    const u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
    const c = Math.min(R, lu * 0.48, lv * 0.48);
    if (c < 0.02) { out.push(p); return; }
    const s = [p[0] + u[0] / lu * c, p[1] + u[1] / lu * c], e = [p[0] + v[0] / lv * c, p[1] + v[1] / lv * c];
    for (let k = 0; k <= n; k++) { const t = k / n, m = 1 - t; out.push([m * m * s[0] + 2 * m * t * p[0] + t * t * e[0], m * m * s[1] + 2 * m * t * p[1] + t * t * e[1]]); }
  });
  return out;
}
export const rrect = (w, h, r = 0.4, cx = 0, cy = 0) => round(rect(w, h, cx, cy), r);
// curva suave (Catmull-Rom) fechada ou aberta
export function smooth(pts, n = 5, closed = true) {
  const N = pts.length, g = (i) => closed ? pts[(i + N * 2) % N] : pts[Math.max(0, Math.min(N - 1, i))], out = [];
  for (let i = 0; i < (closed ? N : N - 1); i++) {
    const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
    }
  }
  if (!closed) out.push(pts[N - 1]);
  return out;
}

// ---- tiras dobradas por perfil -------------------------------------------
// profile: [[u,v],...] ordem com o lado impresso à direita do caminho (frente->trás por cima).
// r: raio(s) dos cantos. Devolve trajeto com arcos e comprimentos planos.
function profileInfo(profile, r) {
  const N = profile.length, R = profile.map((_, i) => (i === 0 || i === N - 1) ? 0 : Array.isArray(r) ? r[i - 1] ?? r[r.length - 1] : r);
  const seg = [], ang = [0];
  for (let i = 0; i < N - 1; i++) { const d = [profile[i + 1][0] - profile[i][0], profile[i + 1][1] - profile[i][1]], l = Math.hypot(...d); seg.push({ d: [d[0] / l, d[1] / l], l }); }
  for (let i = 1; i < N - 1; i++) { const a = seg[i - 1].d, b = seg[i].d; ang.push(-Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])); }
  ang.push(0);
  // vinco do motor: Bézier com controle no vértice; meia-faixa h = R·|ang|/2
  for (let i = 1; i < N - 1; i++) R[i] = Math.max(0.05, Math.min(R[i], 0.98 * Math.min(seg[i - 1].l, seg[i].l) / (Math.abs(ang[i]) || 1e-6)));
  const tan = R.map((q, i) => Math.max(i && i < N - 1 ? 0.025 : 0, q * Math.abs(ang[i]) / 2)), at = [0];
  for (let i = 1; i < N; i++) at.push(at[i - 1] + seg[i - 1].l);
  return { N, R, seg, ang, tan, at };
}
export function profilePath(profile, r = 0.15, n = 6) {
  const { N, R, seg, ang, tan } = profileInfo(profile, r), out = [];
  for (let i = 0; i < N; i++) {
    if (i === 0 || i === N - 1 || Math.abs(ang[i]) < 1e-4) { out.push(profile[i]); continue; }
    const d = seg[i - 1].d, e = seg[i].d, h = tan[i], v = profile[i];
    for (let k = 0; k <= n; k++) { const t = k / n, p = (1 - t) ** 2 * h, q = t * t * h; out.push([v[0] - d[0] * p + e[0] * q, v[1] - d[1] * p + e[1] * q]); }
  }
  return out;
}
// hw: meia-largura (número ou uma por vértice). crown: abaulado transversal.
// O: origem mundial do plano do perfil; U,V: eixos mundiais do perfil.
export function strip(profile, { r = 0.15, hw = 2, base, crown = 0, O = [0, 0, 0], U = [0, 0, 1], V = [0, 1, 0], endR = 0, holes } = {}) {
  const I = profileInfo(profile, r), W = profile.map((_, i) => Array.isArray(hw) ? hw[i] : hw), N = I.N;
  const b = base ?? Math.floor((N - 1) / 2), sg = I.seg[b];
  const y0 = I.at[b];
  const ys = I.at.map((v) => v - y0);
  const right = W.map((w, i) => [w, ys[i]]), left = W.map((w, i) => [-w, ys[i]]).reverse();
  let outline = [...right, ...left];
  if (endR) { const rr = outline.map((_, i) => (i === 0 || i === N - 1 || i === N || i === 2 * N - 1) ? (Array.isArray(endR) ? endR[(i === 0 || i === 2 * N - 1) ? 0 : 1] : endR) : 0); outline = round(outline, rr); }
  const wm = Math.max(...W), ops = [];
  if (crown) ops.push({ type: 'dome', rx: r3(wm), ry: 1000, depth: r3(crown) });
  for (let i = b + 1; i < N - 1; i++) if (Math.abs(I.ang[i]) > 0.01) ops.push({ type: 'fold', line: [[-r3(W[i]), r3(ys[i])], [r3(W[i]), r3(ys[i])]], angle: r3(I.ang[i] / D), radius: r3(I.R[i]) });
  for (let i = b; i > 0; i--) if (Math.abs(I.ang[i]) > 0.01) ops.push({ type: 'fold', line: [[r3(W[i]), r3(ys[i])], [-r3(W[i]), r3(ys[i])]], angle: r3(I.ang[i] / D), radius: r3(I.R[i]) });
  const map = (p) => add(O, add(mul(U, p[0]), mul(V, p[1])));
  const yd = add(mul(U, sg.d[0]), mul(V, sg.d[1])), n = add(mul(U, sg.d[1]), mul(V, -sg.d[0]));
  const place = axes(add(map(profile[b]), mul(n, crown)), cross(yd, n), yd);
  return { outline: clean(outline), ops, place, holes, ys, W };
}

// ---- tubos e cones --------------------------------------------------------
// tubo de A até B com raios rA,rB. up: direção da geratriz de referência (costura fica do lado oposto). wrap: fração da volta.
export function tube(A, B, rA, rB = rA, { up = [0, 1, 0], wrap = 1, lapA = 0, n = 1, flat = false } = {}) {
  const u0 = sub(B, A), L0 = len(u0), u = mul(u0, 1 / L0), d = rB - rA, L = Math.sqrt(Math.max(0.01, L0 * L0 - d * d));
  let nn = sub(up, mul(u, dot(up, u))); if (len(nn) < 1e-3) nn = Math.abs(u[2]) < 0.9 ? sub([0, 0, 1], mul(u, u[2])) : [1, 0, 0]; nn = norm(nn);
  const f = Math.atan2(d, L), c = Math.cos(f), s = Math.sin(f);
  const y = add(mul(u, c), mul(nn, s)), z = add(mul(u, -s), mul(nn, c)), x = cross(y, z);
  const a = Math.PI * wrap * rA, b = Math.PI * wrap * rB, k = Math.PI * wrap;
  const ops = Math.abs(d) < 1e-3 ? [{ type: 'curl', axis: 'x', radius: r3(-rA), center: 0 }] : [{ type: 'cone', axis: 'x', r0: r3(-rA), r1: r3(-rB) }];
  void k; void n; void lapA;
  // flat: apara a boca larga para ela assentar plana numa parede (sem isso a boca do cone fica inclinada em relação ao eixo)
  const mouth = flat && f < 0 ? Array.from({ length: 25 }, (_, i) => { const t = (i / 12 - 1) * k; return [t * rA, -rA * (1 - Math.cos(t)) * Math.tan(f)]; }) : [[-a, 0], [a, 0]];
  return { outline: clean([...mouth, [b, L], [-b, L]]), ops, place: axes(add(add(A, mul(z, rA)), mul(u, flat && f < 0 ? s * rA : 0)), x, y) };
}

// caixa aberta: base bw×bd, paredes h; tw/td tamanho da boca (<= base). wall impresso para fora, base olha para +Z local
export function boxNet(bw, bd, h, tw = bw, td = bd, radius = 0.1) {
  const ix = (bw - tw) / 2, iy = (bd - td) / 2, sx = Math.hypot(h, ix), sy = Math.hypot(h, iy);
  const X = bw / 2, Y = bd / 2, ax = 90 + Math.atan2(ix, h) / D, ay = 90 + Math.atan2(iy, h) / D;
  return {
    outline: clean([[-X, -Y], [-tw / 2, -Y - sy], [tw / 2, -Y - sy], [X, -Y], [X + sx, -td / 2], [X + sx, td / 2], [X, Y], [tw / 2, Y + sy], [-tw / 2, Y + sy], [-X, Y], [-X - sx, td / 2], [-X - sx, -td / 2]]),
    ops: [[[[X, -Y], [-X, -Y]], ay], [[[-X, Y], [X, Y]], ay], [[[X, Y], [X, -Y]], ax], [[[-X, -Y], [-X, Y]], ax]].map(([line, a]) => ({ type: 'fold', line: line.map(rnd2), angle: r3(-a), radius })),
  };
}
const rnd2 = (p) => p.map(r3);

// ---- espelhamento (sem inverter a estampa) --------------------------------
export function mirrorPlace(p) { const [a, b, c] = p.rot; return { pos: rnd([-p.pos[0], p.pos[1], p.pos[2]]), rot: rnd([a, -b, -c]) }; }
export function mirrorSheet(s) {
  const f = (p) => [-p[0] + 0, p[1]];
  return {
    ...s, outline: ccw(s.outline.map(f)), holes: s.holes?.map((h) => ccw(h.map(f))),
    ops: (s.ops || []).map((o) => o.type === 'fold' ? { ...o, line: [f(o.line[1]), f(o.line[0])] }
      : o.type === 'curl' ? { ...o, center: o.axis === 'x' ? -(o.center || 0) + 0 : o.center || 0 }
        : o.type === 'cone' && o.axis === 'y' ? { ...o, r0: o.r1, r1: o.r0 }
          : o.type === 'twist' ? { ...o, deg: -o.deg } : { ...o }),
    place: mirrorPlace(s.place),
  };
}

// ---- planificação numérica ---------------------------------------------------
// acha os pontos planos cuja posição final, vista por proj(mundo)->[a,b], cai nos alvos
export function flatten(part, targets, proj = (w) => [w[2], w[1]], guess = (t) => [-t[0], t[1]]) {
  return targets.map((t) => {
    let p = guess(t);
    for (let k = 0; k < 14; k++) {
      const f = (x, y) => proj(world(part, x, y)), a = f(...p), e = [t[0] - a[0], t[1] - a[1]];
      if (Math.hypot(...e) < 1e-4) break;
      const h = 0.01, b = f(p[0] + h, p[1]), c = f(p[0], p[1] + h);
      const A = (b[0] - a[0]) / h, B = (c[0] - a[0]) / h, C = (b[1] - a[1]) / h, E = (c[1] - a[1]) / h, det = A * E - B * C || 1e-6;
      p = [p[0] + (e[0] * E - e[1] * B) / det, p[1] + (e[1] * A - e[0] * C) / det];
    }
    return p;
  });
}

// ---- casca facetada entre duas seções ---------------------------------------
// A[i], B[i]: pontos 3D; o quadrilátero A[i]A[i+1]B[i+1]B[i] deve ser (quase) plano.
// Impresso para o lado de (A[i+1]-A[i]) × (B[i]-A[i]).
export function loft(A, B, { base, radius = 0.12, holes, stock, glue } = {}) {
  const N = A.length, b = base ?? Math.floor((N - 1) / 2) - (N % 2 ? 0 : 0);
  const quad = (i) => {
    const e = len(sub(A[i + 1], A[i])) > 1e-3 ? sub(A[i + 1], A[i]) : sub(B[i + 1], B[i]), x = norm(e);
    const n = norm(cross(x, len(sub(B[i], A[i])) > 1e-3 ? sub(B[i], A[i]) : sub(B[i + 1], A[i + 1]))), y = cross(n, x);
    return { x, y, n };
  };
  const Q = Array.from({ length: N - 1 }, (_, i) => quad(i)), fa = [], fb = [];
  const o = A[b], loc = (q, p, c) => { const d = sub(p, c); return [dot(d, q.x), dot(d, q.y)]; };
  fa[b] = [0, 0]; for (const [p, f, i] of [[A[b + 1], fa, b + 1], [B[b], fb, b], [B[b + 1], fb, b + 1]]) f[i] = loc(Q[b], p, o);
  const grow = (i, from, to) => { // painel i, aresta conhecida `from`, calcula `to`
    const q = Q[i], a = fa[from], c = fb[from], eW = sub(B[from], A[from]), L = len(eW), eF = [(c[0] - a[0]) / L, (c[1] - a[1]) / L];
    const u = norm(eW), v = cross(q.n, u); // v = perpendicular no plano do painel
    const vF = [-eF[1], eF[0]];
    for (const [W, f] of [[A, fa], [B, fb]]) { const d = sub(W[to], A[from]), s = dot(d, u), t = dot(d, v); f[to] = [a[0] + eF[0] * s + vF[0] * t, a[1] + eF[1] * s + vF[1] * t]; }
  };
  for (let i = b + 1; i < N - 1; i++) grow(i, i, i + 1);
  for (let i = b - 1; i >= 0; i--) grow(i, i + 1, i);
  const ops = [], ang = (i) => { const n1 = Q[i - 1].n, n2 = Q[i].n, c = Math.max(-1, Math.min(1, dot(n1, n2))), s = dot(n1, Q[i].x) + dot(n1, sub(B[i + 1], B[i])); return Math.acos(c) / D * (s < 0 ? -1 : 1); };
  const f = (line, i) => { const a = ang(i); if (Math.abs(a) > 0.4) ops.push({ type: 'fold', line: line.map(rnd2), angle: r3(a), radius: Math.min(radius, 60 / Math.abs(a) * radius * 2) }); };
  for (let i = b + 1; i < N - 1; i++) f([fb[i], fa[i]], i);
  for (let i = b; i > 0; i--) f([fa[i], fb[i]], i);
  const out = clean([...fa, ...fb.slice().reverse()]);
  // recorta pelo centro do painel base para o rótulo ficar centrado
  const c = [(fa[b][0] + fa[b + 1][0] + fb[b][0] + fb[b + 1][0]) / 4, (fa[b][1] + fa[b + 1][1] + fb[b][1] + fb[b + 1][1]) / 4];
  const T = (p) => [p[0] - c[0], p[1] - c[1]];
  return { stock, glue, holes, outline: clean(out.map(T)), ops: ops.map((q) => ({ ...q, line: q.line.map((p) => rnd2(T(p))) })), place: axes(add(o, add(mul(Q[b].x, c[0]), mul(Q[b].y, c[1]))), Q[b].x, Q[b].y), fa: fa.map(T), fb: fb.map(T) };
}
// janela no painel i de um loft, com margem relativa
export const loftHole = (s, i, m = 0.15, r = 0.25, round_ = round) => { const q = [s.fa[i], s.fa[i + 1], s.fb[i + 1], s.fb[i]], g = (u, v) => [0, 1].map((k) => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v); const [mu, mv] = Array.isArray(m) ? m : [m, m]; return round_([g(mu, mv), g(1 - mu, mv), g(1 - mu, 1 - mv), g(mu, 1 - mv)], r); };
