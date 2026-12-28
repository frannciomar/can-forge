// Peças comuns das etapas: geometria de gesto, sobras, estoque de chapas.
import * as THREE from 'three';
import { canvas, texture } from '../scene/textures.js';
import { canMaterial, getMaterial } from '../render/materials.js';

export const V = THREE.Vector3;
export const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
export const UP = new V(0, 1, 0);
export const FLAT = new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), -Math.PI / 2);

// ponto mais baixo (altura no mundo) da geometria visível, no estado e na posição atuais
export function lowestY(root) {
  let m = Infinity; const seen = new Set(); root.updateWorldMatrix(true, true);
  const walk = (o) => { if (!o.visible) return; if (o.isMesh && !(o.material.isMeshBasicMaterial && o.material.transparent) && !seen.has(o.parent.id + ':' + o.geometry.id)) { seen.add(o.parent.id + ':' + o.geometry.id); const a = o.geometry.attributes.position.array, e = o.matrixWorld.elements, p = e[1], q = e[5], r = e[9]; let k = Infinity; for (let i = 0; i < a.length; i += 3) { const y = p * a[i] + q * a[i + 1] + r * a[i + 2]; if (y < k) k = y; } m = Math.min(m, k + e[13]); } for (const c of o.children) walk(c); };
  walk(root); return m;
}
// apoia: sobe ou desce `obj` até o ponto mais baixo de `root` ficar na altura y
export function seat(obj, y, root = obj) { const m = lowestY(root); if (isFinite(m)) obj.position.y += y - m; obj.updateMatrixWorld(true); }

export function bounds(pts) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return { x0: a, y0: b, x1: c, y1: d, w: c - a, h: d - b, cx: (a + c) / 2, cy: (b + d) / 2 }; }
export function polyArea(p) { let s = 0; for (let i = 0; i < p.length; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % p.length]; s += a * d - b * c; } return s / 2; }

// gesto circular tolerante: conta ângulo em torno do centro e também rabisco livre
export function circleGesture(getCenter, turns, onProgress) {
  let last = null, acc = 0;
  return { reset() { last = null; }, get t() { return clamp(acc / turns, 0, 1); }, set t(v) { acc = v * turns; },
    feed(p) {
      const c = getCenter(), a = Math.atan2(p.y - c.y, p.x - c.x), r = Math.hypot(p.y - c.y, p.x - c.x);
      if (last != null) { let d = a - last; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; const len = Math.hypot(p.dx, p.dy) / (Math.PI * 2 * Math.max(46, Math.min(r, 95))); acc += Math.max(Math.abs(d) / (Math.PI * 2) * (r > 22 ? 1 : 0.4), len * 0.8); }
      last = a; onProgress(clamp(acc / turns, 0, 1), a);
    } };
}

// etiqueta curta presa no espaço (ângulos)
export function makeLabel(app) {
  const c = canvas(192, 80, () => {}), t = texture(c), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  let cur = null; s.renderOrder = 32; s.visible = false;
  s.userData = { set(txt, color = '#ffe9b0') { const k = txt + color; if (k === cur) return; cur = k; const g = c.getContext('2d'); g.clearRect(0, 0, 192, 80); g.font = '700 50px ui-rounded, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 11; g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,12,6,.85)'; g.strokeText(txt, 96, 42); g.fillStyle = color; g.fillText(txt, 96, 42); t.needsUpdate = true; },
    update() { const h = 2 * app.camera.position.distanceTo(s.position) * Math.tan(app.camera.fov * Math.PI / 360) / app.canvas.clientHeight; s.scale.set(h * 76, h * 32, 1); } };
  return s;
}

// libera só o que é exclusivo da peça: as ferragens têm geometria em cache compartilhado
export function disposeTree(root) { root?.traverse((o) => o.userData?.api?.dispose?.()); }

export const isPortrait = () => innerWidth < innerHeight;

// sobras de corte: ficam na frente do tapete, na madeira, até serem tocadas
export function createScraps(ctx) {
  const { app, ws } = ctx, list = [];
  const colors = (canId, stock) => stock === 'pet' ? getMaterial('pet') : stock === 'mesh' ? getMaterial('mesh') : canMaterial(canId);
  function piece(canId, stock) {
    const s = new THREE.Shape(), n = 7; for (let i = 0; i <= n; i++) s[i ? 'lineTo' : 'moveTo'](i * 0.62, Math.sin(i * 1.3 + list.length) * 0.35); for (let i = n; i >= 0; i--) s.lineTo(i * 0.62, 0.9 + Math.sin(i * 1.9 + list.length) * 0.4); s.closePath();
    const g = new THREE.ShapeGeometry(s), p = g.attributes.position, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); u.setXY(i, 0.15 + list.length * 0.13 + x * 0.05, 0.3 + y * 0.08); p.setXYZ(i, Math.sin(x * 0.75) * 1.35, y, 1.35 - Math.cos(x * 0.75) * 1.35); }
    g.computeVertexNormals(); const f = colors(canId, stock), m = new THREE.Mesh(g, f.side === THREE.DoubleSide ? f : f), b = new THREE.Mesh(g, getMaterial('inner')), o = new THREE.Group();
    m.castShadow = true; b.scale.z = 0.985; o.add(m, b); return o;
  }
  const api = {
    list,
    add(canId, stock, from) {
      const o = piece(canId, stock); o.position.copy(from); app.scene.add(o);
      if (app.meta?.assist?.autoScrap || list.length >= 5) { api.collect({ o }); return; }
      const k = list.length, spot = ws.toWorld('right', [((k % 3) - 1) * 5 - 2.1, 0.05, 27 + Math.floor(k / 3) * 2.6]), it = { o };
      ws.fly(o, spot, { sec: 0.55, quat: ws.quat('right', [-Math.PI / 2, 0, ((k * 2) % 3 - 1) * 0.12]), lift: 5 });
      it.off = ws.input.add({ obj: o, station: 'right', px: 30, priority: 1, tap: () => api.collect(it) }); list.push(it);
    },
    collect(it) {
      const i = list.indexOf(it); if (i >= 0) list.splice(i, 1); it.off?.();
      ctx.play('clink', { volume: 0.5 }); app.events.emit('scrap:collected');
      ws.fly(it.o, ws.binRight.getWorldPosition(new V()).add(new V(0, 4.4, 0)), { sec: 0.5, lift: 9, spin: 4, scale: 0.7, done: () => { app.scene.remove(it.o); it.o.traverse((m) => m.geometry?.dispose()); ctx.play('click', { volume: 0.4 }); } });
    },
  };
  return api;
}
