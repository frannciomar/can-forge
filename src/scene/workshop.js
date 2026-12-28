// Oficina: monta o cenário, as ferramentas vivas, a estante, o cartão do molde e a navegação.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch, setDetail } from './batch.js';
import { createMaterials, canvas, texture, LABEL } from './textures.js';
import { createRig } from './camera.js';
import { createInput } from './input.js';
import { createCues } from './cues.js';
import { buildStations, canSlots, JARS, makeTool, MAT_R, MAT_Y, MAT_Z, SHELF_Y, PAD, CUTMAT } from './stations.js';
import { draw, pile } from './tools3d.js';
import { CANS } from '../data/cans.js';
import { canMaterial, labelSpots } from '../render/materials.js';

const V = THREE.Vector3, PI = Math.PI;
const damp = (l, dt) => 1 - Math.exp(-dt * l);
const TIP = { snips: [0, 0, -0.86] }; // ponta ativa, quando não é a origem da ferramenta

export function createWorkshop(app) {
  setDetail(app.settings.quality);
  const mats = createMaterials(), rig = createRig(app), input = createInput(app, rig), cues = createCues(app);
  const st = buildStations(app, mats), { frames, table } = st;
  const ws = { rig, input, cues, frames, table, mats, disc: st.disc, cutMat: st.cutMat, MAT_R, PAD, CUTMAT, tools: {}, tweens: new Set(), headroom: 0 /* altura do que está no tapete giratório */ };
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
  // pos = [x, altura do apoio, z]: a ferramenta desce sozinha até encostar na superfície
  const low = (o, station) => { const inv = frames[station].matrixWorld.clone().invert(), v = new V(); let m = Infinity; o.updateMatrixWorld(true); o.traverse((c) => { if (!c.isMesh) return; const p = c.geometry.attributes.position; for (let i = 0; i < p.count; i++) m = Math.min(m, v.fromBufferAttribute(p, i).applyMatrix4(c.matrixWorld).applyMatrix4(inv).y); }); return m; };
  const Q1 = new THREE.Quaternion();
  // altura livre sob uma ferramenta em movimento
  const support = (t) => { if (t.station === 'right') { const p = Q2.copy(t.obj.position).applyMatrix4(toRight); return Math.abs(p.x) < 16 && Math.abs(p.z - 6) < 16 ? CUTMAT[1] : 0; } if (t.station === 'center') return Math.hypot(t.obj.position.x, t.obj.position.z - MAT_Z) < MAT_R + 4 ? MAT_Y + 0.12 : 0; return 0; };
  const Q2 = new V(), toRight = frames.right.matrixWorld.clone().invert();
  const tool = (id, name, station, pos, rot, scale = 1, ...args) => {
    const o = makeTool(name, mats.std, ...args), lows = new Map(), hq = ws.quat(station, rot); o.position.copy(ws.toWorld(station, [pos[0], 0, pos[2]])); o.quaternion.copy(hq); o.scale.setScalar(scale); app.scene.add(o);
    const home = ws.toWorld(station, [pos[0], pos[1] + (id === 'roller' ? 0.03 : 0.006) - low(o, station), pos[2]]); o.position.copy(home); o.updateMatrixWorld(true);
    const t = { id, obj: o, station, home, homeQuat: hq, pos: home.clone(), quat: hq.clone(), busy: false, speed: 14, scale,
      hop: 0, via: null, // via: ponto de passagem, para contornar um obstáculo em vez de cortar caminho por dentro dele
      // ponto mais baixo em relação à origem, para um giro e escala quaisquer (guarda os últimos resultados)
      low(q = t.quat, s = o.scale.x) {
        const r = new V(0, 1, 0).applyQuaternion(Q1.copy(q).invert()), key = `${r.x.toFixed(3)},${r.y.toFixed(3)},${r.z.toFixed(3)}`; let m = lows.get(key);
        if (m === undefined) { m = Infinity; const e = new THREE.Matrix4(), walk = (c, M) => { for (const k of c.children) { k.updateMatrix(); const N = new THREE.Matrix4().multiplyMatrices(M, k.matrix); if (k.isMesh) { const a = k.geometry.attributes.position.array, E = N.elements, x = r.x * E[0] + r.y * E[1] + r.z * E[2], y = r.x * E[4] + r.y * E[5] + r.z * E[6], z = r.x * E[8] + r.y * E[9] + r.z * E[10], w = r.x * E[12] + r.y * E[13] + r.z * E[14]; for (let i = 0; i < a.length; i += 3) { const h = a[i] * x + a[i + 1] * y + a[i + 2] * z + w; if (h < m) m = h; } } walk(k, N); } }; walk(o, e); if (lows.size > 60) lows.clear(); lows.set(key, m); }
        return m * s; },
      // encosta a ponta no ponto p sem atravessar a superfície que passa por ele
      touch(p, q, clear = 0.04, jump) { const at = new V(...(TIP[id] || [0, 0, 0])).multiplyScalar(o.scale.x).applyQuaternion(q); at.set(p.x - at.x, p.y + clear - t.low(q), p.z - at.z); jump ? t.jump(at, q) : t.to(at, q); },
      to(p, q) { t.busy = true; t.pos.copy(p); if (q) t.quat.copy(q); }, jump(p, q) { t.to(p, q); o.position.copy(p); t.hop = 0; if (q) o.quaternion.copy(q); },
      rest() { if (t.busy) { const s0 = o.scale.x; ws.tween(0.3, (k) => { if (!t.busy) o.scale.setScalar(THREE.MathUtils.lerp(s0, scale, k)); }); o.userData.open?.(0); } t.busy = false; t.pos.copy(home); t.quat.copy(hq); } };
    return (ws.tools[id] = t);
  };
  // esquerda: tudo no fundo da bancada, atrás da lata e da chapa aberta
  tool('roller', 'roller', 'left', [6.2, 0, -9.7], [0, 0.1, 0], 0.86);
  tool('opener', 'opener', 'left', [-8.4, 0, -4], [0.05, PI / 2 - 0.12, 0], 0.88);
  tool('seam', 'knife', 'left', [9.3, 0, -4.7], [-PI / 2 - 0.75, PI / 2, 0, 'YXZ'], 0.72);
  // direita: nas margens do tapete de corte, fora da área da chapa
  const M = CUTMAT[1], side = innerWidth > innerHeight ? 2.7 : 0; // em tela larga a chapa comprida fica deitada: abre espaço dos lados
  tool('snips', 'snips', 'right', [11.9 + side, M, 3.2], [0, 0, 0], 0.94);
  tool('knife', 'knife', 'right', [-12.2 - side, M, 17.9], [-PI / 2 - 0.75, 0, 0], 0.8);
  tool('pliers', 'pliers', 'right', [-12 - side, M, -3.2], [0, 0, 0], 0.95);
  tool('wool', 'wool', 'right', [-11.4, M, -6], [0, 0.2, 0], 1);
  tool('hammer', 'hammer', 'right', [12.6, 0, -9.2], [0.05, -PI / 2, PI / 2], 0.85);
  tool('glue', 'glue', 'center', [15.6, 0, -8.6], [PI, 0, 0], 0.95);
  tool('spray', 'spray', 'center', [11, 0, -12.2], [0, -0.35, 0], 1);
  { const b = new Batch(mats.std); for (const [f, l] of [['left', [[-4.6, -4.4, 11, 3.6], [6, -4.3, 10, 2.8], [6.2, -9.5, 18, 5]]], ['right', [[12.2 + side, 7, 4.4, 15], [-12 - side, 13.4, 3, 11.5], [-11.4, -6, 5, 4], [7.6, -9.3, 13, 3], [-12.3 - side, 2, 4, 12]]], ['center', [[15.6, -8.6, 4, 4], [11, -11.6, 5.5, 5.5]]]]) { for (const [x, z, w, d] of l) b.blob(w, d, [x, f === 'right' && z > -7 ? 0.17 : 0.02, z], 0.8); b.build(frames[f]); } }

  /* ---------- latas da estante ---------- */
  const slots = canSlots(), canObjs = {}, darkLid = new THREE.MeshStandardMaterial({ color: '#4b4a48', metalness: 0.9, roughness: 0.5, side: THREE.DoubleSide }), kraft = new THREE.MeshStandardMaterial({ color: '#8f7350', roughness: 0.95 });
  const lids = new THREE.InstancedMesh(new THREE.LatheGeometry([[0, -0.25], [0.78, -0.25], [0.84, 0.02], [0.9, 0.05], [0.93, -0.05], [1, -0.5]].map((p) => new THREE.Vector2(...p)), 24), new THREE.MeshStandardMaterial({ color: '#c9cdd1', metalness: 1, roughness: 0.3, side: THREE.DoubleSide }), CANS.length);
  const lockM = new THREE.MeshBasicMaterial({ map: texture(canvas(96, 128, (g) => { g.fillStyle = '#efe3c4'; g.fillRect(0, 0, 96, 128); g.strokeStyle = '#7a5a34'; g.lineWidth = 9; g.beginPath(); g.arc(48, 52, 17, Math.PI, 0); g.stroke(); g.fillStyle = '#7a5a34'; g.fillRect(24, 52, 48, 38); g.fillStyle = '#efe3c4'; g.beginPath(); g.arc(48, 68, 6, 0, 7); g.fill(); })) });
  const m4 = new THREE.Matrix4(), tint = new THREE.Color();
  CANS.forEach((c, i) => {
    const p = slots[c.id], g = new THREE.Group(); g.position.set(...p); g.name = `can:${c.id}`;
    const pts = [[c.r * 0.84, 0], [c.r, 0.62], [c.r, c.h - 0.62], [c.r * 0.9, c.h]];
    const body = new THREE.Mesh(new THREE.CylinderGeometry(c.r, c.r, c.h - 1.2, 36, 1, true).translate(0, c.h / 2, 0), kraft); body.castShadow = true;
    const end = (a, z) => new THREE.Mesh(new THREE.LatheGeometry([a, z].map((q) => new THREE.Vector2(...q)), 30), lids.material);
    const ends = [end(pts[0], pts[1]), end(pts[2], pts[3])], turn = new THREE.Group(); turn.add(body); g.add(turn, ...ends); turn.rotation.y = -(labelSpots?.(c.id)?.[0]?.[0] ?? 0) * PI * 2 + ((i * 37) % 10 - 5) * 0.03; const wrap = kraft.clone(); wrap.color.lerp(new THREE.Color(c.colors[0]), 0.3).multiplyScalar(0.34); /* embrulhada: fica na penumbra */ frames.left.add(g);
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4), lockM); tag.position.set(p[0], p[1] + c.h * 0.48, p[2] + c.r + 0.12); tag.rotation.z = 0.08; frames.left.add(tag);
    lids.setMatrixAt(i, m4.makeScale(c.r * 0.9, 1, c.r * 0.9).setPosition(p[0], p[1] + c.h, p[2]));
    canObjs[c.id] = { def: c, index: i, group: g, body, ends, tag, wrap, unlocked: false, lift: 0, home: p[1], slot: p };
  });
  frames.left.add(lids);
  ws.cans = canObjs;
  // esconde uma lata da estante enquanto ela está na mão do jogador
  const setLid = (c) => { lids.setMatrixAt(c.index, c.away ? m4.makeScale(0, 0, 0) : m4.makeScale(c.def.r * 0.9, 1, c.def.r * 0.9).setPosition(c.slot[0], c.group.position.y + c.def.h, c.slot[2])); lids.instanceMatrix.needsUpdate = true; };
  ws.takeCan = (id, away) => { const c = canObjs[id]; if (!c) return; c.away = away; c.group.visible = !away; setLid(c); };
  ws.refreshCans = () => { for (const c of Object.values(canObjs)) { const u = app.meta?.isUnlocked ? !!app.meta.isUnlocked('can', c.def.id) : true; c.unlocked = u; c.tag.visible = !u; c.body.material = u ? canMaterial(c.def.id) : c.wrap; c.ends.forEach((m) => { m.material = u ? lids.material : darkLid; }); lids.setColorAt(c.index, tint.set(u ? '#ffffff' : '#5a5856')); } lids.instanceColor.needsUpdate = true; };

  /* ---------- potes, garrafa PET, malha, coletor ---------- */
  ws.jars = {};
  for (const j of JARS) { const b = new Batch(mats.std), g = new THREE.Group(); b.name('pote-' + j.id); draw.jar(b, 6, 2.6, LABEL[j.id]); b.name('recheio-' + j.id); j.fill(b); b.build(g, { cast: false }); g.position.set(j.pos[0], 0.012, j.pos[2]); frames.left.add(g); ws.jars[j.id] = { ...j, group: g, wob: 0 }; }
  const prop = (name, station, pos, rot, s = 1, f = draw[name]) => { const b = new Batch(mats.std), g = new THREE.Group(); b.name(name); f(b); b.build(g); g.name = `prop:${name}`; g.position.set(pos[0], pos[1] + 0.012, pos[2]); g.rotation.set(...rot); g.scale.setScalar(s); frames[station].add(g); return g; };
  const bin = (b) => { draw.bin(b); b.name('sobras'); pile(b, 'scrap', draw.curl, 1.25); };
  ws.pet = prop('bottle', 'left', [16.9, 0, -13.4], [0, -0.35, 0], 0.85); ws.meshRoll = prop('meshRoll', 'left', [-14.6, 0, -2.5], [0, 0.12, 0], 0.7);
  ws.bin = prop('bin', 'left', [14.6, 0, -3.2], [0, 0.5, 0], 0.82, bin); ws.binRight = prop('bin', 'right', [21, 0, 13.5], [0, -0.4, 0], 0.72, bin);
  { const b = new Batch(mats.std); for (const j of JARS) b.blob(8, 8, [j.pos[0], 0, j.pos[2] + 0.4], 0.8); b.blob(8, 8, [16.9, 0, -13.4]); b.blob(9, 6, [-14.6, 0, -2.2]); b.blob(12, 12, [14.6, 0, -2.8]); b.build(frames.left); b.blob(10, 10, [21, 0, 13.8]); b.build(frames.right); }

  /* ---------- porta-chapas (direita) ---------- */
  ws.rack = prop('rack', 'right', [0, 0, -14.6], [0, 0, 0]); { const b = new Batch(mats.std); b.blob(20, 9, [0, 0, 0.4]); b.build(ws.rack); }

  /* ---------- cartão do molde ---------- */
  const card = prop('easel', 'center', [-12, 0, -11.7], [0, 0.28, 0]); { const b = new Batch(mats.std); b.blob(18, 9, [0, 0, -0.4]); b.build(card); }
  const cardCanvas = canvas(704, 928, (g, w, h) => { g.fillStyle = '#1f4a78'; g.fillRect(0, 0, w, h); }), cardTex = texture(cardCanvas);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(12.1, 15.95), new THREE.MeshBasicMaterial({ map: cardTex, color: '#e9e6df' })); { const p = new THREE.Vector3(0, 8.95, -0.012).applyEuler(new THREE.Euler(-0.18, 0, 0)); paper.position.set(0, 0.7 + p.y, -0.05 + p.z); } paper.rotation.x = -0.18; card.add(paper);
  ws.centerView = null;
  ws.card = { group: card, paper, canvas: cardCanvas, tex: cardTex, zoomed: false,
    paint(fn) { fn(cardCanvas.getContext('2d'), cardCanvas.width, cardCanvas.height); cardTex.needsUpdate = true; },
    // toque → coordenadas do canvas
    uv(p) { const h = input.raycast(p, paper, false)[0]; return h ? { x: h.uv.x * cardCanvas.width, y: (1 - h.uv.y) * cardCanvas.height } : null; },
    zoom(on) { ws.card.zoomed = on; if (on) { rig.setFocus('center', { t: [-12.4, 9.4, -13.2], el: 11, az: 16, w: 13.8, h: 18.6, min: 26 }); rig.goto('center'); } else rig.setFocus('center', ws.centerView); app.audio?.play?.('whoosh', { volume: 0.3 }); } };
  ws.setCenterView = (v) => { ws.centerView = v; if (!ws.card.zoomed) rig.setFocus('center', v); };

  /* ---------- estante da coleção ---------- */
  const shelf = { items: [], per: SHELF_Y.length * 4, queue: [] };
  ws.shelf = shelf;
  // primeiro os lugares à vista de quem está no tapete; por último os que ficam atrás do cartão do molde
  const ORDER = [2, 3, 5, 6, 4, 7, 9, 10, 8, 11, 13, 14, 12, 15, 1, 0], shelfSlot = (n) => { const i = ORDER[n] ?? n; return [(i % 4 - 1.5) * 11.6, SHELF_Y[Math.floor(i / 4)], -21.5]; };
  shelf.slotWorld = (i) => ws.toWorld('center', shelfSlot(i));
  const dropItem = (it) => { it.group.parent?.remove(it.group); it.off?.(); it.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); };
  shelf.clear = () => { shelf.items.forEach(dropItem); shelf.items = []; };
  // entradas: [{key, build():Group, tap()}], mais recentes no fim. Quem já está na estante fica onde está; só o que mudou é refeito.
  shelf.set = (entries) => {
    const list = entries.slice(-shelf.per), keys = new Set(list.map((e) => e.key)), used = new Set(); shelf.queue = [];
    shelf.items = shelf.items.filter((it) => { if (keys.has(it.key) && !used.has(it.slot)) { used.add(it.slot); return true; } dropItem(it); return false; });
    const have = new Set(shelf.items.map((it) => it.key)); let n = 0;
    for (const e of list) { if (have.has(e.key)) continue; while (used.has(n)) n++; used.add(n); shelf.queue.push({ e, i: n }); }
  };
  shelf.where = (key) => { const it = shelf.items.find((x) => x.key === key) ?? shelf.queue.find((q) => q.e.key === key); return it ? shelfSlot(it.slot ?? it.i) : null; };
  const place = ({ e, i }) => {
    let g; try { const src = e.build(); g = ws.bake(src); src.traverse((o) => o.userData?.api?.dispose?.()); } catch (err) { console.warn('[canforge] estante', err); return; }
    const box = new THREE.Box3().setFromObject(g, true), s = box.getSize(new V()); if (!isFinite(s.x)) return;
    let k = Math.min(10.6 / Math.max(s.x, s.z * 0.8, 0.1), 11.5 / Math.max(0.1, s.y), 0.62), c = box.getCenter(new V());
    // girado na estante, o modelo cabe entre a parede e a frente da prateleira
    const h = new THREE.Group(); h.rotation.y = 0.65 - ((ORDER[i] ?? i) % 4) * 0.18; h.add(g); const B = new THREE.Box3().setFromObject(h, true), dz = B.max.z - B.min.z; k = Math.min(k, 9.6 / dz); const back = (B.min.z - c.x * -Math.sin(h.rotation.y) - c.z * Math.cos(h.rotation.y)) * k, front = back + dz * k;
    g.scale.setScalar(k); g.position.set(-c.x * k, -box.min.y * k, -c.z * k); h.position.set(...shelfSlot(i)); h.position.z = Math.min(-17.7 - front, Math.max(-27.6 - back, h.position.z)); frames.center.add(h);
    const it = { ...e, slot: i, group: h }; it.off = input.add({ obj: h, station: 'center', px: 26, enabled: () => !ws.card.zoomed && (!input.mode || !!ws.shelfOpen?.()), tap: () => e.tap?.(it) }); shelf.items.push(it);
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
    down(p) { lx = p.x; spinV = 0; }, move(p) { const d = (p.x - lx) * PX; lx = p.x; table.rotation.y += d; }, up(p) { spinV = p.vx * PX; }, cancel() {} }; };
  input.fallback = (p) => { if (rig.station !== 'center' || ws.card.zoomed) return null; const h = input.hit(p, UP, tablePt); return h && h.distanceTo(tablePt) < MAT_R + 2.5 ? turnMat() : null; };
  input.onWheel = (dy) => { if (rig.station === 'center') spinV += dy * 0.006; };

  ws.view = { shelfCans: { t: [0, 41, -21], el: 6, az: 0, w: 36, h: 74, min: 60 }, shelfModels: { t: [0, 41, -20], el: 8, az: 0, w: 47, h: 64, min: 50 } };

  // enquadra só as prateleiras com latas liberadas, no meio da tela
  ws.usableCansView = () => {
    const l = Object.values(canObjs).filter((c) => c.unlocked); if (!l.length) return ws.view.shelfCans;
    const x = l.map((c) => c.slot[0]), y0 = Math.min(...l.map((c) => c.slot[1])), y1 = Math.max(...l.map((c) => c.slot[1] + c.def.h)), a = Math.min(...x), b = Math.max(...x);
    return { t: [(a + b) / 2, (y0 + y1) / 2 + 1, -21], el: 8, az: 0, w: Math.max(27, b - a + 14), h: Math.max(34, y1 - y0 + 14), min: 50 };
  };

  app.events.on('unlock', () => ws.refreshCans()); app.events.on('mode:start', () => ws.refreshCans()); app.events.on('app:ready', () => ws.refreshCans()); app.events.on('model:completed', () => setTimeout(ws.refreshCans, 50));
  const setQ = (level) => { const set = level === 'low' ? mats.low : mats.std; app.scene.traverse((o) => { const k = o.userData?.matKey; if (k && set[k]) o.material = set[k]; }); };
  app.events.on('quality', ({ level }) => setQ(level));
  setQ(app.settings.quality);

  // o som da bancada vem do próprio giro (dedo, inércia, roda do mouse ou automático): um estalo por dente e o ronco do rolamento
  const TOOTH = 0.16; let lastY = table.rotation.y, run = 0, turning = false, quiet = 0;
  const gearSound = (dt) => {
    const d = Math.abs(table.rotation.y - lastY), v = d / Math.max(dt, 1e-3); lastY = table.rotation.y;
    if (d > 1e-4 && d < 1.2) { quiet = 0; run += d; if (run >= TOOTH) { run %= TOOTH; app.audio?.play?.('ratchet', { volume: Math.min(1, 0.45 + v * 0.2), pitch: 0.92 + Math.min(0.2, v * 0.04) }); } } else quiet += dt;
    const on = v > 0.12 && d < 1.2;
    if (on) { turning = true; app.audio?.loop?.('turn', true, { intensity: Math.min(1, 0.25 + v * 0.25) }); } else if (turning && quiet > 0.08) { turning = false; app.audio?.loop?.('turn', false); }
  };

  let sec = 1;
  ws.update = (dt) => {
    rig.update(dt);
    for (const t of [...ws.tweens]) { t.k = Math.min(1, t.k + dt / t.sec); t.fn(t.ease(t.k)); if (t.k >= 1) { ws.tweens.delete(t); t.done?.(); } }
    for (const t of Object.values(ws.tools)) { const k = damp(t.busy ? t.speed : 7, dt); const p = t.obj.position; if (t.via && Math.hypot(p.x - t.via.x, p.z - t.via.z) < 1.2) t.via = null; const to = t.via || t.pos, d = Math.hypot(p.x - to.x, p.z - to.z);
      if (t.hop < 0.002 && p.distanceTo(to) < 0.002 && t.obj.quaternion.angleTo(t.quat) < 0.002) continue;
      // viagem longa: sobe primeiro, passa por cima do que houver e só então desce
      const want = d > 0.9 && !(t.id === 'seam' && !t.via && t.busy) ? Math.min(t.station === 'center' ? Math.max(6, ws.headroom + 2) : t.id === 'hammer' ? 9 : 6, (d - 0.9) * (t.station === 'center' ? 2.6 : 1.1)) : 0, y0 = p.y - t.hop; t.hop += (want - t.hop) * damp(want > t.hop ? 20 : 26, dt); const go = want > 0.4 ? Math.min(1, t.hop / want) ** 2 : 1;
      p.x += (to.x - p.x) * k * go; p.z += (to.z - p.z) * k * go; t.obj.quaternion.slerp(t.quat, k); p.y = y0 + (to.y - y0) * k * (d > 3 && to.y < y0 ? go * 0.35 : 1) + t.hop;
      const floor = support(t) + 0.006 - t.low(t.obj.quaternion); if (p.y < floor && (t.busy || d > 0.3)) p.y = floor; }
    for (const c of Object.values(canObjs)) { const y = c.home + c.lift, d = y - c.group.position.y; if (Math.abs(d) > 0.005) { c.group.position.y += d * damp(12, dt); setLid(c); } }
    for (const j of Object.values(ws.jars)) if (j.wob > 0) { j.wob = Math.max(0, j.wob - dt * 1.8); j.group.rotation.z = Math.sin(j.wob * 26) * j.wob * 0.13; }
    if (Math.abs(spinV) > 0.01) { table.rotation.y += spinV * dt; spinV *= Math.exp(-dt * 2.6); }
    gearSound(dt);
    if (shelf.queue.length && rig.settled) place(shelf.queue.shift());
    cues.update(dt);
    if ((sec += dt) > 0.25) { sec = 0; st.tick(); }
  };
  return ws;
}
