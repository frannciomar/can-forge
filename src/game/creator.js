/* Modo Criador: contorno livre ou gabarito → corte → vincos livres → tapete → estante.
   Estado de verdade: `pieces` (tapete) e a bancada de dobra (`blank`+`trace` ou `work`). mark()/commit() guardam os dois no histórico e no save. */
import * as THREE from 'three';
import { CUE, GOOD } from '../scene/cues.js';
import { CAN_BY_ID } from '../data/cans.js';
import { buildPart } from '../sheet/assemble.js';
import { createSheetPart } from '../sheet/sheet.js';
import { V, UP, clamp, makeLabel, bounds, disposeTree, seat, lowestY, isPortrait } from './craft-kit.js';
import { layFlat, startCut, dropSheet, tossWaste, LAY } from './craft-cut.js';
import { SHAPES, HARDWARE, scalePart, bakeOp, cleanStroke, toModel, fromModel } from './creator-kit.js';
import { restField, FLOOR } from './creator-rest.js';
import { JAR_TAB } from './craft-panels.js';
import { act } from './craft-context.js';

const copy = (x) => JSON.parse(JSON.stringify(x)), STEP = 15, EDGE = 0.12; // EDGE: o contorno nunca encosta na borda da folha
// atalhos de cada dobra: [valor, rótulo]; span = curso inteiro do gesto
const PRESET = { fold: [45, 90, 135], curl: [90, 180, 350], twist: [45, 90, 180], dome: [30, 60, 100] }, SPAN = { fold: 160, curl: 350, twist: 180, dome: 100 };

