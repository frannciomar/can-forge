// Conformação da chapa: função pura plano (x,y) → 3D, com as ops do SPEC 4.4 e intensidade 0..1 por op.
// Convenções: curl/cone centram em `center` (padrão 0); dome em (cx,cy) (padrão 0,0); twist é simétrico
// em torno do meio do contorno (−deg/2 … +deg/2) no eixo x=0,z=0.
import * as THREE from 'three';

const RAD = Math.PI / 180;
export const foldWidth = (op) => Math.max(0.05, (op.radius ?? 0.12) * Math.abs((op.angle ?? 90) * RAD));

export function createDeformer(ops, bbox) {
  const stages = [];
  let values = ops.map(() => 1);
  const cy0 = (bbox.minY + bbox.maxY) / 2, H = Math.max(1e-3, bbox.maxY - bbox.minY), W = Math.max(1e-3, bbox.maxX - bbox.minX);
  const q = new THREE.Quaternion(), v = new THREE.Vector3(), e = new THREE.Vector3();

  function run(fx, fy, out, n, sharp) {
    out.set(fx, fy, 0);
    for (let i = 0; i < n; i++) stages[i]?.(out, fx, fy, sharp);
    return out;
  }
  const lineSide = (op) => {
    const [[x1, y1], [x2, y2]] = op.line, l = Math.hypot(x2 - x1, y2 - y1) || 1, dx = (x2 - x1) / l, dy = (y2 - y1) / l;
    return { x1, y1, x2, y2, dx, dy, s: (x, y) => dx * (y - y1) - dy * (x - x1) };
  };

  function foldStage(op, i, t) {
    const L = lineSide(op), ang = op.angle * RAD * t, w = foldWidth(op), hw = w / 2;
    // eixo atual da linha, já levado pelas ops anteriores
    const a = run(L.x1, L.y1, new THREE.Vector3(), i, true), b = run(L.x2, L.y2, new THREE.Vector3(), i, true);
    const u = b.clone().sub(a).normalize(), mx = (L.x1 + L.x2) / 2, my = (L.y1 + L.y2) / 2;
    const p0 = run(mx, my, new THREE.Vector3(), i, true), m = run(mx - L.dy * 0.01, my + L.dx * 0.01, new THREE.Vector3(), i, true).sub(p0);
    m.addScaledVector(u, -m.dot(u)).normalize();
    if (!isFinite(m.x) || m.lengthSq() < 0.5) m.set(-L.dy, L.dx, 0);
    const n = new THREE.Vector3().crossVectors(u, m).normalize(), ca = Math.cos(ang), sa = Math.sin(ang);
    const rq = new THREE.Quaternion().setFromAxisAngle(u, ang), hem = Math.max(0, (Math.abs(ang) / RAD - 150) / 30) * 0.07 * Math.sign(ang);
    return (X, fx, fy, sharp) => {
      const s = L.s(fx, fy);
      if (sharp ? s <= 1e-7 : s <= -hw) return;
      if (sharp || s >= hw) { v.copy(X).sub(a).applyQuaternion(rq); X.copy(a).add(v).addScaledVector(n, sharp ? 0 : hem); return; }
      v.copy(X).sub(a);
      const along = v.dot(u), h = v.dot(n), k = (s + hw) / w, k1 = 1 - k, c0 = -hw * k1 * k1, c2 = hw * k * k; // Bézier com controle na linha
      const mm = c0 + c2 * ca, nn = c2 * sa, tang = Math.atan2(k * sa, k1 + k * ca), z = h, bulge = hem * k * k * (3 - 2 * k);
      X.copy(a).addScaledVector(u, along).addScaledVector(m, mm - Math.sin(tang) * z).addScaledVector(n, nn + Math.cos(tang) * z + bulge);
    };
  }

  function setValues(vals) {
    values = ops.map((_, i) => vals?.[i] ?? 1);
    ops.forEach((op, i) => {
      const t = values[i]; stages[i] = null;
      if (Math.abs(t) < 1e-5) return;
      if (op.type === 'fold') stages[i] = foldStage(op, i, t);
      else if (op.type === 'curl' || op.type === 'cone') {
        const ax = op.axis === 'y' ? 'y' : 'x', c0 = op.center || 0, lo = ax === 'x' ? bbox.minY : bbox.minX, span = ax === 'x' ? H : W;
        const r0 = op.type === 'curl' ? op.radius : op.r0, r1 = op.type === 'curl' ? op.radius : op.r1;
        stages[i] = (X, fx, fy) => {
          let r = r0 + (r1 - r0) * (((ax === 'x' ? fy : fx) - lo) / span);
          if (Math.abs(r) < 0.02) r = 0.02 * (Math.sign(r) || Math.sign(r0 + r1) || 1);
          const R = r / t, c = X[ax] - c0; let th = c / R;
          if (Math.abs(th) > 2 * Math.PI) th = 2 * Math.PI * Math.sign(th);
          X[ax] = c0 + R * Math.sin(th); X.z += R * (1 - Math.cos(th));
        };
      } else if (op.type === 'dome') {
        const cx = op.cx || 0, cy = op.cy || 0;
        stages[i] = (X) => { const p = (X.x - cx) / op.rx, r = (X.y - cy) / op.ry; X.z -= op.depth * t * (p * p + r * r); };
      } else if (op.type === 'twist') {
        stages[i] = (X, fx, fy) => { const a = ((fy - cy0) / H) * op.deg * RAD * t, c = Math.cos(a), s = Math.sin(a), x = X.x; X.x = x * c + X.z * s; X.z = X.z * c - x * s; };
      }
    });
  }
  setValues();

  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), E = 0.004;
  const api = {
    setValues, get values() { return values; }, lineSide,
    point: (x, y, out = new THREE.Vector3()) => run(x, y, out, ops.length, false),
    /** Posição, normal (lado impresso) e tangentes por diferenças centrais. */
    frame(x, y, P, N, Tx, Ty) {
      run(x, y, P, ops.length, false);
      run(x + E, y, pa, ops.length, false); run(x - E, y, pb, ops.length, false); Tx.subVectors(pa, pb).multiplyScalar(0.5 / E);
      run(x, y + E, pa, ops.length, false); run(x, y - E, pb, ops.length, false); Ty.subVectors(pa, pb).multiplyScalar(0.5 / E);
      N.crossVectors(Tx, Ty); if (N.lengthSq() < 1e-12) N.set(0, 0, 1); else N.normalize();
    },
    creaseAt(x, y) {
      let k = 0;
      ops.forEach((op, i) => { if (op.type !== 'fold' || !values[i]) return; const hw = foldWidth(op) / 2, d = Math.abs(lineSide(op).s(x, y)), f = 1 - Math.max(0, d - hw * 0.4) / (hw * 0.6 + 0.05); if (f > 0) k = Math.max(k, f * Math.min(1, Math.abs(op.angle * values[i]) / 75) * Math.min(1, 0.3 / (op.radius ?? 0.12))); });
      return k;
    },
  };
  return api;
}

