// Montagem no tapete (centro): arrastar até o fantasma, cola, verniz, petelecos nas partes móveis, molde em linhas.
import * as THREE from 'three';
import { buildModel, placePart, animateModel, buildPart } from '../sheet/assemble.js';
import { ghostMaterial, CUE, GOOD } from '../scene/cues.js';
import { V, clamp, lerp, UP, disposeTree } from './craft-kit.js';

export function createBoard(ctx, model, canByPart = {}, only = null) {
  const { app, ws } = ctx, root = buildModel({ ...model, parts: model.parts.filter((p) => !only || only.has(p.id)) }, { defaultCan: Object.values(canByPart)[0], canByPart, quality: app.settings.quality });
  ws.table.add(root); let speed = 0;
  const b = { root, model, get speed() { return speed; }, kick(v) { speed = clamp(speed + v, -9, 9); },
    still() { speed = 0; for (const g of Object.values(root.userData.groups || {})) { g.quaternion.identity(); if (g.userData.motion) g.userData.motion.angle = 0; } },
    attach(obj, part) { placePart(obj, part); const g = part.group && root.userData.groups?.[part.group]; if (g) { obj.position.sub(new V(...(model.groups[part.group].pivot || [0, 0, 0]))); g.add(obj); } else root.add(obj); if (root.userData.parts) root.userData.parts[part.id] = obj; return obj; },
    movingAt(p) { const h = ws.input.raycast(p, root).find((x) => x.object.visible); if (!h) return null; let o = h.object; while (o && o !== root) { if (o.userData.motion) return o; o = o.parent; } return false; },
    view(extra = 0) { const s = model.size || [20, 14, 20], w = Math.max(s[0], s[2]); return { t: [0, Math.max(3, s[1] * 0.42), 5 + extra], el: 30, az: 0, w: Math.max(23, w * 1.18 + 3), h: Math.max(32, s[1] + w * 0.6 + 12), min: 40 }; },
    update(dt) { if (Math.abs(speed) > 0.01) { animateModel(root, dt, speed); speed *= Math.exp(-dt * 0.75); } },
    dispose() { root.parent?.remove(root); disposeTree(root); } };
  return b;
}
// peteleco: qualquer arrasto sobre uma parte móvel dá impulso
export function flickMode(ctx, board) {
  return { down(p) { const m = board.movingAt(p); if (!m) return false; let n = 0; return { move(q) { const k = Math.abs(q.dx) > Math.abs(q.dy) ? q.dx : -q.dy; board.kick(k * 0.022); if (++n % 6 === 0) ctx.play('spin', { volume: 0.35 }); }, up(q) { if (q.path < 12) board.kick(1.8); ctx.play('spin', { volume: 0.5 }); ctx.ws.input.vibrate(8); }, cancel() {} }; } };
}

