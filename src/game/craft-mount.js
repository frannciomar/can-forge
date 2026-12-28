// Montagem no tapete (centro): arrastar até o fantasma, cola, verniz, petelecos nas partes móveis, molde em linhas.
import * as THREE from 'three';
import { buildModel, placePart, animateModel, buildPart } from '../sheet/assemble.js';
import { ghostMaterial, CUE, GOOD } from '../scene/cues.js';
import { V, clamp, lerp, UP, disposeTree } from './craft-kit.js';

export function createBoard(ctx, model, canByPart = {}, only = null) {
  const { app, ws } = ctx, root = buildModel({ ...model, parts: model.parts.filter((p) => !only || only.has(p.id)) }, { defaultCan: Object.values(canByPart)[0], canByPart, quality: app.settings.quality });
  ws.table.add(root); let speed = 0; const tall = () => { const b = new THREE.Box3().setFromObject(root, true); ws.headroom = b.isEmpty() ? 0 : b.max.y; }; tall();
  const b = { root, model, get speed() { return speed; }, kick(v) { speed = clamp(speed + v, -9, 9); },
    still() { speed = 0; for (const g of Object.values(root.userData.groups || {})) { g.quaternion.identity(); if (g.userData.motion) g.userData.motion.angle = 0; } },
    attach(obj, part) { placePart(obj, part); const g = part.group && root.userData.groups?.[part.group]; if (g) { obj.position.sub(new V(...(model.groups[part.group].pivot || [0, 0, 0]))); g.add(obj); } else root.add(obj); if (root.userData.parts) root.userData.parts[part.id] = obj; tall(); return obj; },
    movingAt(p) { const h = ws.input.raycast(p, root).find((x) => x.object.visible); if (!h) return null; let o = h.object; while (o && o !== root) { if (o.userData.motion) return o; o = o.parent; } return false; },
    view(extra = 0) { const s = model.size || [20, 14, 20], w = Math.max(s[0], s[2]); return { t: [0, Math.max(3, s[1] * 0.42), 5 + extra], el: 30, az: 0, w: Math.max(23, w * 1.18 + 3), h: Math.max(32, s[1] + w * 0.6 + 12), min: 40 }; },
    update(dt) { if (Math.abs(speed) > 0.01) { animateModel(root, dt, speed); speed *= Math.exp(-dt * 0.75); } },
    dispose() { root.parent?.remove(root); ws.headroom = 0; disposeTree(root); } };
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
  obj.traverse((o) => { if (o.isMesh && o.visible && !/back|edge/.test(o.name) && !hidden(o, obj)) { const m = new THREE.Mesh(o.geometry, ghostM); m.applyMatrix4(o.matrixWorld); m.raycast = () => {}; m.renderOrder = 8; m.name = 'fantasma'; ghost.add(m); } });
  ghost.position.copy(c); root.add(ghost);
  const big = Math.max(size.x, size.y, size.z), small = clamp(11 / big, 0.35, 1), TOP = ws.tablePoint.y, half = (s) => size.y * s / 2 + 0.25, spawn = () => ws.toWorld('center', [0, Math.max(5 + Math.min(3, size.y * 0.2), TOP + half(small)), waitZ]); let waitZ = 17.5;
  // afastamento da peça, numa direção, para ficar inteira fora da caixa do que já está montado
  const BM = new THREE.Box3(), away = (d) => { const g = gc(), ext = (s, e = d) => (Math.abs(e.x) * s.x + Math.abs(e.y) * s.y + Math.abs(e.z) * s.z) / 2, dl = d.clone().applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()).invert()); return Math.max(0, d.dot(BM.getCenter(new V())) + ext(BM.getSize(new V())) + ext(size, dl) + 0.3 - d.dot(g)); };
  const measure = () => { BM.makeEmpty(); for (const o of Object.values(root.userData.parts || {})) BM.expandByObject(o); };
  const front = () => { measure(); const d = app.camera.getWorldDirection(new V()).negate(); return BM.isEmpty() ? new V() : d.multiplyScalar(Math.min(away(d), app.camera.position.distanceTo(gc()) * 0.42)); };
  // por onde a peça entra no encaixe: o lado mais curto entre cima, frente e o rumo do centro para fora
  const entry = () => { measure(); if (BM.isEmpty()) return new V(); const o = gc().sub(BM.getCenter(new V())).setY(0), c0 = app.camera.getWorldDirection(new V()).negate(); if (o.lengthSq() < 1) o.set(0, 0, 1); o.normalize(); let best = null, bs = Infinity; for (const [d, w] of [[UP.clone(), 1], [c0, 1.1], [o, o.dot(c0) < -0.2 ? 1.6 : 1.05]]) { const s = away(d); if (s * w < bs) { bs = s * w; best = d.multiplyScalar(s); } } return best; };
  const gc = () => ghost.getWorldPosition(new V()), q = new THREE.Quaternion(); root.updateMatrixWorld(true);
  // gira o tapete para o encaixe ficar de frente
  const y0 = ws.table.rotation.y; let yaw = y0;
  { const r = Math.hypot(c.x, c.z); if (r > 1.6) { let d = -Math.atan2(c.x, c.z) - ws.table.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); const lim = clamp(d, -Math.PI, Math.PI), soft = Math.sign(lim) * Math.max(0, Math.abs(lim) - 0.7); if (Math.abs(soft) > 0.02) yaw = y0 + soft, ws.tween(0.9, (k) => { ws.table.rotation.y = y0 + soft * k; }); } }
  // a peça espera à frente do modelo, já contando com esse giro
  { ghost.removeFromParent(); ws.table.rotation.y = yaw; const B = new THREE.Box3().setFromObject(root, true); ws.table.rotation.y = y0; ws.table.updateMatrixWorld(true); root.add(ghost); if (!B.isEmpty()) waitZ = clamp(B.max.z + (Math.hypot(size.x, size.z) * small) / 2 + 0.4, 17.5, 25); }
  const ring = cues.marker('ring', '#7fe7ff', clamp(input.pxPerCm(gc()) * big * 0.7, 54, 120)), demo = cues.demo([spawn(), gc()]); let held = false, magnet = false, ended = false, dead = false, flying = true, target = spawn(), scale = small, ahead = new V(), door = null;
  const start = item?.from?.clone() || ws.toWorld('center', [22, 12, 4]); start.y = Math.max(start.y, 0.3 + half(small)); hold.position.copy(start); let still = 0.35; // dá tempo de a ferramenta sair de cima da peça
  hold.scale.setScalar(small);
  const stage = { station: 'center', kind: 'mount', view: board.view(3), mode: null, dispose() { dead = true; clear(); if (!ended) app.scene.remove(hold); tools.glue.rest(); } };
  const clear = () => { cues.remove(ring); cues.remove(demo); ghost.removeFromParent(); ghostM.dispose(); };
  // onde o bico pousa: a superfície mais alta sobre a junta, com espaço para o corpo do frasco (raio 1,2) entre as vizinhas
  function dropPoint(at) {
    const tip = at.clone(), ray = new THREE.Raycaster(), p = new V(); let y = -Infinity; const look = (r, dy) => { for (let i = 0; i < 6; i++) { ray.set(new V(at.x + Math.cos(i * 1.047 + 0.1) * r, ws.headroom + 5, at.z + Math.sin(i * 1.047 + 0.1) * r), new V(0, -1, 0)); const h = ray.intersectObject(root, true).find((q) => q.object.visible); if (h) y = Math.max(y, h.point.y - dy); } }; look(0.12, 0); look(0.7, 0.9); look(1.25, 1.5);
    // e as arestas de tudo que passa dentro do contorno do frasco (parede fina não tem vértice por perto)
    const R = 1.35, W = [new V(), new V(), new V()], edge = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, fx = a.x - at.x, fz = a.z - at.z, A = dx * dx + dz * dz, B = fx * dx + fz * dz, C = fx * fx + fz * fz - R * R; let t0 = 0, t1 = 1; if (A > 1e-9) { const D = B * B - A * C; if (D < 0) return; const s = Math.sqrt(D); t0 = Math.max(0, (-B - s) / A); t1 = Math.min(1, (-B + s) / A); if (t0 > t1) return; } else if (C > 0) return; for (let i = 0; i <= 6; i++) { p.lerpVectors(a, b, t0 + (t1 - t0) * i / 6); const r = Math.hypot(p.x - at.x, p.z - at.z); y = Math.max(y, p.y - (r < 0.4 ? 0 : r < 0.95 ? 0.9 : 1.5)); } };
    root.traverse((o) => { if (!o.isMesh || !o.visible || o.name === 'back') return; const B = new THREE.Box3().setFromObject(o); if (B.min.x > at.x + R || B.max.x < at.x - R || B.min.z > at.z + R || B.max.z < at.z - R) return; const a = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : a.count; for (let i = 0; i < n; i += 3) { for (let k = 0; k < 3; k++) W[k].fromBufferAttribute(a, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld); edge(W[0], W[1]); edge(W[1], W[2]); edge(W[2], W[0]); } });
    tip.y = isFinite(y) ? y : at.y + size.y / 2; return tip;
  }
  function commit() {
    if (ended) return; ended = true; stage.mode = null; const p0 = hold.position.clone(), s0 = hold.scale.x; clear();
    ws.tween(0.2, (k) => { hold.position.lerpVectors(p0, root.localToWorld(c.clone()), k); hold.scale.setScalar(lerp(s0, 1, k)); root.getWorldQuaternion(hold.quaternion); }, () => {
      app.scene.remove(hold); board.attach(obj, part); ctx.play('clink'); input.vibrate(18); const at = root.localToWorld(c.clone()); app.gfx?.particles?.glint?.(at);
      tools.glue.speed = 11; tools.glue.touch(dropPoint(at), ws.quat('center', [0, 0.6, 0]), 0.06); ws.tween(0.55, () => {}, () => { ctx.play('glue'); ws.tween(0.4, () => {}, () => tools.glue.rest()); }); done(at);
    });
  }
  const over = () => { const a = input.project(hold.position), b = input.project(gc()); return Math.hypot(a.x - b.x, a.y - b.y); };
  stage.mode = {
    down(p) {
      if (ended) return false; const near = input.dist(p, hold.position) < Math.max(56, input.pxPerCm(hold.position) * big * small * 0.55), onGhost = input.dist(p, gc()) < 44; if (!near && !onGhost) return false; held = near; flying = false; ahead = front();
      return { move: (e) => { if (!held) { if (e.path > 26 && onGhost) held = true; else return; } const lift = e.type === 'mouse' ? 0 : 54, h = input.hitFacing(e, gc().add(ahead), lift); if (h) { target = h; target.y = Math.max(target.y, TOP + half(1)); } scale = 1; },
        up: (e) => { const tapped = e.path < 12; held = false; if (magnet || (tapped && (onGhost || e.t - e.t0 < 350))) { target = gc(); return fly(); } if (over() < 110) return fly(); target = spawn(); scale = small; ctx.play('tap', { volume: 0.3 }); }, cancel: () => { held = false; target = spawn(); scale = small; } };
    },
  };
  function fly() { const a = hold.position.clone(), s0 = hold.scale.x; magnet = false; flying = true; held = false; stage.mode = null; const f = door && door.d < 1.2 ? new V() : entry(), m = new V(); ws.tween(0.65, (k) => { const g = gc(); m.copy(g).add(f); m.y = Math.max(m.y, TOP + half(1)); const rise = f.y > 1 && m.y > a.y + 1, u = rise ? clamp((k - 0.24) / 0.36, 0, 1) : Math.min(1, k / 0.6), w = clamp((k - 0.6) / 0.4, 0, 1); m.lerp(g, w * w * (3 - 2 * w)); const yy = lerp(a.y, m.y, rise ? Math.min(1, k / 0.26) : u); hold.position.lerpVectors(a, m, u).y = yy; hold.scale.setScalar(lerp(s0, 1, k)); }, () => !dead && commit()); }
  stage.update = (dt) => {
    ghostM.uniforms.uT.value += dt; if (ended) return; ring.position.copy(gc()); root.getWorldQuaternion(q); hold.quaternion.slerp(q, 1 - Math.exp(-dt * 12)); if (!stage.mode || (!held && (still -= dt) > 0)) return;
    let to = target; if (held) { const d = over(), m = d < (magnet ? 74 : 52); const ref = input.project(target), g = input.project(gc()); const dd = Math.hypot(ref.x - g.x, ref.y - g.y), snap = dd < (magnet ? 78 : 54); if (snap !== magnet) { magnet = snap; if (magnet) { input.vibrate(12); ctx.play('click'); } ring.material.color.set(magnet ? GOOD : '#7fe7ff'); ghostM.uniforms.uC.value.set(magnet ? GOOD : '#7fe7ff'); } void m; if (magnet) { door ||= { v: entry(), d: Infinity }; const g = gc(), m = g.clone().add(door.v); if (door.d > 1.2) door.d = hold.position.distanceTo(m); to = door.d <= 1.2 ? g : door.v.y > 1 && hold.position.y < m.y - 1 ? m.set(hold.position.x, m.y + 0.5, hold.position.z) : m; } else door = null; }
    else if (flying) { to = spawn(); const d = Math.hypot(hold.position.x - to.x, hold.position.z - to.z); to.y += Math.min(16, Math.max(0, d - 1) * 0.6); } // chega por cima das ferramentas
    const k = 1 - Math.exp(-dt * (held ? 24 : 7)); hold.position.lerp(to, k); hold.scale.setScalar(lerp(hold.scale.x, held ? 1 : scale, k)); if (!held) hold.position.y += Math.sin(performance.now() / 420) * 0.006;
  };
  ctx.hint('craft.place', { part: ctx.name(part) }); ctx.tool('glue');
  stage.fit = () => { if (ended || !stage.mode) return false; flying = false; target = gc(); fly(); return true; }; // encaixa sozinho, pelo mesmo caminho do toque
  stage.hold = hold; stage.slotGap = () => ended ? 0 : hold.position.distanceTo(gc()); // distância até o encaixe (usado pelo verificador)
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
  function aim(p) { const h = input.hitFacing(p, c(), 20); if (!h) return; const n = app.camera.getWorldDirection(new V()), at = h.clone().addScaledVector(n, -Math.max(9, Math.hypot(s[0], s[2]) / 2 + 4)); at.y = Math.max(at.y, 11.5); tools.spray.speed = 22; const m = new THREE.Matrix4().lookAt(at, h, UP); tools.spray.to(at, new THREE.Quaternion().setFromRotationMatrix(m)); if (Math.random() < 0.6) app.gfx?.particles?.dust?.(h); if (Math.random() < 0.12) app.gfx?.particles?.glint?.(h.clone().add(new V((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3, 0))); }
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