/** Retas de subdivisão {a,b,c} (a·x+b·y=c) para as ops ficarem lisas. */
export function cutLines(ops, bbox, quality) {
  const lines = [], Q = { low: 0, medium: 1, high: 2 }[quality] ?? 1, W = bbox.maxX - bbox.minX, H = bbox.maxY - bbox.minY;
  const stepA = [16, 8, 5][Q] * RAD, maxN = [26, 64, 110][Q];
  const uniform = (ax, c0, step) => {
    const lo = ax === 'x' ? bbox.minX : bbox.minY, hi = ax === 'x' ? bbox.maxX : bbox.maxY; step = Math.max(step, (hi - lo) / maxN);
    for (let k = Math.ceil((lo - c0) / step); c0 + k * step < hi; k++) lines.push(ax === 'x' ? { a: 1, b: 0, c: c0 + k * step } : { a: 0, b: 1, c: c0 + k * step });
  };
  for (const op of ops) {
    if (op.type === 'fold') {
      const [[x1, y1], [x2, y2]] = op.line, l = Math.hypot(x2 - x1, y2 - y1) || 1, a = -(y2 - y1) / l, b = (x2 - x1) / l, c = a * x1 + b * y1, hw = foldWidth(op) / 2;
      const s = Q === 0 ? [-hw, 0, hw] : Q === 1 ? [-hw - 0.05, -hw, -hw * 0.45, 0, hw * 0.45, hw, hw + 0.05] : [-hw - 0.05, -hw, -hw * 0.66, -hw * 0.33, 0, hw * 0.33, hw * 0.66, hw, hw + 0.05];
      for (const o of s) lines.push({ a, b, c: c + o });
    } else if (op.type === 'curl') uniform(op.axis === 'y' ? 'y' : 'x', op.center || 0, Math.abs(op.radius) * stepA);
    else if (op.type === 'cone') { // geratrizes: θ constante é uma reta no plano
      const x = op.axis !== 'y', lo = x ? bbox.minY : bbox.minX, span = (x ? H : W) || 1, c0 = op.center || 0, k = (op.r1 - op.r0) / span;
      const ext = Math.max(Math.abs((x ? bbox.minX : bbox.minY) - c0), Math.abs((x ? bbox.maxX : bbox.maxY) - c0)), rm = Math.max(0.05, Math.min(Math.abs(op.r0), Math.abs(op.r1)));
      const thMax = Math.min(Math.PI * 2, ext / rm), n = Math.min(maxN / 2, Math.ceil(thMax / stepA));
      for (let i = -n; i <= n; i++) { const th = (i / n) * thMax; const A = 1, B = -th * k, C = c0 + th * (op.r0 - k * lo); lines.push(x ? { a: A, b: B, c: C } : { a: B, b: A, c: C }); }
      uniform(x ? 'y' : 'x', 0, span / [4, 8, 12][Q]);
    } else if (op.type === 'dome') { const n = [7, 13, 20][Q]; uniform('x', op.cx || 0, W / n); uniform('y', op.cy || 0, H / n); }
    else if (op.type === 'twist') { const n = Math.max(3, Math.ceil(Math.abs(op.deg) / [14, 7, 4][Q])); uniform('y', bbox.minY, H / n); uniform('x', 0, W / 4); }
  }
  return lines;
}