export function createCreator(ctx) {
  const { app, ws } = ctx, { rig, input, cues, tools } = ws, { save, events } = app;
  let on = false, pieces = [], sel = -1, curId = null, sub = null, dirn = 1, hist = [], future = [];
  let blank = null, blankKind = null, trace = null, work = null, canId = null, cutting = false, cutSpec = null, cutRun = null, fly = null, gz = null, held = null, peek = 0;
  const root = new THREE.Group(), label = makeLabel(app), Q = new THREE.Quaternion(); root.name = 'creator'; label.visible = false;

  /* ---------- histórico e gravação ---------- */
  const data = () => pieces.map(({ part, canId: c, pos, quat, mirror, free }) => ({ part, canId: c, pos, quat, mirror, ...(free !== undefined && { free }) }));
  const workPart = () => { const L = work.live, p = work.part; return L ? { ...p, ops: Math.abs(L.v) >= 0.03 ? [...L.base, bakeOp(L.op, L.v)] : L.base } : p; };
  const traceSpec = () => trace && { o: trace.o, pos: trace.pos, k: trace.k, a: trace.a, free: !!trace.free };
  const bench = () => (work ? { w: { part: workPart(), canId: work.canId } } : fly ? { w: { part: fly.part, canId: fly.canId } } : cutting && cutSpec ? { b: cutSpec } : blank ? { b: { id: canId, kind: blankKind, trace: traceSpec() } } : {});
  const mark = () => ({ k: JSON.stringify({ p: data(), id: curId, ...bench() }), sel });
  function commit(before) { if (mark().k !== before.k) { hist.push(before); if (hist.length > 40) hist.shift(); future = []; } persist(); }
  const persist = () => { save.set('craft.creator', copy(data())); save.set('craft.bench', copy(bench())); save.set('craft.creatorId', curId); };
  function apply(h) {
    const d = JSON.parse(h.k), now = JSON.parse(mark().k), a = JSON.stringify([d.w, d.b?.trace && d.b]), b = JSON.stringify([now.w, now.b?.trace && now.b]), moved = JSON.stringify(d.p) !== JSON.stringify(now.p); curId = d.id; sub = null;
    if (moved) { pieces.forEach(drop); pieces = d.p.map(build); ctx.setBoard(null); }
    sel = Math.min(h.sel, pieces.length - 1); if (pieces.length || ctx.stages.center?.kind === 'cr-place') placeStage();
    if (a !== b) { clearBench(); restoreBench(d); rig.goto('right'); } else if (moved) rig.goto('center');
    persist(); hintHere(); ctx.play('click', { volume: 0.6 });
  }
  function undo() {
    if (work?.live) { const had = Math.abs(work.live.v) >= 0.03; cancelLive(); ctx.hint('craft.cr.bend'); if (had) return ctx.play('crease', { volume: 0.4 }); }
    if (cutting && cutSpec) return cancelCut(); const h = hist.pop(); if (h) { future.push(mark()); apply(h); }
  }
  function redo() { const h = future.pop(); if (h) { endLive(false); hist.push(mark()); apply(h); } }
  function restoreBench(d) { if (d?.w) { const S = layFlat(ctx, d.w.part, d.w.canId); seat(S.holder, matY()); canId = d.w.canId; bendStage(d.w.part, S); } else if (d?.b?.trace) useSheet(d.b.id, d.b.kind, d.b.trace); }
  function clearBench() { cutting = false; cutSpec = cutRun = null; if (fly) { dropSheet(ctx, fly.S); fly = null; } ctx.setStage('right', null); if (work) { dropSheet(ctx, work.S); work = null; } clearBlank(); tools.snips.rest(); ctx.loop('snip', false); }

  /* ---------- chapa e contorno ---------- */
  const matY = () => ws.toWorld('right', ws.CUTMAT).y + LAY - 0.03;
  function useSheet(id, kind = null, tr = null) {
    if (work || fly) return ctx.hint('craft.cr.bench'); if (cutting) { if (!cutSpec) return; clearBench(); }
    canId = id; blankKind = kind; const c = CAN_BY_ID[id], w = kind ? 18 : Math.min(20, c.r * 6.283 * 0.94), h = kind ? 12 : Math.min(12.5, c.h * 0.88); clearBlank();
    const part = { id: 'blank', kind: 'sheet', stock: kind || 'can', outline: [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], ops: [] }, S = (blank = layFlat(ctx, part, id)); blank.W = w; blank.H = h;
    if (blank.turn) { blank.flat.quaternion.setFromAxisAngle(new V(1, 0, 0), -Math.PI / 2); blank.turn = false; blank.w = w; blank.h = h; } // folha sempre deitada
    const p = ws.toWorld('right', [0, ws.CUTMAT[1] + LAY, 5]); blank.holder.position.copy(p); blank.holder.updateMatrixWorld(true); shapeStage();
    if (tr) { trace = copy(tr); redraw(); ctx.hint('craft.cr.trace'); return; }
    blank.holder.position.y += 8; ws.fly(blank.holder, p, { sec: 0.45, lift: 0, done: () => { ctx.play('clink', { volume: 0.5 }); blank?.holder.updateMatrixWorld(true); if (trace && blank === S) redraw(); } });
  }
  function clearTrace() { if (trace) { trace.line?.forEach((m) => cues.remove(m)); trace = null; } }
  function clearBlank() { clearTrace(); if (blank) dropSheet(ctx, blank); blank = null; }
  const flatAt = (p) => { const h = input.hit(p, UP, blank.holder.position); if (!h) return null; const l = blank.sheet.worldToLocal(h); return [l.x, l.y]; };
  const wpt = ([x, y]) => blank.sheet.localToWorld(new V(x, y, 0.02)), inEdge = (g) => [clamp(g[0], EDGE - blank.W / 2, blank.W / 2 - EDGE), clamp(g[1], EDGE - blank.H / 2, blank.H / 2 - EDGE)];
  const LOOK = new THREE.Matrix4(), TILT = new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), -0.42);
  function snipAt(w, dir, n) { const t = tools.snips; t.obj.scale.setScalar(0.7); t.speed = 34; t.obj.userData.open(0.5 + 0.5 * Math.cos(n)); if (dir.lengthSq() > 1e-4) t.touch(w, new THREE.Quaternion().setFromRotationMatrix(LOOK.lookAt(new V(), dir, UP)).multiply(TILT)); }
  function shapeStage() {
    ctx.hint('craft.cr.shape'); ctx.tool('snips'); let line = null, pts = null, before = null; const S = blank;
    const stage = { station: 'right', kind: 'cr-shape', view: { t: [0, 0.3, 5.4], el: 56, az: 0, w: Math.max(S.w + 4.5, isPortrait() ? 25.5 : 19), h: S.h + 9, min: 30 }, dispose() { line = cues.remove(line); } };
    const stop = () => { line = cues.remove(line); };
    const move = (q) => {
      let g = flatAt(q); if (!g) return; g = inEdge(g); const l = pts.at(-1); if (Math.hypot(g[0] - l[0], g[1] - l[1]) < 0.12) return; pts.push(g);
      cues.remove(line); line = cues.ribbon(pts.map(wpt), UP, 0.15, '#fff6d8'); line.userData.progress = 1;
    };
    stage.mode = {
      down(p) {
        if (!blank) return false; const f = flatAt(p); if (!f || Math.abs(f[0]) > S.W / 2 + 0.6 || Math.abs(f[1]) > S.H / 2 + 0.6) return false; before = mark();
        if (trace) { const s = [...trace.pos], end = () => commit(before); return { move: (q) => { const g = trace && flatAt(q); if (!g) return; trace.pos = [s[0] + g[0] - f[0], s[1] + g[1] - f[1]]; redraw(); }, up: end, cancel: end }; }
        // traço à mão: vira um contorno ajustável, cortado só quando o jogador confirma
        pts = [inEdge(f)]; return { move, up: () => { stop(); const o = cleanStroke(pts); if (!o) { if (pts.length > 3) ctx.hint('craft.cr.small'); return; } const b = bounds(o); trace = { o: o.map(([x, y]) => [x - b.cx, y - b.cy]), pos: [b.cx, b.cy], k: 1, a: 0, free: true }; redraw(); ctx.play('ding', { volume: 0.4 }); commit(before); ctx.hint('craft.cr.free'); }, cancel: stop };
      },
      pinch(k, a) { if (!trace) return false; before ||= mark(); adjust(k, -a); clearTimeout(stage.tm); stage.tm = setTimeout(() => { if (before) commit(before); before = null; }, 350); return true; },
      wheel(d) { return stage.mode.pinch(1 - d * 0.001, 0); },
    };
    ctx.setStage('right', stage);
  }
  function adjust(k, a) { trace.k = clamp(trace.k * k, 0.25, 3); trace.a += a; redraw(); }
  // contorno inteiro dentro da folha: reduz se não couber e para na borda, sem deformar o desenho
  function fit() { const c = Math.cos(trace.a), s = Math.sin(trace.a), b = bounds(trace.o.map(([x, y]) => [x * c - y * s, x * s + y * c])), W = blank.W / 2 - EDGE, H = blank.H / 2 - EDGE; trace.k = Math.min(trace.k, W * 2 / b.w, H * 2 / b.h); trace.pos = [clamp(trace.pos[0], -W - b.x0 * trace.k, W - b.x1 * trace.k), clamp(trace.pos[1], -H - b.y0 * trace.k, H - b.y1 * trace.k)]; }
  const tracePts = () => { const c = Math.cos(trace.a), s = Math.sin(trace.a); return trace.o.map(([x, y]) => [(x * c - y * s) * trace.k + trace.pos[0], (x * s + y * c) * trace.k + trace.pos[1]]); };
  // linha clara com borda escura: lê-se sobre qualquer rótulo
  function redraw() {
    fit(); trace.line?.forEach((m) => cues.remove(m)); const t = tracePts(), p = [...t, t[0]].map(wpt), rim = cues.ribbon(p, UP, 0.42, '#1a0f07'), core = cues.ribbon(p, UP, 0.17, '#fff6d8'), dots = cues.dots(p, { size: 5, color: '#fffbe8' });
    rim.renderOrder = 17; core.renderOrder = 18; rim.userData.alpha = 0.8; rim.userData.progress = core.userData.progress = 1.1; trace.line = [rim, core, dots];
  }
  // a peça leva a estampa do ponto exato da folha de onde saiu
  const newPart = (outline) => { const b = bounds(outline), l = blank.api.labelAt(b.cx, b.cy); return { id: `free${Date.now() % 1e6}`, name: app.i18n.t('craft.cr.name'), kind: 'sheet', stock: blankKind || 'can', outline, ops: [], tool: 'snips', ...(l && { label: l }) }; };
  const still = (view) => ctx.setStage('right', { station: 'right', kind: 'cr-cut', view, mode: null, dispose() {} });
  // depois de solta, a peça desliza até o meio do tapete para ser dobrada
  function toCentre(part, S, before) {
    cutSpec = null; fly = { part, S, canId }; const a = S.holder.position.clone(), c = ws.toWorld('right', [ws.CUTMAT[0], ws.CUTMAT[1] + LAY, ws.CUTMAT[2]]);
    ws.tween(0.12 + a.distanceTo(c) * 0.03, (k) => { S.holder.position.lerpVectors(a, c, k); S.holder.position.y += Math.sin(k * Math.PI) * 0.8; S.holder.updateMatrixWorld(true); }, () => { if (fly?.S !== S) return; fly = null; cutting = false; bendStage(part, S); commit(before); });
  }
  function cutTrace() {
    if (!trace || !blank || cutting) return; const before = mark(), part = newPart(tracePts()); cutSpec = copy(bench().b); cutting = true; ctx.panels.close(); if (trace.free) return autoCut(part, before);
    const st = startCut(ctx, part, canId, (acc, S) => { ctx.stages.right = null; still(st.view); events.emit('cut:done', { accuracy: acc, partId: part.id }); toCentre(part, S, before); }, { free: true, blank }); clearBlank(); ctx.setStage('right', st);
  }
  // contorno à mão já foi traçado uma vez: a tesoura percorre o risco sozinha
  function autoCut(part, before) {
    const run = (cutRun = {}), W = [...part.outline, part.outline[0]].map(wpt), view = ctx.stages.right?.view; clearTrace(); still(view); const line = cues.ribbon(W, UP, 0.14, '#fff6d8'); let n = 0; ctx.loop('snip', true);
    ws.tween(0.8 + W.length * 0.009, (k) => {
      if (cutRun !== run) return; const i = Math.min(W.length - 1, Math.floor(k * (W.length - 1))); line.userData.progress = k; if (i === n) return; snipAt(W[i], W[i].clone().sub(W[Math.max(0, i - 3)]).setY(0), i * 1.7); if (Math.floor(i / 7) !== Math.floor(n / 7)) { ctx.play('snip', { volume: 0.5 }); app.gfx?.particles?.shavings?.(W[i], ctx.canColor(canId)); } n = i;
    }, () => {
      cues.remove(line); if (cutRun !== run) return; cutRun = null; ctx.loop('snip', false); tools.snips.rest(); const S = layFlat(ctx, part, canId, blank); clearBlank(); cutSpec = null; fly = { part, S, canId };
      events.emit('cut:segment', { quality: 1 }); events.emit('cut:done', { accuracy: 0.9, partId: part.id }); ctx.play('ding', { volume: 0.5 }); tossWaste(ctx, S, () => { if (fly?.S !== S) return; ctx.scraps.add(canId, part.stock, S.holder.position.clone().add(new V(0, 0.5, 0))); toCentre(part, S, before); });
    }, (k) => k);
  }
  function cancelCut() { const s = cutSpec; if (!s) return; clearBench(); useSheet(s.id, s.kind, s.trace); ctx.play('click'); }

  /* ---------- vincos livres ---------- */
  function bendStage(part, S) {
    if (!on) return dropSheet(ctx, S); let line = null, a = null, from = null, to = null; const m = Math.max(S.w, S.h);
    const stage = { station: 'right', kind: 'cr-bend', view: { t: [0, Math.min(2, m * 0.12), ws.CUTMAT[2]], el: 47, az: 0, w: Math.max(m * 1.3 + 2.5, 11.5), h: Math.max(S.h + 7, 14), min: 20 }, dispose() { endLive(false); line = cues.remove(line); if (work?.S === S) { dropSheet(ctx, S); work = null; } tools.pliers.rest(); } };
    // vale riscar em qualquer ponto do tapete de corte: só conta o trecho que passa sobre a peça
    const onMat = (h) => { const l = ws.frames.right.worldToLocal(h.clone()); return Math.abs(l.x - ws.CUTMAT[0]) < 14.3 && Math.abs(l.z - ws.CUTMAT[2]) < 13.8; };
    stage.mode = { down(p) {
      const L = work?.live; if (L && input.dist(p, L.h.position) < 72) return { move: (q) => L.move(q), up: () => L.up(), cancel: () => L.up() };
      const h = work && input.hit(p, UP, S.holder.position); if (!h || !onMat(h)) return false; a = h.clone(); a.y += 0.15; from = [p.x, p.y]; to = null;
      return { move: (q) => { const e = input.hit(q, UP, a); if (!e || q.path < 10) return; to = [q.x, q.y]; cues.remove(line); line = cues.ribbon([a, e], UP, 0.16, CUE); line.userData.progress = 1.1; }, up: () => { line = cues.remove(line); if (!to) ctx.toolUnder(p); else if (Math.hypot(to[0] - from[0], to[1] - from[1]) > 24) foldStroke(from, to); }, cancel: () => { line = cues.remove(line); } };
    } };
    work = null; ctx.setStage('right', stage); work = { part, S, canId, live: null }; ctx.hint('craft.cr.bend'); ctx.tool('pliers');
  }
  // ponto do mundo → coordenada plana original da peça já dobrada (busca em malha, três passadas)
  function toFlat(w) {
    const { S, part } = work, b = bounds(part.outline), v = new V(); let best = [b.cx, b.cy], st = Math.max(b.w, b.h) / 20;
    for (let pass = 0; pass < 3; pass++) { const c = best; let bd = Infinity; for (let i = -13; i <= 13; i++) for (let j = -13; j <= 13; j++) { const x = c[0] + i * st, y = c[1] + j * st, d = S.sheet.localToWorld(v.copy(S.api.flatToLocal(x, y))).distanceToSquared(w); if (d < bd) { bd = d; best = [x, y]; } } st /= 7; }
    return best;
  }
  function foldStroke(p0, p1) {
    endLive(); const n = 60, hits = []; for (let i = 0; i <= n; i++) { const r = input.rayAt(p0[0] + (p1[0] - p0[0]) * i / n, p0[1] + (p1[1] - p0[1]) * i / n); let near = null; for (const m of work.S.api.meshes) { const h = input.raycast(r, m, false)[0]; if (h && (!near || h.distance < near.distance)) near = h; } if (near) hits.push(near.point.clone()); }
    if (hits.length < 2 || hits[0].distanceTo(hits.at(-1)) < 0.5) return ctx.hint('craft.cr.line'); foldLine(toFlat(hits[0]), toFlat(hits.at(-1)));
  }
  function foldLine(p, q) {
    const sd = work.part.outline.map(([x, y]) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])), hi = Math.max(...sd), lo = Math.min(...sd), len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len < 0.3 || hi / len < 0.12 || -lo / len < 0.12) return ctx.hint('craft.cr.line'); addLive({ type: 'fold', line: hi > -lo ? [q, p] : [p, q], angle: SPAN.fold, radius: 0.15 }); // levanta primeiro o lado menor
  }
  function freeOp(type) {
    if (!work) return; endLive(); const b = bounds(work.part.outline), m = Math.max(b.w, b.h) / 2, ax = b.w >= b.h ? 'x' : 'y';
    if (type === 'fold') { foldLine(...(ax === 'x' ? [[b.cx, b.y0 - 1], [b.cx, b.y1 + 1]] : [[b.x0 - 1, b.cy], [b.x1 + 1, b.cy]])); if (work.live) ctx.hint('craft.cr.foldmid'); }
    else if (type === 'curl') addLive({ type, axis: ax, radius: Math.max(0.35, m * 2 / 6.1), center: ax === 'x' ? b.cx : b.cy }); else if (type === 'twist') addLive({ type, deg: SPAN.twist }); else if (type === 'dome') addLive({ type, rx: Math.max(0.6, b.w / 2), ry: Math.max(0.6, b.h / 2), depth: m * 0.7 });
  }
  function rebuild(ops) { const { S, part } = work; part.ops = ops; const s = createSheetPart(part, { canId: work.canId, quality: app.settings.quality }); s.position.copy(S.sheet.position); S.flat.remove(S.sheet); S.api.dispose?.(); S.flat.add(s); S.sheet = s; S.api = s.userData.api; S.holder.updateMatrixWorld(true); seat(S.holder, matY()); }
  function addLive(op, v0 = 0, base = work.part.ops, before = mark()) {
    const type = op.type, span = SPAN[type], unit = type === 'dome' ? '%' : '°'; rebuild([...base, op]); const { S } = work, ones = base.map(() => 1), o = work.part.outline, k = op.axis === 'y' ? 1 : 0;
    const at = (v) => { S.api.setOps([...ones, v]); seat(S.holder, matY()); };
    const score = type === 'fold' ? ([x, y]) => (op.line[1][0] - op.line[0][0]) * (y - op.line[0][1]) - (op.line[1][1] - op.line[0][1]) * (x - op.line[0][0]) : type === 'twist' ? (p) => p[0] + p[1] : type === 'dome' ? (p) => p[0] : (p) => p[k];
    const hp = o.reduce((m, p) => (score(p) > score(m) ? p : m)), h = cues.marker('grab', CUE, 60); let v = 0, raw = v0, tick = 0;
    const put = () => { h.position.copy(S.sheet.localToWorld(S.api.flatToLocal(hp[0], hp[1]))); label.visible = true; label.position.copy(h.position).y += 1.8; label.userData.set(`${Math.round(span * v)}${unit}`, PRESET[type].some((d) => Math.abs(Math.abs(v * span) - d) < 0.5) ? '#8dffb8' : undefined); };
    const L = (work.live = { h, op, base, before, type, span, tw: 0, get v() { return v; }, set(x) { v = x; at(v); put(); }, up() { raw = v; ctx.play('crease', { volume: 0.7 }); },
      move(p) { L.tw++; raw = clamp(raw - p.dy / 210, -1, 1); const st = STEP / span, sn = Math.round(raw / st) * st, w = Math.abs(sn - raw) < 0.02 ? sn : raw; L.set(w); const n = Math.round(w / st); if (n !== tick) { tick = n; input.vibrate(4); ctx.play('crease', { volume: 0.25 }); } },
      ease(x) { const a = v, t = ++L.tw; raw = x; ctx.play('crease', { volume: 0.6 }); ws.tween(0.25, (q) => { if (work?.live === L && L.tw === t) L.set(a + (x - a) * q); }); } });
    L.set(v0); ctx.hint('craft.cr.angle'); ctx.tool(type === 'dome' ? 'hammer' : 'pliers');
  }
  function dropLive() { const L = work?.live; if (!L) return null; work.live = null; L.tw++; cues.remove(L.h); label.visible = false; return L; }
  function cancelLive() { const L = dropLive(); if (L) rebuild(L.base); }
  function endLive(keep = true) { const L = dropLive(); if (!L || !keep) return; const v = L.v, ok = Math.abs(v) >= 0.03; rebuild(ok ? [...L.base, bakeOp(L.op, v)] : L.base); if (ok) { events.emit('fold:done', { accuracy: 0.9, partId: work.part.id, op: L.type }); commit(L.before); } }
  // vira a outra aba do mesmo vinco
  function opposite() { const L = work?.live; if (L?.type !== 'fold') return; const v = L.v; dropLive(); addLive({ ...L.op, line: [L.op.line[1], L.op.line[0]] }, v, L.base, L.before); ctx.play('crease', { volume: 0.5 }); }
  function polish() { if (!work) return; endLive(); const p = work.S.holder.position.clone(), w = tools.wool, top = new THREE.Box3().setFromObject(work.S.holder, true).max.y; w.speed = 16; ctx.loop('sand', true); ws.tween(0.9, (k) => { const at = p.clone().add(new V(Math.sin(k * 25) * 2.6, 0, Math.cos(k * 13) * 1.6)); at.y = top; w.touch(at, ws.quat('right'), 0.04); if (Math.random() < 0.3) app.gfx?.particles?.dust?.(w.pos); }, () => { w.rest(); ctx.loop('sand', false); events.emit('sand:done'); app.gfx?.particles?.glint?.(p); }); }

  /* ---------- tapete ---------- */
  function mountWork() { if (!work) return; endLive(); const before = mark(), { part, canId: c, S } = work, from = S.holder.position.clone(); ctx.setStage('right', null); addPiece(copy(part), c, from, before); }
  function build(p) { const o = buildPart(p.part, { canId: p.canId, quality: app.settings.quality }), g = new THREE.Group(); g.add(o); if (p.mirror) o.scale.x = -1; g.position.fromArray(p.pos); g.quaternion.fromArray(p.quat); root.add(g); g.updateMatrixWorld(true); p.obj = g; p.tw = (p.tw || 0) + 1; return p; }
  const drop = (p) => { p.tw = (p.tw || 0) + 1; disposeTree(p.obj); p.obj.removeFromParent(); }, others = (s) => pieces.filter((x) => x !== s).map((x) => x.obj);
  function addPiece(part, c, from, before = mark()) {
    ctx.setBoard(null); const n = pieces.length, q = new THREE.Quaternion();
    if (part.kind === 'sheet') { // origem no centro, deitada com a estampa para cima
      q.setFromAxisAngle(new V(1, 0, 0), -Math.PI / 2); const b = bounds(part.outline), f = ([x, y]) => [x - b.cx, y - b.cy]; part.outline = part.outline.map(f);
      part.ops = part.ops.map((o) => { const r = { ...o }; if (r.line) r.line = r.line.map(f); if (r.center != null) r.center -= r.axis === 'y' ? b.cy : b.cx; return r; });
    }
    const p = build({ part, canId: c, pos: [0, 0, 0], quat: q.toArray(), mirror: false, free: false });
    { // procura um lugar vago no tapete; se não houver, a peça fica em cima das outras
      const box = (o) => new THREE.Box3().setFromObject(o, true).expandByScalar(0.15), all = pieces.map((o) => box(o.obj)), y = ws.tablePoint.y - lowestY(p.obj) + FLOOR, a0 = n ? 5 : 0;
      const spots = [[a0, 0]]; for (const r of [0, 5.5, 8, 10.5, 12]) for (let i = 0; i < (r ? 12 : 1); i++) spots.push([Math.cos(i * 0.5236 + r) * r, Math.sin(i * 0.5236 + r) * r]);
      const ok = spots.find(([x, z]) => { p.obj.position.set(x, y, z); p.obj.updateMatrixWorld(true); const B = box(p.obj); return !all.some((o) => o.intersectsBox(B)); }) || [0, 0];
      p.pos = [ok[0], y, ok[1]]; p.obj.position.fromArray(p.pos); rest(p);
    }
    pieces.push(p); sel = pieces.length - 1; sub = null; commit(before); rig.goto('center'); placeStage(); ctx.hint('craft.cr.place'); ctx.play('whoosh', { volume: 0.4 });
    const d = p.obj.position.clone(), s = from ? root.worldToLocal(from.clone()) : new V(-8, 12, -6), t = ++p.tw, u = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;
    // passa por cima de tudo o que está no tapete e só então desce no lugar
    const roof = others(p).reduce((m, o) => Math.max(m, new THREE.Box3().setFromObject(o, true).max.y), 0), high = Math.max(d.y + 2, roof + d.y - lowestY(p.obj) + 0.5);
    ws.tween(0.75, (k) => { if (p.tw !== t) return; const m = u(k, 0.2, 0.72); p.obj.position.set(lerp(s.x, d.x, m), k < 0.7 ? lerp(s.y, high, u(k, 0, 0.3)) : lerp(high, d.y, u(k, 0.7, 1)), lerp(s.z, d.z, m)); p.obj.updateMatrixWorld(true); }, () => { ctx.play('clink'); events.emit('part:mounted', { partId: part.id, modelId: null, canId: c, cureSeconds: 0 }); });
  }
  // nenhuma peça entra no prato giratório
  function ground(s) { const d = ws.tablePoint.y + FLOOR - lowestY(s.obj); if (d > 0) s.pos[1] += d; }
  // ímã: a peça desce até o tapete ou até o que estiver embaixo. Peça solta (ímã desligado) guarda a própria altura.
  const isFree = (s) => (s.free ??= Math.abs(restField(root, s.obj, others(s))(s.pos[0], s.pos[2]) - s.pos[1]) > 0.25);
  function rest(s) { if (s.free) ground(s); else s.pos[1] = restField(root, s.obj, others(s))(s.pos[0], s.pos[2]); s.obj.position.y = s.pos[1]; s.obj.updateMatrixWorld(true); }
  // leva a peça ao destino (pos, quat) com um movimento curto; toques seguidos se somam sem perder graus
  function pose(s, sec = 0.2) {
    const o = s.obj, q0 = o.quaternion.clone(), p0 = o.position.clone(), t = ++s.tw; o.quaternion.fromArray(s.quat); o.position.fromArray(s.pos); o.updateMatrixWorld(true); rest(s); const p1 = o.position.clone(), q1 = o.quaternion.clone(), hop = s.free ? 0 : Math.min(1.2, q0.angleTo(q1) * 1.5); /* sobe um pouco para virar sem raspar na vizinha */ if (!sec) return;
    ws.tween(sec, (k) => { if (s.tw !== t) return; o.position.lerpVectors(p0, p1, k); o.position.y += Math.sin(k * Math.PI) * hop; o.quaternion.slerpQuaternions(q0, q1, k); o.updateMatrixWorld(true); const d = ws.tablePoint.y + FLOOR - lowestY(o); if (d > 0 && k < 1) { o.position.y += d; o.updateMatrixWorld(true); } });
  }
  const rotate = (s, axis, a) => { s.quat = new THREE.Quaternion().setFromAxisAngle(axis, a).multiply(Q.fromArray(s.quat)).normalize().toArray(); };
  const AXIS = { x: () => new V(1, 0, 0).applyQuaternion(ws.table.quaternion.clone().invert()), y: () => UP.clone(), z: () => new V(0, 0, 1).applyQuaternion(ws.table.quaternion.clone().invert()) };

  /* ---------- alças: altura (em cima) e giro (ao lado), sempre longe do centro da peça ---------- */
  const unGizmo = () => { gz?.forEach((m) => cues.remove(m)); gz = null; };
  function gizmo() { unGizmo(); if (!pieces[sel] || !on) return; gz = [cues.marker('grab', CUE, 46, false), cues.marker('spin', GOOD, 46, false)]; gz[1].userData.spin = 0; gz.key = ''; gzPut(); }
  function gzPut() {
    const p = pieces[sel]; if (!gz || !p) return; const o = p.obj, key = `${o.uuid}${o.position.toArray().map((v) => v.toFixed(3))}${o.quaternion.toArray().map((v) => v.toFixed(3))}${o.scale.x}${ws.table.rotation.y.toFixed(3)}`; if (key !== gz.key) { gz.key = key; gz.box = new THREE.Box3().setFromObject(o, true); }
    const b = gz.box, c = b.getCenter(new V()), far = 66 / input.pxPerCm(c), r = new V(1, 0, 0).applyQuaternion(app.camera.quaternion).setY(0).normalize(), w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2, d = Math.max(w + 2, far);
    gz[0].position.set(c.x, Math.max(b.max.y + 2, c.y + far * 1.15), c.z); const right = input.project(gz[1].position.copy(c).addScaledVector(r, d)); if (right.x > app.canvas.clientWidth - 30) gz[1].position.copy(c).addScaledVector(r, -d);
  }
  const select = (i) => { if (i === sel) return; sel = i; sub = null; gizmo(); ctx.play('click', { volume: 0.5 }); hintHere(); };
  function placeStage() {
    if (ctx.stages.center?.kind === 'cr-place') return gizmo();
    const grab = (move, done) => { const before = mark(), end = () => { held = null; done?.(); commit(before); }; return { move, up: () => { end(); ctx.play('tap', { volume: 0.4 }); }, cancel: end }; };
    const lifter = (s) => { isFree(s); s.tw++; s.obj.position.fromArray(s.pos); s.obj.quaternion.fromArray(s.quat); const floor = restField(root, s.obj, others(s))(s.pos[0], s.pos[2]); let y = s.pos[1]; return grab((q) => { y = clamp(y - q.dy / input.pxPerCm(gz[0].position), -2, 26); const snap = Math.abs(y - floor) < 0.4; if (snap && s.free) { input.vibrate(8); ctx.play('click', { volume: 0.5 }); } s.free = !snap; s.pos[1] = snap ? floor : y; s.obj.position.y = s.pos[1]; s.obj.updateMatrixWorld(true); if (!snap) { ground(s); s.obj.position.y = s.pos[1]; } }); };
    const spinner = (s) => { isFree(s); s.tw++; const q0 = [...s.quat]; let a = 0, tick = 0; const unit = STEP * Math.PI / 180; return grab((q) => { a += (q.dx + q.dy * 0.6) * 0.012; const n = Math.round(a / unit), w = Math.abs(a - n * unit) < 0.07 ? n * unit : a; if (n !== tick) { tick = n; input.vibrate(4); } s.quat = [...q0]; rotate(s, UP, w); s.obj.quaternion.fromArray(s.quat); }, () => pose(s, 0.15)); };
    const stage = { station: 'center', kind: 'cr-place', view: { t: [0, 3.6, 5], el: 38, az: 0, w: 31, h: isPortrait() ? 27 : 21, min: isPortrait() ? 46 : 38 }, dispose: unGizmo, update(dt) { if (held) { const o = held.obj; o.position.y += (held.pos[1] - o.position.y) * (1 - Math.exp(-dt * 26)); } gzPut(); }, mode: {
      down(p) {
        const s = pieces[sel]; if (gz && s) { const a = input.dist(p, gz[0].position), b = input.dist(p, gz[1].position); if (Math.min(a, b) < 34) return a < b ? lifter(s) : spinner(s); }
        const hit = input.raycast(p, root)[0]; let i = -1; for (let o = hit?.object; o && i < 0; o = o.parent) i = pieces.findIndex((x) => x.obj === o);
        let near = 30, mid = null; if (i < 0) pieces.forEach((x, k) => { const c = new THREE.Box3().setFromObject(x.obj).getCenter(new V()), d = input.dist(p, c); if (d < near) { near = d; i = k; mid = c; } }); // peça miúda ou vazada: vale encostar perto
        if (i < 0) return false; select(i);
        const c = pieces[i], w0 = mid ? input.hit(p, UP, mid) : hit.point.clone(), l0 = root.worldToLocal(w0.clone()), a = [...c.pos]; let field = null;
        return grab((q) => {
          if (!held && q.path < 8) return; const h = input.hit(q, UP, w0); if (!h) return; if (!held) { isFree(c); c.tw++; c.obj.quaternion.fromArray(c.quat); c.obj.position.fromArray(c.pos); held = c; field = c.free ? null : restField(root, c.obj, others(c)); }
          const l = root.worldToLocal(h); c.pos[0] = a[0] + l.x - l0.x; c.pos[2] = a[2] + l.z - l0.z; const far = Math.hypot(c.pos[0], c.pos[2]) / 13; if (far > 1) { c.pos[0] /= far; c.pos[2] /= far; } if (field) c.pos[1] = field(c.pos[0], c.pos[2]); c.obj.position.x = c.pos[0]; c.obj.position.z = c.pos[2];
        }, () => { if (c.obj.parent) { c.obj.position.fromArray(c.pos); c.obj.updateMatrixWorld(true); } });
      },
      pinch(k, da) { const s = pieces[sel]; if (!s) return false; stretch(s, k, -da); return true; },
      // roda do mouse sobre a peça escolhida muda o tamanho; fora dela, gira a bancada
      wheel(d, p) { const s = pieces[sel]; if (!s || !p || (!input.raycast(p, s.obj).length && input.dist(p, gz?.box?.getCenter(new V()) || s.obj.position) > 60)) return false; stretch(s, 1 - d * 0.001, 0); return true; },
    } };
    ctx.setStage('center', stage); gizmo();
  }
  function stretch(s, k, a) { s.was ||= (isFree(s), mark()); s.tw++; s.scaleK = clamp((s.scaleK || 1) * k, 0.3, 3); s.obj.scale.setScalar(s.scaleK); if (a) { rotate(s, UP, a); s.obj.quaternion.fromArray(s.quat); } clearTimeout(s.tm); s.tm = setTimeout(() => { const w = s.was; s.was = null; if (!pieces.includes(s)) return; rescale(s); if (w) commit(w); }, 350); }
  function rescale(s) { let k = s.scaleK || 1; s.scaleK = 1; const z = new THREE.Box3().setFromObject(s.obj, true).getSize(new V()), m = Math.max(z.x, z.y, z.z) / s.obj.scale.x; k = clamp(k, Math.min(1, 0.5 / m), Math.max(1, 27 / m)); if (Math.abs(k - 1) > 0.005) s.part = scalePart(s.part, k); drop(s); build(s); rest(s); if (s === pieces[sel]) gizmo(); }
  function addHardware(type) { const h = HARDWARE[type]; if (h) addPiece({ id: `hw${Date.now() % 1e6}`, name: app.i18n.t('craft.cr.name'), kind: 'hardware', type, material: h.material || 'alu', params: copy(h.params) }, canId || 'ruby-cola', ws.toWorld('left', [0, 13, -13])); }

  /* ---------- projetos ---------- */
  function store() {
    if (!pieces.length) return ctx.hint('craft.cr.empty'); rig.goto('center'); const list = save.get('craft.shelf', []), old = curId && list.find((d) => d.date === curId && d.creator), n = list.filter((d) => d.creator).length + 1, nm = old?.creator.name || { pt: `Criação ${n}`, es: `Creación ${n}`, en: `Creation ${n}` };
    let lo = Infinity; root.updateMatrixWorld(true); for (const p of pieces) lo = Math.min(lo, lowestY(p.obj)); lo -= ws.tablePoint.y;
    const m = toModel(pieces.map((p) => ({ ...p, obj: null, pos: [p.pos[0], p.pos[1] - lo, p.pos[2]] })), old?.creator.id || `creation-${Date.now()}`, nm), date = old ? curId : Date.now(), entry = { creator: m, canByPart: Object.fromEntries(pieces.map((p, i) => [`p${i}`, p.canId])), cans: [...new Set(pieces.map((p) => p.canId))], date, rev: (old?.rev || 0) + 1 };
    save.set('craft.shelf', (old ? list.map((d) => (d === old ? entry : d)) : [...list, entry]).slice(-48)); curId = date; persist(); ctx.play('success'); input.vibrate(30); events.emit('creator:saved', { id: m.id, model: m, update: !!old }); ctx.hint('craft.cr.saved');
    // a peça continua no tapete; a câmera só espia a estante e volta
    const y0 = ws.table.rotation.y; ws.tween(1.1, (k) => { ws.table.rotation.y = y0 + k * Math.PI * 2; }, () => { ctx.refreshShelf(); const at = ws.shelf.where(ctx.shelfKey(entry)), t = ++peek; if (!on || rig.station !== 'center' || input.active || !at) return; ws.setCenterView({ ...ws.view.shelfModels, t: [at[0] * 0.5, at[1] + 4, at[2]], w: 30, h: 26 }); setTimeout(() => { if (peek === t && rig.station === 'center') ctx.refocus('center'); }, 1900); });
  }
  function clearAll() { pieces.forEach(drop); pieces = []; sel = -1; curId = null; sub = null; unGizmo(); }
  function fresh() { const before = mark(); clearAll(); clearBench(); ctx.setBoard(null); ctx.setStage('center', null); commit(before); ctx.play('paper'); const s = ctx.sheets().length; rig.goto(s ? 'right' : 'left'); hintHere(); ctx.toast('craft.cr.new', null, 'new'); }
  // criação da estante: limpa o tapete (Desfazer traz de volta) e abre para editar
  function reopen(d) { const before = mark(); clearAll(); ctx.setBoard(null); pieces = fromModel(d.creator, d.canByPart, d.cans?.[0]).map(build); curId = d.date; sel = pieces.length - 1; commit(before); rig.goto('center'); placeStage(); peek++; ctx.refocus('center'); ctx.hint('craft.cr.edit'); }

  /* ---------- comandos ---------- */
  const NEED = 'tip roll axis turn mirror duplicate delete scale rotate lift magnet sub'.split(' ');
  function command(cmd, arg) {
    if (!on) return; const s = pieces[sel], onRight = rig.station === 'right';
    if (cmd === 'undo') return undo(); if (cmd === 'redo') return redo(); if (cmd === 'new') return fresh(); if (cmd === 'save') return store(); if (cmd === 'photo') return ctx.photo();
    if (cmd === 'shape') { if (!SHAPES[arg]) return; if (work || fly) return ctx.hint('craft.cr.bench'); if (cutting) cancelCut(); if (!blank) return; const before = mark(); clearTrace(); trace = { o: SHAPES[arg], pos: [0, 0], k: 1, a: 0 }; redraw(); commit(before); ctx.panels.close(); ctx.play('tap'); return ctx.hint('craft.cr.trace'); }
    if (cmd === 'freehand') { if (!blank) return; const before = mark(); clearTrace(); commit(before); ctx.panels.close(); return ctx.hint('craft.cr.shape'); }
    if (cmd === 'cancel') { if (cutting) return cancelCut(); if (trace) return command('freehand'); return; }
    if (cmd === 'cut') return cutTrace(); if (cmd === 'hardware') return addHardware(arg); if (cmd === 'mount') return mountWork(); if (cmd === 'parts') { ctx.panels.open('parts'); if (rig.station === 'right') rig.goto('center'); return; }
    if (cmd === 'tool') { if (!work) return; if (arg === 'sand') polish(); else freeOp(arg); return; }
    if (cmd === 'angle') { const L = work?.live; if (L) L.ease((+arg / L.span) * (L.v < -0.03 ? -1 : 1)); return; } if (cmd === 'opposite') return opposite(); if (cmd === 'flip') { const L = work?.live; if (L) L.ease(-(L.v || 90 / L.span)); return; }
    if (cmd === 'bent') { endLive(); return ctx.hint('craft.cr.bend'); } if (cmd === 'discard') { if (!work) return; endLive(); const before = mark(); ctx.setStage('right', null); commit(before); ctx.play('clink'); return; }
    if (cmd === 'reverse') { dirn = -dirn; return; }
    if (trace && onRight && (cmd === 'smaller' || cmd === 'larger' || cmd === 'rotate')) { const before = mark(); adjust(cmd === 'larger' ? 1.12 : cmd === 'smaller' ? 1 / 1.12 : 1, cmd === 'rotate' ? -(+arg || STEP) * Math.PI / 180 : 0); return commit(before); }
    if (cmd === 'smaller' || cmd === 'larger') return command('scale', cmd === 'larger' ? 1.1 : 1 / 1.1); if (!NEED.includes(cmd)) return; if (!s) return ctx.hint(pieces.length ? 'craft.cr.pick' : 'craft.cr.empty');
    if (cmd === 'sub') { sub = arg || null; dirn = 1; return; } isFree(s); const before = mark();
    if (cmd === 'turn') { rotate(s, AXIS[arg](), STEP * dirn * Math.PI / 180); pose(s); ctx.play('click', { volume: 0.4 }); }
    else if (cmd === 'tip' || cmd === 'roll' || cmd === 'axis') { rotate(s, AXIS[cmd === 'roll' ? 'z' : 'x'](), Math.PI / 4); pose(s); }
    else if (cmd === 'rotate') { rotate(s, UP, (+arg || STEP) * Math.PI / 180); pose(s); }
    else if (cmd === 'mirror') { s.mirror = !s.mirror; drop(s); build(s); rest(s); gizmo(); }
    else if (cmd === 'magnet') { s.free = !s.free; if (!s.free) { pose(s, 0.3); ctx.play('clink', { volume: 0.5 }); } }
    else if (cmd === 'duplicate') { const flip = Math.abs(s.pos[0]) > 1, q = s.quat, c = build({ part: copy(s.part), canId: s.canId, pos: [flip ? -s.pos[0] : s.pos[0] + 3, s.pos[1], s.pos[2]], quat: flip ? [q[0], -q[1], -q[2], q[3]] : [...q], mirror: flip ? !s.mirror : s.mirror, free: s.free }); pieces.push(c); rest(c); sel = pieces.length - 1; gizmo(); ctx.play('clink'); }
    else if (cmd === 'delete') { pieces.splice(sel, 1); drop(s); sel = pieces.length - 1; sub = null; gizmo(); ctx.play('clink'); }
    else if (cmd === 'scale') { s.scaleK = clamp(+arg || 1, 0.3, 3); rescale(s); }
    else if (cmd === 'lift') { s.free = true; s.pos[1] = Math.min(26, s.pos[1] + (+arg || 0)); pose(s, 0.12); }
    commit(before);
  }
  const KEYS = { q: ['turn', -1], e: ['turn', 1], r: ['larger'], f: ['smaller'], '+': ['larger'], '=': ['larger'], '-': ['smaller'], delete: ['delete'], backspace: ['delete'], duplicate: ['duplicate'], arrowup: ['lift', 0.5], arrowdown: ['lift', -0.5] };
  function key(k) {
    const c = KEYS[k], st = rig.station, L = work?.live; if (!on || !c) return; if (st === 'right') { if (L && c[0] === 'lift') { L.ease(clamp((Math.round(L.v * L.span / STEP) + Math.sign(c[1])) * STEP / L.span, -1, 1)); return; } if (!trace) return; return c[0] === 'turn' ? command('rotate', STEP * c[1]) : /er$/.test(c[0]) ? command(c[0]) : undefined; }
    if (st !== 'center' || !pieces[sel]) return; if (c[0] === 'turn') return command('rotate', -STEP * c[1]); command(...c);
  }

  /* ---------- retrato para a interface ---------- */
  function hintHere() { const st = rig.station; ctx.hint(st === 'right' ? (work ? (work.live ? 'craft.cr.angle' : 'craft.cr.bend') : cutting ? 'craft.back' : trace ? 'craft.cr.trace' : 'craft.cr.shape') : st === 'center' ? (pieces.length ? (sel >= 0 ? 'craft.cr.place' : 'craft.cr.pick') : 'craft.cr.parts') : 'craft.cr.start'); }
  function context() {
    const st = rig.station, s = pieces[sel], L = work?.live, A = [], step = (i, k) => ({ i, n: 4, key: `craft.step.${k}`, station: st, progress: i / 4 });
    const out = { actions: A, undo: hist.length > 0 || !!L || (cutting && !!cutSpec), redo: future.length > 0, tool: st === 'right' ? (work ? (L?.type === 'dome' ? 'hammer' : 'pliers') : blank || cutting ? 'snips' : null) : null, pending: work || cutting || fly || (blank && !pieces.length) ? 'right' : pieces.length ? null : 'left', step: null };
    const add = act('add', 'add', 'add', 'panel', 'parts'), end = (m) => [act('save', 'save', 'save', 'save', undefined, m && { more: true }), act('photo', 'photo', 'photo', 'photo', undefined, m && { more: true }), act('new', 'new', 'new', 'new', undefined, m && { more: true })];
    if (st === 'left') { out.step = step(1, 'can'); if (!ctx.stages.left?.mode) A.push(act('cans', 'can', 'cans', 'panel', 'cans', { primary: true }), add); else A.push(act('cancel', 'cancel', 'othercan', 'cancel')); return out; }
    if (st === 'center') {
      out.step = step(4, 'mount');
      if (s && sub === 'rotate') A.push(act('rotx', 'rot-x', 'rotx', 'turn', 'x'), act('roty', 'rot-y', 'roty', 'turn', 'y'), act('rotz', 'rot-z', 'rotz', 'turn', 'z'), act('reverse', 'opposite', 'reverse', 'reverse', undefined, { active: dirn < 0 }), act('back', 'check', 'ok', 'sub', null, { primary: true }));
      else if (s && sub === 'size') A.push(act('smaller', 'smaller', 'smaller', 'smaller'), act('larger', 'larger', 'larger', 'larger'), act('up', 'move', 'up', 'lift', 0.5), act('lower', 'down', 'lower', 'lift', -0.5), act('back', 'check', 'ok', 'sub', null, { primary: true }));
      else if (s) A.push({ ...add, primary: true }, act('rotate', 'rotate', 'rotate', 'sub', 'rotate'), act('size', 'size', 'size', 'sub', 'size'), act('duplicate', 'duplicate', 'duplicate', 'duplicate'), act('delete', 'delete', 'delete', 'delete', undefined, { danger: true }), act('magnet', 'magnet', 'magnet', 'magnet', undefined, { active: !s.free, more: true }), act('mirror', 'mirror', 'mirror', 'mirror', undefined, { more: true }), ...end(true));
      else if (pieces.length) A.push({ ...add, primary: true }, act('newsheet', 'sheet', 'newsheet', 'station', 'right'), ...end(false)); else A.push({ ...add, primary: true }, act('newsheet', 'sheet', 'newsheet', 'station', ctx.sheets().length || work ? 'right' : 'left'));
      return out;
    }
    if (L) {
      out.step = step(3, L.type); const n = Math.round(Math.abs(L.v) * L.span); for (const d of PRESET[L.type]) A.push(act(`a${d}`, 'angle', `${L.type === 'dome' ? 'pct' : 'deg'}${d}`, 'angle', d, { active: n === d }));
      if (L.type === 'fold') A.push(act('opposite', 'opposite', 'opposite', 'opposite')); A.push(act('ok', 'check', 'ok', 'bent', undefined, { primary: true })); A.push(act('down', 'down', 'down', 'flip', undefined, { active: L.v < -0.03, more: L.type === 'fold' }));
    } else if (work) { out.step = step(3, 'fold'); for (const k of ['fold', 'curl', 'dome', 'twist']) A.push(act(k, k, k, 'tool', k)); A.push(act('to-mat', 'to-mat', 'tomat', 'mount', undefined, { primary: true }), act('sand', 'sand', 'sand', 'tool', 'sand', { more: true }), act('discard', 'delete', 'discard', 'discard', undefined, { more: true, danger: true })); }
    else if (cutting) { out.step = step(2, 'cut'); if (cutSpec) A.push(act('cancel', 'cancel', 'cancel', 'cancel')); }
    else if (trace) { out.step = step(2, 'cut'); A.push(act('smaller', 'smaller', 'smaller', 'smaller'), act('larger', 'larger', 'larger', 'larger'), act('rotate', 'rotate', 'rotate', 'rotate', STEP), act('cancel', 'cancel', 'cancel', 'cancel'), act('cut', 'cut', 'cut', 'cut', undefined, { primary: true }), act('shapes', 'shapes', 'shapes', 'panel', 'shapes', { more: true }), act('sheet', 'sheet', 'sheet', 'panel', 'cans', { more: true })); }
    else { out.step = step(2, 'shape'); A.push(act('shapes', 'shapes', 'shapes', 'panel', 'shapes', { primary: true, disabled: !blank }), act('freehand', 'freehand', 'freehand', 'freehand', undefined, { active: !!blank, disabled: !blank }), act('sheet', 'sheet', 'sheet', 'panel', 'cans')); }
    return out;
  }

  // tocar na ferramenta da bancada continua valendo como atalho; devolve true se ela fez algo
  function toolTap(k) { if (k === 'snips') { if (!trace) return false; cutTrace(); return true; } if (!work) return false; if (k === 'hammer') freeOp('dome'); else if (k === 'wool') polish(); else if (k === 'pliers') freeOp('fold'); else return false; return true; }
  let built = false;
  return {
    useSheet, command, context, hintHere, toolTap, key, reopen, persist, undo, redo, useStock: (k) => useSheet(canId || 'ruby-cola', k), jar: (id) => ctx.panels.open('parts', JAR_TAB[id]), canShow: () => !pieces.length, cardTap: () => { ctx.panels.open('cans'); rig.goto('left'); ctx.hint('craft.cr.start'); }, deselect() { if (sel < 0 || !pieces.length) return; sel = -1; sub = null; unGizmo(); hintHere(); },
    get pieces() { return pieces; }, get active() { return on; }, get work() { return work; }, get trace() { return trace; }, label,
    start() {
      on = true; if (!built) { built = true; ws.table.add(root); app.scene.add(label); } hist = []; future = []; sel = -1; sub = null; curId = save.get('craft.creatorId', null); const old = save.get('craft.creator', []), b = save.get('craft.bench', null), s = ctx.sheets();
      pieces = copy(old).map(build); if (pieces.length) { sel = pieces.length - 1; placeStage(); } restoreBench(copy(b || {})); ctx.panels.warm();
      const to = work || trace ? 'right' : pieces.length ? 'center' : s.length ? 'right' : 'left'; if (to === 'right' && !work && !trace) useSheet(s.at(-1).canId); rig.goto(to); hintHere();
    },
    stop() { if (!on) return; persist(); on = false; peek++; clearBench(); if (ctx.stages.center) ctx.setStage('center', null); pieces.forEach(drop); pieces = []; sel = -1; held = null; unGizmo(); label.visible = false; },
    update() { if (label.visible) label.userData.update(); if (on && !blank && !work && !cutting && !fly && !ctx.stages.right && rig.station === 'right') { const l = ctx.sheets(); if (l.length) { useSheet(l.at(-1).canId); } } },
  };
}
