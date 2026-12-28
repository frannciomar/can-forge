// Materiais PBR da oficina. Todas as texturas são geradas em código, exceto os rótulos (assets/labels/<id>.jpg).
import * as THREE from 'three';
import { CAN_BY_ID, CANS } from '../data/cans.js';
import { drawLabel, rng } from './label.js';

let quality = 'medium', anisotropy = 4;
const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) { const v = f(); if (v.isMaterial) applyEnv(v); cache.set(k, v); } return cache.get(k); };
// envMapIntensity só vale com envMap próprio (o ambiente da cena usa scene.environmentIntensity), então o gfx injeta o ambiente aqui.
let envTex = null;
function applyEnv(m) { if (envTex && m.isMeshStandardMaterial) { m.envMap = envTex; m.needsUpdate = true; } }
export function setMaterialEnvironment(tex) { envTex = tex; for (const v of cache.values()) if (v.isMaterial) applyEnv(v); }
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ASSET_ROOT = new URL('../../', import.meta.url).href;

// ---------- texturas de superfície ----------
/** Ruído de valor periódico, n células por lado. */
function valueNoise(n, seed, ny = n) {
  const r = rng(seed), g = Float32Array.from({ length: n * ny }, r), s = (t) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = (((u % 1) + 1) % 1) * n, y = (((v % 1) + 1) % 1) * ny, i = x | 0, j = y | 0, a = s(x - i), b = s(y - j), i1 = (i + 1) % n, j1 = (j + 1) % ny;
    return (g[j * n + i] * (1 - a) + g[j * n + i1] * a) * (1 - b) + (g[j1 * n + i] * (1 - a) + g[j1 * n + i1] * a) * b;
  };
}
function normalFrom(height, w, h, strength) {
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (height[y * w + ((x + 1) % w)] - height[y * w + ((x + w - 1) % w)]) * strength;
    const dy = (height[((y + 1) % h) * w + x] - height[((y + h - 1) % h) * w + x]) * strength;
    const l = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    out[i] = 127.5 - dx * l * 127.5; out[i + 1] = 127.5 - dy * l * 127.5; out[i + 2] = 127.5 + l * 127.5; out[i + 3] = 255;
  }
  return dataTex(out, w, h);
}
function dataTex(data, w, h, srgb = false) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = anisotropy; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
function canvasTex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
function strokeScratches(height, n, r, count, depth, maxLen) {
  for (let i = 0; i < count; i++) {
    let x = r() * n, y = r() * n, a = r() * 6.28; const len = 8 + r() * maxLen, bend = (r() - 0.5) * 0.02, d = depth * (0.3 + r());
    for (let k = 0; k < len; k++) { x += Math.cos(a); y += Math.sin(a); a += bend; height[(((y | 0) % n) + n) % n * n + ((((x | 0) % n) + n) % n)] -= d * Math.sin((k / len) * Math.PI); }
  }
}
/** Ondulação leve de chapa trabalhada à mão + micro-riscos. */
const handNormal = () => memo('tex:hand', () => {
  const n = 512, h = new Float32Array(n * n), a = valueNoise(4, 'h1'), b = valueNoise(9, 'h2'), c = valueNoise(150, 'h3'), r = rng('hand');
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n; h[y * n + x] = a(u, v) * 5 + b(u, v) * 1.6 + c(u, v) * 0.045; }
  strokeScratches(h, n, r, 90, 0.12, 120);
  return normalFrom(h, n, n, 1);
});
const brushed = () => memo('tex:brushed', () => {
  const w = 512, a = valueNoise(3, 'b1', 256), b = valueNoise(14, 'b2', 512), c = valueNoise(5, 'b3'), h = new Float32Array(w * w), rough = new Uint8Array(w * w * 4), r = rng('br');
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const u = x / w, v = y / w; h[y * w + x] = a(u, v) * 0.35 + b(u, v) * 0.4; }
  strokeScratches(h, w, r, 60, 0.35, 160);
  const wavy = new Float32Array(w * w);
  for (let i = 0; i < w * w; i++) {
    const u = (i % w) / w, v = ((i / w) | 0) / w, k = h[i], s = clamp(150 + k * 90 + (c(u, v) - 0.5) * 50, 0, 255), t = clamp(214 + k * 34, 0, 255);
    rough.set([t, s, 255, 255], i * 4); wavy[i] = k * 0.32 + c(u, v) * 3.2;
  }
  return { normal: normalFrom(wavy, w, w, 1), orm: dataTex(rough, w, w) };
});
const fingerprint = () => memo('tex:smudge', () => { // rugosidade irregular para metais polidos
  const n = 256, a = valueNoise(6, 's1'), b = valueNoise(40, 's2'), d = new Uint8Array(n * n * 4);
  const line = new Float32Array(n * n); strokeScratches(line, n, rng('sm'), 70, 60, 90);
  for (let i = 0; i < n * n; i++) { const u = (i % n) / n, v = ((i / n) | 0) / n, k = clamp(150 + a(u, v) * 70 + b(u, v) * 26 - line[i], 0, 255); d.set([255, k, 255, 255], i * 4); }
  return dataTex(d, n, n);
});

