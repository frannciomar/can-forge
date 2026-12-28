// Sinais visuais dos gestos: trilha pontilhada, fita de progresso, anel pulsante, seta, dedo-fantasma, letreiros.
import * as THREE from 'three';
import { canvas, texture, glowTexture } from './textures.js';

export const CUE = '#ffd257', GOOD = '#7dffb0', BAD = '#ff7d5c', CYAN = '#7fe7ff';
const V = THREE.Vector3;

export function pathLength(pts) { let s = 0; const at = [0]; for (let i = 1; i < pts.length; i++) at.push(s += pts[i].distanceTo(pts[i - 1])); return { total: s, at }; }
export function resample(pts, step) {
  const { total, at } = pathLength(pts), n = Math.max(1, Math.round(total / step)), out = [];
  let k = 0;
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * total;
    while (k < at.length - 2 && at[k + 1] < s) k++;
    const l = at[k + 1] - at[k] || 1;
    out.push(pts[k].clone().lerp(pts[Math.min(k + 1, pts.length - 1)], Math.min(1, (s - at[k]) / l)));
  }
  return out;
}

// pontos que correm ao longo do caminho; os já feitos somem
export function dotPath(pts, { color = CUE, size = 7, step, overlay = true } = {}) {
  const { total } = pathLength(pts), P = resample(pts, step || Math.max(0.18, total / 90));
  const g = new THREE.BufferGeometry().setFromPoints(P);
  g.setAttribute('s', new THREE.Float32BufferAttribute(P.map((_, i) => i / Math.max(1, P.length - 1)), 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthTest: !overlay, depthWrite: false, toneMapped: false,
    uniforms: { uT: { value: 0 }, uP: { value: 0 }, uC: { value: new THREE.Color(color) }, uS: { value: size }, uA: { value: 1 }, uN: { value: P.length / 14 } },
    vertexShader: 'attribute float s; varying float vA; uniform float uT,uP,uS,uN; void main(){ float w=fract(s*uN-uT); vA=step(uP,s+.0001)*(.45+.55*smoothstep(.55,1.,w)); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=uS*(.75+.6*smoothstep(.6,1.,w)); }',
    fragmentShader: 'varying float vA; uniform vec3 uC; uniform float uA; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.32,d); if(a*vA<.02) discard; gl_FragColor=vec4(mix(uC*.12,uC,smoothstep(.46,.3,d)),a*vA*uA); }',
  });
  const o = new THREE.Points(g, m); o.renderOrder = 20; o.frustumCulled = false;
  o.userData = { set progress(v) { m.uniforms.uP.value = v; }, update(dt) { m.uniforms.uT.value += dt * 1.1; }, points: P };
  return o;
}

// fita fina (plano com normal n) que aparece de 0 a progress
export function ribbon(pts, normal, width = 0.12, color = '#fff', overlay = true) {
  const pos = [], ss = [], idx = [], t = new V(), b = new V(), { total, at } = pathLength(pts);
  pts.forEach((p, i) => {
    t.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(0, i - 1)]).normalize(); b.crossVectors(normal, t).normalize().multiplyScalar(width / 2);
    pos.push(p.x + b.x, p.y + b.y, p.z + b.z, p.x - b.x, p.y - b.y, p.z - b.z); const s = at[i] / (total || 1); ss.push(s, s);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(ss, 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ transparent: true, depthTest: !overlay, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, uniforms: { uP: { value: 0 }, uC: { value: new THREE.Color(color) }, uA: { value: 1 } },
    vertexShader: 'attribute float s; varying float vS; void main(){ vS=s; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying float vS; uniform float uP,uA; uniform vec3 uC; void main(){ if(vS>uP) discard; float hot=smoothstep(uP-.05,uP,vS); gl_FragColor=vec4(mix(uC,vec3(1.,.95,.7),hot),uA); }' });
  const o = new THREE.Mesh(g, m); o.renderOrder = 19; o.frustumCulled = false;
  o.userData = { set progress(v) { m.uniforms.uP.value = v; }, set alpha(v) { m.uniforms.uA.value = v; }, set color(c) { m.uniforms.uC.value.set(c); } };
  return o;
}

const ringTex = {};
function ringTexture(kind) {
  return (ringTex[kind] ||= texture(canvas(128, 128, (g) => {
    g.translate(64, 64); g.lineCap = 'round'; g.lineJoin = 'round';
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 6;
    g.strokeStyle = '#fff'; g.fillStyle = '#fff';
    if (kind === 'dot') { g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fill(); g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 44, 0, 7); g.stroke(); return; }
    if (kind === 'grab') { g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 46, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-9, s * 28); g.lineTo(0, s * 37); g.lineTo(9, s * 28); g.lineWidth = 6; g.stroke(); } return; }
    if (kind === 'spin') { g.lineWidth = 10; for (const a of [0, Math.PI]) { g.save(); g.rotate(a); g.beginPath(); g.arc(0, 0, 44, -1.1, 1.1); g.stroke(); g.translate(Math.cos(1.1) * 44, Math.sin(1.1) * 44); g.rotate(1.1 + Math.PI / 2 + 0.25); g.beginPath(); g.moveTo(-14, -14); g.lineTo(2, 0); g.lineTo(-14, 14); g.stroke(); g.restore(); } return; }
    if (kind === 'arrow') { g.lineWidth = 13; g.beginPath(); g.moveTo(-18, -34); g.lineTo(18, 0); g.lineTo(-18, 34); g.stroke(); return; }
    g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 46, 0, 7); g.stroke();
  })));
}

