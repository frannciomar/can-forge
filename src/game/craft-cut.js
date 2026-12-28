// Corte guiado (direita) e lixa. O traço fica sempre perfeito; o que varia é a nota do jogador.
import * as THREE from 'three';
import { createSheetPart } from '../sheet/sheet.js';
import { resample, pathLength, BAD, CUE, GOOD } from '../scene/cues.js';
import { V, FLAT, bounds, clamp, lerp, isPortrait, UP } from './craft-kit.js';

export const LAY = 0.12; // folga da chapa sobre o tapete
// deita a chapa no tapete de corte; devolve o holder (centro do contorno na origem do holder)
// blank = folha inteira já deitada: a peça nasce exatamente onde foi marcada nela, sem girar nem centralizar
export function layFlat(ctx, part, canId, blank = null) {
  const { app, ws } = ctx, sheet = createSheetPart(part, { canId, quality: app.settings.quality, blank: blank && [-blank.W / 2, -blank.H / 2, blank.W / 2, blank.H / 2] }), b = bounds(part.outline), holder = new THREE.Group();
  const turn = blank ? false : isPortrait() ? b.w > b.h * 1.15 : b.h > b.w * 1.3;
  sheet.position.set(-b.cx, -b.cy, 0); const flat = new THREE.Group(); flat.quaternion.copy(FLAT); flat.add(sheet); if (turn) flat.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), Math.PI / 2));
  holder.add(flat); holder.quaternion.copy(ws.quat('right')); holder.position.copy(ws.toWorld('right', [ws.CUTMAT[0], ws.CUTMAT[1] + LAY, ws.CUTMAT[2]])); if (blank) { blank.holder.updateMatrixWorld(true); blank.sheet.localToWorld(holder.position.set(b.cx, b.cy, 0)); } app.scene.add(holder); holder.updateMatrixWorld(true);
  return { holder, flat, sheet, api: sheet.userData.api, b, turn, w: turn ? b.h : b.w, h: turn ? b.w : b.h };
}
export function dropSheet(ctx, s) { ctx.app.scene.remove(s.holder); s.api.dispose?.(); }

// o retalho sobe por cima da peça e vai para o balde (por baixo está a bancada)
export function tossWaste(ctx, S, done) {
  const { app, ws } = ctx; S.api.setCut(0.9); const w = S.api.waste, P = new THREE.Group(), p0 = S.holder.position.clone(), bin = ws.binRight.getWorldPosition(new V()).add(new V(0, 6.6, 0)); P.position.copy(p0); app.scene.add(P); P.updateMatrixWorld(true); P.attach(w);
  return ws.tween(1.2, (k) => { const u = clamp((k - 0.34) / 0.26, 0, 1), a = u * u * (3 - 2 * u), f = clamp((k - 0.52) / 0.48, 0, 1), e = f * f * (3 - 2 * f); P.position.lerpVectors(p0, bin, e); P.position.y += a * 5 * (1 - e) + Math.sin(e * Math.PI) * 5; P.scale.setScalar(lerp(1, 0.16, e)); P.rotation.set(e * 0.6, 0, -e * 1.2); }, () => { P.removeFromParent(); S.api.setCut(1); S.api.setGuides?.(false); done(); }, (k) => k);
}

