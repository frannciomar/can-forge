// Dobra, enrola, abaula e torce (direita), arrastando a própria aba até a marca. E os minigestos das ferragens.
import * as THREE from 'three';
import { buildPart } from '../sheet/assemble.js';
import { CUE, GOOD } from '../scene/cues.js';
import { V, clamp, lerp, makeLabel, circleGesture, seat, lowestY, UP } from './craft-kit.js';
import { dropSheet, LAY } from './craft-cut.js';

// muitas dobras seguidas são feitas em grupos para não cansar
export function opBatches(ops, max = 6) {
  // ajustes quase invisíveis (até 5°) vão junto com a dobra vizinha, sem gesto próprio
  const out = [], tiny = (o) => (o.type === 'fold' && Math.abs(o.angle) < 5) || (o.type === 'twist' && Math.abs(o.deg) < 5), size = Math.ceil(ops.filter((o) => !tiny(o)).length / max) || 1; let pre = [];
  ops.forEach((o, i) => { const last = out[out.length - 1]; if (tiny(o)) { (last || pre).push(i); return; } if (pre.length) { out.push([...pre, i]); pre = []; return; } if (last && last.length < size && ops[last[0]].type === o.type && o.type === 'fold') last.push(i); else out.push([i]); });
  if (pre.length) out.push(pre);
  return out;
}
export const opAngle = (op, b) => op.type === 'fold' ? Math.abs(op.angle) : op.type === 'twist' ? Math.abs(op.deg) : op.type === 'curl' ? Math.min(360, (op.axis === 'y' ? b.h : b.w) / Math.abs(op.radius) * 180 / Math.PI) : null;

const DIRS = [UP]; for (const el of [0.3, 0.7, 1.15]) for (let i = 0; i < 12; i++) DIRS.push(new V(Math.sin(i * Math.PI / 6) * Math.cos(el), Math.sin(el), Math.cos(i * Math.PI / 6) * Math.cos(el)));