// ---------- rótulos ----------
const labels = new Map();
// Centro do logotipo na arte real (u esquerda, u direita, v a partir do topo).
const LOGO = {
  'ruby-cola': [0.24, 0.75, 0.42], 'polar-cola': [0.24, 0.77, 0.5], 'lima-splash': [0.36, 0.71, 0.36], 'solaro-orange': [0.22, 0.79, 0.27],
  'verdant-lager': [0.21, 0.76, 0.42], 'bradwell-lager': [0.26, 0.77, 0.47], 'cobbler-xpa': [0.22, 0.79, 0.34], 'aurea-pils': [0.22, 0.69, 0.3],
  voltrage: [0.23, 0.79, 0.46], 'ram-rush': [0.27, 0.8, 0.3], 'sunleaf-tea': [0.21, 0.81, 0.32], 'mango-grove': [0.21, 0.79, 0.4],
  'nonna-tomato': [0.22, 0.77, 0.35], 'marbella-sardine': [0.24, 0.75, 0.3], 'roadking-oil': [0.24, 0.75, 0.3], 'granny-cocoa': [0.22, 0.74, 0.3],
};
/** Parte da altura da lata ocupada pelo pescoço (topo) e pela base; o resto é a parede reta. */
export const canZones = (d) => (d.metal === 'tin' ? { neck: 0.22 / d.h, base: 0.22 / d.h } : { neck: 0.095, base: 0.05 });

