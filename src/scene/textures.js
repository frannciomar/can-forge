// Texturas de canvas e materiais compartilhados da oficina.
import * as THREE from 'three';

export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
export function texture(c, { repeat = false, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const reseed = (s) => { seed = s; };

function wood(g, w, h) {
  reseed(31);
  const rows = 6, ph = h / rows;
  for (let r = 0; r < rows; r++) {
    const l = 74 + rnd() * 16;
    g.fillStyle = `hsl(${27 + rnd() * 6} ${26 + rnd() * 10}% ${l}%)`;
    g.fillRect(0, r * ph, w, ph);
    g.save(); g.beginPath(); g.rect(0, r * ph, w, ph); g.clip();
    const phase = rnd() * 9, knot = rnd() * w, ky = (r + 0.3 + rnd() * 0.4) * ph;
    for (let i = 0; i < 46; i++) {
      const y0 = r * ph + (i / 46) * ph + rnd() * 3;
      g.strokeStyle = `hsla(${22 + rnd() * 8} 42% ${30 + rnd() * 22}% / ${0.08 + rnd() * 0.22})`;
      g.lineWidth = 0.5 + rnd() * 1.8;
      g.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const d = Math.min(Math.abs(x - knot), w - Math.abs(x - knot)) / 60;
        const pull = Math.exp(-d * d) * 16 * Math.sign(y0 - ky);
        const y = y0 + Math.sin((x / w) * Math.PI * 2 + phase) * 4 + Math.sin((x / w) * Math.PI * 6 + phase * 2) * 1.6 + pull;
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = 'rgba(70,38,18,.5)';
    g.beginPath(); g.ellipse(knot, ky, 9, 5, 0, 0, 7); g.fill();
    g.restore();
    g.fillStyle = 'rgba(28,14,6,.75)'; g.fillRect(0, r * ph, w, 2);
    g.fillStyle = 'rgba(255,235,200,.22)'; g.fillRect(0, r * ph + 2, w, 1.5);
  }
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = `rgba(${rnd() > 0.5 ? '40,20,8' : '255,240,215'},${rnd() * 0.18})`; g.lineWidth = 0.7;
    const x = rnd() * w, y = rnd() * h, a = rnd() * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 40, y + Math.sin(a) * 40); g.stroke();
  }
}
function wall(g, w, h) {
  reseed(77);
  g.fillStyle = '#d9d2c6'; g.fillRect(0, 0, w, h);
  const bw = w / 8, bh = h / 16;
  for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) {
    const l = 62 + rnd() * 20;
    g.fillStyle = `hsl(${14 + rnd() * 12} ${14 + rnd() * 14}% ${l}%)`;
    g.fillRect(x * bw + (y % 2 ? bw / 2 : 0) + 2, y * bh + 2, bw - 4, bh - 4);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x * bw + (y % 2 ? bw / 2 : 0) + 2, y * bh + 2, bw - 4, 2);
  }
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '20,12,8'},${rnd() * 0.12})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); }
}
function peg(g, w, h) {
  g.fillStyle = '#cdbf9f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,60,30,${rnd() * 0.12})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 8, 1); }
  g.fillStyle = '#4a3a28';
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.beginPath(); g.arc((x + 0.5) * w / 4, (y + 0.5) * h / 4, w * 0.022, 0, 7); g.fill(); }
}
export function matTexture(kind) {
  return texture(canvas(1024, 1024, (g, w) => {
    const c = w / 2, u = w / 32; // 32 cm
    g.fillStyle = kind === 'disc' ? '#24443f' : '#1f3b52'; g.fillRect(0, 0, w, w);
    reseed(5);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${rnd() * 0.05})`; g.fillRect(rnd() * w, rnd() * w, 2, 2); }
    for (let i = -16; i <= 16; i++) {
      g.strokeStyle = i % 5 ? 'rgba(235,240,200,.11)' : 'rgba(240,244,205,.27)'; g.lineWidth = i % 5 ? 1 : 1.6;
      g.beginPath(); g.moveTo(c + i * u, 0); g.lineTo(c + i * u, w); g.moveTo(0, c + i * u); g.lineTo(w, c + i * u); g.stroke();
    }
    g.strokeStyle = 'rgba(240,214,140,.75)'; g.lineWidth = 2;
    if (kind === 'disc') {
      for (const r of [5, 10, 14.4]) { g.beginPath(); g.arc(c, c, r * u, 0, 7); g.stroke(); }
      g.fillStyle = 'rgba(240,224,170,.9)'; g.font = `600 ${u * 0.75}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let a = 0; a < 360; a += 5) {
        g.save(); g.translate(c, c); g.rotate(a * Math.PI / 180);
        g.fillRect(-1, -14.4 * u, 2, (a % 15 ? 0.35 : 0.7) * u);
        if (a % 30 === 0) g.fillText(a, 0, -13.1 * u);
        g.restore();
      }
    } else {
      g.strokeRect(u, u, w - 2 * u, w - 2 * u);
      g.beginPath(); g.moveTo(u, w - u); g.lineTo(w - u, u); g.moveTo(u, u); g.lineTo(w - u, w - u); g.globalAlpha = 0.3; g.stroke(); g.globalAlpha = 1;
    }
    for (let i = 0; i < 70; i++) { // marcas de estilete
      g.strokeStyle = `rgba(${rnd() > 0.4 ? '10,18,18' : '210,230,210'},${0.1 + rnd() * 0.2})`; g.lineWidth = 0.8 + rnd();
      const x = rnd() * w, y = rnd() * w, a = rnd() * 6, l = 20 + rnd() * 110; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  }));
}
// desgaste das ferramentas: R = escurecimento (sujeira, riscos), G = rugosidade
function wear(g, w, h) {
  reseed(41); g.fillStyle = 'rgb(240,128,0)'; g.fillRect(0, 0, w, h);
  const wrap = (f) => { for (const x of [-w, 0, w]) for (const y of [-h, 0, h]) { g.save(); g.translate(x, y); f(); g.restore(); } };
  for (let i = 0; i < 26; i++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 70, a = 0.1 + rnd() * 0.16, c = rnd() > 0.45 ? '150,190,0' : '255,80,0'; wrap(() => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }); }
  for (let i = 0; i < 260; i++) { const x = rnd() * w, y = rnd() * h, a = rnd() * 6.3, l = 6 + rnd() ** 3 * 90, k = rnd(); g.strokeStyle = k > 0.5 ? `rgba(255,60,0,${0.15 + rnd() * 0.4})` : `rgba(150,210,0,${0.12 + rnd() * 0.35})`; g.lineWidth = 0.5 + rnd() * 0.8; wrap(() => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }); }
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,150' : '205,105'},0,${rnd() * 0.3})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1); }
}
// madeira clara de cabo, veios ao longo de V
function ash(g, w, h) {
  reseed(19); g.fillStyle = '#d9b483'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const x = rnd() * w, a = rnd() * 6; g.strokeStyle = `rgba(${rnd() > 0.35 ? '120,72,32' : '255,232,190'},${0.08 + rnd() * 0.26})`; g.lineWidth = 0.6 + rnd() * 2.4; g.beginPath(); for (let y = 0; y <= h; y += 16) { const q = x + Math.sin(y / h * Math.PI * 2 + a) * 5; y ? g.lineTo(q, y) : g.moveTo(q, y); } g.stroke(); }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(70,38,14,${rnd() * 0.22})`; g.fillRect(rnd() * w, rnd() * h, 1, 4 + rnd() * 12); }
}
// atlas de rótulos: regiões em LABEL (u0, v0, u1, v1)
export const LABEL = { varnish: [0, 0.625, 1, 1], glue: [0, 0.375, 0.5, 0.625], caps: [0.5, 0.5, 0.75, 0.625], tabs: [0.75, 0.5, 1, 0.625], screws: [0.5, 0.375, 0.75, 0.5], gears: [0.75, 0.375, 1, 0.5], plate: [0, 0.28, 0.5, 0.375], rubber: [0.75, 0.25, 1, 0.375], pet: [0, 0.08, 0.5, 0.28] };
function labels(g) {
  const T = (t, x, y, f, c, sp = 0) => { g.font = f; g.fillStyle = c; g.letterSpacing = sp + 'px'; g.fillText(t, x, y); }, F = 'ui-sans-serif, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  // verniz 1024×384
  g.fillStyle = '#efe3c4'; g.fillRect(0, 0, 1024, 384); g.fillStyle = '#2f6b45'; g.fillRect(0, 70, 1024, 214); g.fillStyle = '#d0a24a'; g.fillRect(0, 62, 1024, 8); g.fillRect(0, 284, 1024, 8);
  T('CANFORGE', 512, 38, `800 34px ${F}`, '#2f6b45', 6); T('CLEAR COAT', 512, 146, `900 70px ${F}`, '#f6ecd2', 1); T('GLOSS VARNISH FOR METAL', 512, 218, `600 25px ${F}`, '#e9cf8a', 2); T('400 ml', 512, 338, `700 34px ${F}`, '#2f6b45');
  g.fillStyle = '#e9cf8a'; for (const x of [50, 820]) for (let i = 0; i < 7; i++) g.fillRect(x, 100 + i * 24, 110 + (i * 37) % 40, 5); g.fillStyle = '#fff'; g.fillRect(890, 304, 110, 70); g.fillStyle = '#111'; for (let i = 0; i < 26; i++) g.fillRect(896 + i * 3.8, 308, 1 + (i * 7) % 3, 62);
  // cola 512×256
  g.save(); g.translate(0, 384); g.fillStyle = '#d9a21b'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#b3281f'; g.beginPath(); g.moveTo(0, 170); g.lineTo(512, 110); g.lineTo(512, 256); g.lineTo(0, 256); g.fill(); T('METAL FIX', 256, 70, `900 66px ${F}`, '#1d1712'); T('COLD WELD ADHESIVE', 256, 124, `700 23px ${F}`, '#1d1712', 1); T('CANFORGE', 256, 208, `800 32px ${F}`, '#fff3d0', 5); g.restore();
  // etiquetas de papel dos potes 256×128 com pictograma
  const tag = (x, y, f) => { g.save(); g.translate(x, y); g.fillStyle = '#efe3c4'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#8d6a3b'; g.lineWidth = 6; g.strokeRect(9, 9, 238, 110); g.translate(128, 64); g.strokeStyle = g.fillStyle = '#3a2a18'; g.lineWidth = 7; g.lineJoin = 'round'; f(); g.restore(); };
  const cog = (x, r, n) => { g.save(); g.translate(x, 0); for (let i = 0; i < n; i++) { g.rotate(Math.PI * 2 / n); g.fillRect(-5, -r - 8, 10, 14); } g.beginPath(); g.arc(0, 0, r - 5, 0, 7); g.stroke(); g.restore(); };
  tag(512, 384, () => { for (const x of [-54, 0, 54]) { g.beginPath(); for (let i = 0; i <= 42; i++) { const a = i / 42 * Math.PI * 2, r = 20 + (i % 2) * 4; g.lineTo(x + Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); } });
  tag(768, 384, () => { for (const x of [-46, 46]) { g.beginPath(); g.ellipse(x, -14, 17, 15, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(x, 18, 14, 12, 0, 0, 7); g.stroke(); } });
  tag(512, 512, () => { for (const x of [-50, 50]) { g.fillRect(x - 17, -36, 34, 12); g.lineWidth = 7; g.beginPath(); g.moveTo(x, -24); g.lineTo(x, 36); g.stroke(); g.lineWidth = 4; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x - 11, -8 + i * 9); g.lineTo(x + 11, -13 + i * 9); g.stroke(); } } });
  tag(768, 512, () => { cog(-48, 26, 10); g.lineWidth = 5; g.beginPath(); for (let i = 0; i <= 60; i++) g.lineTo(10 + i * 1.3, Math.sin(i * 0.72) * 20); g.stroke(); });
  tag(768, 640, () => { for (const x of [-46, 40]) { g.beginPath(); g.arc(x, 0, 24, 0, 7); g.stroke(); } });
  // plaqueta de máquina 512×97
  g.fillStyle = '#1a1a1c'; g.fillRect(0, 640, 512, 98); g.strokeStyle = '#c9a24c'; g.lineWidth = 4; g.strokeRect(6, 646, 500, 86); T('CANFORGE', 256, 680, `900 42px ${F}`, '#e2bd6a', 8); T('SCRAP TO SHELF', 256, 716, `600 18px ${F}`, '#c9a24c', 6);
  // garrafa PET 512×204
  g.fillStyle = '#eef6fb'; g.fillRect(0, 738, 512, 206); g.fillStyle = '#2a6fc1'; g.fillRect(0, 738, 512, 58); g.beginPath(); g.moveTo(0, 860); for (let x = 0; x <= 512; x += 8) g.lineTo(x, 862 + Math.sin(x / 40) * 12); g.lineTo(512, 944); g.lineTo(0, 944); g.fill(); T('SERRA CLARA', 256, 768, `800 36px ${F}`, '#fff', 3); T('mountain water', 256, 824, `600 24px ${F}`, '#2a6fc1', 1);
}
// malha de arame em losangos (recorte por alfa)
function wireMesh(g, w, h) { g.clearRect(0, 0, w, h); g.strokeStyle = '#d5d9dc'; g.lineWidth = w * 0.13; g.lineCap = 'square'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(0, h); g.lineTo(w, 0); g.stroke(); }

let glowTex, shadowTex;
export const glowTexture = () => (glowTex ||= texture(canvas(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(0.35, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
})));
export const shadowTexture = () => (shadowTex ||= texture(canvas(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,.62)'); r.addColorStop(0.55, 'rgba(255,255,255,.34)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
}), { srgb: false }));

export function createMaterials() {
  const woodT = texture(canvas(1024, 1024, wood), { repeat: true });
  woodT.wrapS = woodT.wrapT = THREE.MirroredRepeatWrapping; // a foto da madeira não emenda sozinha
  // arte definitiva; o desenho procedural fica valendo se o arquivo não carregar
  new THREE.ImageLoader().load(new URL('../../assets/img/wood.jpg', import.meta.url).href, (img) => { woodT.dispose(); woodT.image = img; woodT.needsUpdate = true; }, undefined, () => {});
  const wallT = texture(canvas(1024, 1024, wall), { repeat: true });
  const pegT = texture(canvas(256, 256, peg), { repeat: true });
  const ashT = texture(canvas(256, 512, ash), { repeat: true }), labelT = texture(canvas(1024, 1024, labels)), wearT = texture(canvas(512, 512, wear), { repeat: true, srgb: false }), meshT = texture(canvas(64, 64, wireMesh), { repeat: true });
  const defs = {
    wood: { map: woodT, roughness: 0.62, metalness: 0 },
    wall: { map: wallT, roughness: 0.95, metalness: 0 },
    peg: { map: pegT, roughness: 0.85, metalness: 0 },
    ash: { map: ashT, roughness: 0.5, metalness: 0 },
    label: { map: labelT, roughness: 0.45, metalness: 0 },
  };
  const std = {}, low = {};
  for (const [k, d] of Object.entries(defs)) {
    std[k] = new THREE.MeshStandardMaterial({ vertexColors: true, ...d });
    low[k] = new THREE.MeshLambertMaterial({ vertexColors: true, map: d.map || null });
  }
  // um só material para todo metal, tinta, plástico e borracha: metal/rugosidade/desgaste vêm por vértice
  const solid = (wearMap) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, roughnessMap: wearMap });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 mr; varying vec3 vMR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMR = mr;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMR;')
        .replace('#include <roughnessmap_fragment>', wearMap ? 'vec4 wr = texture2D(roughnessMap, vRoughnessMapUv); float roughnessFactor = clamp(vMR.y + (wr.g - .5) * .55 * vMR.z, .06, 1.); diffuseColor.rgb *= mix(1., wr.r * 1.06, vMR.z);' : 'float roughnessFactor = vMR.y;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMR.x;');
    };
    m.customProgramCacheKey = () => 'canforge-solid' + !!wearMap; return m;
  };
  std.solid = solid(wearT); low.solid = solid(null);
  std.mesh = low.mesh = new THREE.MeshStandardMaterial({ vertexColors: true, map: meshT, alphaTest: 0.45, roughness: 0.38, metalness: 0.9, side: THREE.DoubleSide });
  std.glass = low.glass = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  std.glow = low.glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  std.shadow = low.shadow = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: null, map: shadowTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  return { std, low };
}