export function createCues(app) {
  const root = new THREE.Group(); root.name = 'cues'; app.scene.add(root);
  const live = new Set(), tmp = new V();
  const cues = {
    root,
    add(o) { root.add(o); live.add(o); return o; },
    remove(o) { if (!o) return null; live.delete(o); o.parent?.remove(o); o.traverse?.((c) => { c.geometry?.userData?.shared || c.geometry?.dispose?.(); if (c.material && !c.material.userData?.shared) c.material.dispose?.(); }); return null; },
    dots(pts, o) { return cues.add(dotPath(pts, o)); },
    ribbon(pts, n, w, c, ov) { return cues.add(ribbon(pts, n, w, c, ov)); },
    // marcador que mantém o mesmo tamanho na tela
    marker(kind = 'ring', color = CUE, px = 46, pulse = true) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTexture(kind), color, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
      s.renderOrder = 30; let t = 0; s.userData = { px, pulse, spin: kind === 'spin' ? -1.6 : 0, base: 1,
        update(dt) { t += dt; const u = s.userData, d = app.camera.position.distanceTo(s.getWorldPosition(tmp)), h = 2 * d * Math.tan(app.camera.fov * Math.PI / 360) / app.canvas.clientHeight; const k = u.pulse ? 1 + 0.13 * Math.sin(t * 5) : 1; s.scale.setScalar(h * u.px * k * u.base); if (u.spin) s.material.rotation += u.spin * dt; } };
      return cues.add(s);
    },
    // dedo-fantasma: percorre o gesto pedido quando o jogador hesita
    demo(pts, { period = 1.7, loop = false } = {}) {
      const g = new THREE.Group(), dots = [], { total, at } = pathLength(pts); let t = 0;
      for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: i ? '#ffe7a6' : '#ffffff', transparent: true, depthTest: false, depthWrite: false, toneMapped: false, opacity: 0 })); s.renderOrder = 28; g.add(s); dots.push(s); }
      const where = (k, out) => { const d = k * total; let i = 0; while (i < at.length - 2 && at[i + 1] < d) i++; return out.lerpVectors(pts[i], pts[i + 1], Math.min(1, (d - at[i]) / ((at[i + 1] - at[i]) || 1))); };
      g.userData = { wait: 2.2, update(dt) {
        const on = app.workshop?.input?.idle > g.userData.wait && g.visible; t = on ? t + dt : 0;
        dots.forEach((s, i) => {
          const raw = (t / period) - i * 0.022, c = raw - Math.floor(raw), k = loop ? c : Math.min(1, c * 1.25); where(k * k * (3 - 2 * k), s.position);
          const d = app.camera.position.distanceTo(s.position) * 0.0011, fade = loop ? 1 : Math.min(1, c * 8) * Math.min(1, (1 - c) * 6);
          s.scale.setScalar(d * (i ? 30 - i * 3 : 46)); s.material.opacity = on && raw > 0 ? fade * (i ? 0.45 - i * 0.05 : 0.95) * Math.min(1, t * 3) : 0;
        }); } };
      return cues.add(g);
    },
    // brilho sobre um objeto (ferramenta que deve ser usada agora)
    halo(obj, { color = CUE, px = 88, off = [0, 0, 0] } = {}) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); let t = 0; s.renderOrder = 15;
      s.userData.update = (dt) => { t += dt; obj.getWorldPosition(s.position); s.position.x += off[0]; s.position.y += off[1]; s.position.z += off[2]; const d = app.camera.position.distanceTo(s.position); s.scale.setScalar(d * 0.0011 * px * (1 + 0.15 * Math.sin(t * 4))); s.material.opacity = 0.35 + 0.2 * Math.sin(t * 4); };
      return cues.add(s);
    },
    update(dt) { for (const o of live) if (o.visible) o.userData.update?.(dt); },
  };
  return cues;
}

// material holográfico do encaixe
export function ghostMaterial(color = CYAN) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(color) }, uA: { value: 0.62 } },
    vertexShader: 'varying vec3 vN,vV,vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 v=viewMatrix*w; vV=-normalize(v.xyz); vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*v; }',
    fragmentShader: 'varying vec3 vN,vV,vW; uniform float uT,uA; uniform vec3 uC; void main(){ float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),1.6); float l=.5+.5*sin(vW.y*7.-uT*4.); gl_FragColor=vec4(uC*(.7+f),(.22+.6*f+.12*l)*uA*(.8+.2*sin(uT*3.2))); }' });
  m.userData.shared = true;
  return m;
}
