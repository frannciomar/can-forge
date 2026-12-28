import * as THREE from 'three';
import { createSheetPart } from './sheet.js';
import { buildHardware } from '../scene/hardware.js';
import { mergeByMaterial, meshesFrom } from './geo.js';

const RAD = Math.PI / 180;
const FALLBACK_CAN = 'ruby-cola';

/** Constrói a peça já conformada (sem aplicar place). */
export function buildPart(part, { canId = FALLBACK_CAN, quality = 'medium' } = {}) {
  let g;
  try {
    g = part.kind === 'hardware' ? buildHardware(part, { canId, quality }) : createSheetPart(part, { canId, quality });
  } catch (err) {
    console.error(`[canforge] peça "${part.id}" falhou:`, err);
    g = new THREE.Group();
  }
  g.name = part.id;
  g.userData.part = part;
  g.userData.canId = canId;
  return g;
}

/** Aplica place: espelha em X (geometria local), gira (XYZ, graus) e posiciona. */
export function placePart(group, part) {
  const pl = part.place || {}, pos = pl.pos || [0, 0, 0], rot = pl.rot || [0, 0, 0];
  group.position.set(pos[0], pos[1], pos[2]);
  group.rotation.set(rot[0] * RAD, rot[1] * RAD, rot[2] * RAD, 'XYZ');
  group.scale.set(pl.mirrorX ? -1 : 1, 1, 1);
  group.updateMatrix();
  return group;
}

/** Monta o modelo inteiro (ou só as `count` primeiras peças) com pivôs móveis.
 *  place.pos é sempre em coordenadas do modelo, mesmo em peça de grupo (o pivô é descontado aqui).
 *  merge:true funde tudo por material dentro de cada grupo móvel (poucos draw calls; ideal para estante e qualidade baixa). */
export function buildModel(model, { defaultCan = FALLBACK_CAN, canByPart = {}, quality = 'medium', count = Infinity, merge = false } = {}) {
  const root = new THREE.Group();
  root.name = model.id || 'model';
  const groups = {}, parts = {};
  for (const [id, g] of Object.entries(model.groups || {})) {
    const o = new THREE.Group();
    o.name = `group:${id}`;
    o.position.fromArray(g.pivot || [0, 0, 0]);
    o.userData.motion = { kind: g.kind || 'wheel', axis: new THREE.Vector3(...(g.axis || [1, 0, 0])).normalize(), ratio: g.ratio ?? 1, phase: g.phase ?? Object.keys(groups).length * 0.9, amp: g.amp ?? 12, angle: 0 };
    groups[id] = o;
  }
  for (const [id, g] of Object.entries(model.groups || {})) {
    const parent = g.parent && groups[g.parent];
    if (parent) { groups[id].position.sub(new THREE.Vector3(...(model.groups[g.parent].pivot || [0, 0, 0]))); parent.add(groups[id]); } else root.add(groups[id]);
  }
  model.parts.slice(0, count).forEach((part) => {
    const m = placePart(buildPart(part, { canId: canByPart[part.id] || part.can || defaultCan, quality }), part);
    const g = part.group && groups[part.group];
    if (g) { m.position.sub(new THREE.Vector3(...(model.groups[part.group].pivot || [0, 0, 0]))); g.add(m); } else root.add(m);
    parts[part.id] = m;
  });
  if (merge) {
    for (const o of [root, ...Object.values(groups)]) {
      const own = o.children.filter((c) => c.userData.part), tmp = new THREE.Group();
      own.forEach((c) => tmp.add(c));
      meshesFrom(mergeByMaterial(tmp), o);
      own.forEach((c) => c.userData.api?.dispose());
    }
  }
  root.userData = { model, groups, parts: merge ? {} : parts, time: 0 };
  return root;
}

const SPEED = { wheel: 3, prop: 22, turbine: 16, gear: 1.6 };
/** Gira rodas/hélices/turbinas/engrenagens e balança juntas. */
export function animateModel(group, dt, speed = 1) {
  const u = group.userData;
  if (!u.groups) return;
  u.time = (u.time || 0) + dt * speed;
  for (const o of Object.values(u.groups)) {
    const m = o.userData.motion;
    m.angle = m.kind === 'joint' ? Math.sin(u.time * 2.2 + m.phase) * m.amp * RAD * Math.min(1, Math.abs(speed)) : m.angle + (SPEED[m.kind] ?? 3) * m.ratio * dt * speed;
    o.quaternion.setFromAxisAngle(m.axis, m.angle);
  }
}
