// Renderizador, ambiente de oficina (PMREM procedural), luzes, qualidade e partículas.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { setMaterialQuality, setMaterialEnvironment } from './materials.js';
import { createParticles } from './particles.js';
import { createContactShadow } from './contact.js';

const LEVELS = {
  low: { dpr: 1, minDpr: 0.7, shadow: 0, bloom: false, particles: 0.45 },
  medium: { dpr: 1.75, minDpr: 1, shadow: 1024, bloom: false, particles: 1 },
  high: { dpr: 2.5, minDpr: 1.25, shadow: 2048, bloom: true, particles: 1.3 },
};

/** Sala com janela, softboxes e bancada: dá ao metal o que refletir. Só existe durante a geração do PMREM. */
export function buildEnvironmentScene() {
  const s = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1);
  const add = (color, k, x, y, z, w, h, d) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.scale.set(w, h, d); s.add(m); return m; };
  add('#85735f', 0.4, 0, 6, -16, 40, 22, 0.2); add('#7c6d5c', 0.3, 0, 6, 16, 40, 22, 0.2); // paredes
  add('#8a7a68', 0.4, -18, 6, 0, 0.2, 22, 34); add('#75675a', 0.28, 18, 6, 0, 0.2, 22, 34);
  add('#9a8b7b', 0.6, 0, 16, 0, 40, 0.2, 34); add('#7a604a', 0.42, 0, -4.2, 0, 40, 0.2, 34); // teto e bancada
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) add('#dcebff', 15, -17.5, 5.2 + r * 4.4, -7.4 + c * 4.1, 0.1, 4, 3.6); // janela fria com montantes
  // teto: tubos estreitos e fortes em vez de painéis largos. Na chapa plana viram riscos de luz, não uma névoa branca sobre a arte
  for (const [z, k, w, x] of [[-6.4, 34, 13, 3], [-1.2, 30, 15, 2], [4.6, 22, 12, 1], [9.6, 16, 9, 4]]) { add('#fff2de', k, x, 14.6, z, w, 0.1, 0.42); add('#2b221a', 0.3, x, 14.9, z, w + 1, 0.3, 1.5); }
  add('#f4e9da', 1.7, 0, 5.5, 15.5, 34, 5, 0.1); // faixa clara no horizonte: metal claro sem estourar
  add('#ffd9a3', 20, 13, 9, -9, 2.6, 0.2, 2.6); add('#ffc98a', 5, 17.6, 5, 4, 0.1, 6, 2.2); // luminária e abajur quentes
  add('#fff1dc', 2.6, -5, 8, 15.6, 15, 9, 0.1); add('#cfe2ff', 1.6, 10, 5, 15.7, 7, 12, 0.1); add('#1a120c', 0.2, -5, 8, 15.4, 0.5, 9, 0.1); add('#1a120c', 0.2, -5, 8, 15.4, 15, 0.5, 0.1); // porta clara atrás da câmera
  add('#f2e6d6', 1.1, 0, 10, -15.8, 32, 11, 0.1); // parede clara acima das prateleiras: ilumina tampas e lacres
  add('#f6fbff', 30, -10, 6.5, 13.2, 1.1, 14, 0.1); add('#ffe9cf', 22, 14, 6, 9, 0.1, 13, 1.2); // tiras verticais: risco de luz nos cilindros
  for (let i = 0; i < 12; i++) add(['#241a12', '#c96f2a', '#2c4a5c', '#d8c9a8', '#7c1f1a'][i % 5], i % 5 ? 0.5 : 0.2, -13 + i * 2.4, 1.6 + (i % 3) * 3.3, -15.4, 1.5, 2.2, 1);
  for (const y of [0.2, 3.5, 6.8]) add('#1c130c', 0.25, 0, y, -15.2, 32, 0.35, 1.6); // prateleiras escuras
  for (let i = 0; i < 5; i++) add('#17110c', 0.2, 17, 2 + i * 2.2, -8 + i * 3, 0.6, 1, 1.8); // recortes escuros = contraste no cromo
  return s;
}

/** Sombra de contato falsa e barata (útil na qualidade baixa). */
export function makeBlobShadow(w = 4, d = w, opacity = 0.5) {
  if (!makeBlobShadow.tex) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.45, 'rgba(0,0,0,.62)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); makeBlobShadow.tex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: makeBlobShadow.tex, transparent: true, opacity, depthWrite: false, color: '#1a0d04', polygonOffset: true, polygonOffsetFactor: -1 }));
  m.renderOrder = 1; m.raycast = () => {}; return m;
}

function gpuName(renderer) {
  try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { return ''; }
}

