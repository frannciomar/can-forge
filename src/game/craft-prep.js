// Preparo da lata (esquerda): abrir → costura → desenrolar → alisar. Quatro gestos, uns 10 segundos.
import * as THREE from 'three';
import { createCan } from '../sheet/can.js';
import { CAN_BY_ID } from '../data/cans.js';
import { makeBlobShadow } from '../render/gfx.js';
import { V, clamp, lerp, circleGesture, UP } from './craft-kit.js';

export function startPrep(ctx, canId, done) {
  const { app, ws } = ctx, { cues, input, tools } = ws, def = CAN_BY_ID[canId];
  const can = createCan(canId, { quality: app.settings.quality }), api = can.userData.api, holder = new THREE.Group();
  holder.add(can); app.scene.add(holder);
  const shade = makeBlobShadow(def.r * 3.4, def.r * 3.4, 0.55); shade.visible = false; app.scene.add(shade); // sombra de contato só enquanto a lata está em pé
  const base = ws.toWorld('left', ws.PAD), qBase = ws.quat('left');
  const slot = ws.cans[canId];
  holder.quaternion.copy(qBase);
  if (slot) holder.position.copy(ws.toWorld('left', [slot.slot[0], slot.home, slot.slot[2] + 4])); else holder.position.copy(base).y += 14;
  const W = api.width || def.r * Math.PI * 2, H = api.height || def.h;
  let step = null, marks = [], dead = false, wait = true;
  const view = (k) => ({ can: { t: [0, H * 0.5 + 0.5, 7], el: 38, az: 0, w: 17, h: H + 15, min: 34 }, sheet: { t: [0, 0.6, 6.4], el: 55, az: 0, w: W + 4, h: H + 12, min: 34 } })[k];
  const stage = { station: 'left', kind: 'prep', canId, view: view('can'), mode: null, dispose() { dead = true; clear(); Object.values({ a: tools.opener, b: tools.seam, c: tools.roller }).forEach((t) => t.rest()); ['scrape', 'roll', 'crease'].forEach((n) => ctx.loop(n, false)); app.scene.remove(holder); app.scene.remove(shade); shade.geometry.dispose(); shade.material.dispose(); api.dispose?.(); } };
  const clear = () => { marks.forEach((m) => cues.remove(m)); marks = []; };
  const mark = (...m) => { marks.push(...m); };
  const world = (x, y, z) => holder.localToWorld(new V(x, y, z));
  const near = (p, pt, r) => input.dist(p, pt) < r;
  const setView = (k) => { stage.view = view(k); ctx.refocus('left'); };
  const poof = (k, pt, c) => app.gfx?.particles?.[k]?.(pt, c);

  function open() {
    ctx.hint('craft.open'); ctx.tool('opener');
    const top = () => world(0, H, 0), ring = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; ring.push(world(Math.sin(a) * def.r * 1.12, H + 0.15, Math.cos(a) * def.r * 1.12)); }
    const spin = cues.marker('spin', undefined, 74); spin.position.copy(top()); const dots = cues.dots(ring, { size: 7 }), demo = cues.demo(ring, { loop: true, period: 1.9 }); mark(spin, dots, demo);
    let ang = 0;
    const place = () => { const p = world(Math.sin(ang) * def.r * 0.98, H - 0.25, Math.cos(ang) * def.r * 0.98); tools.opener.to(p, ws.quat('left', [-0.32, ang, 0])); };
    place();
    const g = circleGesture(() => input.project(top()), 1.15, (t, a) => { ang = -a + Math.PI / 2; place(); dots.userData.progress = t; api.setOpen?.(t * 0.12); if (Math.random() < 0.35) poof('sparks', tools.opener.pos.clone()); if (t >= 1) finish(); });
    const finish = () => { if (step.closed) return; step.closed = true; clear(); ctx.loop('scrape', false); ctx.play('can-open'); input.vibrate(18); tools.opener.rest(); poof('glint', top()); ws.tween(0.75, (k) => api.setOpen?.(lerp(0.12, 1, k)), () => !dead && slit()); };
    step = { down(p) { if (!near(p, top(), 190)) return false; g.reset(); g.feed({ ...p, dx: 0, dy: 0 }); ctx.loop('scrape', true); return true; }, move(p) { g.feed(p); }, up() { ctx.loop('scrape', false); }, cancel() { ctx.loop('scrape', false); } };
  }
  let turn = 0; const seam = -(api.seamAngle || 0);
  function slit() { // vira a costura para o jogador
    const s = Math.atan2(Math.sin(seam), Math.cos(seam)); ws.tween(0.45, (k) => { turn = s * k; can.rotation.set(0, turn, 0); }, () => !dead && cutSeam());
  }
  function cutSeam() {
    ctx.hint('craft.slit'); ctx.tool('knife');
    const zf = def.r + 0.06, a = world(0, H - 0.4, zf), b = world(0, 0.5, zf), line = [a, a.clone().lerp(b, 0.5), b], dots = cues.dots(line, { size: 8 }), kerf = cues.ribbon(line, new V(0, 0, 1).applyQuaternion(qBase), 0.13, '#1b1b1d'), m = cues.marker('grab', undefined, 50), demo = cues.demo(line);
    m.position.copy(a); mark(dots, kerf, m, demo);
    let t = 0; const put = () => { const p = a.clone().lerp(b, t); m.position.copy(p); tools.seam.to(p, ws.quat('left', [0.5, 0, 0])); }; put();
    const finish = () => { if (step.closed) return; step.closed = true; clear(); ctx.loop('scrape', false); ctx.play('snip'); input.vibrate(14); tools.seam.rest(); ws.tween(0.35, (k) => api.setSlit?.(k), () => !dead && unroll()); };
    step = { down(p) { const q = input.project(a.clone().lerp(b, t)), c = input.project(a.clone().lerp(b, 0.5)); if (Math.abs(p.x - c.x) > 120 || Math.abs(p.y - c.y) > 260) return false; step.off = Math.min(0, q.y - p.y); ctx.loop('scrape', true); return true; },
      move(p) { if (step.closed) return; const A = input.project(a), B = input.project(b), want = clamp((p.y + (step.off || 0) - A.y) / (B.y - A.y), 0, 1); if (want > t) { t = Math.min(want, t + 0.14); put(); dots.userData.progress = kerf.userData.progress = t; api.setSlit?.(t * 0.3); poof('sparks', m.position.clone()); } if (t > 0.94) finish(); },
      up() { ctx.loop('scrape', false); }, cancel() { ctx.loop('scrape', false); } };
  }
  // a chapa abre em pé e deita na bancada enquanto desenrola
  const lay = (t) => { const k = t * t * (3 - 2 * t), q = new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), -Math.PI / 2 * k); can.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(UP, turn * (1 - Math.min(1, t * 1.6)))); can.position.set(0, lerp(0, 0.3, k), lerp(0, H / 2, k)); };
  function unroll() {
    ctx.hint('craft.unroll'); ctx.tool('hands'); setView('sheet');
    let t = 0, sgn = 0; const L = () => world(-lerp(def.r, W / 2, t), lerp(H / 2, 0.8, t), lerp(def.r, 0, t)), R = () => world(lerp(def.r, W / 2, t), lerp(H / 2, 0.8, t), lerp(def.r, 0, t));
    const a = cues.marker('grab', undefined, 54), b = cues.marker('grab', undefined, 54); a.material.rotation = b.material.rotation = Math.PI / 2; const demo = cues.demo([world(def.r * 0.4, H * 0.5, def.r + 0.5), world(W * 0.5, 1, 1)]); mark(a, b, demo);
    const put = () => { a.position.copy(L()); b.position.copy(R()); }; put();
    const set = (v) => { t = v; shade.material.opacity = 0.55 * Math.max(0, 1 - t * 3); api.setUnroll?.(t); lay(t); put(); };
    const finish = () => { if (step.closed) return; step.closed = true; clear(); ctx.loop('crease', false); const s = t; ws.tween(0.3, (k) => { t = lerp(s, 1, k); api.setUnroll?.(t); lay(t); }, () => { ctx.play('clink'); input.vibrate(10); if (!dead) roll(); }); };
    step = { down(p) { if (p.y < p.h * 0.12) return false; sgn = p.x < p.w / 2 ? -1 : 1; if (!near(p, world(0, 2, 0), Math.max(200, p.w * 0.46))) return false; ctx.loop('crease', true); return true; },
      move(p) { if (step.closed) return; const d = Math.abs(p.sx - p.w / 2) < 36 ? Math.abs(p.dx) : p.dx * sgn; set(clamp(t + d / Math.min(210, p.w * 0.5), 0, 1)); if (t > 0.93) finish(); }, up() { ctx.loop('crease', false); }, cancel() { ctx.loop('crease', false); } };
  }
  function roll() {
    ctx.hint('craft.roll'); ctx.tool('roller'); setView('sheet');
    const y = 0.5, L = world(-W * 0.42, y, 0), R = world(W * 0.42, y, 0), demo = cues.demo([L, R, L], { period: 2.2 }), m1 = cues.marker('arrow', undefined, 40), m2 = cues.marker('arrow', undefined, 40); demo.userData.wait = 0.9;
    m1.position.copy(world(-W * 0.5 - 1.2, 0.6, 0)); m1.material.rotation = Math.PI; m2.position.copy(world(W * 0.5 + 1.2, 0.6, 0)); mark(demo, m1, m2);
    let t = 0, x = 0, ang = 0; const q = () => ws.quat('left', [0, Math.PI / 2, 0]).multiply(new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), 0)); const put = () => tools.roller.to(world(x, 0.42, 0), q()); put();
    const finish = () => { if (step.closed) return; step.closed = true; clear(); ctx.loop('roll', false); tools.roller.rest(); api.setFlat?.(1); ctx.play('ding'); input.vibrate(16); poof('glint', world(0, 0.6, 0)); store(); };
    step = { down(p) { const h = input.hit(p, UP, world(0, 0.4, 0)); if (!h) return false; const l = holder.worldToLocal(h); if (Math.abs(l.x) > W / 2 + 4 || Math.abs(l.z) > H / 2 + 6) return false; x = clamp(l.x, -W / 2, W / 2); put(); ctx.loop('roll', true); return true; },
      move(p) { if (step.closed) return; const h = input.hit(p, UP, world(0, 0.4, 0)); if (!h) return; const l = holder.worldToLocal(h), nx = clamp(l.x, -W / 2, W / 2), d = Math.abs(nx - x); ang += nx - x; tools.roller.obj.userData.roll?.(nx - x); x = nx; put(); t = clamp(t + d / (W * 1.75), 0, 1); api.setFlat?.(t); if (d > 0.4 && Math.random() < 0.2) poof('dust', world(x, 0.5, H * 0.3)); if (t >= 1) finish(); },
      up() { ctx.loop('roll', false); }, cancel() { ctx.loop('roll', false); } };
  }
  function store() {
    app.events.emit('can:prepared', { canId });
    ws.tween(0.35, () => {}, () => {
      if (dead) return; stage.mode = null;
      done(canId);
      ws.fly(holder, ws.rack.getWorldPosition(new V()).add(new V(0, 3, 0)), { sec: 0.85, lift: 12, scale: 0.55, done: () => { dead || stage.dispose(); ctx.sheetsChanged(); ctx.play('clink'); } });
    });
  }
  stage.mode = { down(p) { if (wait || !step || step.closed) return false; const s = step, r = s.down(p); return r ? { move: (q) => s === step && !s.closed && s.move(q), up: (q) => s.up(q), cancel: (q) => s.cancel(q) } : false; } };
  ctx.play('clink'); ws.fly(holder, base, { sec: 0.8, lift: 3, done: () => { wait = false; shade.position.copy(base); shade.visible = true; ctx.play('tap', { volume: 0.5 }); if (!dead) open(); } });
  return stage;
}
