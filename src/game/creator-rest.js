// Apoio do ímã: mapas de altura do que está no tapete e do fundo da peça na mão. Montados uma vez por gesto, consultados a cada movimento.
import * as THREE from 'three';

const C = 0.22, R = 17, N = Math.ceil(2 * R / C) + 1, GAP = 0.02; // célula e alcance em cm
export const FLOOR = 0.2; // folga sobre o tapete: acima do plano da sombra de contato, senão a peça deitada escurece
const at = (v) => Math.round((v + R) / C);

// percorre a superfície visível de `obj` em coordenadas de `space`: put(x, z, y)
function sweep(obj, inv, put) {
  const m = new THREE.Matrix4(), P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], seen = new Set();
  const line = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (C * 0.9)); for (let i = 0; i <= n; i++) { const k = n ? i / n : 0; put(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, a.y + (b.y - a.y) * k); } if (!n) put(b.x, b.z, b.y); };
  const tri = (a, b, c) => {
    line(a, b); line(b, c); line(c, a); const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(d) < C * C * 0.5) return;
    const x0 = Math.ceil((Math.min(a.x, b.x, c.x) + R) / C), x1 = Math.floor((Math.max(a.x, b.x, c.x) + R) / C), z0 = Math.ceil((Math.min(a.z, b.z, c.z) + R) / C), z1 = Math.floor((Math.max(a.z, b.z, c.z) + R) / C);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const x = i * C - R, z = j * C - R, u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d; if (u >= 0 && v >= 0 && u + v <= 1) put(x, z, u * a.y + v * b.y + (1 - u - v) * c.y); }
  };
  const walk = (o) => {
    if (!o.visible) return;
    if (o.isMesh && o.name !== 'back' && o.geometry?.attributes.position && !(o.material.isMeshBasicMaterial && o.material.transparent)) {
      const key = `${o.geometry.id}:${o.parent.id}`; if (!seen.has(key)) {
        seen.add(key); m.multiplyMatrices(inv, o.matrixWorld); const a = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : a.count;
        for (let i = 0; i + 2 < n; i += 3) { for (let k = 0; k < 3; k++) P[k].fromBufferAttribute(a, ix ? ix.getX(i + k) : i + k).applyMatrix4(m); tri(...P); }
      }
    }
    for (const c of o.children) walk(c);
  };
  obj.updateWorldMatrix(true, true); walk(obj);
}

/** Devolve rest(x, z) → altura em que `obj` (na orientação atual) encosta no tapete ou no que houver embaixo. */
export function restField(space, obj, others) {
  space.updateWorldMatrix(true, false); const inv = space.matrixWorld.clone().invert(), top = new Float32Array(N * N).fill(-1e9);
  for (const o of others) sweep(o, inv, (x, z, y) => { const i = at(x), j = at(z); if (i >= 0 && j >= 0 && i < N && j < N && y > top[i * N + j]) top[i * N + j] = y; });
  const px = obj.position.x, py = obj.position.y, pz = obj.position.z, low = new Map(); let min = 1e9;
  sweep(obj, inv, (x, z, y) => { const i = Math.round((x - px) / C), j = Math.round((z - pz) / C), k = i * 4096 + j, q = y - py; if (q < min) min = q; const o = low.get(k); if (o === undefined || q < o[2]) low.set(k, [i, j, q]); });
  const cells = [...low.values()];
  return (x, z) => { let y = FLOOR - min; const a = at(x), b = at(z); for (const [i, j, q] of cells) { const u = a + i, w = b + j; if (u < 0 || w < 0 || u >= N || w >= N) continue; const t = top[u * N + w]; if (t - q + GAP > y) y = t - q + GAP; } return y; };
}