export function createGfx(app) {
  const renderer = new THREE.WebGLRenderer({ canvas: app.canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#1c1410');
  const camera = new THREE.PerspectiveCamera(46, 1, 0.5, 600); camera.position.set(0, 34, 36); camera.lookAt(0, 0, 0);
  Object.assign(app, { renderer, scene, camera });

  const pmrem = new THREE.PMREMGenerator(renderer), envScene = buildEnvironmentScene();
  let envRT = null, envSize = 0;
  function bakeEnvironment(size) { // reflexo mais nítido só na qualidade alta
    if (size === envSize) return;
    const old = envRT; envSize = size; envRT = pmrem.fromScene(envScene, 0.006, 0.1, 100, { size }); scene.environment = envRT.texture; setMaterialEnvironment(envRT.texture); old?.dispose();
  }
  bakeEnvironment(256);

  // luz-chave quente (luminária), preenchimento frio (janela)
  const key = new THREE.DirectionalLight('#ffe6c8', 3.2), offset = new THREE.Vector3(16, 44, 20);
  key.shadow.camera.near = 5; key.shadow.camera.far = 130; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.035; key.shadow.radius = 4; key.shadow.intensity = 0.88;
  const fill = new THREE.DirectionalLight('#bcd6ff', 0.75); fill.position.set(-40, 24, 6);
  scene.add(key, key.target, fill);
  const weak = /Adreno.{0,6}[3-6][0-4]\d\b|Mali-(T|G[357][0-7]\b)|PowerVR|SwiftShader|llvmpipe/i.test(gpuName(renderer));
  const focus = new THREE.Vector3(), dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  let shadowHalf = 24, manualFocus = null;
  function setShadowArea(half) { shadowHalf = half; Object.assign(key.shadow.camera, { left: -half, right: half, top: half, bottom: -half }); key.shadow.camera.updateProjectionMatrix(); }
  setShadowArea(shadowHalf);

  const particles = createParticles(scene);
  let level = 'medium', composer = null, bloom = null, dprScale = 1, slow = 0, warm = 0, contact = null;

  function resize() {
    const w = innerWidth || 1, h = innerHeight || 1, q = LEVELS[level], own = devicePixelRatio || 1;
    const dpr = Math.max(Math.min(q.minDpr, own), Math.min(own, q.dpr) * dprScale);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); app.canvas.style.width = '100%'; app.canvas.style.height = '100%';
    camera.aspect = w / h; camera.updateProjectionMatrix();
    composer?.setPixelRatio(dpr); composer?.setSize(w, h);
    particles.setPixels(h * dpr, camera.fov);
  }
  function setQuality(l) {
    if (!LEVELS[l]) return;
    level = l; const q = LEVELS[l]; dprScale = 1;
    setMaterialQuality(l, renderer.capabilities.getMaxAnisotropy());
    renderer.shadowMap.enabled = key.castShadow = q.shadow > 0;
    if (q.shadow && key.shadow.mapSize.x !== q.shadow) { key.shadow.mapSize.set(q.shadow, q.shadow); key.shadow.map?.dispose(); key.shadow.map = null; }
    fill.visible = l !== 'low'; scene.environmentIntensity = l === 'low' ? 0.95 : 0.72;
    bakeEnvironment(l === 'high' ? 512 : 256);
    particles.setScale(q.particles); particles.setMotes(l !== 'low'); contact?.setSize(l === 'low' ? 128 : 256);
    if (q.bloom && !composer) {
      const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
      composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
      composer.addPass((bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.055, 0.35, 3.4))); composer.addPass(new OutputPass());
    } else if (!q.bloom && composer) { composer.dispose(); bloom.dispose(); composer = bloom = null; }
    scene.traverse((o) => { const ms = o.material; if (ms) for (const m of Array.isArray(ms) ? ms : [ms]) m.needsUpdate = true; });
    resize();
  }
  function followFocus() { // a sombra acompanha o ponto da bancada para onde a câmera olha, sem tremer
    if (manualFocus) focus.copy(manualFocus);
    else { camera.getWorldPosition(focus); camera.getWorldDirection(dir); const t = dir.y < -0.05 ? Math.min(-focus.y / dir.y, 90) : 40; focus.addScaledVector(dir, t); focus.y = 0; }
    particles.setCenter(focus);
    dir.copy(offset).normalize(); right.set(0, 1, 0).cross(dir).normalize(); up.crossVectors(dir, right);
    const texel = (shadowHalf * 2) / key.shadow.mapSize.x, a = Math.round(focus.dot(right) / texel) * texel, b = Math.round(focus.dot(up) / texel) * texel;
    key.target.position.copy(right).multiplyScalar(a).addScaledVector(up, b).addScaledVector(dir, focus.dot(dir));
    key.position.copy(key.target.position).add(offset);
  }

  return {
    particles, lights: { key, fill }, setQuality, resize, setShadowArea,
    get quality() { return level; },
    /** GPU modesta (Adreno 6xx baixo, Mali G5x...): o líder pode começar em 'low'. */
    weak,
    /** Fixa o centro da sombra (Vector3) ou null para seguir a câmera. */
    setFocus(v) { manualFocus = v ? v.clone() : null; },
    update(dt) {
      particles.update(dt);
      if (!contact && app.workshop?.table && app.workshop.disc) { contact = createContactShadow(app, app.workshop.table, app.workshop.disc, app.workshop.MAT_R); contact.setSize(level === 'low' ? 128 : 256); }
      contact?.update(dt);
      // resolução adaptativa: só desce se o aparelho não sustenta ~45 fps
      if ((warm += dt) > 4) { slow = dt > 0.024 ? slow + dt : Math.max(0, slow - dt * 0.5); if (slow > 2.5 && dprScale > 0.62) { dprScale *= 0.85; slow = 0; warm = 2; resize(); } }
    },
    render() { if (key.castShadow) followFocus(); if (composer) composer.render(); else renderer.render(scene, camera); },
  };
}
