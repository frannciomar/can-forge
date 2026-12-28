// Partículas leves em lote único: faíscas (fitas aditivas), pó e limalha de lixa, brilhos, poeira no ar e aparas de metal instanciadas.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);

export function createParticles(scene) {
  let scale = 1;
  const root = new THREE.Group(); root.name = 'particles'; root.userData.noPick = true; scene.add(root);
  const ghost = (o) => { o.frustumCulled = false; o.visible = false; o.raycast = () => {}; root.add(o); return o; };

  // ---- pontos: 0 pó · 1 brilho · 2 limalha que cintila ----
  const N = 420, pts = Array.from({ length: N }, () => ({ life: 0, kind: 0, r: 1, g: 1, b: 1, v: new THREE.Vector3(), p: new THREE.Vector3() }));
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 4), size = new Float32Array(N), kind = new Float32Array(N);
  const pg = new THREE.BufferGeometry();
  for (const [k, a, n] of [['position', pos, 3], ['tint', col, 4], ['size', size, 1], ['kind', kind, 1]]) pg.setAttribute(k, new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
  const pm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { px: { value: 800 } },
    vertexShader: 'attribute vec4 tint; attribute float size, kind; varying vec4 vC; varying float vK; uniform float px; void main(){ vC=tint; vK=kind; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; float s=size*px/-m.z; if(kind>1.5) s=max(s,1.6); gl_PointSize=clamp(s,0.,160.); }',
    fragmentShader: `varying vec4 vC; varying float vK; void main(){ vec2 p=gl_PointCoord*2.-1.; float d=length(p); float a;
      if(vK>1.5) a=smoothstep(1.,.35,d);
      else if(vK>.5){ float s=max(0.,1.-abs(p.x)*9.)*max(0.,1.-abs(p.y))+max(0.,1.-abs(p.y)*9.)*max(0.,1.-abs(p.x)); a=s*s*.9+exp(-d*d*18.); } else { a=smoothstep(1.,0.,d); a*=a; }
      if(a*vC.a<.004) discard; gl_FragColor=vec4(vC.rgb,min(1.,a*vC.a));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const points = ghost(new THREE.Points(pg, pm));

  // ---- faíscas: fita voltada para a câmera, cabeça branca e cauda laranja (linhas de 1 px somem em tela densa) ----
  const M = 110, sp = Array.from({ length: M }, () => ({ life: 0, v: new THREE.Vector3(), p: new THREE.Vector3() }));
  const sa = new Float32Array(M * 4), sb = new Float32Array(M * 3), fg = new THREE.InstancedBufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3)); fg.setIndex([0, 2, 1, 1, 2, 3]);
  fg.setAttribute('head', new THREE.InstancedBufferAttribute(sa, 4).setUsage(THREE.DynamicDrawUsage)); fg.setAttribute('tail', new THREE.InstancedBufferAttribute(sb, 3).setUsage(THREE.DynamicDrawUsage)); fg.instanceCount = 0;
  const lines = ghost(new THREE.Mesh(fg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 head; attribute vec3 tail; varying vec2 vU; varying float vT;
      void main(){ vU=position.xy; vT=head.w; vec4 a=viewMatrix*vec4(head.xyz,1.), b=viewMatrix*vec4(tail,1.); vec2 d=b.xy-a.xy; float l=length(d); d=l>1e-4?d/l:vec2(0.,1.);
        vec4 q=mix(a,b,position.x); float w=max(.045,-q.z*.0011)*(1.-position.x*.75); q.xy+=(vec2(-d.y,d.x)*position.y-d*(1.-position.x))*w; gl_Position=projectionMatrix*q; }`,
    fragmentShader: `varying vec2 vU; varying float vT; void main(){ float e=1.-vU.y*vU.y, t=vT*(1.-vU.x); vec3 c=mix(vec3(1.,.16,.02),vec3(1.,.62,.2),smoothstep(.05,.5,t)); c=mix(c,vec3(1.,.95,.8),smoothstep(.45,.95,t)); gl_FragColor=vec4(c*e*e*min(1.,t*2.4),1.); }`,
  })));

  // ---- poeira parada no ar, acesa pela luminária: tudo no shader ----
  const D = 46, dp = new Float32Array(D * 3), ds = new Float32Array(D); for (let i = 0; i < D; i++) { dp.set([Math.random(), Math.random(), Math.random()], i * 3); ds[i] = Math.random(); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('seed', new THREE.BufferAttribute(ds, 1));
  const dm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: pm.uniforms.px, t: { value: 0 }, c: { value: new THREE.Vector3() } },
    vertexShader: `attribute float seed; uniform float px,t; uniform vec3 c; varying float vA; const vec3 B=vec3(44.,24.,34.);
      void main(){ vec3 q=position*B+vec3(sin(t*.11+seed*40.)*1.6+t*.16,sin(t*.17+seed*90.)*.9-t*.1,cos(t*.13+seed*60.)*1.4); vec3 o=c+vec3(0.,B.y*.5+1.5,0.); vec3 l=mod(q-o+B*.5,B)-B*.5; vec3 f=smoothstep(vec3(1.),vec3(.7),abs(l)/(B*.5));
        vec4 m=viewMatrix*vec4(o+l,1.); gl_Position=projectionMatrix*m; vA=f.x*f.y*f.z*(.35+.65*pow(.5+.5*sin(t*(.4+seed)+seed*50.),3.))*smoothstep(8.,16.,-m.z); gl_PointSize=max(1.5,(.06+seed*.09)*px/-m.z); }`,
    fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord*2.-1.); gl_FragColor=vec4(vec3(1.,.86,.64)*smoothstep(1.,.1,d)*vA*.3,1.); }',
  });
  const motes = ghost(new THREE.Points(dg, dm));

  // ---- aparas enroladas ----
  const K = 48, sh = Array.from({ length: K }, (_, i) => ({ i, life: 0, v: new THREE.Vector3(), p: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 1, floor: 0 }));
  const seg = 9, sv = [], si = [];
  for (let i = 0; i <= seg; i++) { const a = (i / seg) * 5.2, q = 0.1 + i * 0.008; for (const y of [0, 0.09]) sv.push(Math.cos(a) * q, y + i * 0.014, Math.sin(a) * q); if (i) { const b = i * 2; si.push(b - 2, b - 1, b, b, b - 1, b + 1); } }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sv, 3)); sg.setIndex(si); sg.computeVertexNormals();
  const shav = ghost(new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ metalness: 0.9, roughness: 0.26, side: THREE.DoubleSide, envMapIntensity: 1.3 }), K));
  shav.setColorAt(0, new THREE.Color(1, 1, 1));

  const tmp = new THREE.Object3D(), c = new THREE.Color(), off = new THREE.Vector3();
  const take = (arr) => arr.find((q) => q.life <= 0) || arr[(Math.random() * arr.length) | 0];
  const count = (n) => Math.max(1, Math.round(n * scale));
  const tint = (q, k = 1) => { q.r = c.r * k; q.g = c.g * k; q.b = c.b * k; };

  return {
    setScale(s) { scale = s; },
    setMotes(on) { motes.visible = on; },
    setCenter(v) { dm.uniforms.c.value.copy(v); },
    setPixels(h, fov) { pm.uniforms.px.value = h / (2 * Math.tan((fov * Math.PI) / 360)); },
    /** p: Vector3 no mundo; dir opcional orienta o leque. */
    sparks(p, { n = 14, dir, power = 1 } = {}) {
      for (let i = 0; i < count(n); i++) { const q = take(sp); q.max = q.life = rand(0.18, 0.62); q.p.copy(p); q.v.set(rand(-1, 1), rand(0.1, 1.3), rand(-1, 1)).normalize().multiplyScalar(rand(12, 46) * power); if (dir) q.v.addScaledVector(dir, 22 * power); }
      lines.visible = true;
    },
    dust(p, { n = 10, color = '#cfcac0' } = {}) {
      for (let i = 0; i < count(n); i++) {
        const q = take(pts), fleck = Math.random() < 0.4; q.kind = fleck ? 2 : 0; q.max = q.life = fleck ? rand(0.5, 1.1) : rand(0.7, 1.8); q.p.copy(p); q.p.x += rand(-0.4, 0.4); q.p.z += rand(-0.4, 0.4);
        if (fleck) { q.v.set(rand(-7, 7), rand(3, 9), rand(-7, 7)); q.s = rand(0.03, 0.07); q.a = 1; q.f = -34; q.ph = rand(0, 6); c.set('#eef2f5'); tint(q, 1.15); }
        else { q.v.set(rand(-3, 3), rand(0.6, 4.2), rand(-3, 3)); q.s = rand(0.14, 0.62); q.a = rand(0.1, 0.26); q.f = -2.4; c.set(color); tint(q); }
      }
      points.visible = true;
    },
    glint(p, { size: s = 2.2, color = '#fff6e0', n = 1 } = {}) {
      c.set(color);
      for (let i = 0; i < n; i++) { const q = take(pts); q.kind = 1; q.max = q.life = rand(0.35, 0.6); q.p.copy(p); if (n > 1) q.p.add(off.set(rand(-1.5, 1.5), rand(0, 1), rand(-1.5, 1.5))); q.v.set(0, 0.6, 0); q.s = s * rand(0.7, 1.1); q.a = 1; q.f = 0; tint(q, 1.6); }
      points.visible = true;
    },
    /** floor: altura onde a apara pousa; sem valor, a própria superfície de trabalho (tapete, chapa). */
    shavings(p, color = '#d9dcdf', { n = 4, floor = p.y < 3 ? Math.max(0, p.y - 0.12) : 0 } = {}) {
      for (let i = 0; i < count(n); i++) { const q = take(sh); q.max = q.life = rand(1.8, 3.6); q.p.copy(p); q.floor = floor; q.v.set(rand(-7, 7), rand(5, 14), rand(-7, 7)); q.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); q.r.set(rand(0, 6), rand(0, 6), 0); q.s = rand(0.45, 1.25); shav.setColorAt(q.i, c.set(Math.random() < 0.45 ? '#e2e5e8' : color)); }
      shav.instanceColor.needsUpdate = true; shav.visible = true;
    },
    update(dt) {
      if (motes.visible) dm.uniforms.t.value += dt;
      if (points.visible) {
        let on = false;
        for (let i = 0; i < N; i++) {
          const q = pts[i]; if (q.life <= 0) { size[i] = 0; continue; }
          q.life -= dt; on = true; q.v.multiplyScalar(1 - (q.kind === 2 ? 1.2 : 2.2) * dt); q.v.y += q.f * dt; q.p.addScaledVector(q.v, dt);
          if (q.kind !== 1 && q.p.y < 0.03) { q.p.y = 0.03; q.v.multiplyScalar(0.4); }
          const t = Math.max(0, q.life / q.max), f = q.kind === 1 ? Math.sin(t * Math.PI) : Math.min(1, t * 2), k = i * 3, w = i * 4;
          pos[k] = q.p.x; pos[k + 1] = q.p.y; pos[k + 2] = q.p.z; col[w] = q.r; col[w + 1] = q.g; col[w + 2] = q.b;
          col[w + 3] = q.a * f * (q.kind === 2 ? 0.25 + 0.75 * Math.abs(Math.sin(q.ph + q.life * 17)) : 1); size[i] = q.life > 0 ? q.s * (q.kind === 1 ? f : q.kind ? 1 : 1.9 - t * 0.9) : 0; kind[i] = q.kind;
        }
        for (const k of ['position', 'tint', 'size', 'kind']) pg.attributes[k].needsUpdate = true;
        points.visible = on;
      }
      if (lines.visible) {
        let n = 0;
        for (const q of sp) {
          if (q.life <= 0) continue;
          q.life -= dt; q.v.y -= 60 * dt; q.v.multiplyScalar(1 - 1.6 * dt); q.p.addScaledVector(q.v, dt); if (q.p.y < 0.04 && q.v.y < 0) { q.v.y *= -0.35; q.p.y = 0.04; }
          if (q.life <= 0) continue;
          sa[n * 4] = q.p.x; sa[n * 4 + 1] = q.p.y; sa[n * 4 + 2] = q.p.z; sa[n * 4 + 3] = q.life / q.max; sb[n * 3] = q.p.x - q.v.x * 0.022; sb[n * 3 + 1] = q.p.y - q.v.y * 0.022; sb[n * 3 + 2] = q.p.z - q.v.z * 0.022; n++;
        }
        fg.attributes.head.needsUpdate = fg.attributes.tail.needsUpdate = true; fg.instanceCount = n; lines.visible = n > 0;
      }
      if (shav.visible) {
        let on = false;
        for (const q of sh) {
          if (q.life > 0) {
            q.life -= dt; on = true; q.v.y -= 55 * dt; q.p.addScaledVector(q.v, dt); q.r.x += q.w.x * dt; q.r.y += q.w.y * dt;
            if (q.p.y < q.floor + 0.06) { q.p.y = q.floor + 0.06; q.v.y *= -0.3; q.v.x *= 0.6; q.v.z *= 0.6; q.w.multiplyScalar(0.5); }
          }
          tmp.position.copy(q.p); tmp.rotation.copy(q.r); tmp.scale.setScalar(q.life > 0 ? q.s * Math.min(1, q.life * 3) : 0); tmp.updateMatrix(); shav.setMatrixAt(q.i, tmp.matrix);
        }
        shav.instanceMatrix.needsUpdate = true; shav.visible = on;
      }
    },
  };
}
