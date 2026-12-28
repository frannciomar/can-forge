// Cabeça do jogador: um pivô fixo e três estações em leque. Cada vista é {t:[x,y,z] alvo local,
// el elevação, az azimute (graus), w/h quanto precisa caber em cm, min distância mínima}.
import * as THREE from 'three';

export const PIVOT_Z = 52;
export const STATIONS = ['left', 'center', 'right'];
const ANG = 68 * Math.PI / 180;
export const stationYaw = (id) => -(STATIONS.indexOf(id) - 1) * ANG;

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, D = Math.PI / 180;
const Y = new THREE.Vector3(0, 1, 0);

export function createRig(app) {
  const home = {
    left: { t: [0, 9, -7], el: 33, az: 0, w: 34, h: 46, min: 62 },
    center: { t: [0, 8, -5], el: 34, az: 0, w: 33, h: 46, min: 60 },
    right: { t: [0, 7, -4], el: 38, az: 0, w: 37, h: 46, min: 60 },
  };
  const focus = { left: null, center: null, right: null };
  const cur = {};
  const inset = { top: 0, bottom: 0, right: 0, t: 0, b: 0, r: 0 }; // faixas da tela cobertas pela interface, em px
  let yaw = 0, vel = 0, target = 0, dragging = false, zoom = 1, zoomT = 1, station = 'center', first = true, shift = 0, side = 0, vw = 0, vh = 0;
  const tmpP = new THREE.Vector3(), tmpT = new THREE.Vector3(), piv = new THREE.Vector3(0, 0, PIVOT_Z);

  const params = (id) => {
    const v = focus[id] || home[id], cam = app.camera;
    const th = Math.tan((cam.fov * D) / 2), tw = th * cam.aspect;
    // telas largas: sobra margem vertical para a interface
    const dist = Math.max(v.min || 0, (v.w / 2) / (tw * Math.max(0.5, 0.94 - inset.r / Math.max(1, innerWidth))), (v.h / 2) / (th * Math.min(cam.aspect > 1 ? 0.8 : 0.86, Math.max(0.42, 1 - (inset.t + inset.b) / Math.max(1, innerHeight)))));
    return [v.t[0], v.t[1], v.t[2], v.el, v.az || 0, dist];
  };
  const pose = (p, frac, outP, outT) => {
    const a = -frac * ANG, el = p[3] * D, az = p[4] * D, d = p[5] * zoom;
    outT.set(p[0], p[1], p[2] - PIVOT_Z);
    outP.set(p[0] + Math.sin(az) * Math.cos(el) * d, p[1] + Math.sin(el) * d, p[2] - PIVOT_Z + Math.cos(az) * Math.cos(el) * d);
    outT.applyAxisAngle(Y, a).add(piv); outP.applyAxisAngle(Y, a).add(piv);
  };

  const rig = {
    get station() { return station; },
    get yaw() { return yaw; },
    get settled() { return !dragging && Math.abs(yaw - target) < 0.04; },
    get dragging() { return dragging; },
    goto(id) {
      const i = STATIONS.indexOf(id);
      if (i < 0) return;
      target = i - 1;
      if (id !== station) { station = id; zoomT = 1; app.events.emit('station', { id }); app.audio?.play?.('whoosh', { volume: 0.35 }); }
    },
    step(d) { rig.goto(STATIONS[clamp(STATIONS.indexOf(station) + d, 0, 2)]); },
    // vista aproximada; null volta para a vista geral da estação
    setFocus(id, view) { focus[id] = view; zoomT = 1; },
    getFocus: (id) => focus[id],
    home,
    zoomBy(k) { zoomT = clamp(zoomT * k, 0.45, 1.35); },
    dragStart() { dragging = true; },
    drag(dxPx) { yaw = clamp(yaw - (dxPx / Math.max(300, Math.min(innerWidth, 620))) * 0.95, -1.18, 1.18); },
    dragEnd(vxPx) {
      dragging = false;
      const here = STATIONS.indexOf(station) - 1, off = yaw - here;
      let to = here;
      if (off > 0.2 || (off > 0.03 && vxPx < -350)) to = here + 1; else if (off < -0.2 || (off < -0.03 && vxPx > 350)) to = here - 1;
      rig.goto(STATIONS[clamp(to, -1, 1) + 1]);
    },
    /** Área livre: a cena se centraliza no que a interface deixa à mostra. */
    setInsets(top, bottom, right = 0) { inset.right = clamp(right, 0, innerWidth * 0.45); inset.top = clamp(top, 0, innerHeight * 0.24); inset.bottom = clamp(bottom, 0, innerHeight * 0.5); },
    // direção da câmera projetada, em coordenadas do mundo
    update(dt) {
      if (!app.camera) return;
      if (!dragging) { // mola criticamente amortecida
        const k = 60, c = 2 * Math.sqrt(k);
        vel += (k * (target - yaw) - c * vel) * dt; yaw += vel * dt;
      } else vel = 0;
      zoom = lerp(zoom, zoomT, 1 - Math.exp(-dt * 10));
      const s = first ? 1 : 1 - Math.exp(-dt * 5.2);
      for (const id of STATIONS) {
        const p = params(id);
        if (!cur[id]) cur[id] = p; else for (let i = 0; i < 6; i++) cur[id][i] = lerp(cur[id][i], p[i], s);
      }
      { const k = first ? 1 : 1 - Math.exp(-dt * 7); inset.t = lerp(inset.t, inset.top, k); inset.b = lerp(inset.b, inset.bottom, k); inset.r = lerp(inset.r, inset.right, k); const w = innerWidth, h = innerHeight, y = Math.round((inset.b - inset.t) / 2), x = Math.round(inset.r / 2); if (y !== shift || x !== side || w !== vw || h !== vh) { shift = y; side = x; vw = w; vh = h; app.camera.setViewOffset(w, h, x, y, w, h); } }
      first = false;
      const f = clamp(yaw, -1, 1), i = Math.min(1, Math.floor(f + 1)), k = f + 1 - i;
      const e = k * k * (3 - 2 * k), a = cur[STATIONS[i]], b = cur[STATIONS[i + 1]];
      pose(a.map((v, n) => lerp(v, b[n], e)), yaw, tmpP, tmpT);
      app.camera.position.copy(tmpP); app.camera.lookAt(tmpT); app.camera.updateMatrixWorld();
    },
    snap() { yaw = target; vel = 0; first = true; for (const id of STATIONS) delete cur[id]; zoom = zoomT; },
  };
  return rig;
}