export function startCut(ctx, part, canId, done, { free = false, blank = null } = {}) {
  const { app, ws } = ctx, { cues, input, tools } = ws, S = layFlat(ctx, part, canId, blank), { api, sheet } = S, at0 = ws.frames.right.worldToLocal(S.holder.position.clone());
  api.setOps((part.ops || []).map(() => 0)); api.setCut(0); api.setGuides?.(true);
  const loops = [...(part.holes || []).map((l) => ({ l, hole: true })), { l: part.outline, hole: false }];
  let li = 0, P = [], len = 0, step = 0, head = 0, dir = 0, qSum = 0, qN = 0, segQ = 0, segN = 0, segAt = 0, snipAt = 0, under = null, dots, kerf, marker, start, demo, down = false, last = null, lost = false, dead = false, busy = false, tool = tools.snips, touched = false;
  const kerfs = [], assist = () => app.meta?.assist?.cutTolerance || 1;
  const world = (p) => sheet.localToWorld(api.flatToLocal(p[0], p[1]));
  const stage = { station: 'right', kind: 'cut', canId, sheetCan: ['can', 'inner'].includes(part.stock || 'can'), get untouched() { return !touched; }, view: { t: [at0.x, 0.3, at0.z], el: 64, az: 0, w: Math.max(S.w + 3.2, blank ? 12 : 9), h: Math.max(S.h + 5, 13), min: 20 }, dispose() { dead = true; clear(); kerfs.forEach((k) => cues.remove(k)); tools.snips.rest(); tools.knife.rest(); ctx.loop('snip', false); if (!stage.kept) dropSheet(ctx, S); } };
  const clear = () => { [dots, marker, start, demo, under].forEach((m) => cues.remove(m)); dots = marker = start = demo = under = null; };
  function build(from = 0, pts = null) { // caminho fechado começando em `from`
    const src = pts || P; const n = src.length - 1, q = []; for (let i = 0; i <= n; i++) q.push(src[(from + i) % n]); P = q;
  }
  function begin() {
    const { l, hole } = loops[li], w = [...l, l[0]].map(world); len = pathLength(w).total; step = clamp(len / 160, 0.06, 0.2); P = resample(w, step); step = len / (P.length - 1);
    // começo: ponto mais perto do jogador (embaixo), à direita
    let best = 0, bs = -Infinity; P.forEach((p, i) => { const q = input.project(p), s = q.y + q.x * 0.35; if (s > bs) { bs = s; best = i; } }); build(best);
    head = 0; dir = 0; segAt = snipAt = 0; tool = hole || part.tool === 'knife' ? tools.knife : tools.snips; ctx.tool(tool === tools.knife ? 'knife' : 'snips');
    ctx.hint(hole ? 'craft.hole' : 'craft.cut', { part: ctx.name(part) }); show();
  }
  function show() {
    clear(); under = cues.ribbon(P, UP, 0.24, '#1a0f07'); under.renderOrder = 18; under.userData.alpha = 0.5; under.userData.progress = 1.1; // sombra do traço: aparece em qualquer cor de rótulo
    dots = cues.dots(P, { size: clamp(input.pxPerCm(P[0]) * 0.16, 6, 10) * Math.min(devicePixelRatio || 1, app.renderer?.getPixelRatio?.() || 1), step: Math.max(step, len / 110) });
    marker = cues.marker('dot', CUE, 46); demo = cues.demo(P, { loop: true, period: clamp(len / 7, 2.2, 7) }); demo.userData.wait = 3; place(true);
  }
  const tan = new V(), qa = new THREE.Quaternion(), mx = new THREE.Matrix4();
  function place(jump) {
    const p = P[head], a = P[Math.max(0, head - 3)], b = P[Math.min(P.length - 1, head + 3)]; tan.subVectors(b, a); if (dir < 0) tan.negate(); if (tan.lengthSq() < 1e-6) tan.set(0, 0, -1); tan.y = 0; tan.normalize();
    marker?.position.copy(p);
    if (tool === tools.knife) { qa.copy(ws.quat('right', [0.15, 0, -0.5])); } else { mx.lookAt(new V(), tan, UP); qa.setFromRotationMatrix(mx).multiply(new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), -0.42)); }
    const sc = tool === tools.snips ? 0.7 : 0.75; tool.obj.scale.setScalar(sc); tool.touch(p, qa); tool.speed = down ? 34 : 10;
  }
  const feel = (d) => clamp(1.04 - Math.max(0, d - 7 * assist()) / (38 * assist()), 0, 1);
  function flush(force) { const pct = head / (P.length - 1), n = clamp(Math.round(len / 2.2), 3, 14); if (!segN || (!force && pct - segAt < 1 / n)) return; const q = segQ / segN; segAt = pct; segQ = segN = 0; app.events.emit('cut:segment', { quality: q }); kerf.userData.color = q > 0.8 ? '#fff6d8' : '#cfd4d8'; if (q > 0.8) app.gfx?.particles?.glint?.(P[head]); }
  function advance(x, y) {
    if (busy) return; const ppc = input.pxPerCm(P[head]), ahead = clamp(Math.ceil(52 / (ppc * step)), 5, 60), n = P.length - 1;
    if (!dir) { // decide o sentido pelo movimento
      const f = (k) => { const q = input.project(P[(k + n) % n]); return Math.hypot(q.x - x, q.y - y); }, k = Math.max(2, Math.round(16 / (ppc * step))), here = f(0); if (Math.min(f(k), f(-k)) >= here - 2) return;
      dir = f(k) <= f(-k) ? 1 : -1; if (dir < 0) { P.reverse(); dir = 1; } cues.remove(dots); dots = cues.dots(P, { size: 7, step: Math.max(step, len / 110) }); kerf = cues.ribbon(P, UP, 0.11, '#fff6d8'); kerfs.push(kerf); cues.remove(demo); demo = null; touched = true;
    }
    let bi = head, bd = Infinity; const end = Math.min(n, head + ahead);
    for (let i = head; i <= end; i++) { const q = input.project(P[i]), d = Math.hypot(q.x - x, q.y - y) + (i - head) * 0.02; if (d < bd) { bd = d; bi = i; } }
    const tol = 64 * assist();
    if (bd > tol) { if (!lost) { lost = true; marker.material.color.set(BAD); ctx.loop('snip', false); segQ += 0.2; segN++; } return; }
    if (lost) { lost = false; marker.material.color.set(CUE); ctx.loop('snip', true); }
    if (bi > head) {
      const q = feel(bd), k = bi - head; head = bi; qSum += q * k; qN += k; segQ += q * k; segN += k; dots.userData.progress = kerf.userData.progress = head / n; marker.material.color.set(q > 0.8 ? GOOD : CUE);
      const cm = head * step; if (cm - snipAt > 0.95) { snipAt = cm; ctx.play('snip', { volume: 0.55, pitch: 0.94 + Math.random() * 0.12 }); input.vibrate(4); app.gfx?.particles?.shavings?.(P[head], ctx.canColor(canId)); }
      tool.obj.userData.open?.(0.5 + 0.5 * Math.cos(cm * 6.6)); place(); flush();
      if ((n - head) * step * ppc < 16 || head >= n) endLoop();
    }
  }
  function endLoop() {
    head = P.length - 1; dots.userData.progress = kerf.userData.progress = 1; flush(true); ctx.loop('snip', false); ctx.play('click'); input.vibrate(14); app.gfx?.particles?.glint?.(P[0]); busy = true; down = false; clear();
    if (++li < loops.length) { ws.tween(0.22, () => {}, () => { if (!dead) { busy = false; begin(); } }); return; }
    tool.rest(); const acc = qN ? clamp(qSum / qN, 0, 1) : 0.8; stage.mode = null;
    tossWaste(ctx, S, () => { if (dead) return; kerfs.forEach((k) => cues.remove(k)); kerfs.length = 0; if (!free) app.events.emit('cut:done', { accuracy: acc, partId: part.id }); ctx.scraps.add(canId, part.stock, S.holder.position.clone().add(new V(0, 0.5, 0))); stage.kept = true; done(acc, S); });
  }
  stage.mode = {
    down(p) {
      if (busy || !marker) return false;
      // antes de começar vale qualquer ponto do contorno; depois, perto da tesoura
      if (!dir) { let bi = 0, bd = Infinity; P.forEach((w, i) => { const d = input.dist(p, w); if (d < bd) { bd = d; bi = i; } }); if (bd > 70) return inSheet(p); if (bi && bi < P.length - 1) { build(bi); cues.remove(dots); dots = cues.dots(P, { size: 7, step: Math.max(step, len / 110) }); } }
      else if (input.dist(p, P[head]) > 100) { ctx.hint('craft.back'); marker.userData.base = 1.7; ws.tween(0.5, (k) => { if (marker) marker.userData.base = 1.7 - 0.7 * k; }); return inSheet(p); }
      down = true; lost = false; last = { x: p.x, y: p.y }; place(); ctx.loop('snip', true); return true;
    },
    move(p) { if (!last) last = { x: p.x, y: p.y }; const d = Math.hypot(p.x - last.x, p.y - last.y), n = Math.ceil(d / 7); if (!down && dir && input.dist(p, P[head]) > 60) { last = { x: p.x, y: p.y }; return; } for (let i = 1; i <= n && !busy; i++) advance(lerp(last.x, p.x, i / n), lerp(last.y, p.y, i / n)); last = { x: p.x, y: p.y }; },
    up() { down = false; last = null; ctx.loop('snip', false); if (marker) marker.material.color.set(CUE); }, cancel() { this.up(); },
  };
  const inSheet = (p) => { const h = input.hit(p, UP, S.holder.position); if (!h) return false; const l = S.holder.worldToLocal(h); return Math.abs(l.x) < S.w / 2 + 1 && Math.abs(l.z) < S.h / 2 + 1; };
  const y0 = S.holder.position.y, fall = blank ? 0 : 9; S.holder.position.y = y0 + fall; busy = true; ws.tween(blank ? 0.05 : 0.5, (k) => { S.holder.position.y = y0 + fall * (1 - k); S.holder.updateMatrixWorld(true); }, () => { ctx.play('clink', { volume: 0.4 }); ctx.whenReady('right', () => { if (!dead) { busy = false; begin(); } }); });
  return stage;
}