export function startShape(ctx, part, canId, S, done, { from = 0, onOp, counted = 0 /* dobras já pontuadas, refeitas depois de desfazer */ } = {}) {
  const { app, ws } = ctx, { cues, input, tools } = ws, { api, sheet, holder, b } = S, ops = part.ops, batches = opBatches(ops), vals = ops.map((_, i) => 0);
  let bi = 0, marks = [], cur = null, dead = false, accs = [], rest = ws.toWorld('right', ws.CUTMAT).y + LAY - 0.03; // altura de apoio no tapete
  while (bi < batches.length && batches[bi][0] < from) { batches[bi].forEach((i) => (vals[i] = 1)); bi++; }
  let high = Math.max(bi, counted);
  const emit = (acc, type) => { if (bi >= high) { high = bi + 1; app.events.emit('fold:done', { accuracy: acc, partId: part.id, op: type }); } };
  const label = cues.add(makeLabel(app));
  // amostras da peça (contorno e miolo) para o alicate desviar
  const probes = part.outline.filter((_, i, a) => i % Math.ceil(a.length / 50) === 0), inside = (x, y) => { let c = false; const o = part.outline; for (let i = 0, j = o.length - 1; i < o.length; j = i++) if (o[i][1] > y !== o[j][1] > y && x < (o[j][0] - o[i][0]) * (y - o[i][1]) / (o[j][1] - o[i][1]) + o[i][0]) c = !c; return c; };
  { const st = Math.max(0.6, Math.sqrt(b.w * b.h / 110)); for (let x = b.x0 + st / 2; x < b.x1; x += st) for (let y = b.y0 + st / 2; y < b.y1; y += st) if (inside(x, y)) probes.push([x, y]); }
  const stage = { station: 'right', kind: 'shape', canId, view: null, mode: null, dispose() { dead = true; clear(); cues.remove(label); tools.pliers.rest(); tools.hammer.rest(); ctx.loop('crease', false); if (!stage.kept) dropSheet(ctx, S); } };
  const clear = () => { marks.forEach((m) => cues.remove(m)); marks = []; label.visible = false; };
  const outline = () => api.outline3D().map((p) => sheet.localToWorld(p));

  // enquadra a peça inteira e escolhe o lado de onde o movimento da aba se vê melhor
  function frame(pts, path) {
    const o = new THREE.Box3(), F = ws.frames.right, D = Math.PI / 180; for (const p of pts) o.expandByPoint(F.worldToLocal(p)); const s = o.getSize(new V()), c = o.getCenter(new V()), P = path.map((p) => F.worldToLocal(p)), d = new V(), q = new V(); let az = 14, el = 40, bs = -1;
    for (const [a, e, k] of [[14, 40, 1.15], [-14, 40, 1.1], [42, 36, 1], [-42, 36, 0.98], [62, 30, 0.86], [-62, 30, 0.84]]) { d.set(Math.sin(a * D) * Math.cos(e * D), Math.sin(e * D), Math.cos(a * D) * Math.cos(e * D)); let L = 0; for (let i = 1; i < P.length; i++) { q.subVectors(P[i], P[i - 1]); L += q.addScaledVector(d, -q.dot(d)).length(); } if (L * k > bs) { bs = L * k; az = a; el = e; } }
    const sa = Math.abs(Math.sin(az * D)), ca = Math.cos(az * D), w = s.x * ca + s.z * sa, dep = s.z * ca + s.x * sa;
    stage.view = { t: [c.x, Math.max(0.5, c.y), c.z], el, az, w: Math.max(w * 1.05 + 2.6, 11), h: Math.max(s.y * Math.cos(el * D) + dep * Math.sin(el * D) + 7, 14), min: 22 }; ctx.refocus('right');
  }
  function begin() {
    clear(); if (bi >= batches.length) return finish();
    const batch = batches[bi], op = ops[batch.reduce((a, i) => (Math.abs(ops[i].angle || 999) >= Math.abs(ops[a].angle || 999) ? i : a))], at = (t) => { batch.forEach((i) => (vals[i] = t)); api.setOps(vals); if (op.type === 'dome') seat(holder, rest); }, tool = op.type === 'dome' ? 'hammer' : 'pliers';
    ctx.hint(`craft.${op.type === 'cone' ? 'curl' : op.type}`); ctx.tool(tool);
    // o alicate segura a peça na altura em que nada encosta no tapete durante o curso inteiro (com a sobra do gesto)
    const y0 = holder.position.y; let y = -Infinity; for (let k = 0; k <= 8 && op.type !== 'dome'; k++) { at(k / 8 * 1.16); y = Math.max(y, holder.position.y + rest + 0.02 - lowestY(holder)); } if (op.type === 'dome') { at(0); y = holder.position.y; } holder.position.y = y; holder.updateMatrixWorld(true);
    const all = [], hp = handlePoint(op), track = []; for (let k = 0; k <= 6; k++) { at(k / 6); track.push(sheet.localToWorld(api.flatToLocal(hp[0], hp[1]))); if (k % 3 === 0) all.push(...outline()); } frame(all, track); at(0); holder.position.y = y0; holder.updateMatrixWorld(true);
    ws.tween(0.3, (k) => { holder.position.y = lerp(y0, y, k); holder.updateMatrixWorld(true); }, () => ctx.whenReady('right', () => { if (!dead) op.type === 'dome' ? dome(op, at, batch) : drag(op, at, batch); }));
  }
  function handlePoint(op) {
    const ol = part.outline; if (op.type === 'dome') return ol[0]; if (op.type === 'fold') {
      const [[x1, y1], [x2, y2]] = op.line, l = Math.hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / l, dy = (y2 - y1) / l; let best = ol[0], bs = -Infinity, along = 0, n = 0;
      for (const [x, y] of ol) if (dx * (y - y1) - dy * (x - x1) > 0) { along += (x - x1) * dx + (y - y1) * dy; n++; } along /= n || 1;
      for (const [x, y] of ol) { const d = dx * (y - y1) - dy * (x - x1), a = (x - x1) * dx + (y - y1) * dy, s = d - Math.abs(a - along) * 0.25; if (s > bs) { bs = s; best = [x, y]; } } return best; }
    if (op.type === 'twist') return ol.reduce((a, p) => (p[1] + p[0] * 0.5 > a[1] + a[0] * 0.5 ? p : a));
    const k = op.axis === 'y' ? 1 : 0, c = op.center || 0; let best = ol[0], bs = -Infinity; for (const p of ol) { const s = Math.abs(p[k] - c) - Math.abs(p[1 - k] - (k ? b.cx : b.cy)) * 0.2 + (k ? 0 : p[k] * 0.01); if (s > bs) { bs = s; best = p; } } return best;
  }
  function drag(op, at, batch) {
    const hp = handlePoint(op), wp = () => sheet.localToWorld(api.flatToLocal(hp[0], hp[1])), path = []; for (let k = 0; k <= 12; k++) { at(k / 12); path.push(wp()); } at(0);
    // movimento curto demais na tela: a alça puxa mais longe que a aba, para o dedo ter curso
    { const u = input.project(path[0]), w = input.project(path[12]), L = Math.hypot(w.x - u.x, w.y - u.y), min = 84; if (L < min) { if (L < 12) path.forEach((p, i) => p.copy(path[0]).add(new V(0, i / 12 * min / input.pxPerCm(path[0]) * 1.25, 0))); else { const o = path[0].clone(); path.forEach((p) => p.sub(o).multiplyScalar(min / L).add(o)); } } }
    const dots = cues.dots(path, { size: 8, color: CUE }), goal = cues.marker('ring', GOOD, 58), h = cues.marker('grab', CUE, 56), demo = cues.demo(path); goal.position.copy(path[12]); marks.push(dots, goal, h, demo);
    const deg = opAngle(op, b); let t = 0, tick = 0, tol = 0.075, hold = 0, held = false, over = 0, closed = false;
    const along = (k, out = new V()) => { const f = clamp(k, 0, 1) * 12, i = Math.min(11, Math.floor(f)); return out.lerpVectors(path[i], path[i + 1], f - i); };
    // o alicate pinça a beirada: bico no canto da aba, corpo pelo lado que estiver livre (conferido contra amostras da peça no estado atual)
    const X = new V(), Y = new V(), Z = new V(0, 0.7, 0.7), mx = new THREE.Matrix4(), gq = new THREE.Quaternion(), sq = new THREE.Quaternion(), W = probes.map(() => new V());
    const room = (p, d) => { let m = 1; for (const w of W) { const l = (w.x - p.x) * d.x + (w.y - p.y) * d.y + (w.z - p.z) * d.z; if (l < 0.3 || l > 11) continue; m = Math.min(m, Math.sqrt(Math.max(0, w.distanceToSquared(p) - l * l)) - (l < 3 ? 0.3 + l * 0.22 : l < 5 ? 0.96 : 1.75)); } for (const l of [2, 3.2, 10]) m = Math.min(m, p.y + d.y * l - (l < 3 ? 0.6 : l < 5 ? 0.8 : 1.5) - rest + 0.1); return m; };
    const grip = () => {
      const p = wp(); probes.forEach(([x, y], i) => sheet.localToWorld(W[i].copy(api.flatToLocal(x, y))));
      if (room(p, Z) < 0.05) { let best = null, bs = -Infinity; for (const d of DIRS) { const s = Math.min(room(p, d), 0.25) * 6 + d.dot(Z) * 0.35 + d.z * 0.1; if (s > bs) { bs = s; best = d; } } Z.copy(best); }
      X.copy(api.normalAt(...hp)).applyQuaternion(sheet.getWorldQuaternion(sq)); X.addScaledVector(Z, -X.dot(Z)); if (X.lengthSq() < 0.05) X.crossVectors(UP, Z); X.normalize(); if (X.dot(Y.set(1, 0, 0).applyQuaternion(ws.frames.right.quaternion)) < 0) X.negate();
      Y.crossVectors(Z, X); gq.setFromRotationMatrix(mx.makeBasis(X, Y, Z)); tools.pliers.to(p.addScaledVector(Z, 0.05), gq); };
    const put = () => { const snap = Math.abs(t - 1) < tol, v = snap ? 1 : t; at(Math.min(v, 1.16)); h.position.copy(along(v)); h.material.color.set(snap ? GOOD : CUE); dots.userData.progress = Math.min(1, v); goal.visible = !snap; moved = true; if (deg) { label.visible = true; label.position.copy(h.position).add(new V(0, 1.6, 0)); label.userData.set(`${Math.round(deg * v)}°`, snap ? '#8dffb8' : '#ffe9b0'); } return snap; };
    let was = false, moved = true; tools.pliers.speed = 24;
    put();
    const fin = (acc) => { if (closed) return; closed = true; ctx.loop('crease', false); const s = Math.min(t, 1.16); tools.pliers.to(tools.pliers.pos.clone().addScaledVector(Z, 3), gq); clear(); accs.push(acc); batch.forEach(() => {}); ctx.play('crease', { volume: 0.9 }); input.vibrate(16); app.gfx?.particles?.glint?.(wp());
      ws.tween(0.18, (k) => at(lerp(s, 1, k)), () => { if (dead) return; emit(acc, op.type); bi++; onOp?.(batches[bi]?.[0] ?? ops.length, accs); begin(); }); };
    cur = {
      get ready() { return !closed; }, get moved() { return !closed && t > 0.03; }, reset() { t = over = hold = 0; was = held = false; put(); },
      down(p) { const near = input.dist(p, h.position) < 78; if (!near) { const o = input.project(holder.position), r = Math.max(110, input.pxPerCm(holder.position) * Math.max(S.w, S.h) * 0.6); if (Math.hypot(p.x - o.x, p.y - o.y) > r) return false; } held = true; ctx.loop('crease', true); return true; },
      move(p) { if (closed) return; const e = 0.05, a = input.project(along(Math.max(0, t - e))), c = input.project(along(Math.min(1, t + e))), span = Math.min(1, t + e) - Math.max(0, t - e); let gx = (c.x - a.x) / span, gy = (c.y - a.y) / span, L = Math.hypot(gx, gy);
        if (L < 60) { const u = input.project(path[0]), w = input.project(path[12]); gx = w.x - u.x; gy = w.y - u.y; L = Math.hypot(gx, gy); if (L < 14) { gx = 0; gy = -1; L = 1; } } const eff = Math.max(L, 60); tol = clamp(11 / eff, 0.075, 0.2); t = clamp(t + ((p.dx * gx + p.dy * gy) / L) / eff, 0, 1.25); over = Math.max(over, t - 1); hold = 0; const snap = put(); if (snap && !was) { input.vibrate(10); ctx.play('click', { volume: 0.7 }); } was = snap; const n = Math.floor(t * 9); if (n !== tick) { tick = n; input.vibrate(3); } },
      up() { held = false; ctx.loop('crease', false); if (closed) return; const e = Math.abs(t - 1); if (e < tol) fin(clamp(1 - e * (0.045 / tol) - Math.max(0, over - tol) * 0.8, 0, 1)); else if (t > 0.86) fin(clamp(1 - e * 1.5, 0, 1)); }, cancel() { this.up(); },
      update(dt) { if (moved && !closed) { moved = false; grip(); } if (held && was && !closed && (hold += dt) > 0.32) fin(clamp(1 - Math.abs(t - 1) * (0.045 / tol) - Math.max(0, over - tol) * 0.8, 0, 1)); },
    };
  }
  function dome(op, at) {
    const c = () => sheet.localToWorld(api.flatToLocal(0, 0)), m = cues.marker('ring', CUE, 78), dot = cues.marker('dot', CUE, 34); m.position.copy(c()); dot.position.copy(c()); marks.push(m, dot); let n = 0, q = 0; const N = 4;
    const home = () => { const p = c(); p.y += 4; tools.hammer.speed = 14; tools.hammer.to(p, ws.quat('right', [0.35, -0.5, 0])); }; home();
    cur = { get ready() { return !cur?.end; }, get moved() { return n > 0; }, reset() { n = q = 0; at(0); m.position.copy(c()); dot.position.copy(c()); }, down(p) { const d = input.dist(p, c()); if (d > 150 || n >= N) return false; q += clamp(1.05 - d / 220, 0.5, 1); n++; const s = (n - 1) / N, hit = c(); for (let i = 0; i < 8; i++) { const w = sheet.localToWorld(api.flatToLocal(Math.cos(i * 0.785) * 0.9, Math.sin(i * 0.785) * 0.9)); if (Math.hypot(w.x - hit.x, w.z - hit.z) < 1.3) hit.y = Math.max(hit.y, w.y); } tools.hammer.speed = 60; tools.hammer.touch(hit, ws.quat('right', [0, -0.5, 0])); ctx.play('tap', { pitch: 0.9 + n * 0.07 }); input.vibrate(12); app.gfx?.particles?.sparks?.(hit);
      ws.tween(0.16, (k) => { at(lerp(s, n / N, k)); m.position.copy(c()); dot.position.copy(c()); }, () => { home(); if (n >= N && !cur?.end) { cur.end = true; const acc = clamp(q / N, 0, 1); accs.push(acc); clear(); tools.hammer.rest(); emit(acc, 'dome'); bi++; onOp?.(batches[bi]?.[0] ?? ops.length, accs); begin(); } }); return true; }, move() {}, up() {}, cancel() {} };
  }
  function finish() { cur = null; stage.mode = null; tools.pliers.rest(); api.setOps(ops.map(() => 1)); seat(holder, rest); app.gfx?.particles?.glint?.(holder.position); stage.kept = true; done(accs.length ? accs.reduce((s, a) => s + a, 0) / accs.length : 1, S); }
  stage.mode = { down(p) { const c = cur; if (!c || c.end || !c.down(p)) return false; return { move: (q) => c.move(q), up: (q) => c.up(q), cancel: (q) => c.cancel(q) }; } };
  stage.update = (dt) => cur?.update?.(dt);
  // desfazer: solta a dobra em curso ou volta à anterior
  Object.defineProperties(stage, { opType: { get: () => { const t = ops[(batches[Math.min(bi, batches.length - 1)] || [0]).at(-1)]?.type; return t === 'cone' ? 'curl' : t; } }, frac: { get: () => bi / Math.max(1, batches.length) }, canUndo: { get: () => !!cur?.ready && (cur.moved || bi > 0) } });
  stage.undo = () => {
    if (!stage.canUndo) return false; ctx.play('crease', { volume: 0.4 }); if (cur.moved) { cur.reset(); return true; }
    bi--; accs.pop(); batches[bi].forEach((i) => (vals[i] = 0)); cur = null; api.setOps(vals); seat(holder, rest); onOp?.(batches[bi][0], accs); begin(); return true;
  };
  api.setOps(vals); seat(holder, rest); api.setGuides?.(true); begin();
  return stage;
}

