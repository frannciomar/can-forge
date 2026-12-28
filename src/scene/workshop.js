// Oficina: monta o cenário, as ferramentas vivas, a estante, o cartão do molde e a navegação.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch } from './batch.js';
import { createMaterials, canvas, texture } from './textures.js';
import { createRig } from './camera.js';
import { createInput } from './input.js';
import { createCues } from './cues.js';
import { buildStations, canSlots, JARS, makeTool, MAT_R, MAT_Y, MAT_Z, SHELF_Y, PAD, CUTMAT } from './stations.js';
import { draw } from './tools3d.js';
import { CANS } from '../data/cans.js';
import { canMaterial, labelSpots } from '../render/materials.js';

const V = THREE.Vector3, PI = Math.PI;
const damp = (l, dt) => 1 - Math.exp(-dt * l);

export function createWorkshop(app) {
  const mats = createMaterials(), rig = createRig(app), input = createInput(app, rig), cues = createCues(app);
  const st = buildStations(app, mats), { frames, table } = st;
  const ws = { rig, input, cues, frames, table, mats, disc: st.disc, cutMat: st.cutMat, MAT_R, PAD, CUTMAT, tools: {}, tweens: new Set() };
  app.workshop = ws;

  /* ---------- utilidades ---------- */
  ws.toWorld = (id, p) => frames[id].localToWorld(Array.isArray(p) ? new V(...p) : p.clone());
  ws.quat = (id, rot = [0, 0, 0]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)).premultiply(frames[id].quaternion);
  ws.tween = (sec, fn, done, ease = (k) => k * k * (3 - 2 * k)) => { const t = { k: 0, sec: Math.max(0.01, sec), fn, done, ease }; ws.tweens.add(t); fn(0); return t; };
  // move um objeto em arco até outro ponto do mundo
  ws.fly = (obj, to, { sec = 0.7, quat, scale, lift = 7, done, spin = 0 } = {}) => {
    const a = obj.position.clone(), q0 = obj.quaternion.clone(), s0 = obj.scale.x, tq = new THREE.Quaternion(), ax = new V(0.4, 1, 0.2).normalize();
    return ws.tween(sec, (k) => { obj.position.lerpVectors(a, to, k); obj.position.y += Math.sin(k * PI) * lift; if (quat) obj.quaternion.slerpQuaternions(q0, quat, k); if (spin) obj.quaternion.multiply(tq.setFromAxisAngle(ax, spin * (1 - k) * 0.06)); if (scale != null) obj.scale.setScalar(THREE.MathUtils.lerp(s0, scale, k)); }, done);
  };

  /* ---------- ferramentas ---------- */
  const tool = (id, name, station, pos, rot, scale = 1, ...args) => {
    const o = makeTool(name, mats.std, ...args), home = ws.toWorld(station, pos), hq = ws.quat(station, rot);
    o.position.copy(home); o.quaternion.copy(hq); o.scale.setScalar(scale); app.scene.add(o); o.updateMatrixWorld(true);
    const t = { id, obj: o, station, home, homeQuat: hq, pos: home.clone(), quat: hq.clone(), busy: false, speed: 14, scale,
      to(p, q) { t.busy = true; t.pos.copy(p); if (q) t.quat.copy(q); }, jump(p, q) { t.to(p, q); o.position.copy(p); if (q) o.quaternion.copy(q); },
      rest() { t.busy = false; t.pos.copy(home); t.quat.copy(hq); } };
    return (ws.tools[id] = t);
  };
  tool('opener', 'opener', 'left', [-11.5, 0.6, 3], [0, 0.5, 0], 0.95);
  tool('seam', 'knife', 'left', [10.6, 0.5, 14], [-PI / 2 - 0.1, 0, 0.35], 0.8);
  tool('roller', 'roller', 'left', [8.5, 0, -8.5], [0, -0.25, 0], 0.95);
  tool('snips', 'snips', 'right', [11.4, 0.6, 6], [0, -0.25, 0], 1);
  tool('knife', 'knife', 'right', [-11.6, 0.5, 12], [-PI / 2 - 0.1, 0, -0.3], 0.85);
  tool('wool', 'wool', 'right', [-12.2, 0.1, -2], [0, 0.6, 0], 1);
  tool('hammer', 'hammer', 'right', [13.2, 0.9, -5.5], [0, -0.5, PI / 2], 0.85);
  tool('pliers', 'pliers', 'right', [-10.2, 0.6, 5], [0, 0.35, 0], 0.95);
  tool('glue', 'glue', 'center', [15.4, 5.85, -7.5], [Math.PI, 0, 0], 0.95);
  tool('spray', 'spray', 'center', [11.5, 9.2, -11], [0, -0.5, 0], 1);
  { const b = new Batch(mats.std); for (const [f, l] of [['left', [[-11.5, 0, 4, 6, 12], [10, 0, 10, 5, 12], [8.5, 0, -8, 16, 7]]], ['right', [[12, 0, 8, 7, 14], [-12.4, 0, 9, 5, 12], [-12.2, 0, -2, 6, 5], [13, 0, -2, 7, 12], [-11, 0, 8, 6, 13]]], ['center', [[15.4, 0, -7.5, 5, 5], [11.5, 0, -11.5, 7, 7]]]]) { for (const [x, , z, w, d] of l) b.blob(w, d, [x, 0.02, z], 0.8); b.build(frames[f]); } }

  /* ---------- latas da estante ---------- */
  const slots = canSlots(), canObjs = {}, kraft = new THREE.MeshStandardMaterial({ color: '#8f7350', roughness: 0.95 });
  const lids = new THREE.InstancedMesh(new THREE.LatheGeometry([[0, -0.25], [0.78, -0.25], [0.84, 0.02], [0.9, 0.05], [0.93, -0.05], [1, -0.5]].map((p) => new THREE.Vector2(...p)), 24), new THREE.MeshStandardMaterial({ color: '#c9cdd1', metalness: 1, roughness: 0.3, side: THREE.DoubleSide }), CANS.length);
  const lockM = new THREE.MeshBasicMaterial({ map: texture(canvas(96, 128, (g) => { g.fillStyle = '#efe3c4'; g.fillRect(0, 0, 96, 128); g.strokeStyle = '#7a5a34'; g.lineWidth = 9; g.beginPath(); g.arc(48, 52, 17, Math.PI, 0); g.stroke(); g.fillStyle = '#7a5a34'; g.fillRect(24, 52, 48, 38); g.fillStyle = '#efe3c4'; g.beginPath(); g.arc(48, 68, 6, 0, 7); g.fill(); })) });
  const m4 = new THREE.Matrix4();
  CANS.forEach((c, i) => {
    const p = slots[c.id], g = new THREE.Group(); g.position.set(...p); g.name = `can:${c.id}`;
    const pts = [[c.r * 0.84, 0], [c.r, 0.62], [c.r, c.h - 0.62], [c.r * 0.9, c.h]];
    const body = new THREE.Mesh(new THREE.CylinderGeometry(c.r, c.r, c.h - 1.2, 36, 1, true).translate(0, c.h / 2, 0), kraft); body.castShadow = true;
    const end = (a, z) => new THREE.Mesh(new THREE.LatheGeometry([a, z].map((q) => new THREE.Vector2(...q)), 30), lids.material);
    const turn = new THREE.Group(); turn.add(body); g.add(turn, end(pts[0], pts[1]), end(pts[2], pts[3])); turn.rotation.y = -(labelSpots?.(c.id)?.[0]?.[0] ?? 0) * PI * 2 + ((i * 37) % 10 - 5) * 0.03; const wrap = kraft.clone(); wrap.color.lerp(new THREE.Color(c.colors[0]), 0.4); frames.left.add(g);
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4), lockM); tag.position.set(p[0], p[1] + c.h * 0.48, p[2] + c.r + 0.12); tag.rotation.z = 0.08; frames.left.add(tag);
    lids.setMatrixAt(i, m4.makeScale(c.r * 0.9, 1, c.r * 0.9).setPosition(p[0], p[1] + c.h, p[2]));
    canObjs[c.id] = { def: c, index: i, group: g, body, tag, wrap, unlocked: false, lift: 0, home: p[1], slot: p };
  });
  frames.left.add(lids);
  ws.cans = canObjs;
  ws.refreshCans = () => { for (const c of Object.values(canObjs)) { const u = app.meta?.isUnlocked ? !!app.meta.isUnlocked('can', c.def.id) : true; c.unlocked = u; c.tag.visible = !u; c.body.material = u ? canMaterial(c.def.id) : c.wrap; } };

  /* ---------- potes, garrafa PET, malha, coletor ---------- */
  ws.jars = {};
  for (const j of JARS) { const b = new Batch(mats.std), g = new THREE.Group(); draw.jar(b, 6, 2.6, null); j.fill(b); b.build(g); g.position.set(...j.pos); frames.left.add(g); ws.jars[j.id] = { ...j, group: g, wob: 0 }; }
  const prop = (name, station, pos, rot, s = 1) => { const g = makeTool(name, mats.std); g.position.set(...pos); g.rotation.set(...rot); g.scale.setScalar(s); frames[station].add(g); return g; };
  ws.pet = prop('bottle', 'left', [15, 0, -9.5], [0, 0, 0], 0.85); ws.meshRoll = prop('meshRoll', 'left', [-15, 0, 0.5], [0, 0.5, 0], 0.8);
  ws.bin = prop('bin', 'left', [14.4, 0, 2.5], [0, 0, 0], 0.85); ws.binRight = prop('bin', 'right', [14.8, 0, 14.5], [0, 0, 0], 0.62);
  { const b = new Batch(mats.std); for (const j of JARS) b.blob(8, 8, [j.pos[0], 0, j.pos[2] + 0.4], 0.8); b.blob(8, 8, [15, 0, -9.5]); b.blob(12, 10, [-15, 0, 1]); b.blob(13, 13, [14.4, 0, 3]); b.build(frames.left); b.blob(10, 10, [14.8, 0, 14.8]); b.build(frames.right); }

  /* ---------- porta-chapas (direita) ---------- */
  { const b = new Batch(mats.std); b.box(15, 1.2, 5.4, 'wood', '#d8bfa6', [0, 0.6, 0], undefined, [0.3, 0.1]); for (let i = 0; i < 6; i++) b.box(15, 1, 0.25, 'wood', '#b09078', [0, 1.5, -2.3 + i * 0.92]); b.blob(20, 9, [0, 0, 0.4]); const g = new THREE.Group(); g.position.set(1, 0, -12.4); b.build(g); frames.right.add(g); ws.rack = g; }

  /* ---------- cartão do molde ---------- */
  const card = new THREE.Group(); card.position.set(-11.4, 0, -11); card.rotation.y = 0.28; frames.center.add(card);
  { const b = new Batch(mats.std); b.box(13, 0.9, 3.4, 'wood', '#b09078', [0, 0.45, 0.4], undefined, [0.2, 0.1]); b.box(1, 13, 0.7, 'wood', '#b09078', [0, 6.4, -2.6], [-0.3, 0, 0]); b.box(13, 17, 0.3, 'wood', '#e6d2bd', [0, 9.2, -1.75], [-0.18, 0, 0], [0.2, 0.3]); for (const s of [-1, 1]) b.cyl(0.35, 0.35, 0.4, 'metal', '#d0a24a', [s * 5, 16.6, -2.9], [PI / 2 - 0.18, 0, 0]); b.blob(18, 10, [0, 0, 0]); b.build(card); }
  const cardCanvas = canvas(704, 928, (g, w, h) => { g.fillStyle = '#1f4a78'; g.fillRect(0, 0, w, h); }), cardTex = texture(cardCanvas);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(12.1, 15.95), new THREE.MeshBasicMaterial({ map: cardTex, color: '#e9e6df' })); paper.position.set(0, 9.3, -1.52); paper.rotation.x = -0.18; card.add(paper);
  ws.centerView = null;
  ws.card = { group: card, paper, canvas: cardCanvas, tex: cardTex, zoomed: false,
    paint(fn) { fn(cardCanvas.getContext('2d'), cardCanvas.width, cardCanvas.height); cardTex.needsUpdate = true; },
    // toque → coordenadas do canvas
    uv(p) { const h = input.raycast(p, paper, false)[0]; return h ? { x: h.uv.x * cardCanvas.width, y: (1 - h.uv.y) * cardCanvas.height } : null; },
    zoom(on) { ws.card.zoomed = on; if (on) { rig.setFocus('center', { t: [-13.4, 9.2, -11.9], el: 11, az: 18, w: 13.6, h: 18, min: 26 }); rig.goto('center'); } else rig.setFocus('center', ws.centerView); app.audio?.play?.('whoosh', { volume: 0.3 }); } };
  ws.setCenterView = (v) => { ws.centerView = v; if (!ws.card.zoomed) rig.setFocus('center', v); };

  /* ---------- estante da coleção ---------- */
  const shelf = { items: [], per: SHELF_Y.length * 4, queue: [] };
  ws.shelf = shelf;
  const shelfSlot = (i) => [(i % 4 - 1.5) * 11.6, SHELF_Y[Math.floor(i / 4)], -21.5];
  shelf.slotWorld = (i) => ws.toWorld('center', shelfSlot(i));
  shelf.clear = () => { for (const it of shelf.items) { it.group.parent?.remove(it.group); it.off?.(); it.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); } shelf.items = []; };
  // entradas: [{key, build():Group, tap()}], mais recentes no fim
  shelf.set = (entries) => { shelf.clear(); shelf.queue = entries.slice(-shelf.per).map((e, i) => ({ e, i })); };
  const place = ({ e, i }) => {
    let g; try { const src = e.build(); g = ws.bake(src); src.traverse((o) => o.userData?.api?.dispose?.()); } catch (err) { console.warn('[canforge] estante', err); return; }
    const box = new THREE.Box3().setFromObject(g, true), s = box.getSize(new V()); if (!isFinite(s.x)) return;
    const k = Math.min(10.6 / Math.max(s.x, s.z * 0.8, 0.1), 11.5 / Math.max(0.1, s.y), 0.62), c = box.getCenter(new V());
    const h = new THREE.Group(); g.scale.setScalar(k); g.position.set(-c.x * k, -box.min.y * k, -c.z * k); h.add(g); h.position.set(...shelfSlot(i)); h.rotation.y = 0.65 - (i % 4) * 0.18; frames.center.add(h);
    const it = { ...e, group: h }; it.off = input.add({ obj: h, station: 'center', px: 26, enabled: () => !ws.card.zoomed && !input.mode, tap: () => e.tap?.(it) }); shelf.items.push(it);
  };

  // funde um grupo montado em poucas malhas
  ws.bake = (group) => {
    group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(), by = new Map(), out = new THREE.Group();
    group.traverse((o) => {
      if (!o.isMesh || !o.visible || !o.geometry?.attributes.position) return;
      const mm = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      if (Array.isArray(o.material) || o.isInstancedMesh || o.isSkinnedMesh) { const c = o.clone(false); mm.decompose(c.position, c.quaternion, c.scale); c.geometry = o.geometry.clone(); out.add(c); return; }
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.morphAttributes = {}; g.clearGroups(); g.applyMatrix4(mm);
      if (mm.determinant() < 0) for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const x = a.array[i * a.itemSize + k]; a.array[i * a.itemSize + k] = a.array[(i + 1) * a.itemSize + k]; a.array[(i + 1) * a.itemSize + k] = x; }
      const key = o.material.uuid + Object.entries(g.attributes).map(([k, a]) => k + a.itemSize + a.array.constructor.name + a.normalized).sort().join(); if (!by.has(key)) by.set(key, { m: o.material, l: [], cast: o.castShadow }); by.get(key).l.push(g);
    });
    for (const { m, l, cast } of by.values()) { const g = l.length > 1 ? mergeGeometries(l, false) : l[0]; if (!g) continue; const mesh = new THREE.Mesh(g, m); mesh.castShadow = cast; mesh.receiveShadow = true; out.add(mesh); if (l.length > 1) l.forEach((x) => x.dispose()); }
    return out;
  };

  /* ---------- tapete giratório ---------- */
  let spinV = 0;
  ws.spinTable = (v) => { spinV += v; };
  const tablePt = ws.toWorld('center', [0, MAT_Y, MAT_Z]), UP = new V(0, 1, 0);
  ws.tablePoint = tablePt;
  const PX = 0.0115;
  const turnMat = () => { let lx = 0; return {
    down(p) { lx = p.x; spinV = 0; }, move(p) { const d = (p.x - lx) * PX; lx = p.x; table.rotation.y += d; app.audio?.loop?.('spin', Math.abs(d) > 0.004); }, up(p) { spinV = p.vx * PX; app.audio?.loop?.('spin', false); }, cancel() { app.audio?.loop?.('spin', false); } }; };
  input.fallback = (p) => { if (rig.station !== 'center' || ws.card.zoomed) return null; const h = input.hit(p, UP, tablePt); return h && h.distanceTo(tablePt) < MAT_R + 2.5 ? turnMat() : null; };
  input.onWheel = (dy) => { if (rig.station === 'center') spinV += dy * 0.006; };

  ws.view = { shelfCans: { t: [0, 41, -21], el: 6, az: 0, w: 36, h: 74, min: 60 }, shelfModels: { t: [0, 41, -20], el: 8, az: 0, w: 47, h: 64, min: 50 } };

  app.events.on('unlock', () => ws.refreshCans()); app.events.on('mode:start', () => ws.refreshCans()); app.events.on('app:ready', () => ws.refreshCans()); app.events.on('model:completed', () => setTimeout(ws.refreshCans, 50));
  const setQ = (level) => { const set = level === 'low' ? mats.low : mats.std; app.scene.traverse((o) => { const k = o.userData?.matKey; if (k && set[k]) o.material = set[k]; }); };
  app.events.on('quality', ({ level }) => setQ(level));
  setQ(app.settings.quality);

  let sec = 1;
  ws.update = (dt) => {
    rig.update(dt);
    for (const t of [...ws.tweens]) { t.k = Math.min(1, t.k + dt / t.sec); t.fn(t.ease(t.k)); if (t.k >= 1) { ws.tweens.delete(t); t.done?.(); } }
    for (const t of Object.values(ws.tools)) { const k = damp(t.busy ? t.speed : 7, dt); if (t.obj.position.distanceTo(t.pos) > 0.002 || t.obj.quaternion.angleTo(t.quat) > 0.002) { t.obj.position.lerp(t.pos, k); t.obj.quaternion.slerp(t.quat, k); } }
    for (const c of Object.values(canObjs)) { const y = c.home + c.lift, d = y - c.group.position.y; if (Math.abs(d) > 0.005) { c.group.position.y += d * damp(12, dt); lids.setMatrixAt(c.index, m4.makeScale(c.def.r * 0.9, 1, c.def.r * 0.9).setPosition(c.slot[0], c.group.position.y + c.def.h, c.slot[2])); lids.instanceMatrix.needsUpdate = true; } }
    for (const j of Object.values(ws.jars)) if (j.wob > 0) { j.wob = Math.max(0, j.wob - dt * 1.8); j.group.rotation.z = Math.sin(j.wob * 26) * j.wob * 0.13; }
    if (Math.abs(spinV) > 0.01) { table.rotation.y += spinV * dt; spinV *= Math.exp(-dt * 2.6); }
    if (shelf.queue.length && rig.settled) place(shelf.queue.shift());
    cues.update(dt);
    if ((sec += dt) > 0.25) { sec = 0; st.tick(); }
  };
  return ws;
}
