// Desenho técnico do modelo: renderiza as normais e transforma as arestas em traço branco.
// Usa o renderer do jogo entre dois quadros; um modelo por vez, resultado em cache.
import * as THREE from 'three';

const VIEWS = {
  iso: { dir: [0.75, 0.5, 1], size: 512 },
  side: { dir: [1, 0, 0], size: 320 },
  front: { dir: [0, 0, 1], size: 320 },
};
const cache = new Map(); // `${id}:${view}:${solid}` -> canvas
const queue = [];
let busy = false;

function trace(px, w, h, solid) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const o = img.data;
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  const at = (x, y) => ((h - 1 - y) * w + x) * 4; // WebGL começa embaixo
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = at(x, y), k = (y * w + x) * 4;
    const inside = px[i + 3] > 127;
    if (inside) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (solid) {
      if (inside) { o[k] = 9; o[k + 1] = 28; o[k + 2] = 42; o[k + 3] = 235; }
      continue;
    }
    let line = 0;
    for (const j of [at(x + 1, y), at(x, y + 1), at(x - 1, y), at(x, y - 1)]) {
      if (px[j + 3] > 127 !== inside) line = 1;
      else if (inside) {
        const d = Math.abs(px[i] - px[j]) + Math.abs(px[i + 1] - px[j + 1]) + Math.abs(px[i + 2] - px[j + 2]);
        if (d > 42) line = Math.max(line, Math.min(0.85, d / 190));
      }
    }
    if (line > 0.05) { o[k] = 236; o[k + 1] = 246; o[k + 2] = 250; o[k + 3] = 255 * line; }
    else if (inside) { o[k] = 160; o[k + 1] = 210; o[k + 2] = 235; o[k + 3] = 26; }
  }
  g.putImageData(img, 0, 0);
  if (x1 <= x0) return null;
  // recorta a folga em volta do desenho
  const m = 6, cut = document.createElement('canvas');
  cut.width = x1 - x0 + m * 2; cut.height = y1 - y0 + m * 2;
  cut.getContext('2d').drawImage(c, m - x0, m - y0);
  return cut;
}

async function draw(app, model) {
  const { buildModel } = await import('../sheet/assemble.js');
  const r = app.renderer;
  if (!r || !model) return;
  const root = buildModel(model, { quality: 'low' });
  const scene = new THREE.Scene();
  scene.overrideMaterial = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
  scene.add(root);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const mid = box.getCenter(new THREE.Vector3());
  const keep = {
    target: r.getRenderTarget(), color: r.getClearColor(new THREE.Color()), alpha: r.getClearAlpha(),
    auto: r.autoClear, shadow: r.shadowMap.autoUpdate,
  };
  r.shadowMap.autoUpdate = false;
  r.autoClear = true;
  r.setClearColor(0x000000, 0);
  try {
    for (const [name, v] of Object.entries(VIEWS)) {
      const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
      cam.position.copy(mid).addScaledVector(new THREE.Vector3(...v.dir).normalize(), 150);
      cam.lookAt(mid);
      cam.updateMatrixWorld(true);
      let ext = 0;
      for (let i = 0; i < 8; i++) {
        const p = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(cam.matrixWorldInverse);
        ext = Math.max(ext, Math.abs(p.x), Math.abs(p.y));
      }
      ext = (ext || 10) * 1.04;
      cam.left = -ext; cam.right = ext; cam.top = ext; cam.bottom = -ext;
      cam.updateProjectionMatrix();
      const rt = new THREE.WebGLRenderTarget(v.size, v.size);
      r.setRenderTarget(rt);
      r.clear();
      r.render(scene, cam);
      const px = new Uint8Array(v.size * v.size * 4);
      r.readRenderTargetPixels(rt, 0, 0, v.size, v.size, px);
      rt.dispose();
      cache.set(`${model.id}:${name}:0`, trace(px, v.size, v.size, false));
      if (name === 'iso') cache.set(`${model.id}:iso:1`, trace(px, v.size, v.size, true));
    }
  } finally {
    r.setRenderTarget(keep.target);
    r.setClearColor(keep.color, keep.alpha);
    r.autoClear = keep.auto;
    r.shadowMap.autoUpdate = keep.shadow;
    scene.overrideMaterial.dispose();
    root.traverse((o) => o.geometry?.dispose());
  }
}

async function pump(app) {
  if (busy) return;
  busy = true;
  while (queue.length) {
    const job = queue.shift();
    if (!job.el.isConnected) continue; // página já fechada
    const key = `${job.model.id}:${job.view}:${job.solid ? 1 : 0}`;
    if (!cache.has(key)) {
      await new Promise((f) => setTimeout(f, 60)); // deixa a interface respirar
      try { await draw(app, job.model); } catch (err) { console.warn('[ui] desenho', job.model.id, err); }
      if (!cache.has(key)) cache.set(key, null);
    }
    paint(job.el, cache.get(key));
  }
  busy = false;
}