/* ---------------- ferragens ---------------- */
export function layHardware(ctx, part, canId) {
  const { app, ws } = ctx, obj = buildPart(part, { canId, quality: app.settings.quality }), inner = new THREE.Group(), grow = new THREE.Group(), holder = new THREE.Group();
  const bb = new THREE.Box3().setFromObject(obj, true), s = bb.getSize(new V()), c = bb.getCenter(new V()); obj.position.sub(c); inner.add(obj);
  // apoia pelo lado mais largo; hastes ficam atravessadas
  if (s.z > Math.max(s.x, s.y) * 1.3) inner.rotation.set(0, Math.PI / 2, 0); else if (s.z < Math.min(s.x, s.y) * 1.05) inner.rotation.x = -Math.PI / 2; else if (s.y > Math.max(s.x, s.z) * 1.4) inner.rotation.z = Math.PI / 2;
  grow.add(inner); holder.add(grow); holder.quaternion.copy(ws.quat('right')); app.scene.add(holder);
  const q = new THREE.Box3().setFromObject(inner, true).getSize(new V()); holder.position.copy(ws.toWorld('right', [0, ws.CUTMAT[1] + Math.max(0.15, q.y / 2 + 0.05), ws.CUTMAT[2]]));
  return { holder, grow, size: q, drop() { app.scene.remove(holder); } };
}
export function startHardware(ctx, part, canId, done, { easy = false } = {}) {
  const { app, ws } = ctx, { cues, input, tools } = ws, act = ['punch', 'bend', 'twist', 'press', 'snip', 'screw', 'sand'].includes(part.action) ? part.action : 'press', H = layHardware(ctx, part, canId), { holder, grow, size } = H;
  const W = Math.max(size.x, size.z), rod = size.x > size.z * 2.2, pos = holder.position; let t = 0, shown = 0, marks = [], cur = null, follow = null, dead = false, ended = false;
  const at = (x, y, z) => ws.toWorld('right', [x, ws.CUTMAT[1] + y, ws.CUTMAT[2] + z]), c0 = Math.max(0.15, size.y / 2 + 0.05);
  // topo da peça no estado k do gesto: é nele que a ferramenta encosta
  const topAt = (k) => c0 + (act === 'punch' || act === 'press' ? size.y * (lerp(0.12, 1, k) - 0.5) : act === 'bend' ? size.y * (lerp(0.2, 1, k) - 0.5) : size.y / 2 + (act === 'screw' ? (1 - k) * 2.4 : 0)), top = (k = shown) => at(0, topAt(k), 0);
  const stage = { station: 'right', kind: 'hardware', canId, view: { t: [0, Math.min(3, size.y * 0.4), ws.CUTMAT[2]], el: 46, az: 10, w: Math.max(W * 1.35 + 2, 12), h: Math.max(W * 0.9 + size.y + 5, 14), min: 24 }, mode: null,
    dispose() { dead = true; marks.forEach((m) => cues.remove(m)); ['hammer', 'pliers', 'snips', 'wool', 'knife'].forEach((k) => tools[k].rest()); ['roll', 'sand', 'crease', 'scrape'].forEach((n) => ctx.loop(n, false)); if (!stage.kept) H.drop(); } };
  const mk = (...m) => { marks.push(...m); return m[0]; };
  const setT = (v) => { t = clamp(v, 0, 1); };
  // do material bruto à forma final
  // a sobra não alcança as ferramentas guardadas nas margens do tapete
  const long = (v) => Math.min(v, Math.max(1, 20.4 / size.x)), shape = (k) => { if (act === 'snip' || rod) grow.scale.set(lerp(long(1.45), 1, k), 1, 1); else if (act === 'punch' || act === 'press') { grow.scale.set(lerp(0.86, 1, k), lerp(0.12, 1, k), lerp(0.86, 1, k)); grow.position.y = -(1 - grow.scale.y) * size.y / 2; } else if (act === 'bend') { grow.scale.set(lerp(long(1.25), 1, k), lerp(0.2, 1, k), lerp(0.35, 1, k)); grow.position.y = -(1 - grow.scale.y) * size.y / 2; } else if (act === 'screw') { grow.position.y = (1 - k) * 2.4; grow.rotation.y = k * Math.PI * 5; } else if (act === 'twist') grow.rotation.y = (1 - k) * -2.4; };
  shape(0);
  function finish() { if (ended) return; ended = true; cur = null; stage.mode = null; marks.forEach((m) => cues.remove(m)); marks = []; ['roll', 'sand', 'crease', 'scrape'].forEach((n) => ctx.loop(n, false)); ['hammer', 'pliers', 'snips', 'wool'].forEach((k) => tools[k].rest()); ctx.play('clink'); ctx.play('ding', { volume: 0.4 }); input.vibrate(16); app.gfx?.particles?.glint?.(top()); const y0 = holder.position.y; ws.tween(0.4, (k) => { t = 1; const b = 1 + Math.sin(k * Math.PI) * 0.12; holder.scale.setScalar(b); holder.position.y = y0 + (b - 1) * size.y / 2; }, () => { if (dead) return; shape(1); stage.kept = true; done(1, H); }); }
  const zone = (p, r = 130) => { const q = input.project(pos); return Math.hypot(p.x - q.x, p.y - q.y) < Math.max(r, input.pxPerCm(pos) * W * 0.6); };
  const rub = (tool, sound, need, q) => ({ down(p) { if (!zone(p)) return false; ctx.loop(sound, true); return true; }, move(p) { const h = input.hit(p, UP, top()); if (h) { const l = ws.frames.right.worldToLocal(h.clone()); l.x = clamp(l.x, -W / 2 - 1, W / 2 + 1); l.z = clamp(l.z, ws.CUTMAT[2] - W / 2 - 1, ws.CUTMAT[2] + W / 2 + 1); h.copy(ws.toWorld('right', l)); tool.speed = 26; tool.touch(h, q, 0.04); } setT(t + Math.hypot(p.dx, p.dy) / need); if (Math.random() < 0.25 && h) app.gfx?.particles?.dust?.(h); if (t >= 1) finish(); }, up() { ctx.loop(sound, false); } });
  function begin() {
    ctx.hint(`craft.hw.${act}`, { part: ctx.name(part) }); ctx.tool(act === 'snip' ? 'snips' : act === 'sand' ? 'sand' : act === 'punch' ? 'punch' : 'pliers');
    if (act === 'punch') {
      const N = easy ? 2 : 3; let n = 0; const m = mk(cues.marker('dot', CUE, 52)); m.position.copy(top(1)); const up = () => { const p = top(1); p.y += 4.5; tools.hammer.speed = 14; tools.hammer.to(p, ws.quat('right', [0.35, -0.45, 0])); }; up();
      cur = { down(p) { if (!zone(p) || n >= N) return false; n++; tools.hammer.speed = 60; tools.hammer.touch(top(n / N), ws.quat('right', [0, -0.45, 0])); ctx.play('punch', { pitch: 0.92 + n * 0.08 }); input.vibrate(14); app.gfx?.particles?.sparks?.(top()); setT(n / N); setTimeout(() => { if (dead) return; if (n >= N) finish(); else up(); }, 170); return true; }, move() {}, up() {} };
    } else if (act === 'press') {
      const m = mk(cues.marker('ring', CUE, 96, false)), d = mk(cues.marker('dot', CUE, 40)); m.position.copy(top()); d.position.copy(top()); let on = false; const hold = () => tools.pliers.touch(top(), ws.quat('right', [-0.35, 0.5, 0]), 0.03); hold(); follow = hold;
      cur = { down(p) { if (!zone(p)) return false; on = true; ctx.loop('crease', true); return true; }, move() {}, up() { on = false; ctx.loop('crease', false); }, update(dt) { if (on) { setT(t + dt / (easy ? 0.4 : 0.75)); m.userData.px = lerp(96, 40, t); if (t >= 1) { on = false; ctx.play('punch', { volume: 0.7 }); finish(); } } } };
    } else if (act === 'twist' || act === 'screw') {
      const ring = []; const r = Math.max(2.2, W * 0.62); for (let i = 0; i <= 30; i++) { const a = i / 30 * Math.PI * 2; ring.push(at(Math.sin(a) * r, 0.4, Math.cos(a) * r)); } const m = mk(cues.marker('spin', CUE, 84)); m.position.copy(top()); const dots = mk(cues.dots(ring, { size: 7 })); mk(cues.demo(ring, { loop: true }));
      let pa = 0.4; const put = (a) => { pa = a; tools.pliers.touch(top(), ws.quat('right', [-0.35, a, 0]), 0.05); }; put(0.4); follow = () => put(pa); tools.pliers.speed = 26;
      const g = circleGesture(() => input.project(pos), easy ? 0.7 : act === 'screw' ? 1.5 : 1.1, (k, a) => { setT(k); dots.userData.progress = k; put(-a); if (k >= 1) finish(); });
      cur = { down(p) { if (!zone(p, 165)) return false; g.reset(); ctx.loop('scrape', true); return true; }, move: (p) => g.feed(p), up() { ctx.loop('scrape', false); } };
    } else if (act === 'snip') {
      const x = rod ? size.x * 0.5 + 0.15 : 0, y = topAt(1) + 0.05, a = at(x, y, 2.6), b = at(x, y, -2.6), dots = mk(cues.dots([a, b], { size: 8 })), m = mk(cues.marker('grab', CUE, 52)); m.position.copy(a); m.material.rotation = 0; mk(cues.demo([a, b])); const put = () => { m.position.lerpVectors(a, b, t); tools.snips.speed = 26; tools.snips.obj.scale.setScalar(0.75); tools.snips.touch(m.position, ws.quat('right', [-0.25, 0, 0])); tools.snips.obj.userData.open(1 - t); }; put();
      cur = { down: (p) => zone(p, 170) || input.dist(p, m.position) < 110, move(p) { const A = input.project(a), B = input.project(b), L = Math.hypot(B.x - A.x, B.y - A.y) || 1, d = (p.dx * (B.x - A.x) + p.dy * (B.y - A.y)) / L; setT(t + Math.max(d, Math.abs(p.dx) * 0.5) / Math.max(80, L)); put(); dots.userData.progress = t; if (t >= 1) { ctx.play('snip'); app.gfx?.particles?.sparks?.(m.position.clone()); finish(); } }, up() {} };
    } else if (act === 'bend') {
      const r = Math.max(3, W * 0.4), pts = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 0.75; pts.push(at(-r * Math.cos(a), 0.3 + Math.sin(a) * r * 0.9, 1)); } const dots = mk(cues.dots(pts, { size: 8 })), m = mk(cues.marker('grab', CUE, 54)); mk(cues.demo(pts)); const put = () => { const f = t * 14, i = Math.min(13, Math.floor(f)); m.position.lerpVectors(pts[i], pts[i + 1], f - i); tools.pliers.speed = 26; const p = m.position.clone(); p.y = Math.max(p.y, top(Math.max(shown, t)).y); tools.pliers.touch(p, ws.quat('right', [-0.3, 0.4 - t, 0]), 0.04); dots.userData.progress = t; }; put();
      cur = { down(p) { if (!zone(p, 165)) return false; ctx.loop('crease', true); return true; }, move(p) { const i = Math.min(13, Math.floor(t * 14)), A = input.project(pts[i]), B = input.project(pts[i + 1]), L = Math.hypot(B.x - A.x, B.y - A.y) || 1; setT(t + Math.max(0, (p.dx * (B.x - A.x) + p.dy * (B.y - A.y)) / L) / (easy ? 110 : 190)); put(); if (t >= 1) finish(); }, up() { ctx.loop('crease', false); } };
    } else { mk(cues.demo([at(-2.5, size.y, 0), at(2.5, size.y, 0), at(-2.5, size.y, 0)])); const m = mk(cues.marker('ring', CUE, 84)); m.position.copy(top()); tools.wool.touch(top().add(new V(2.5, 0, 0)), ws.quat('right'), 0.04); cur = rub(tools.wool, 'sand', easy ? 260 : 460, ws.quat('right')); }
  }
  stage.mode = { down(p) { const c = cur; if (!c?.down(p)) return false; return { move: (q) => c === cur && c.move(q), up: (q) => c.up(q), cancel: (q) => c.up(q) }; } };
  stage.update = (dt) => { if (Math.abs(shown - t) > 0.001) { shown = lerp(shown, t, 1 - Math.exp(-dt * 22)); shape(shown); if (cur) follow?.(); } cur?.update?.(dt); };
  // a matéria-prima chega voando
  const to = pos.clone(); holder.position.copy(at(-6, 14, -14)); ws.fly(holder, to, { sec: 0.55, lift: 3, done: () => { ctx.play('clink', { volume: 0.5 }); ctx.whenReady('right', () => { if (!dead) begin(); }); } });
  return stage;
}
