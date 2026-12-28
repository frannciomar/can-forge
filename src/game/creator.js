/* Modo Criador: contorno livre ou gabarito → corte → vincos livres → tapete → estante. Tudo com objetos da bancada. */
import * as THREE from 'three';
import { canvas, texture } from '../scene/textures.js';
import { CUE, GOOD } from '../scene/cues.js';
import { makeTool } from '../scene/tools3d.js';
import { CAN_BY_ID } from '../data/cans.js';
import { buildPart } from '../sheet/assemble.js';
import { lathe } from '../sheet/geo.js';
import { createSheetPart } from '../sheet/sheet.js';
import { V, UP, clamp, makeLabel, bounds, disposeTree, seat, lowestY } from './craft-kit.js';
import { layFlat, startCut, dropSheet, tossWaste, LAY } from './craft-cut.js';
import { SHAPES, HARDWARE, scalePart, bakeOp, cleanStroke, toModel } from './creator-kit.js';

const TOKENS = ['tip', 'roll', 'mirror', 'copy', 'parts', 'trash', 'photo', 'save'];
const copy = (x) => JSON.parse(JSON.stringify(x));

export function createCreator(ctx) {
  const { app, ws } = ctx, { rig, input, cues, tools } = ws, { save, events } = app;
  let on = false, pieces = [], hist = [], sel = -1, blank = null, blankKind = null, trace = null, work = null, canId = null, cutting = false, gz = null;
  const jarAt = {}, root = new THREE.Group(), label = makeLabel(app), Q = new THREE.Quaternion();
  root.name = 'creator'; label.visible = false;
  const data = () => pieces.map(({ part, canId: c, pos, quat, mirror }) => ({ part, canId: c, pos, quat, mirror }));
  const persist = () => save.set('craft.creator', copy(data()));
  const snapshot = () => { hist.push(JSON.stringify(data())); if (hist.length > 25) hist.shift(); };

  /* ---------- fichas de latão e gabaritos ---------- */
  const icon = (id) => texture(canvas(128, 128, (g) => {
    const r = g.createRadialGradient(50, 44, 8, 64, 64, 64); r.addColorStop(0, '#f3d58d'); r.addColorStop(0.7, '#c9973f'); r.addColorStop(1, '#8a6222'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(70,42,8,.55)'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.stroke();
    g.translate(64, 64); g.strokeStyle = '#3a2407'; g.fillStyle = '#3a2407'; g.lineWidth = 8; g.lineCap = g.lineJoin = 'round';
    const P = (...a) => { g.beginPath(); a.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }, A = (...a) => { g.beginPath(); g.arc(...a); g.stroke(); };
    ({ tip() { A(0, 6, 26, Math.PI, -0.3); P([14, -12], [26, -2], [34, -16]); P([-30, 26], [30, 26]); },
      roll() { A(0, 0, 28, -2.4, 1.6); P([-34, -10], [-21, -20], [-10, -8]); A(0, 0, 4, 0, 7); },
      mirror() { g.setLineDash([5, 11]); P([0, -32], [0, 32]); g.setLineDash([]); P([-10, -20], [-32, 20], [-10, 20], [-10, -20]); g.beginPath(); g.moveTo(10, -20); g.lineTo(32, 20); g.lineTo(10, 20); g.closePath(); g.fill(); },
      copy() { g.strokeRect(-28, -12, 34, 38); g.fillRect(-8, -28, 36, 38); },
      parts() { for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.fillRect(-6, -34, 12, 14); g.restore(); } A(0, 0, 20, 0, 7); },
      trash() { P([-24, -18], [24, -18]); P([-18, -18], [-14, 28], [14, 28], [18, -18]); P([-8, -26], [8, -26]); P([0, -6], [0, 16]); },
      photo() { g.strokeRect(-32, -16, 64, 42); A(0, 5, 12, 0, 7); g.fillRect(-14, -28, 28, 12); },
      save() { P([-34, 12], [34, 12]); P([-34, 28], [34, 28]); P([0, -32], [0, 0]); P([-13, -12], [0, 0], [13, -12]); },
      next() { P([-26, 0], [26, 0]); P([6, -20], [26, 0], [6, 20]); },
      dowel() { P([-30, 22], [22, 22]); g.beginPath(); g.arc(4, -2, 23, 1.57, -2.4, true); g.stroke(); },
      twist() { P([-20, -30], [20, 0], [-20, 30]); P([20, -30], [-20, 0], [20, 30]); } })[id]();
  }));
  // ficha torneada: aro elevado e face rebaixada, com o desenho virado para o jogador
  const tokenGeo = lathe([[0, 0], [1.72, 0, 0.05], [1.86, 0.1, 0.06], [1.86, 0.34, 0.07], [1.74, 0.46, 0.07], [1.6, 0.46, 0.05], [1.54, 0.4], [0, 0.4]], 44, 3, 'y'), faceGeo = new THREE.CircleGeometry(1.55, 40).rotateX(-Math.PI / 2), tokens = [], stencils = [];
  const rimMat = new THREE.MeshStandardMaterial({ color: '#c9973f', metalness: 1, roughness: 0.3 });
  function token(id, station, pos, tap, scale = 1) {
    const m = new THREE.Mesh(tokenGeo, rimMat), f = new THREE.Mesh(faceGeo, new THREE.MeshStandardMaterial({ map: icon(id), metalness: 0.3, roughness: 0.42 })), g = new THREE.Group(); f.position.y = 0.405; m.castShadow = true; m.receiveShadow = f.receiveShadow = true; g.name = `ficha:${id}`; g.add(m, f); g.position.set(pos[0], pos[1] + 0.012, pos[2]); g.scale.setScalar(scale); g.visible = false; ws.frames[station].add(g);
    input.add({ obj: g, station, px: 34, priority: 2, enabled: () => on && g.visible, press: () => { g.scale.setScalar(scale * 0.93); }, release: () => { g.scale.setScalar(scale); }, tap: () => { ctx.play('clink'); input.vibrate(8); tap(); } });
    tokens.push({ id, g, station });
  }
  let built = false;
  function buildProps() {
    if (built) return; built = true;
    TOKENS.forEach((id, i) => token(id, 'center', [((i % 4) - 1.5) * 4.4, 0, i > 3 ? 28.6 : 24.5], () => command({ copy: 'duplicate', trash: 'delete' }[id] || id)));
    token('next', 'right', [6.6, 0, 22.4], () => mountWork(), 1.15); token('dowel', 'right', [-6.6, 0, 22.4], () => freeOp('curl')); token('twist', 'right', [-2.2, 0, 22.4], () => freeOp('twist'));
    const acr = new THREE.MeshStandardMaterial({ color: '#ff9a3c', transparent: true, opacity: 0.62, roughness: 0.12, side: THREE.DoubleSide });
    Object.entries(SHAPES).forEach(([id, o], i) => {
      const b = bounds(o), k = 3.2 / Math.max(b.w, b.h), s = new THREE.Shape(o.map(([x, y]) => new THREE.Vector2((x - b.cx) * k, (y - b.cy) * k))), m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }).translate(0, 0, 0.03), acr), g = new THREE.Group();
      m.rotation.x = -Math.PI / 2; g.add(m); g.name = `gabarito:${id}`; g.position.set(((i % 4) - 1.5) * 4.5, ws.CUTMAT[1] + 0.012, 14 + Math.floor(i / 4) * 3.6); g.visible = false; ws.frames.right.add(g); stencils.push(g);
      input.add({ obj: g, station: 'right', px: 34, priority: 1, enabled: () => on && g.visible, tap: () => command('shape', id) });
    });
    for (const [k, fn] of [['snips', () => trace && cutTrace()], ['hammer', () => work && freeOp('dome')], ['wool', () => work && polish()], ['pliers', () => work && ctx.hint('craft.cr.bend')]]) input.add({ obj: tools[k].obj, station: 'right', px: 40, enabled: () => on, tap: () => { ctx.play('clink'); fn(); } });
    ws.table.add(root); app.scene.add(label);
  }
  const showTokens = () => { for (const t of tokens) t.g.visible = on && (t.station === 'center' || !!work); stencils.forEach((g) => (g.visible = on && !!blank && !work && !cutting)); };

  /* ---------- chapa e contorno ---------- */
  function useSheet(id, kind) {
    if (work || cutting) return ctx.hint(work ? 'craft.cr.bend' : 'craft.cut'); canId = id; blankKind = kind || null;
    const c = CAN_BY_ID[id], w = kind ? 18 : Math.min(20, c.r * 6.283 * 0.94), h = kind ? 12 : Math.min(12.5, c.h * 0.88); clearBlank();
    const part = { id: 'blank', kind: 'sheet', stock: kind || 'can', outline: [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], ops: [] }; blank = layFlat(ctx, part, id); blank.W = w; blank.H = h;
    if (blank.turn) { blank.flat.quaternion.setFromAxisAngle(new V(1, 0, 0), -Math.PI / 2); blank.turn = false; blank.w = w; blank.h = h; } // folha sempre deitada: sobra espaço para os gabaritos
    const p = ws.toWorld('right', [0, ws.CUTMAT[1] + LAY, 5]); blank.holder.position.copy(p).y += 8; ws.fly(blank.holder, p, { sec: 0.45, lift: 0, done: () => ctx.play('clink', { volume: 0.5 }) }); shapeStage();
  }
  function clearBlank() { if (trace) { cues.remove(trace.line); trace = null; } if (blank) dropSheet(ctx, blank); blank = null; }
  const flatAt = (p) => { const h = input.hit(p, UP, blank.holder.position); if (!h) return null; const l = blank.sheet.worldToLocal(h); return [l.x, l.y]; };
  const wpt = ([x, y]) => blank.sheet.localToWorld(new V(x, y, 0.02));
  function shapeStage() {
    ctx.hint('craft.cr.shape'); ctx.tool('snips'); let line = null, pts = null; const S = blank;
    const stage = { station: 'right', kind: 'cr-shape', view: { t: [0, 0.3, 10], el: 56, az: 0, w: Math.max(S.w + 4.5, 19), h: S.h + 17, min: 30 }, dispose() { line = cues.remove(line); } };
    const stop = () => { ctx.loop('snip', false); tools.snips.rest(); line = cues.remove(line); };
    const move = (q) => {
      const g = flatAt(q); if (!g) return; g[0] = clamp(g[0], EDGE - S.W / 2, S.W / 2 - EDGE); g[1] = clamp(g[1], EDGE - S.H / 2, S.H / 2 - EDGE); const l = pts.at(-1), d = Math.hypot(g[0] - l[0], g[1] - l[1]); if (d < 0.12) return; pts.push(g);
      if (pts.length % 8 === 0) { ctx.play('snip', { volume: 0.5 }); app.gfx?.particles?.shavings?.(wpt(g), ctx.canColor(canId)); }
      cues.remove(line); line = cues.ribbon(pts.map(wpt), UP, 0.13, '#fff6d8'); line.userData.progress = 1;
      const w = wpt(g), a = wpt(pts[Math.max(0, pts.length - 4)]), dir = w.clone().sub(a).setY(0); tools.snips.obj.scale.setScalar(0.7); tools.snips.speed = 34; tools.snips.obj.userData.open(0.5 + 0.5 * Math.cos(pts.length));
      if (dir.lengthSq() > 1e-4) tools.snips.touch(w, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new V(), dir, UP)).multiply(new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), -0.42)));
    };
    stage.mode = {
      down(p) {
        if (!blank) return false; const f = flatAt(p); if (!f || Math.abs(f[0]) > S.W / 2 + 0.6 || Math.abs(f[1]) > S.H / 2 + 0.6) return false;
        if (trace) { const s = [...trace.pos]; return { move: (q) => { const g = trace && flatAt(q); if (!g) return; trace.pos = [s[0] + g[0] - f[0], s[1] + g[1] - f[1]]; redraw(); }, up: (q) => { if (q.path < 12) cutTrace(); }, cancel() {} }; }
        pts = [[clamp(f[0], EDGE - S.W / 2, S.W / 2 - EDGE), clamp(f[1], EDGE - S.H / 2, S.H / 2 - EDGE)]]; ctx.loop('snip', true); return { move, up: () => { stop(); const o = cleanStroke(pts); if (!o) return ctx.hint('craft.cr.small'); events.emit('cut:segment', { quality: 1 }); toWork(o); }, cancel: stop };
      },
      pinch(k, a) { if (!trace) return false; trace.k = clamp(trace.k * k, 0.3, 2.6); trace.a -= a; redraw(); return true; },
      wheel(d) { if (!trace) return false; trace.k = clamp(trace.k * (1 - d * 0.001), 0.3, 2.6); redraw(); return true; },
    };
    ctx.setStage('right', stage); showTokens();
  }
  const EDGE = 0.12; // o contorno nunca encosta na borda da folha
  // gabarito inteiro dentro da folha: reduz se não couber e para na borda, sem deformar o desenho
  function fit() { const c = Math.cos(trace.a), s = Math.sin(trace.a), b = bounds(trace.o.map(([x, y]) => [x * c - y * s, x * s + y * c])), W = blank.W / 2 - EDGE, H = blank.H / 2 - EDGE; trace.k = Math.min(trace.k, W * 2 / b.w, H * 2 / b.h); trace.pos = [clamp(trace.pos[0], -W - b.x0 * trace.k, W - b.x1 * trace.k), clamp(trace.pos[1], -H - b.y0 * trace.k, H - b.y1 * trace.k)]; }
  const tracePts = () => { const c = Math.cos(trace.a), s = Math.sin(trace.a); return trace.o.map(([x, y]) => [(x * c - y * s) * trace.k + trace.pos[0], (x * s + y * c) * trace.k + trace.pos[1]]); };
  function redraw() { fit(); cues.remove(trace.line); const p = tracePts(); trace.line = cues.dots([...p, p[0]].map(wpt), { size: 8, color: CUE }); }
  // a peça leva a estampa do ponto exato da folha de onde saiu
  const newPart = (outline) => { const b = bounds(outline), l = blank.api.labelAt(b.cx, b.cy); return { id: `free${Date.now() % 1e6}`, name: app.i18n.t('craft.cr.name'), kind: 'sheet', stock: blankKind || 'can', outline, ops: [], tool: 'snips', ...(l && { label: l }) }; };
  const still = (view) => ctx.setStage('right', { station: 'right', kind: 'cr-cut', view, mode: null, dispose() {} });
  // depois de solta, a peça desliza até o meio do tapete para ser dobrada
  function toCentre(part, S) { const a = S.holder.position.clone(), c = ws.toWorld('right', [ws.CUTMAT[0], ws.CUTMAT[1] + LAY, ws.CUTMAT[2]]); ws.tween(0.12 + a.distanceTo(c) * 0.03, (k) => { S.holder.position.lerpVectors(a, c, k); S.holder.position.y += Math.sin(k * Math.PI) * 0.8; S.holder.updateMatrixWorld(true); }, () => { cutting = false; bendStage(part, S); }); }
  function cutTrace() {
    if (!trace || !blank) return; const part = newPart(tracePts()); cutting = true; const st = startCut(ctx, part, canId, (acc, S) => { ctx.stages.right = null; still(st.view); events.emit('cut:done', { accuracy: acc, partId: part.id }); toCentre(part, S); }, { free: true, blank }); clearBlank();
    ctx.setStage('right', st); showTokens();
  }
  function toWork(o) {
    const part = newPart(o), S = layFlat(ctx, part, canId, blank); cutting = true; clearBlank(); still(ctx.stages.right?.view);
    events.emit('cut:done', { accuracy: 0.9, partId: part.id }); ctx.play('ding', { volume: 0.5 }); tossWaste(ctx, S, () => { ctx.scraps.add(canId, part.stock, S.holder.position.clone().add(new V(0, 0.5, 0))); toCentre(part, S); });
  }

  /* ---------- vincos livres ---------- */
  function bendStage(part, S) {
    if (!on) return dropSheet(ctx, S); let line = null, a = null, end = null; const m = Math.max(S.w, S.h);
    const stage = { station: 'right', kind: 'cr-bend', view: { t: [0, Math.min(2, m * 0.1), 9.5], el: 47, az: 0, w: Math.max(m * 1.1 + 2, 19), h: Math.max(S.h + 18, 28), min: 30 }, dispose() { endLive(false); line = cues.remove(line); if (work?.S === S) { dropSheet(ctx, S); work = null; } tools.pliers.rest(); showTokens(); } };
    stage.mode = { down(p) {
      const L = work?.live; if (L && input.dist(p, L.h.position) < 80) return { move: (q) => L.move(q), up: () => L.up(), cancel: () => L.up() };
      const h = work && input.hit(p, UP, S.holder.position); if (!h) return false; const l = S.holder.worldToLocal(h.clone()); if (Math.abs(l.x) > S.w / 2 + 2.5 || Math.abs(l.z) > S.h / 2 + 2.5 || p.y > input.project(ws.toWorld('right', [0, 0.2, 19.6])).y) return false;
      if (L) endLive(); a = h.clone(); a.y += 0.15; end = null;
      return { move: (q) => { const e = input.hit(q, UP, a); if (!e) return; end = e; cues.remove(line); line = cues.ribbon([a, e], UP, 0.14, CUE); line.userData.progress = 1; }, up: () => { line = cues.remove(line); if (end && end.distanceTo(a) > 1.2) foldAt(a, end); }, cancel: () => { line = cues.remove(line); } };
    } };
    work = null; ctx.setStage('right', stage); work = { part, S, canId, live: null }; ctx.hint('craft.cr.bend'); ctx.tool('pliers'); showTokens();
  }
  // ponto do mundo → coordenada plana original da peça já dobrada (busca em malha, três passadas)
  function toFlat(w) {
    const { S, part } = work, b = bounds(part.outline), v = new V(); let best = [b.cx, b.cy], st = Math.max(b.w, b.h) / 20;
    for (let pass = 0; pass < 3; pass++) { const c = best; let bd = Infinity; for (let i = -13; i <= 13; i++) for (let j = -13; j <= 13; j++) { const x = c[0] + i * st, y = c[1] + j * st; S.sheet.localToWorld(v.copy(S.api.flatToLocal(x, y))); const d = (v.x - w.x) ** 2 + (v.z - w.z) ** 2 + (v.y - w.y) ** 2 * 0.05; if (d < bd) { bd = d; best = [x, y]; } } st /= 7; }
    return best;
  }
  function foldAt(a, e) {
    const p = toFlat(a), q = toFlat(e); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.8) return; const o = work.part.outline, sd = o.map(([x, y]) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])), hi = Math.max(...sd), lo = Math.min(...sd);
    if (hi < 0.05 || lo > -0.05) return; addLive({ type: 'fold', line: hi > -lo ? [q, p] : [p, q], angle: 160, radius: 0.15 }, 160, '°'); // levanta sempre o lado menor
  }
  function freeOp(type) {
    if (!work) return; endLive(); const b = bounds(work.part.outline), m = Math.max(b.w, b.h) / 2, ax = b.w >= b.h ? 'x' : 'y';
    if (type === 'curl') addLive({ type, axis: ax, radius: Math.max(0.35, m * 2 / 6.1), center: ax === 'x' ? b.cx : b.cy }, 350, '°'); else if (type === 'twist') addLive({ type, deg: 180 }, 180, '°'); else if (type === 'dome') addLive({ type, rx: Math.max(0.6, b.w / 2), ry: Math.max(0.6, b.h / 2), depth: m * 0.7 }, 100, '%');
  }
  function rebuild(ops) { const { S, part } = work; part.ops = ops; const s = createSheetPart(part, { canId: work.canId, quality: app.settings.quality }); s.position.copy(S.sheet.position); S.flat.remove(S.sheet); S.api.dispose?.(); S.flat.add(s); S.sheet = s; S.api = s.userData.api; S.holder.updateMatrixWorld(true); }
  function addLive(op, span, unit) {
    const base = work.part.ops; rebuild([...base, op]); const { S } = work, ones = base.map(() => 1), o = work.part.outline, k = op.axis === 'y' ? 1 : 0;
    const at = (v) => { S.api.setOps([...ones, v]); seat(S.holder, ws.toWorld('right', ws.CUTMAT).y + LAY - 0.03); };
    const score = op.type === 'fold' ? ([x, y]) => (op.line[1][0] - op.line[0][0]) * (y - op.line[0][1]) - (op.line[1][1] - op.line[0][1]) * (x - op.line[0][0]) : op.type === 'twist' ? (p) => p[0] + p[1] : op.type === 'dome' ? (p) => p[0] : (p) => p[k];
    const hp = o.reduce((m, p) => (score(p) > score(m) ? p : m)), h = cues.marker('grab', CUE, 60); let v = 0, tick = 0;
    const put = () => { h.position.copy(S.sheet.localToWorld(S.api.flatToLocal(hp[0], hp[1]))); label.visible = true; label.position.copy(h.position).y += 1.8; label.userData.set(`${Math.round(span * v)}${unit}`); }; at(0); put(); ctx.hint('craft.cr.angle');
    work.live = { h, op, base, get v() { return v; }, up() { ctx.play('crease', { volume: 0.7 }); }, move(p) { v = clamp(v - p.dy / 210, -1, 1); const st = 15 / span, sn = Math.round(v / st) * st, w = Math.abs(sn - v) < 0.02 ? sn : v; at(w); put(); const n = Math.round(w / st); if (n !== tick) { tick = n; input.vibrate(4); ctx.play('crease', { volume: 0.25 }); } } };
    events.emit('tool', { id: op.type === 'dome' ? 'hammer' : 'pliers' });
  }
  function endLive(apply = true) { const L = work?.live; if (!L) return; work.live = null; cues.remove(L.h); label.visible = false; if (!apply) return; const v = L.v, ok = Math.abs(v) >= 0.03; rebuild(ok ? [...L.base, bakeOp(L.op, v)] : L.base); if (ok) events.emit('fold:done', { accuracy: 0.9, partId: work.part.id, op: L.op.type }); }
  function polish() { const p = work.S.holder.position.clone(), w = tools.wool, top = new THREE.Box3().setFromObject(work.S.holder, true).max.y; w.speed = 16; ctx.loop('sand', true); ws.tween(0.9, (k) => { const at = p.clone().add(new V(Math.sin(k * 25) * 2.6, 0, Math.cos(k * 13) * 1.6)); at.y = top; w.touch(at, ws.quat('right'), 0.04); if (Math.random() < 0.3) app.gfx?.particles?.dust?.(w.pos); }, () => { w.rest(); ctx.loop('sand', false); events.emit('sand:done'); app.gfx?.particles?.glint?.(p); }); }

  /* ---------- tapete ---------- */
  function mountWork() { if (!work) return; endLive(); const { part, canId: c, S } = work, from = S.holder.position.clone(); ctx.setStage('right', null); addPiece(part, c, from); }
  function build(p) { const o = buildPart(p.part, { canId: p.canId, quality: app.settings.quality }), g = new THREE.Group(); g.add(o); if (p.mirror) o.scale.x = -1; g.position.fromArray(p.pos); g.quaternion.fromArray(p.quat); root.add(g); g.updateMatrixWorld(true); p.obj = g; return p; }
  const drop = (p) => { disposeTree(p.obj); p.obj.removeFromParent(); };
  function addPiece(part, c, from) {
    snapshot(); const n = pieces.length, q = new THREE.Quaternion();
    if (part.kind === 'sheet') { // origem no centro, deitada com a estampa para cima
      q.setFromAxisAngle(new V(1, 0, 0), -Math.PI / 2); const b = bounds(part.outline), f = ([x, y]) => [x - b.cx, y - b.cy]; part.outline = part.outline.map(f);
      part.ops = part.ops.map((o) => { const r = { ...o }; if (r.line) r.line = r.line.map(f); if (r.center != null) r.center -= r.axis === 'y' ? b.cy : b.cx; return r; });
    }
    const p = build({ part, canId: c, pos: [0, 0, 0], quat: q.toArray(), mirror: false }), y = p.obj.getWorldPosition(new V()).y - new THREE.Box3().setFromObject(p.obj, true).min.y;
    const rr = n ? Math.min(11, 5 + n * 0.8) : 0; p.pos = [Math.cos(n * 2.4) * rr, y, Math.sin(n * 2.4) * rr];
    { // procura um lugar vago no tapete; se não houver, a peça fica em cima das outras
      const box = (o) => new THREE.Box3().setFromObject(o, true).expandByScalar(0.15), others = pieces.map((o) => box(o.obj)), put = (x, z, h = y) => { p.obj.position.set(x, h, z); p.obj.updateMatrixWorld(true); const B = box(p.obj); return others.filter((o) => o.intersectsBox(B)); };
      const spots = [[p.pos[0], p.pos[2]]]; for (const r of [0, 5.5, 8, 10.5, 12]) for (let i = 0; i < (r ? 12 : 1); i++) spots.push([Math.cos(i * 0.5236 + r) * r, Math.sin(i * 0.5236 + r) * r]);
      const ok = spots.find(([x, z]) => !put(x, z).length); if (ok) p.pos = [ok[0], y, ok[1]]; else for (let hit = put(p.pos[0], p.pos[2]), g = 0; hit.length && g < 30; g++) { p.pos[1] += Math.max(...hit.map((o) => o.max.y)) - box(p.obj).min.y + 0.02; hit = put(p.pos[0], p.pos[2], p.pos[1]); }
    }
    p.obj.position.fromArray(p.pos); p.obj.updateMatrixWorld(true); ground(p); pieces.push(p); sel = pieces.length - 1; persist(); rig.goto('center'); placeStage(); ctx.play('whoosh', { volume: 0.4 });
    const d = p.obj.position.clone(), s = from ? root.worldToLocal(from.clone()) : new V(-8, 12, -6); ws.tween(0.6, (k) => { p.obj.position.lerpVectors(s, d, k); p.obj.position.y += Math.sin(k * Math.PI) * 5; }, () => { ctx.play('clink'); events.emit('part:mounted', { partId: part.id, modelId: null, canId: c, cureSeconds: 0 }); });
  }
  const unGizmo = () => { gz?.forEach((m) => cues.remove(m)); gz = null; };
  function gizmo() { unGizmo(); if (!pieces[sel] || !on) return; gz = [cues.marker('grab', CUE, 46, false), cues.marker('spin', GOOD, 46, false)]; gz[1].userData.spin = 0; gzPut(); }
  function gzPut() { const p = pieces[sel]; if (!gz || !p) return; const b = new THREE.Box3().setFromObject(p.obj, true), c = b.getCenter(new V()), r = new V(1, 0, 0).applyQuaternion(app.camera.quaternion).setY(0).normalize(), w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2; gz[0].position.set(c.x, b.max.y + 2, c.z); gz[1].position.copy(c).addScaledVector(r, w + 2); }
  function placeStage() {
    const start = (fn) => { snapshot(); return { move: fn, up: () => { persist(); ctx.play('tap', { volume: 0.4 }); }, cancel: persist }; };
    const stage = { station: 'center', kind: 'cr-place', view: { t: [0, 4.2, 11.5], el: 38, az: 0, w: 27, h: 44, min: 52 }, dispose: unGizmo, update: gzPut, mode: {
      down(p) {
        const s = pieces[sel];
        if (gz && s) { if (input.dist(p, gz[0].position) < 34) return start((q) => { s.pos[1] = clamp(s.pos[1] - q.dy / input.pxPerCm(gz[0].position), -2, 26); s.obj.position.y = s.pos[1]; ground(s); }); if (input.dist(p, gz[1].position) < 34) return start((q) => turn(s, (q.dx + q.dy * 0.6) * 0.012)); }
        const hit = input.raycast(p, root)[0]; if (!hit) return false; let i = -1; for (let o = hit.object; o && i < 0; o = o.parent) i = pieces.findIndex((x) => x.obj === o); if (i < 0) return false; if (i !== sel) { sel = i; gizmo(); ctx.play('click', { volume: 0.5 }); }
        const c = pieces[i], w0 = hit.point.clone(), l0 = root.worldToLocal(w0.clone()), a = [...c.pos];
        return start((q) => { if (q.path < 8) return; const h = input.hit(q, UP, w0); if (!h) return; const l = root.worldToLocal(h); c.pos[0] = a[0] + l.x - l0.x; c.pos[2] = a[2] + l.z - l0.z; const far = Math.hypot(c.pos[0], c.pos[2]) / 13; if (far > 1) { c.pos[0] /= far; c.pos[2] /= far; } c.obj.position.fromArray(c.pos); });
      },
      pinch(k, da) { const s = pieces[sel]; if (!s) return false; s.scaleK = clamp((s.scaleK || 1) * k, 0.3, 3); s.obj.scale.setScalar(s.scaleK); turn(s, -da); ground(s); clearTimeout(s.tm); s.tm = setTimeout(() => rescale(s), 350); return true; },
    } };
    ctx.setStage('center', stage); gizmo(); showTokens(); if (pieces.length === 1) ctx.hint('craft.cr.place');
  }
  // nenhuma peça entra no prato giratório: se girou ou cresceu para baixo, sobe até encostar
  function ground(s) { const d = ws.tablePoint.y + 0.02 - lowestY(s.obj); if (d > 0) { s.pos[1] += d; s.obj.position.y = s.pos[1]; s.obj.updateMatrixWorld(true); } }
  function turn(s, a) { s.obj.quaternion.premultiply(Q.setFromAxisAngle(UP, a)); s.quat = s.obj.quaternion.toArray(); }
  function rescale(s) { const k = s.scaleK || 1; s.scaleK = 1; if (Math.abs(k - 1) < 0.01 || !pieces.includes(s)) return; s.part = scalePart(s.part, k); drop(s); build(s); ground(s); persist(); }
  function restore(list) { pieces.forEach(drop); pieces = list.map((p) => build(p)); sel = pieces.length - 1; gizmo(); persist(); }
  function nextJar(id) { const t = ws.jars[id].types.filter((x) => HARDWARE[x]); jarAt[id] = ((jarAt[id] ?? -1) + 1) % t.length; addHardware(t[jarAt[id]]); }
  function addHardware(type) { const h = HARDWARE[type]; if (h) addPiece({ id: `hw${Date.now() % 1e6}`, name: app.i18n.t('craft.cr.name'), kind: 'hardware', type, material: h.material || 'alu', params: copy(h.params) }, canId || 'ruby-cola', ws.toWorld('left', [0, 13, -13])); }

  function command(cmd, arg) {
    if (!on) return; const s = pieces[sel];
    if (cmd === 'shape') { if (!blank || !SHAPES[arg]) return; if (trace) cues.remove(trace.line); trace = { o: SHAPES[arg], pos: [0, 0], k: 1, a: 0 }; redraw(); ctx.play('tap'); ctx.hint('craft.cr.trace'); return; }
    if (cmd === 'cut') return cutTrace();
    if (cmd === 'tool') { if (arg === 'fold') ctx.hint('craft.cr.bend'); else if (arg === 'sand') { if (work) polish(); } else freeOp(arg); return; }
    if (cmd === 'hardware') return addHardware(arg); if (cmd === 'mount') return mountWork(); if (cmd === 'photo') return ctx.photo(); if (cmd === 'save') return store();
    if (cmd === 'parts') { rig.setFocus('left', { t: [0, 3, -15], el: 34, az: 0, w: 27, h: 30, min: 40 }); rig.goto('left'); return ctx.hint('craft.cr.parts'); }
    if (cmd === 'undo') { const h = hist.pop(); if (h) restore(JSON.parse(h)); return; }
    if (!['tip', 'roll', 'axis', 'mirror', 'duplicate', 'delete', 'scale', 'rotate', 'lift'].includes(cmd)) return; if (!s) return ctx.hint('craft.cr.empty'); snapshot();
    if (cmd === 'tip' || cmd === 'roll' || cmd === 'axis') { const ax = (cmd === 'roll' ? new V(0, 0, 1) : new V(1, 0, 0)).applyQuaternion(ws.table.quaternion.clone().invert()), q0 = s.obj.quaternion.clone(), q1 = q0.clone().premultiply(new THREE.Quaternion().setFromAxisAngle(ax, Math.PI / 4)); ws.tween(0.22, (k) => { s.obj.quaternion.slerpQuaternions(q0, q1, k); ground(s); s.quat = s.obj.quaternion.toArray(); }, persist); return; }
    if (cmd === 'mirror') { s.mirror = !s.mirror; drop(s); build(s); ground(s); }
    else if (cmd === 'duplicate') { const flip = Math.abs(s.pos[0]) > 1, q = s.quat; pieces.push(build({ part: copy(s.part), canId: s.canId, pos: [flip ? -s.pos[0] : s.pos[0] + 3, s.pos[1], s.pos[2]], quat: flip ? [q[0], -q[1], -q[2], q[3]] : [...q], mirror: flip ? !s.mirror : s.mirror })); sel = pieces.length - 1; gizmo(); }
    else if (cmd === 'delete') { pieces.splice(sel, 1); drop(s); sel = pieces.length - 1; gizmo(); ctx.play('clink'); }
    else if (cmd === 'scale') { s.scaleK = clamp(+arg || 1, 0.3, 3); rescale(s); } else if (cmd === 'rotate') turn(s, (+arg || 0) * Math.PI / 180); else if (cmd === 'lift') { s.pos[1] += +arg || 0; s.obj.position.y = s.pos[1]; ground(s); }
    persist();
  }
  function store() {
    if (!pieces.length) return ctx.hint('craft.cr.empty'); rig.goto('center'); const list = save.get('craft.shelf', []), n = list.filter((d) => d.creator).length + 1, nm = { pt: `Criação ${n}`, es: `Creación ${n}`, en: `Creation ${n}` };
    let lo = Infinity; root.updateMatrixWorld(true); for (const p of pieces) lo = Math.min(lo, new THREE.Box3().setFromObject(p.obj, true).min.y); lo -= ws.tablePoint.y;
    const m = toModel(pieces.map((p) => ({ ...p, obj: null, pos: [p.pos[0], p.pos[1] - lo, p.pos[2]] })), `creation-${Date.now()}`, nm), canByPart = Object.fromEntries(pieces.map((p, i) => [`p${i}`, p.canId]));
    save.set('craft.shelf', [...list, { creator: m, canByPart, cans: [...new Set(pieces.map((p) => p.canId))], date: Date.now() }].slice(-48)); ctx.play('success'); input.vibrate(30); events.emit('creator:saved', { id: m.id, model: m }); ctx.hint('craft.cr.saved'); ctx.setStage('center', null);
    const y0 = ws.table.rotation.y; ws.tween(1.2, (k) => { ws.table.rotation.y = y0 + k * Math.PI * 2; root.position.y = Math.sin(k * Math.PI) * 1.5; }, () => { hist = []; pieces.forEach(drop); pieces = []; sel = -1; persist(); ctx.refreshShelf(); ws.setCenterView(ws.view.shelfModels); setTimeout(() => { if (!ctx.stages.center) ws.setCenterView(null); }, 3200); });
  }
  return {
    useSheet, useStock: (k) => useSheet(canId || 'ruby-cola', k), jar: nextJar, command, canShow: () => !pieces.length, cardTap: () => { rig.goto('left'); ctx.hint('craft.cr.start'); },
    get pieces() { return pieces; }, get active() { return on; }, get work() { return work; },
    start() { on = true; buildProps(); pieces = []; hist = []; showTokens(); const old = save.get('craft.creator', []); if (old.length) { restore(copy(old)); rig.goto('center'); placeStage(); } else { const s = ctx.sheets(); if (s.length) { rig.goto('right'); useSheet(s.at(-1).canId); } else { rig.goto('left'); ctx.hint('craft.cr.start'); } } },
    stop() { if (!on) return; persist(); on = false; for (const k of ['right', 'center']) if (ctx.stages[k]) ctx.setStage(k, null); pieces.forEach(drop); pieces = []; sel = -1; unGizmo(); clearBlank(); cutting = false; label.visible = false; showTokens(); },
    update() { if (label.visible) label.userData.update(); if (on && !blank && !work && !cutting && !ctx.stages.right && rig.station === 'right') { const l = ctx.sheets(); if (l.length) useSheet(l.at(-1).canId); } },
  };
}