function labelEntry(id) {
  if (labels.has(id)) return labels.get(id);
  const d = CAN_BY_ID[id] || CANS[0], wrapW = 2 * Math.PI * d.r, w = 1024, h = Math.max(128, Math.round((w * d.h) / wrapW / 4) * 4);
  const c = canvas(w, h), ctx = c.getContext('2d'), zone = canZones(d);
  // arte 16:9 sem distorcer: cobre pelo menos a parede reta; latas baixas repetem a arte em volta
  const tiles = d.h / wrapW < 0.3 ? 4 : 1, natural = (w / tiles) * (9 / 16), body = h * (1 - zone.neck - zone.base);
  const artH = tiles > 1 ? h * 1.0 : clamp(natural, body, h), artY = tiles > 1 ? 0 : Math.min((h - artH) / 2, h * zone.neck);
  ctx.fillStyle = d.colors[0]; ctx.fillRect(0, 0, w, h);
  const map = canvasTex(c); map.name = `label:${id}`; map.userData = { real: false };
  const oc = canvas(w, h), orm = canvasTex(oc, false);
  const [u0, u1, v] = LOGO[d.id] || [0.25, 0.75, 0.4], spots = [];
  for (let k = 0; k < tiles; k++) for (const u of [u0, u1]) spots.push([(k + u) / tiles, 1 - (artY + v * artH) / h]);
  const entry = { d, c, map, oc, orm, spots, ready: null };
  labels.set(id, entry);
  bakeInk(entry);
  entry.ready = new Promise((resolve) => {
    const done = (real) => { map.userData.real = real; map.needsUpdate = true; bakeInk(entry); resolve(real); };
    const img = new Image();
    img.onload = () => {
      const iw = img.naturalWidth, ih = img.naturalHeight, ix = iw * 0.004, iy = ih * 0.018; // apara marcas de registro da borda
      ctx.imageSmoothingQuality = 'high';
      if (artY > 0) ctx.drawImage(img, 0, iy, iw, ih * 0.02, 0, 0, w, artY + 1);
      if (artY + artH < h) ctx.drawImage(img, 0, ih * 0.96, iw, ih * 0.02, 0, artY + artH - 1, w, h - artY - artH + 1);
      for (let k = 0; k < tiles; k++) ctx.drawImage(img, ix, iy, iw - 2 * ix, ih - 2 * iy, (k * w) / tiles, artY, w / tiles, artH);
      done(true);
    };
    img.onerror = () => { drawLabel(ctx, d, w, h); done(false); };
    img.src = ASSET_ROOT + d.label;
  });
  return entry;
}
/** Centros [u,v] do logotipo no rótulo (v de baixo para cima, como na UV). */
export const labelSpots = (canId) => labelEntry(canId).spots;
/** Tinta translúcida sobre metal: cores saturadas deixam o alumínio brilhar; branco e preto são opacos. */
function bakeInk({ c, oc, orm, d }) {
  const ctx = oc.getContext('2d', { willReadFrequently: true }), w = oc.width, h = oc.height; ctx.drawImage(c, 0, 0, w, h);
  const im = ctx.getImageData(0, 0, w, h), p = im.data, r = rng('ink' + d.id), paper = d.category === 'food', old = d.category === 'vintage';
  const blot = valueNoise(18, 'ink', 12);
  for (let i = 0; i < p.length; i += 4) {
    const R = p[i], G = p[i + 1], B = p[i + 2], mx = Math.max(R, G, B), mn = Math.min(R, G, B), sat = mx ? (mx - mn) / mx : 0, q = i / 4, n = blot((q % w) / w, ((q / w) | 0) / h);
    let metal = paper ? 0.08 : clamp(0.3 + sat * 0.34, 0, old ? 0.45 : 0.62), rough = (paper ? 0.5 : old ? 0.42 : 0.3) + (1 - sat) * 0.08 + (n - 0.5) * 0.1;
    if (mx < 60) metal = paper ? 0 : 0.35;
    p[i] = 255; p[i + 1] = clamp(rough * 255, 0, 255); p[i + 2] = metal * 255;
  }
  ctx.putImageData(im, 0, 0);
  ctx.lineCap = 'round'; // micro-arranhões: ásperos e com metal exposto
  for (let i = 0; i < (old ? 420 : 170); i++) {
    const x = r() * w, y = r() * h, a = r() * 6.28, l = (6 + r() * 60) * (w / 1024); ctx.strokeStyle = `rgba(255,${140 + r() * 60 | 0},250,${0.15 + r() * 0.4})`; ctx.lineWidth = 0.5 + r() * 0.8;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 8, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
  }
  orm.needsUpdate = true;
}
/** Textura do rótulo (u: uma volta completa; v: altura total da lata). */
export const labelTexture = (canId) => labelEntry(canId).map;
/** Promise<boolean>: true quando a arte real carregou. */
export const labelReady = (canId) => labelEntry(canId).ready;