// orientação e centro do modelo valem para o fantasma e para a peça na mão
export function startMount(ctx, board, part, item, done) {
  const { app, ws } = ctx, { cues, input, tools } = ws, { root } = board; board.still();
  const obj = item?.obj || buildPart(part, { canId: item?.canId, quality: app.settings.quality }); obj.removeFromParent?.();
  const hold = new THREE.Group(), box = new THREE.Box3(), size = new V(), c = new V(), ghostM = ghostMaterial();
  placePart(obj, part); hold.add(obj); hold.updateMatrixWorld(true); box.setFromObject(obj, true); box.getSize(size); box.getCenter(c); obj.position.sub(c); app.scene.add(hold);
  const ghost = new THREE.Group(); obj.updateMatrixWorld(true);
  obj.traverse((o) => { if (o.isMesh && o.visible && !/back|edge/.test(o.name) && !hidden(o, obj)) { const m = new THREE.Mesh(o.geometry, ghostM); m.applyMatrix4(o.matrixWorld); m.raycast = () => {}; m.renderOrder = 8; ghost.add(m); } });
  ghost.position.copy(c); root.add(ghost);
  const big = Math.max(size.x, size.y, size.z), small = clamp(11 / big, 0.35, 1), spawn = () => ws.toWorld('center', [0, 5 + Math.min(3, size.y * 0.2), 17.5]);
  const gc = () => ghost.getWorldPosition(new V()), q = new THREE.Quaternion(); root.updateMatrixWorld(true);
  // gira o tapete para o encaixe ficar de frente
  { const r = Math.hypot(c.x, c.z); if (r > 1.6) { let d = -Math.atan2(c.x, c.z) - ws.table.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); const lim = clamp(d, -Math.PI, Math.PI), soft = Math.sign(lim) * Math.max(0, Math.abs(lim) - 0.7), y0 = ws.table.rotation.y; if (Math.abs(soft) > 0.02) ws.tween(0.9, (k) => { ws.table.rotation.y = y0 + soft * k; }); } }
  const ring = cues.marker('ring', '#7fe7ff', clamp(input.pxPerCm(gc()) * big * 0.7, 54, 120)), demo = cues.demo([spawn(), gc()]); let held = false, magnet = false, ended = false, dead = false, flying = true, target = spawn(), scale = small;
  const start = item?.from?.clone() || ws.toWorld('center', [22, 12, 4]); hold.position.copy(start); hold.scale.setScalar(small);
  const stage = { station: 'center', kind: 'mount', view: board.view(3), mode: null, dispose() { dead = true; clear(); if (!ended) app.scene.remove(hold); tools.glue.rest(); } };
  const clear = () => { cues.remove(ring); cues.remove(demo); ghost.removeFromParent(); ghostM.dispose(); };
  function commit() {
    if (ended) return; ended = true; stage.mode = null; const p0 = hold.position.clone(), s0 = hold.scale.x; clear();
    ws.tween(0.2, (k) => { hold.position.lerpVectors(p0, root.localToWorld(c.clone()), k); hold.scale.setScalar(lerp(s0, 1, k)); root.getWorldQuaternion(hold.quaternion); }, () => {
      app.scene.remove(hold); board.attach(obj, part); ctx.play('clink'); input.vibrate(18); const at = root.localToWorld(c.clone()); app.gfx?.particles?.glint?.(at); const tip = at.clone(); tip.y += Math.min(1.2, size.y / 2) + 0.2;
      tools.glue.speed = 11; tools.glue.to(tip, ws.quat('center', [0.5, 0, -0.35])); ws.tween(0.55, () => {}, () => { ctx.play('glue'); ws.tween(0.4, () => {}, () => tools.glue.rest()); }); done(at);
    });
  }
  const over = () => { const a = input.project(hold.position), b = input.project(gc()); return Math.hypot(a.x - b.x, a.y - b.y); };
  stage.mode = {
    down(p) {
      if (ended) return false; const near = input.dist(p, hold.position) < Math.max(56, input.pxPerCm(hold.position) * big * small * 0.55), onGhost = input.dist(p, gc()) < 44; if (!near && !onGhost) return false; held = near; flying = false;
      return { move: (e) => { if (!held) { if (e.path > 26 && onGhost) held = true; else return; } const lift = e.type === 'mouse' ? 0 : 54, h = input.hitFacing(e, gc(), lift); if (h) { target = h; if (target.y < 1.6) target.y = 1.6; } scale = 1; },
        up: (e) => { const tapped = e.path < 12; held = false; if (magnet || (tapped && (onGhost || e.t - e.t0 < 350))) { target = gc(); return fly(); } if (over() < 110) return fly(); target = spawn(); scale = small; ctx.play('tap', { volume: 0.3 }); }, cancel: () => { held = false; target = spawn(); scale = small; } };
    },
  };
  function fly() { const a = hold.position.clone(), s0 = hold.scale.x; magnet = false; flying = true; held = false; stage.mode = null; ws.tween(0.42, (k) => { hold.position.lerpVectors(a, gc(), k); hold.position.y += Math.sin(k * Math.PI) * 2.2; hold.scale.setScalar(lerp(s0, 1, k)); }, () => !dead && commit()); }
  stage.update = (dt) => {
    ghostM.uniforms.uT.value += dt; if (ended) return; ring.position.copy(gc()); root.getWorldQuaternion(q); hold.quaternion.slerp(q, 1 - Math.exp(-dt * 12)); if (!stage.mode) return;
    let to = target; if (held) { const d = over(), m = d < (magnet ? 74 : 52); const ref = input.project(target), g = input.project(gc()); const dd = Math.hypot(ref.x - g.x, ref.y - g.y), snap = dd < (magnet ? 78 : 54); if (snap !== magnet) { magnet = snap; if (magnet) { input.vibrate(12); ctx.play('click'); } ring.material.color.set(magnet ? GOOD : '#7fe7ff'); ghostM.uniforms.uC.value.set(magnet ? GOOD : '#7fe7ff'); } void m; if (magnet) to = gc(); }
    else if (flying) to = spawn();
    const k = 1 - Math.exp(-dt * (held ? 24 : 7)); hold.position.lerp(to, k); hold.scale.setScalar(lerp(hold.scale.x, held ? 1 : scale, k)); if (!held) hold.position.y += Math.sin(performance.now() / 420) * 0.006;
  };
  ctx.hint('craft.place', { part: ctx.name(part) }); ctx.tool('glue');
  return stage;
}
const hidden = (o, top) => { for (let a = o; a && a !== top; a = a.parent) if (!a.visible) return true; return false; };

