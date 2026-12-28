// Ponteiro único para dedo, caneta e mouse. Prioridade: gesto ativo → objetos tocáveis → girar tapete / virar a cabeça.
import * as THREE from 'three';

const TAP_PX = 13, TAP_MS = 550;

export function createInput(app, rig) {
  const el = app.canvas, ray = new THREE.Raycaster(), v = new THREE.Vector3(), ndc = new THREE.Vector2();
  const pts = new Map(), hot = new Set();
  let cap = null, main = null, pinch = null, enabled = true, menuOpen = false, lastTouch = performance.now();
  const plane = new THREE.Plane();
  el.style.touchAction = 'none'; el.style.userSelect = 'none'; el.style.webkitUserSelect = 'none';

  const rect = () => el.getBoundingClientRect();
  const input = {
    mode: null,          // gesto da etapa atual: {down,move,up,pinch,wheel}
    fallback: null,      // {down(p) → handler|null} p.ex. girar o tapete
    hot,
    get idle() { return cap ? 0 : (performance.now() - lastTouch) / 1000; },
    get active() { return !!cap; },
    get enabled() { return enabled && !menuOpen; },
    setEnabled(b) { enabled = b; if (!b) input.cancel(); },
    add(entry) { hot.add(entry); return () => hot.delete(entry); },
    project(world) { const r = rect(); v.copy(world).project(app.camera); return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height, behind: v.z > 1 }; },
    dist(p, world) { const q = input.project(world); return q.behind ? Infinity : Math.hypot(q.x - p.x, q.y - p.y); },
    // interseção do raio com um plano; null se paralelo
    hit(p, normal, point) { plane.setFromNormalAndCoplanarPoint(normal, point); return p.ray.intersectPlane(plane, new THREE.Vector3()); },
    // plano de frente para a câmera passando por um ponto; dyPx sobe o ponto acima do dedo
    hitFacing(p, point, dyPx = 0) {
      const q = make({ clientX: p.cx, clientY: p.cy - dyPx }), n = app.camera.getWorldDirection(new THREE.Vector3());
      return input.hit(q, n, point);
    },
    // raio da câmera por um ponto da tela, no formato que raycast() espera
    rayAt(x, y) { const r = rect(); ndc.set((x / r.width) * 2 - 1, 1 - (y / r.height) * 2); ray.setFromCamera(ndc, app.camera); return { ray: ray.ray.clone() }; },
    pxPerCm(world) { const d = app.camera.position.distanceTo(world); return rect().height / (2 * d * Math.tan(app.camera.fov * Math.PI / 360)); },
    raycast(p, obj, recursive = true) { ray.ray.copy(p.ray); ray.near = 0; ray.far = 500; return ray.intersectObject(obj, recursive); },
    cancel() { if (cap) { cap.cancel?.(main); cap = null; } main = null; pinch = null; pts.clear(); },
    vibrate(ms) { try { if (app.settings.haptics !== false && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(ms); } catch { /* sem vibração */ } },
  };
  function make(e, prev) {
    const r = rect(), x = e.clientX - r.left, y = e.clientY - r.top;
    ndc.set((x / r.width) * 2 - 1, 1 - (y / r.height) * 2);
    ray.setFromCamera(ndc, app.camera);
    const now = performance.now();
    const p = prev || { sx: x, sy: y, t0: now, path: 0, vx: 0, vy: 0, x, y, t: now, type: e.pointerType };
    p.dx = x - p.x; p.dy = y - p.y;
    const dt = Math.max(1, now - p.t) / 1000;
    if (prev) { const k = 0.35; p.vx += ((p.dx / dt) - p.vx) * k; p.vy += ((p.dy / dt) - p.vy) * k; }
    p.path += Math.hypot(p.dx, p.dy); p.x = x; p.y = y; p.t = now; p.cx = e.clientX; p.cy = e.clientY; p.w = r.width; p.h = r.height;
    p.ray = ray.ray.clone();
    return p;
  }
  // alvo tocável mais próximo: malha primeiro, depois um raio generoso em pixels
  function pick(p, solid = false) { // solid: só vale tocar a malha
    let best = null, bd = Infinity;
    for (const h of hot) {
      if (h.enabled && !h.enabled()) continue;
      if (h.station && h.station !== rig.station) continue;
      const o = typeof h.obj === 'function' ? h.obj() : h.obj;
      if (!o || !o.visible) continue;
      const c = h.point ? h.point(v.clone()) : o.getWorldPosition(new THREE.Vector3());
      const px = input.dist(p, c), r = solid ? -1 : h.px ?? 34;
      let d = px < r ? 60 + px : Infinity;
      if (d === Infinity || h.mesh !== false) { const hit = input.raycast(p, o)[0]; if (hit) d = Math.min(d, (h.bias || 0) + px * 0.15); }
      if (d < Infinity) d -= (h.priority || 0) * 100;
      if (d < bd) { bd = d; best = h; }
    }
    return best;
  }
  const turner = () => ({ down() { rig.dragStart(); }, move(p) { rig.drag(p.dx); }, up(p) { rig.dragEnd(performance.now() - p.t > 90 ? 0 : p.vx); }, cancel() { rig.dragEnd(0); } });
  const swap = (h, p) => { cap = h; h.down?.(p); };

  function capture(p) {
    // na beirada da tela, um objeto sob o dedo ainda ganha; só o vazio vira a cabeça
    const edge = 14, rim = p.x < edge || p.x > p.w - edge;
    if (rim && !pick(p, true)) return swap(turner(), p);
    if (!rim && input.mode?.down && rig.settled) { const r = input.mode.down(p); if (r) { cap = r === true ? input.mode : r; return; } }
    const h = pick(p);
    if (h) {
      const held = h; h.press?.(p);
      cap = {
        move(q) {
          if (held.drag) { const r = held.drag(q); if (r) swap(r === true ? held : r, q); if (r || r === undefined) return; }
          if (Math.hypot(q.x - q.sx, q.y - q.sy) > (q.type === 'mouse' ? TAP_PX : 19)) { held.release?.(q); fallback(q); }
        },
        up(q) { held.release?.(q); if (q.t - q.t0 < TAP_MS + 300 && Math.hypot(q.x - q.sx, q.y - q.sy) <= TAP_PX * 1.6 + 1) held.tap?.(q); },
        cancel(q) { held.release?.(q); },
      };
      return;
    }
    cap = { move(q) { if (Math.hypot(q.x - q.sx, q.y - q.sy) > 7) fallback(q); }, up(q) { input.onBlank?.(q); } };
  }
  function fallback(p) { const f = input.fallback?.(p); swap(f || turner(), p); }

  const down = (e) => {
    if (e.button > 0) return;
    app.audio?.unlock?.(); lastTouch = performance.now();
    if (!input.enabled) return;
    e.preventDefault?.();
    try { el.setPointerCapture(e.pointerId); } catch { /* evento sintético */ }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {
      cap?.cancel?.(main); cap = null; main = null;
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) };
      return;
    }
    if (pts.size > 2) return;
    main = make(e); main.id = e.pointerId; capture(main);
  };
  const move = (e) => {
    if (pinch && pts.has(e.pointerId)) {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size < 2) return;
      const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(b.y - a.y, b.x - a.x);
      let da = an - pinch.a; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
      const k = d / Math.max(20, pinch.d);
      if (!input.mode?.pinch?.(k, da)) rig.zoomBy(1 / k);
      pinch = { d, a: an };
      return;
    }
    if (!main || e.pointerId !== main.id) { input.onHover?.(e.pointerType === 'mouse' ? make(e) : null); return; }
    // eventos coalescidos deixam o traço fiel no toque rápido
    const list = e.getCoalescedEvents?.() || [];
    for (const c of list.length ? list : [e]) { make(c, main); if (cap) cap.move?.(main); }
    lastTouch = performance.now();
  };
  const up = (e) => {
    pts.delete(e.pointerId);
    if (pinch) { if (pts.size < 2) pinch = null; if (!pts.size) main = null; return; }
    if (!main || e.pointerId !== main.id) return;
    const c = cap; cap = null; const p = main; main = null; lastTouch = performance.now();
    if (e.type === 'pointercancel') c?.cancel ? c.cancel(p) : c?.up?.(p); else { p.t = p.t || 0; const t = performance.now(); if (t - p.t > 90) { p.vx = 0; p.vy = 0; } p.t = t; c?.up?.(p); }
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('wheel', (e) => {
    if (!input.enabled) return;
    e.preventDefault(); lastTouch = performance.now();
    if (e.ctrlKey) return rig.zoomBy(1 + e.deltaY * 0.01);
    if (!input.mode?.wheel?.(e.deltaY, make(e))) input.onWheel?.(e.deltaY);
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (!input.enabled || /input|textarea|select/i.test(e.target?.tagName || '')) return;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (mod) { if (k === 'd') { e.preventDefault(); input.onKey?.('duplicate'); } return; }
    if (k === 'a' || k === 'arrowleft') rig.step(-1); else if (k === 'd' || k === 'arrowright') rig.step(1); else input.onKey?.(k);
  });
  app.events.on('menu', ({ open }) => { menuOpen = open; if (open) input.cancel(); });
  return input;
}