// ---------- shader comum: vinco (atributo `crease`, 0 quando ausente) ----------
function creasePatch(s) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float crease;\nvarying float vCrease;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCrease = crease;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCrease;\nfloat creaseHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 9343.7); }\nfloat creaseNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(creaseHash(i), creaseHash(i + vec2(1., 0.)), f.x), mix(creaseHash(i + vec2(0., 1.)), creaseHash(i + 1.), f.x), f.y); }')
    .replace('#include <map_fragment>', `#include <map_fragment>
      float cr = clamp(vCrease * 1.8, 0., 1.), bare = 0.; // no centro do vinco a tinta trinca e aparece alumínio; ao lado, uma sombra fina
      if (cr > .01) {
        #ifdef USE_MAP
          vec2 cq = vMapUv * vec2(210., 130.);
        #else
          vec2 cq = vRoughnessMapUv * vec2(52., 43.);
        #endif
        float cn = creaseNoise(cq) * .65 + creaseNoise(cq * 2.7) * .35;
        bare = smoothstep(.62, .95, cr * (.62 + .62 * cn));
        diffuseColor.rgb *= 1. - .3 * smoothstep(.05, .5, cr) * (1. - bare);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.84, .855, .87), bare * .85);
      }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .36, bare);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1., bare);');
}
/** PET: reflexo especular permanece opaco enquanto o corpo é quase invisível; bordas rasantes ficam mais visíveis. */
function petPatch(s) {
  s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
    float petF = pow(1. - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0., 1.), 3.);
    float petS = dot(totalSpecular, vec3(.3, .5, .2));
    diffuseColor.a = clamp(diffuseColor.a + petF * .42 + petS * 1.1, 0., .96);
    outgoingLight = totalDiffuse * .55 + totalSpecular / max(diffuseColor.a, .12);
    #include <opaque_fragment>`);
}

const physical = (o) => new THREE.MeshPhysicalMaterial(o);
const tuned = []; // materiais que mudam com a qualidade
function tune(m, spec) { const e = { m, spec }; tuned.push(e); applyTune(e); return m; }
function applyTune({ m, spec }) {
  const lo = quality === 'low';
  m.clearcoat = lo ? 0 : spec.clearcoat || 0;
  m.normalMap = lo && !spec.keepNormal ? null : spec.normalMap?.() || null;
  if (spec.coatNormal) { m.clearcoatNormalMap = lo ? null : spec.coatNormal(); m.clearcoatNormalScale.setScalar(0.16); }
  m.needsUpdate = true;
}

/** Face impressa: tinta metálica + verniz + ondulação de chapa. */
export function canMaterial(canId, side = THREE.FrontSide) {
  return memo(`print:${canId}:${side}`, () => {
    const e = labelEntry(canId), paper = e.d.category === 'food';
    const m = physical({ color: '#e6e6e6', map: e.map, roughnessMap: e.orm, metalnessMap: e.orm, roughness: 1, metalness: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.25, side, shadowSide: THREE.DoubleSide });
    m.name = `print:${canId}`; m.onBeforeCompile = creasePatch;
    m.normalScale.set(0.55, 0.55);
    const wavy = () => memo('tex:hand:print', () => { const t = handNormal().clone(); t.repeat.set(3, 2); t.needsUpdate = true; return t; });
    return tune(m, { clearcoat: paper ? 0.25 : 0.75, normalMap: wavy, coatNormal: paper ? null : wavy });
  });
}