function paint(el, src) {
  if (!src) { el.classList.add('cf-nodraw'); return; }
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  c.getContext('2d').drawImage(src, 0, 0);
  el.replaceChildren(c);
  el.classList.add('cf-drawn');
}

export function lineArt(app, el, model, { view = 'iso', solid = false } = {}) {
  if (!model) { el.classList.add('cf-nodraw'); return; }
  const hit = cache.get(`${model.id}:${view}:${solid ? 1 : 0}`);
  if (hit) { paint(el, hit); return; }
  queue.push({ el, model, view, solid });
  setTimeout(() => pump(app)); // espera o elemento entrar na página
}

// planificação da peça: contorno + furos + vincos tracejados
export function flatPattern(part) {
  const NS = 'http://www.w3.org/2000/svg';
  const pts = part.outline;
  if (!pts?.length) return null;
  const svg = document.createElementNS(NS, 'svg');
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = (Math.max(x1 - x0, y1 - y0) || 1) * 0.06;
  svg.setAttribute('viewBox', `${x0 - pad} ${-y1 - pad} ${x1 - x0 + pad * 2} ${y1 - y0 + pad * 2}`);
  const path = document.createElementNS(NS, 'path');
  const ring = (r) => `M${r.map((p) => `${p[0]} ${-p[1]}`).join('L')}Z`;
  path.setAttribute('d', [pts, ...(part.holes || [])].map(ring).join(''));
  path.setAttribute('class', 'cut');
  svg.append(path);
  for (const op of part.ops || []) {
    if (op.type !== 'fold' || !op.line) continue;
    const [[ax, ay], [bx, by]] = op.line;
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', ax); l.setAttribute('y1', -ay); l.setAttribute('x2', bx); l.setAttribute('y2', -by);
    l.setAttribute('class', 'fold');
    svg.append(l);
  }
  return svg;
}

// ferragens: um símbolo de desenho técnico por família
const HW = {
  disc: '<circle cx="16" cy="16" r="13"/><circle cx="16" cy="16" r="8.5"/><circle cx="16" cy="16" r="2"/><path d="M1 16h4M27 16h4M16 1v4M16 27v4"/>',
  rod: '<path d="M4 26L26 4l2 2L6 28z"/><path d="M4 26l2 2"/>',
  wire: '<path d="M3 24c7 0 5-14 12-14s4 12 14 5"/><path d="M3 26.5c9 0 7-14 12-14"/>',
  screw: '<path d="M10 4h12v5H10zM16 4v5M13 9v16l3 4 3-4V9M13 13l6 2M13 17l6 2M13 21l6 2"/>',
  tube: '<ellipse cx="7" cy="16" rx="3.5" ry="7"/><path d="M7 9h18M7 23h18"/><path d="M25 9c4 2 4 12 0 14"/>',
  cone: '<path d="M4 9l24 7L4 23"/><ellipse cx="5" cy="16" rx="2.5" ry="7"/>',
  gear: '<path d="M14 2h4l1 4 3 1 3-2 3 3-2 3 1 3 4 1v3l-4 1-1 3 2 3-3 3-3-2-3 1-1 4h-4l-1-4-3-1-3 2-3-3 2-3-1-3-4-1v-3l4-1 1-3-2-3 3-3 3 2 3-1z"/><circle cx="16" cy="16" r="4"/>',
  prop: '<circle cx="16" cy="16" r="2.5"/><path d="M15 13.5C10 9 11 3 16 2c5 1 6 7 1 11.5M17 18.5c5 4.5 4 10.5-1 11.5-5-1-6-7-1-11.5"/>',
  mesh: '<path d="M4 4h24v24H4zM4 10h24M4 16h24M4 22h24M10 4v24M16 4v24M22 4v24"/>',
  spring: '<path d="M4 16l3-7 4 14 4-14 4 14 4-14 3 7h2"/>',
  tab: '<path d="M16 3c5 0 7 3 7 7 0 3-1 4-1 6s1 3 1 6c0 5-3 7-7 7s-7-2-7-7c0-3 1-4 1-6s-1-3-1-6c0-4 2-7 7-7z"/><ellipse cx="16" cy="9" rx="4" ry="3"/><circle cx="16" cy="22" r="2.5"/>',
  bubble: '<path d="M3 23C4 11 10 7 16 7s12 4 13 16z"/><path d="M8 18c1-4 3-6 6-7"/>',
};
const FAMILY = {
  rod: 'rod', wire: 'wire', thread: 'wire', tube: 'wire', screw: 'screw', rivet: 'screw', rivets: 'screw', fins: 'gear', bell: 'cone', cylinder: 'tube', canBody: 'tube',
  cone: 'cone', gear: 'gear', propeller: 'prop', turbine: 'gear', mesh: 'mesh', spring: 'spring', tab: 'tab', bubble: 'bubble',
};
export function hardwareSymbol(part) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('class', 'hw');
  svg.innerHTML = HW[FAMILY[part.type] || 'disc'];
  return svg;
}