export function startVarnish(ctx, board, done) {
  const { app, ws } = ctx, { cues, input, tools } = ws, s = board.model.size || [18, 12, 18], halo = cues.halo(tools.spray.obj, { off: [0, -4, 0], px: 130 }); let t = 0, ended = false;
  const y = Math.max(3, s[1] * 0.5), c = () => ws.toWorld('center', [0, y + 1.1, 5]), w = Math.max(s[0], s[2]) * 0.55, demo = cues.demo([ws.toWorld('center', [-w, y, 9]), ws.toWorld('center', [w, y, 9]), ws.toWorld('center', [-w, y + 3, 9])], { period: 2.6 }); demo.userData.wait = 0.8;
  ctx.hint('craft.varnish'); ctx.tool('varnish');
  const wet = cues.marker('ring', CUE, 150, false); wet.position.copy(c()); wet.visible = false;
  const stage = { station: 'center', kind: 'varnish', view: board.view(), dispose() { cues.remove(halo); cues.remove(demo); cues.remove(wet); tools.spray.rest(); ctx.loop('sand', false); },
    mode: { down(p) { const q = input.project(c()), r = Math.max(130, input.pxPerCm(c()) * w * 1.3); if (Math.hypot(p.x - q.x, p.y - q.y) > r && input.dist(p, tools.spray.obj.position) > 70) return false; ctx.loop('sand', true); cues.remove(halo); aim(p); return { move(e) { if (ended) return; aim(e); t = clamp(t + Math.hypot(e.dx, e.dy) / 1150, 0, 1); ws.table.rotation.y += Math.abs(e.dx) * 0.0022; if (t >= 1) { ended = true; ctx.loop('sand', false); ctx.play('ding'); input.vibrate(18); app.gfx?.particles?.glint?.(c()); stage.dispose(); done(); } }, up() { ctx.loop('sand', false); tools.spray.rest(); }, cancel() { ctx.loop('sand', false); tools.spray.rest(); } }; } } };
  function aim(p) { const h = input.hitFacing(p, c(), 20); if (!h) return; const n = app.camera.getWorldDirection(new V()), at = h.clone().addScaledVector(n, -9); at.y = Math.max(at.y, 8); tools.spray.speed = 22; const m = new THREE.Matrix4().lookAt(at, h, UP); tools.spray.to(at, new THREE.Quaternion().setFromRotationMatrix(m)); if (Math.random() < 0.6) app.gfx?.particles?.dust?.(h); if (Math.random() < 0.12) app.gfx?.particles?.glint?.(h.clone().add(new V((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3, 0))); }
  return stage;
}

// desenho técnico: linhas brancas sobre azul, com faces ocultas
export function blueprintImage(app, model, size = 640) {
  const r = app.renderer, scene = new THREE.Scene(), g = buildModel(model, { quality: 'low' }), W = size, H = Math.round(size * 0.82), rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), geos = [];
  const fill = new THREE.MeshBasicMaterial({ color: '#1d4f82', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2, toneMapped: false }), line = new THREE.LineBasicMaterial({ color: '#dcecff', toneMapped: false }), add = [];
  g.updateMatrixWorld(true); g.traverse((o) => { if (!o.isMesh) return; if (o.name === 'back' || o.name === 'edge' || hidden(o, g)) { o.visible = false; return; } const e = new THREE.EdgesGeometry(o.geometry, 24); geos.push(e); add.push([o, new THREE.LineSegments(e, line)]); o.material = fill; o.castShadow = false; }); add.forEach(([o, l]) => o.add(l));
  scene.background = new THREE.Color('#1d4f82'); scene.add(g); const b = new THREE.Box3().setFromObject(g, true), c = b.getCenter(new V()), rad = b.getSize(new V()).length() / 2 || 5, cam = new THREE.PerspectiveCamera(24, W / H, 0.5, 400); cam.position.set(0.72, 0.5, 0.92).normalize().multiplyScalar(rad / Math.sin(12 * Math.PI / 180) * 1.02).add(c); cam.lookAt(c);
  const old = r.getRenderTarget(), sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.clear(); r.render(scene, cam); const px = new Uint8Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, px); r.setRenderTarget(old); r.shadowMap.autoUpdate = sh;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), im = x.createImageData(W, H), lin = (v) => { v /= 255; return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); }, lut = Uint8ClampedArray.from({ length: 256 }, (_, i) => lin(i));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const s = ((H - 1 - j) * W + i) * 4, d = (j * W + i) * 4; for (let k = 0; k < 3; k++) im.data[d + k] = lut[px[s + k]]; im.data[d + 3] = 255; }
  x.putImageData(im, 0, 0); rt.dispose(); fill.dispose(); line.dispose(); geos.forEach((e) => e.dispose()); disposeTree(g); return cv;
}