const DEFS = {
  alu: () => metal('#d6d9dd', 0.36, { rm: fingerprint }),
  aluDouble: () => both(DEFS.alu()), tinDouble: () => both(DEFS.tin()),
  aluPolished: () => metal('#e6e8eb', 0.2, { rm: fingerprint }),
  edge: () => metal('#f4f6f8', 0.3, { env: 1.5 }),
  inner: () => inner('#cfcfc9'), innerBack: () => inner('#cfcfc9', THREE.BackSide),
  innerTin: () => inner('#c9b98f'), innerTinBack: () => inner('#c9b98f', THREE.BackSide), // verniz dourado de lata de conserva
  tin: () => metal('#c3c4c2', 0.42, { rm: fingerprint }),
  chrome: () => metal('#f3f5f7', 0.09, { rm: fingerprint, env: 1.3 }),
  steel: () => metal('#a9adb2', 0.4, { rm: fingerprint }),
  steelDark: () => metal('#5b5f66', 0.46, { rm: fingerprint }),
  iron: () => metal('#3c3d40', 0.6, { rm: fingerprint }),
  brass: () => metal('#d9a441', 0.24, { rm: fingerprint, env: 1.2 }),
  copper: () => metal('#d07a4c', 0.27, { rm: fingerprint, env: 1.2 }),
  rubber: () => std({ color: '#1a1a1b', roughness: 0.86, metalness: 0, envMapIntensity: 0.5, roughnessMap: fingerprint() }),
  plasticWhite: () => plastic('#f1f0ea'), plasticBlack: () => plastic('#1b1c1f'), plasticRed: () => plastic('#c31f1f'), plasticAmber: () => plastic('#f09a12'), plasticBlue: () => plastic('#1f5fb8'), plasticYellow: () => plastic('#f0b81c'),
  thread: () => std({ color: '#d9d2a4', roughness: 0.95, metalness: 0 }),
  glass: () => pet('#f4fbff', 0.1), pet: () => pet('#e4f1f2', 0.17),
  petEdge: () => std({ color: '#dff0ee', roughness: 0.25, metalness: 0, transparent: true, opacity: 0.62 }),
  mesh: () => { const t = meshTextures(); return std({ color: '#d8dbde', roughness: 0.4, metalness: 0.95, alphaMap: t.alpha, alphaTest: 0.5, normalMap: t.normal, side: THREE.DoubleSide }); },
  wood: () => withPhoto(wood('#a8713f', '#5f3717'), 'assets/img/wood.jpg'), woodDark: () => wood('#6d4526', '#2f1a0c'), woodLight: () => wood('#d3a56c', '#9a6a36'),
  cuttingMat: () => { const c = matTexture(); return std({ map: canvasTex(c), roughness: 0.82, metalness: 0, normalMap: handNormal(), normalScale: new THREE.Vector2(0.12, 0.12), envMapIntensity: 0.32 }); },
  leather: () => std({ color: '#3a2114', roughness: 0.7, metalness: 0, normalMap: handNormal() }),
  dark: () => std({ color: '#101114', roughness: 0.8, metalness: 0.2 }),
};
const ALIAS = { aluminum: 'alu', aluminium: 'alu', plastic: 'plasticWhite', mat: 'cuttingMat', cutting: 'cuttingMat', gold: 'brass', bench: 'wood', wire: 'steel', print: 'alu' };

const both = (m) => { m.side = THREE.DoubleSide; return m; };
const std = (o) => new THREE.MeshStandardMaterial(o);
function metal(color, roughness, { rm, env = 1.05 } = {}) {
  return std({ color, metalness: 1, roughness: rm ? Math.min(1, roughness * 1.35) : roughness, roughnessMap: rm?.() ?? null, envMapIntensity: env });
}
function inner(color, side = THREE.FrontSide) {
  const b = brushed(), m = std({ color, metalness: 0.95, roughness: 0.66, roughnessMap: rep(b.orm, 4, 3), normalMap: rep(b.normal, 4, 3), envMapIntensity: 1, side, shadowSide: THREE.DoubleSide });
  m.normalScale.set(0.45, 0.45); m.onBeforeCompile = creasePatch;
  return tune(m, { normalMap: () => rep(b.normal, 4, 3) });
}
const rep = (t, x, y) => memo(`rep:${t.uuid}:${x}:${y}`, () => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; });
const plastic = (color) => tune(physical({ color, roughness: 0.42, metalness: 0, clearcoatRoughness: 0.2, roughnessMap: fingerprint() }), { clearcoat: 0.4 });
function pet(color, opacity) {
  const m = physical({ color, metalness: 0, roughness: 0.07, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.5, ior: 1.57, normalMap: handNormal() });
  m.normalScale.set(0.35, 0.35); m.onBeforeCompile = petPatch; return m;
}

