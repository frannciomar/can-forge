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
  const defs = {
    wood: { map: woodT, roughness: 0.62, metalness: 0 },
    wall: { map: wallT, roughness: 0.95, metalness: 0 },
    peg: { map: pegT, roughness: 0.85, metalness: 0 },
    paint: { roughness: 0.42, metalness: 0.05 },
    rubber: { roughness: 0.85, metalness: 0 },
    metal: { roughness: 0.3, metalness: 1 },
  };
  const std = {}, low = {};
  for (const [k, d] of Object.entries(defs)) {
    std[k] = new THREE.MeshStandardMaterial({ vertexColors: true, ...d });
    low[k] = k === 'metal' ? std[k] : new THREE.MeshLambertMaterial({ vertexColors: true, map: d.map || null });
  }
  std.glass = low.glass = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  std.glow = low.glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  std.shadow = low.shadow = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: null, map: shadowTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  return { std, low };
}