export function startSand(ctx, part, canId, S, done) {
  const { app, ws } = ctx, { cues, input, tools } = ws, world = (p) => S.sheet.localToWorld(S.api.flatToLocal(p[0], p[1]));
  const W = resample([...part.outline, part.outline[0]].map(world), 0.35), burr = new Float32Array(W.length * 6), c = S.holder.position; let t = 0, ended = false;
  W.forEach((p, i) => { const o = new V().subVectors(p, c).setY(0).normalize(); const r = 0.1 + ((i * 7) % 5) * 0.045; burr.set([p.x, p.y, p.z, p.x + o.x * r + ((i % 3) - 1) * 0.06, p.y + r * 0.9, p.z + o.z * r], i * 6); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(burr, 3)); const spikes = cues.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#f4f7fa', transparent: true })));
  const glow = cues.ribbon(W, UP, 0.16, '#fff0c0'), halo = cues.halo(tools.wool.obj, { off: [0, 1, 0] }), next = cues.marker('arrow', GOOD, 48);
  next.position.copy(ws.toWorld('right', [Math.min(11, S.w / 2 + 2.4), 0.6, ws.CUTMAT[2] + S.h / 2 + 1.4])); glow.userData.alpha = 0.8;
  const demo = cues.demo(resample(W, pathLength(W).total / 12), { loop: true, period: 4 });
  ctx.hint('craft.sand'); ctx.tool('sand');
  const end = (ok) => { if (ended) return; ended = true; ctx.loop('sand', false); stage.dispose(); if (ok) { app.events.emit('sand:done'); ctx.play('ding', { volume: 0.6 }); app.gfx?.particles?.glint?.(c); input.vibrate(12); } done(ok); };
  const need = clamp(pathLength(W).total * 0.75, 9, 34);
  const stage = { station: 'right', kind: 'sand', canId, view: { t: [0, 0.3, ws.CUTMAT[2]], el: 58, az: 0, w: Math.max(S.w + 7, 13), h: Math.max(S.h + 8, 15), min: 22 }, dispose() { [spikes, glow, halo, next, demo].forEach((m) => cues.remove(m)); tools.wool.rest(); ctx.loop('sand', false); if (!ended) dropSheet(ctx, S); }, skip: () => end(false), mode: null };
  let last = null;
  stage.mode = {
    down(p) { if (input.dist(p, next.position) < 44) return { up: () => { ctx.play('click'); end(false); } }; const h = input.hit(p, UP, c); if (!h || (h.distanceTo(c) > Math.max(S.w, S.h) / 2 + 4 && input.dist(p, tools.wool.obj.position) > 60)) return false; last = h; ctx.loop('sand', true); return true; },
    move(p) { const h = !ended && input.hit(p, UP, c); if (!h) return; const q = h.clone(); tools.wool.speed = 26; tools.wool.touch(q, ws.quat('right', [0, h.x * 0.5, 0]), 0.03); if (h.distanceTo(c) < Math.max(S.w, S.h) / 2 + 2.5) { t = clamp(t + Math.min(2, h.distanceTo(last)) / need, 0, 1); if (Math.random() < 0.3) app.gfx?.particles?.dust?.(q); spikes.material.opacity = 1 - t; glow.userData.progress = t; } last = h; if (t >= 1) end(true); },
    up() { ctx.loop('sand', false); }, cancel() { ctx.loop('sand', false); },
  };
  return stage;
}