function meshTextures() { // malha expandida (losangos)
  return memo('tex:mesh', () => {
    const n = 128, a = new Uint8Array(n * n * 4), h = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n, v = y / n, tri = (t) => Math.abs((((t % 1) + 1) % 1) * 2 - 1);
      const d = Math.min(Math.abs(tri(u + v) - 0) , Math.abs(tri(u - v) - 0)), k = clamp((0.3 - d) * 6 + 0.5, 0, 1);
      a.set([k * 255, k * 255, k * 255, 255], (y * n + x) * 4); h[y * n + x] = Math.sqrt(Math.max(0, 1 - (d / 0.36) ** 2)) * 7;
    }
    return { alpha: dataTex(a, n, n), normal: normalFrom(h, n, n, 0.5) };
  });
}
function wood(light, dark) {
  const w = 1024, h = 1024, c = canvas(w, h), g = c.getContext('2d'), planks = 4, r = rng('wood' + light);
  const im = g.createImageData(w, h), A = new THREE.Color(light), B = new THREE.Color(dark), n1 = valueNoise(5, 'w1', 64), n2 = valueNoise(24, 'w2', 512), n3 = valueNoise(4, 'w3', 6), hgt = new Float32Array(w * h), off = Array.from({ length: planks }, () => [r(), r(), 0.82 + r() * 0.3]);
  const a8 = (q) => [q.r, q.g, q.b].map((v) => Math.pow(v, 1 / 2.2) * 255), a = a8(A), b = a8(B);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const pl = (y / (h / planks)) | 0, [ox, oy, tone] = off[pl], u = x / w + ox, v = y / h + oy, fy = (y % (h / planks)) / (h / planks), bow = n3(u, v) * 0.35;
    const ring = Math.abs(((n1(u * 0.6, v * 0.35 + bow * 0.12) * 7 + bow * 5) % 1) * 2 - 1), fiber = n2(u, v);
    let k = clamp(0.2 + ring * 0.42 + fiber * 0.34, 0, 1); const gap = fy < 0.012 || fy > 0.988 ? 0.25 : 1, i = y * w + x;
    for (let q = 0; q < 3; q++) im.data[i * 4 + q] = (a[q] + (b[q] - a[q]) * k) * tone * gap; im.data[i * 4 + 3] = 255; hgt[i] = (1 - k) * 1.1 + fiber * 0.5 + (gap < 1 ? -5 : 0);
  }
  g.putImageData(im, 0, 0);
  for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, l = 20 + r() * 160, t = r() * 0.8 - 0.4; g.strokeStyle = r() > 0.5 ? 'rgba(255,225,180,.10)' : 'rgba(20,8,0,.22)'; g.lineWidth = 0.6 + r() * 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); g.stroke(); }
  for (let i = 0; i < 7; i++) { const x = r() * w, y = r() * h, q = 12 + r() * 46, gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, 'rgba(15,6,0,.35)'); gr.addColorStop(1, 'rgba(15,6,0,0)'); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2); }
  return std({ map: canvasTex(c), normalMap: normalFrom(hgt, w, h, 0.8), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.62, roughnessMap: rep(fingerprint(), 3, 3), metalness: 0, envMapIntensity: 0.42 });
}
/** Troca o mapa procedural pela foto assim que ela carrega (relevo vem da luminância da própria foto). */
function withPhoto(m, url) {
  const img = new Image();
  img.onload = () => {
    const n = 1024, c = m.map.image, g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, n, n);
    const px = g.getImageData(0, 0, n, n).data, h = new Float32Array(n * n); for (let i = 0; i < n * n; i++) h[i] = (px[i * 4] * 0.4 + px[i * 4 + 1] * 0.6) * 0.022;
    const old = m.normalMap, rel = normalFrom(h, n, n, 0.6); rel.repeat.copy(old.repeat); for (const t of [m.map, rel]) t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; m.normalMap = rel; m.map.dispose(); m.map.source.needsUpdate = true; m.map.needsUpdate = true; m.needsUpdate = true;
    m.userData.photo = true; m.dispatchEvent({ type: 'photo' });
  };
  img.src = ASSET_ROOT + url; return m;
}
function matTexture(n = 1024, cm = 30) {
  const c = canvas(n, n), g = c.getContext('2d'), u = n / cm, r = rng('mat');
  g.fillStyle = '#1d5a48'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.02)' : 'rgba(0,0,0,.05)'; g.fillRect(r() * n, r() * n, 2, 2); }
  for (let i = 1; i < cm * 2; i++) { const p = (i * u) / 2, big = i % 10 === 0, one = i % 2 === 0; g.strokeStyle = `rgba(206,232,190,${big ? 0.42 : one ? 0.17 : 0.06})`; g.lineWidth = big ? 2 : 1; g.beginPath(); g.moveTo(p, u * 0.6); g.lineTo(p, n - u * 0.6); g.moveTo(u * 0.6, p); g.lineTo(n - u * 0.6, p); g.stroke(); }
  g.strokeStyle = 'rgba(206,232,190,.24)'; g.lineWidth = 1.5; for (const s of [1, Math.sqrt(3), 1 / Math.sqrt(3)]) { g.beginPath(); g.moveTo(u, n - u); g.lineTo(u + (n - 2 * u) / Math.max(1, s), n - u - ((n - 2 * u) / Math.max(1, s)) * s); g.stroke(); }
  for (const q of [5, 10]) { g.beginPath(); g.arc(n / 2, n / 2, q * u, 0, 7); g.stroke(); }
  g.fillStyle = 'rgba(214,238,200,.8)'; g.font = `600 ${u * 0.42}px Arial`; g.textAlign = 'center'; for (let i = 1; i < cm; i++) { g.fillText(i, i * u, n - u * 0.18); g.save(); g.translate(u * 0.45, n - i * u); g.rotate(-Math.PI / 2); g.fillText(i, 0, 0); g.restore(); }
  for (let i = 0; i < 46; i++) { const x = r() * n, y = r() * n, a = r() * 6.28, l = 20 + r() * 230; g.strokeStyle = r() > 0.4 ? 'rgba(6,28,20,.45)' : 'rgba(190,225,200,.16)'; g.lineWidth = 0.7 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  return c;
}