/** Divide polígonos convexos por cada reta, mantendo a malha conforme. */
export function splitPolys(polys, lines) {
  for (const { a, b, c } of lines) {
    const next = [];
    for (const poly of polys) {
      const d = poly.map(([x, y]) => a * x + b * y - c), pos = d.some((v) => v > 1e-6), neg = d.some((v) => v < -1e-6);
      if (!pos || !neg) { next.push(poly); continue; }
      const P = [], N = [];
      for (let i = 0; i < poly.length; i++) {
        const j = (i + 1) % poly.length, p = poly[i], q = poly[j], u = d[i], w = d[j];
        if (u >= -1e-6) P.push(p); if (u <= 1e-6) N.push(p);
        if ((u > 1e-6 && w < -1e-6) || (u < -1e-6 && w > 1e-6)) { const t = u / (u - w), r = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; P.push(r); N.push(r); }
      }
      if (P.length > 2) next.push(P); if (N.length > 2) next.push(N);
    }
    polys = next;
  }
  return polys;
}
/** Subdivide um contorno fechado nas mesmas retas (e em passo máximo opcional). */
export function splitLoop(loop, lines, maxStep = Infinity) {
  const out = [];
  loop.forEach((p, i) => {
    const q = loop[(i + 1) % loop.length], ts = [0], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len < 1e-6) return;
    for (const { a, b, c } of lines) { const u = a * p[0] + b * p[1] - c, w = a * q[0] + b * q[1] - c; if (u * w < 0) ts.push(u / (u - w)); }
    if (isFinite(maxStep)) for (let k = 1, n = Math.ceil(len / maxStep); k < n; k++) ts.push(k / n);
    ts.sort((m, n) => m - n).forEach((t, k) => { if (k && t - ts[k - 1] < 1e-4) return; out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); });
  });
  return out;
}
