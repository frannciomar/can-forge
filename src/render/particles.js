// Partículas leves em lote único: faíscas (riscos aditivos), pó de lixa, brilhos e aparas de metal instanciadas.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);

export function createParticles(scene) {
  let scale = 1;
  const root = new THREE.Group(); root.name = 'particles'; root.userData.noPick = true; scene.add(root);

  // ---- pontos: pó e brilho ----
  const N = 420, pts = Array.from({ length: N }, () => ({ life: 0, v: new THREE.Vector3(), p: new THREE.Vector3() }));
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 4), size = new Float32Array(N), kind = new Float32Array(N);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('tint', new THREE.BufferAttribute(col, 4)); pg.setAttribute('size', new THREE.BufferAttribute(size, 1)); pg.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
  const pm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { px: { value: 800 } },
    vertexShader: 'attribute vec4 tint; attribute float size, kind; varying vec4 vC; varying float vK; uniform float px; void main(){ vC=tint; vK=kind; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(size*px/-m.z,0.,160.); }',
    fragmentShader: `varying vec4 vC; varying float vK; void main(){ vec2 p=gl_PointCoord*2.-1.; float d=length(p); float a;
      if(vK>.5){ float s=max(0.,1.-abs(p.x)*9.)*max(0.,1.-abs(p.y))+max(0.,1.-abs(p.y)*9.)*max(0.,1.-abs(p.x)); a=s*s*.9+exp(-d*d*18.); } else a=smoothstep(1.,.1,d);
      if(a*vC.a<.004) discard; gl_FragColor=vec4(vC.rgb,min(1.,a*vC.a));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const points = new THREE.Points(pg, pm); points.frustumCulled = false; points.visible = false; points.raycast = () => {}; root.add(points);

  // ---- riscos: faíscas ----
  const M = 110, sp = Array.from({ length: M }, () => ({ life: 0, v: new THREE.Vector3(), p: new THREE.Vector3() }));
  const lp = new Float32Array(M * 6), lc = new Float32Array(M * 6), lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('color', new THREE.BufferAttribute(lc, 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
  lines.frustumCulled = false; lines.visible = false; lines.raycast = () => {}; root.add(lines);

  // ---- aparas enroladas ----
  const K = 48, sh = Array.from({ length: K }, () => ({ life: 0, v: new THREE.Vector3(), p: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 1, floor: 0 }));
  const seg = 9, sv = [], si = [];
  for (let i = 0; i <= seg; i++) { const a = (i / seg) * 5.2, q = 0.1 + i * 0.008; for (const y of [0, 0.09]) sv.push(Math.cos(a) * q, y + i * 0.014, Math.sin(a) * q); if (i) { const b = i * 2; si.push(b - 2, b - 1, b, b, b - 1, b + 1); } }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sv, 3)); sg.setIndex(si); sg.computeVertexNormals();
  const shav = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide, envMapIntensity: 1.3 }), K);
  shav.frustumCulled = false; shav.visible = false; shav.raycast = () => {}; shav.setColorAt(0, new THREE.Color(1, 1, 1)); root.add(shav);

  const tmp = new THREE.Object3D(), c = new THREE.Color(), off = new THREE.Vector3();
  const take = (arr) => arr.find((q) => q.life <= 0) || arr[(Math.random() * arr.length) | 0];
  const count = (n) => Math.max(1, Math.round(n * scale));

  return {
    setScale(s) { scale = s; },
    setPixels(h, fov) { pm.uniforms.px.value = h / (2 * Math.tan((fov * Math.PI) / 360)); },
    /** p: Vector3 no mundo; dir opcional orienta o leque. */
    sparks(p, { n = 14, dir, power = 1 } = {}) {
      for (let i = 0; i < count(n); i++) { const q = take(sp); q.max = q.life = rand(0.18, 0.55); q.p.copy(p); q.v.set(rand(-1, 1), rand(0.1, 1.3), rand(-1, 1)).normalize().multiplyScalar(rand(14, 46) * power); if (dir) q.v.addScaledVector(dir, 22 * power); }
      lines.visible = true;
    },
    dust(p, { n = 10, color = '#cfcac0' } = {}) {
      c.set(color);
      for (let i = 0; i < count(n); i++) { const q = take(pts); q.kind = 0; q.max = q.life = rand(0.6, 1.7); q.p.copy(p); q.p.x += rand(-0.4, 0.4); q.p.z += rand(-0.4, 0.4); q.v.set(rand(-3, 3), rand(0.6, 4.2), rand(-3, 3)); q.s = rand(0.08, 0.34); q.a = rand(0.1, 0.32); q.g = -2.4; q.c = [c.r, c.g, c.b]; }
      points.visible = true;
    },
    glint(p, { size: s = 2.2, color = '#fff6e0', n = 1 } = {}) {
      c.set(color);
      for (let i = 0; i < n; i++) { const q = take(pts); q.kind = 1; q.max = q.life = rand(0.35, 0.6); q.p.copy(p); if (n > 1) q.p.add(off.set(rand(-1.5, 1.5), rand(0, 1), rand(-1.5, 1.5))); q.v.set(0, 0.6, 0); q.s = s * rand(0.7, 1.1); q.a = 1; q.g = 0; q.c = [c.r * 1.6, c.g * 1.6, c.b * 1.6]; }
      points.visible = true;
    },
    shavings(p, color = '#d9dcdf', { n = 4, floor = 0 } = {}) {
      for (let i = 0; i < count(n); i++) { const q = take(sh), k = sh.indexOf(q); q.max = q.life = rand(1.6, 3); q.p.copy(p); q.floor = floor; q.v.set(rand(-7, 7), rand(5, 14), rand(-7, 7)); q.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); q.r.set(rand(0, 6), rand(0, 6), 0); q.s = rand(0.45, 1.25); shav.setColorAt(k, c.set(Math.random() < 0.45 ? '#e2e5e8' : color)); }
      shav.instanceColor.needsUpdate = true; shav.visible = true;
    },
    update(dt) {
      if (points.visible) {
        let on = false;
        pts.forEach((q, i) => {
          if (q.life > 0) { q.life -= dt; on = true; q.v.multiplyScalar(1 - 2.2 * dt); q.v.y += q.g * dt; q.p.addScaledVector(q.v, dt); if (!q.kind && q.p.y < 0.03) { q.p.y = 0.03; q.v.multiplyScalar(0.4); } }
          const t = Math.max(0, q.life / (q.max || 1)), f = q.kind ? Math.sin(t * Math.PI) : Math.min(1, t * 2);
          pos.set([q.p.x, q.p.y, q.p.z], i * 3); if (q.c) col.set([...q.c, q.a * f], i * 4); size[i] = q.life > 0 ? q.s * (q.kind ? f : 1.6 - t * 0.6) : 0; kind[i] = q.kind || 0;
        });
        for (const k of ['position', 'tint', 'size', 'kind']) pg.attributes[k].needsUpdate = true;
        points.visible = on;
      }
      if (lines.visible) {
        let on = false;
        sp.forEach((q, i) => {
          if (q.life > 0) { q.life -= dt; on = true; q.v.y -= 60 * dt; q.v.multiplyScalar(1 - 1.6 * dt); q.p.addScaledVector(q.v, dt); if (q.p.y < 0.04 && q.v.y < 0) { q.v.y *= -0.35; q.p.y = 0.04; } }
          const t = Math.max(0, q.life / (q.max || 1)), l = q.life > 0 ? 0.016 : 0;
          lp.set([q.p.x, q.p.y, q.p.z, q.p.x - q.v.x * l, q.p.y - q.v.y * l, q.p.z - q.v.z * l], i * 6); lc.set([2.4 * t, 1.5 * t * t + 0.2 * t, 0.6 * t * t * t, 0.5 * t, 0.12 * t, 0], i * 6);
        });
        lg.attributes.position.needsUpdate = lg.attributes.color.needsUpdate = true; lines.visible = on;
      }
      if (shav.visible) {
        let on = false;
        sh.forEach((q, i) => {
          if (q.life > 0) {
            q.life -= dt; on = true; q.v.y -= 55 * dt; q.p.addScaledVector(q.v, dt); q.r.x += q.w.x * dt; q.r.y += q.w.y * dt;
            if (q.p.y < q.floor + 0.06) { q.p.y = q.floor + 0.06; q.v.y *= -0.3; q.v.x *= 0.6; q.v.z *= 0.6; q.w.multiplyScalar(0.5); }
          }
          tmp.position.copy(q.p); tmp.rotation.copy(q.r); tmp.scale.setScalar(q.life > 0 ? q.s * Math.min(1, q.life * 3) : 0); tmp.updateMatrix(); shav.setMatrixAt(i, tmp.matrix);
        });
        shav.instanceMatrix.needsUpdate = true; shav.visible = on;
      }
    },
  };
}