/** Nomes: alu aluPolished edge inner innerTin tin chrome steel steelDark iron brass copper rubber plasticWhite/Black/Red/Amber/Blue/Yellow
 *  thread glass pet petEdge mesh wood woodDark woodLight cuttingMat leather dark · "print:<canId>" devolve a face impressa. */
export function getMaterial(name = 'alu', canId) {
  if (name === 'print' && canId) return canMaterial(canId);
  if (name.startsWith?.('print:')) return canMaterial(name.slice(6));
  const key = DEFS[name] ? name : ALIAS[name];
  if (!key) console.warn(`[canforge] material desconhecido "${name}", usando alu`);
  return memo('mat:' + (key || 'alu'), () => { const m = DEFS[key || 'alu'](); m.name = key || 'alu'; return m; });
}
/** Pintura metálica na cor de destaque mais viva da lata (estrelas de calota, filetes). */
export function accentMaterial(canId) {
  return memo('accent:' + canId, () => {
    const sat = (c) => new THREE.Color(c).getHSL({}).s * (1 - Math.abs(new THREE.Color(c).getHSL({}, THREE.SRGBColorSpace).l - 0.45)), [bg, hi] = (CAN_BY_ID[canId] || CANS[0]).colors, m = physical({ color: sat(hi) > 0.35 ? hi : bg, metalness: 0.5, roughness: 0.32, clearcoatRoughness: 0.1, roughnessMap: null });
    return tune(m, { clearcoat: 0.7 });
  });
}
/** Verso escovado conforme o metal da lata. */
export const innerMaterial = (canId, back = false) => getMaterial((CAN_BY_ID[canId]?.metal === 'tin' ? 'innerTin' : 'inner') + (back ? 'Back' : ''));

export function setMaterialQuality(level, maxAnisotropy) {
  if (maxAnisotropy) anisotropy = Math.min(level === 'high' ? 8 : level === 'medium' ? 4 : 1, maxAnisotropy);
  if (level === quality) return;
  quality = level; tuned.forEach(applyTune);
}
export const materialQuality = () => quality;
