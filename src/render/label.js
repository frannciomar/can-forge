// Rótulos procedurais: desenha a arte plana que envolve a lata enquanto assets/labels/<id>.jpg não existe.
// Sistema lógico: 2000 unidades = uma volta completa da lata; altura proporcional ao tamanho real.
const FONT = {
  soda: 'italic 900 {}px Georgia, "Times New Roman", serif',
  beer: '900 {}px "Palatino Linotype", Palatino, Georgia, serif',
  energy: 'italic 900 {}px Impact, "Arial Black", sans-serif',
  tea: '700 {}px "Trebuchet MS", "Gill Sans", sans-serif',
  juice: '900 {}px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif',
  food: '900 {}px Georgia, serif',
  vintage: '900 {}px Rockwell, "Courier New", Georgia, serif',
};
const FACTS = ['Energy 42 kcal', 'Total fat 0 g', 'Sodium 11 mg', 'Carbohydrate 10.6 g', 'Sugars 10.6 g', 'Protein 0 g', 'Vitamin C 2%', 'Calcium 1%'];
const FINE = 'CANNED FOR MAKERS · KEEP COOL · SHAKE NOTHING, BUILD EVERYTHING · PLEASE RECYCLE INTO SOMETHING WONDERFUL · 330 ML ℮ 11.2 FL OZ · ';

export function rng(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
const hex = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const shade = (c, k) => { // k<0 escurece, k>0 clareia
  const t = k < 0 ? 0 : 255, a = Math.abs(k);
  return `rgb(${hex(c).map((v) => Math.round(v + (t - v) * a)).join(',')})`;
};
const alpha = (c, a) => `rgba(${hex(c).join(',')},${a})`;
const lum = (c) => { const [r, g, b] = hex(c); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };

function fit(ctx, text, tpl, size, maxW) {
  ctx.font = tpl.replace('{}', size);
  const w = ctx.measureText(text).width;
  if (w > maxW) { size *= maxW / w; ctx.font = tpl.replace('{}', size); }
  return size;
}
function arcText(ctx, text, r, mid, spacing = 1, inside = false) {
  const chars = [...text], ws = chars.map((c) => ctx.measureText(c).width * spacing);
  const total = ws.reduce((a, b) => a + b, 0) / r, dir = inside ? -1 : 1;
  let a = mid - (dir * total) / 2;
  chars.forEach((c, i) => {
    a += (dir * ws[i]) / r / 2;
    ctx.save(); ctx.rotate(a); ctx.translate(0, inside ? r : -r); ctx.fillText(c, 0, 0); ctx.restore();
    a += (dir * ws[i]) / r / 2;
  });
}
function star(ctx, r, n = 5, k = 0.42) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n - Math.PI / 2, q = i % 2 ? r * k : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  ctx.closePath();
}

const EMBLEMS = {
  soda(ctx, r, [, b]) { // onda com bolhas
    ctx.fillStyle = b;
    ctx.beginPath(); ctx.moveTo(-r * 1.6, r * 0.25);
    ctx.bezierCurveTo(-r * 0.7, -r * 0.55, r * 0.3, r * 0.75, r * 1.6, -r * 0.35);
    ctx.bezierCurveTo(r * 0.5, r * 1.05, -r * 0.5, -r * 0.05, -r * 1.6, r * 0.25); ctx.fill();
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(-r + i * r * 0.27, -r * 0.35 - ((i * 37) % 11) * r * 0.05, r * (0.05 + (i % 4) * 0.025), 0, 7); ctx.fill(); }
  },
  beer(ctx, r, [a, b, c], rnd, d) { // selo com espigas e estrela de oito pontas
    ctx.fillStyle = lum(a) > 0.6 ? b : c; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.fillStyle = a; ctx.beginPath(); ctx.arc(0, 0, r * 0.93, 0, 7); ctx.fill();
    ctx.strokeStyle = lum(a) > 0.6 ? b : c; ctx.lineWidth = r * 0.03; ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, 7); ctx.stroke();
    ctx.fillStyle = lum(a) > 0.6 ? c : c; ctx.font = `700 ${r * 0.17}px Georgia, serif`;
    arcText(ctx, 'BREWED SLOW · BUILT TO LAST', r * 0.77, 0, 1.12); arcText(ctx, `EST · ${1840 + d.id.length * 7}`, r * 0.77, Math.PI, 1.15, true);
    ctx.fillStyle = b; star(ctx, r * 0.5, 8, 0.6); ctx.fill();
    ctx.fillStyle = lum(b) > 0.6 ? a : '#fff'; ctx.font = `900 ${r * 0.46}px Georgia, serif`; ctx.fillText(d.brand[0], 0, r * 0.02);
  },
  energy(ctx, r, [, b, c]) { // raio partido
    ctx.fillStyle = b; ctx.beginPath();
    [[0.15, -1.2], [-0.75, 0.15], [-0.1, 0.1], [-0.35, 1.25], [0.8, -0.3], [0.12, -0.2], [0.6, -1.2]].forEach(([x, y]) => ctx.lineTo(x * r, y * r)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c; ctx.lineWidth = r * 0.05; ctx.stroke();
  },
  tea(ctx, r, [, b, c]) { leaf(ctx, r, b, c, -0.5); leaf(ctx, r * 0.8, b, c, 0.7); },
  juice(ctx, r, [a, b, c]) { // fruta com folha
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, shade(a, 0.55)); g.addColorStop(0.6, shade(a, 0.05)); g.addColorStop(1, '#d9480f');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, r * 0.1, r * 0.85, r * 0.95, 0.3, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(r * 0.3, -r * 0.85); leaf(ctx, r * 0.5, b, c, 0.9); ctx.restore();
  },
  food(ctx, r, [a, b], rnd, d) {
    ctx.fillStyle = b; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.15, r * 0.95, 0, 0, 7); ctx.fill();
    if (d.id.includes('sardine')) {
      for (const y of [-0.38, 0, 0.38]) {
        ctx.fillStyle = shade(a, y ? 0 : 0.2); ctx.beginPath(); ctx.ellipse(0, y * r, r * 0.7, r * 0.15, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.moveTo(r * 0.6, y * r); ctx.lineTo(r * 0.95, (y - 0.15) * r); ctx.lineTo(r * 0.95, (y + 0.15) * r); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-r * 0.5, y * r - r * 0.03, r * 0.035, 0, 7); ctx.fill();
      }
      return;
    }
    for (const [x, y, q] of [[-0.42, 0.1, 0.42], [0.42, 0.14, 0.4], [0, -0.1, 0.5]]) {
      const g = ctx.createRadialGradient(x * r - q * r * 0.3, y * r - q * r * 0.4, 0, x * r, y * r, q * r);
      g.addColorStop(0, '#ff9a72'); g.addColorStop(0.35, '#e23a22'); g.addColorStop(1, '#8e1310');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x * r, y * r, q * r, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(x * r, (y - q * 0.85) * r); ctx.fillStyle = '#3b7a2a'; star(ctx, q * r * 0.42, 5, 0.3); ctx.fill(); ctx.restore();
    }
  },
  vintage(ctx, r, [a, b, c], rnd, d) { // escudo rodoviário
    ctx.fillStyle = b; ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.5, -r * 0.8, r * 0.9, -r); ctx.quadraticCurveTo(r * 1.1, r * 0.4, 0, r * 1.1);
    ctx.quadraticCurveTo(-r * 1.1, r * 0.4, -r * 0.9, -r); ctx.quadraticCurveTo(-r * 0.5, -r * 0.8, 0, -r); ctx.fill();
    ctx.strokeStyle = c; ctx.lineWidth = r * 0.06; ctx.stroke();
    ctx.fillStyle = a; ctx.font = `900 ${r * 0.8}px Georgia, serif`; ctx.fillText(d.brand.split(' ').map((s) => s[0]).join(''), 0, 0);
  },
};
function leaf(ctx, r, b, c, rot) {
  ctx.save(); ctx.rotate(rot); ctx.fillStyle = b; ctx.beginPath(); ctx.moveTo(0, r * 0.9); ctx.bezierCurveTo(-r * 0.9, r * 0.2, -r * 0.5, -r * 0.7, 0, -r); ctx.bezierCurveTo(r * 0.5, -r * 0.7, r * 0.9, r * 0.2, 0, r * 0.9); ctx.fill();
  ctx.strokeStyle = c; ctx.lineWidth = r * 0.035; ctx.beginPath(); ctx.moveTo(0, r * 0.95); ctx.lineTo(0, -r * 0.8);
  for (let i = -2; i < 3; i++) { ctx.moveTo(0, i * r * 0.22); ctx.lineTo(r * 0.34, i * r * 0.22 - r * 0.22); ctx.moveTo(0, i * r * 0.22); ctx.lineTo(-r * 0.34, i * r * 0.22 - r * 0.22); }
  ctx.stroke(); ctx.restore();
}

function background(ctx, d, H, rnd) {
  const [a, b] = d.colors, W = 2000;
  ctx.fillStyle = a; ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, shade(a, 0.16)); g.addColorStop(0.35, alpha(a, 0)); g.addColorStop(1, shade(a, -0.35));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const soft = shade(a, lum(a) > 0.6 ? -0.12 : 0.16), mid = H * 0.44;
  ctx.save();
  if (d.category === 'beer' || d.category === 'food' || d.category === 'vintage') { // raios
    for (const cx of [500, 1500]) {
      ctx.fillStyle = soft; ctx.globalAlpha = 0.35;
      for (let i = 0; i < 48; i++) { const t = (i * Math.PI) / 24; ctx.beginPath(); ctx.moveTo(cx, mid); ctx.lineTo(cx + Math.cos(t) * 520, mid + Math.sin(t) * 1400); ctx.lineTo(cx + Math.cos(t + 0.065) * 520, mid + Math.sin(t + 0.065) * 1400); ctx.fill(); }
    }
  } else if (d.category === 'energy') { // garras e fibra
    ctx.globalAlpha = 0.5; ctx.strokeStyle = soft; ctx.lineWidth = 5;
    for (let x = -H; x < W + H; x += 26) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H * 0.5, 0); ctx.stroke(); }
    ctx.globalAlpha = 0.9; ctx.fillStyle = b;
    for (const cx of [500, 1500]) for (let i = -3; i < 4; i++) { const x = cx + i * 95; ctx.beginPath(); ctx.moveTo(x + 60, H * 0.02); ctx.lineTo(x + 84, H * 0.02); ctx.lineTo(x - 20, H * (0.26 + 0.03 * i * i)); ctx.fill(); }
  } else { // ondas e meio-tom
    ctx.globalAlpha = 0.55; ctx.fillStyle = soft;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, H * (0.56 + k * 0.12) + Math.sin((x / W) * Math.PI * 4 + k * 1.3) * H * 0.07); ctx.lineTo(W, H); ctx.globalAlpha = 0.28; ctx.fill(); }
    ctx.globalAlpha = 0.5; ctx.fillStyle = shade(a, -0.25);
    for (let y = 0; y < H * 0.4; y += 15) for (let x = (y / 15) % 2 ? 0 : 7.5; x < W; x += 15) { const q = 4.6 * (1 - y / (H * 0.4)); ctx.beginPath(); ctx.arc(x, y, q, 0, 7); ctx.fill(); }
  }
  ctx.restore();
  if (d.category === 'tea' || d.category === 'juice') for (let i = 0; i < 26; i++) {
    ctx.save(); ctx.globalAlpha = 0.3; ctx.translate(rnd() * W, H * (0.62 + rnd() * 0.36)); leaf(ctx, 30 + rnd() * 50, b, a, rnd() * 6); ctx.restore();
  }
}

function frontPanel(ctx, d, H, cx, k, rnd) {
  const [a, b, c] = d.colors, S = Math.min(1, H / 1150) * k, tpl = FONT[d.category] || FONT.soda;
  ctx.save(); ctx.translate(cx, H * 0.45); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const flat = H < 500, dark = lum(c) > 0.45 ? shade(a, -0.6) : shade(a, 0.75);
  if (flat) { // latas baixas: emblema ao lado do nome
    ctx.save(); ctx.translate(-330 * k, 0); EMBLEMS[d.category](ctx, H * 0.36, d.colors, rnd, d); ctx.restore();
    const s = fit(ctx, d.brand, tpl, H * 0.5, 520 * k); ctx.translate(90 * k, -H * 0.06); ctx.lineWidth = s * 0.14; ctx.strokeStyle = dark; ctx.strokeText(d.brand, 0, 0); ctx.fillStyle = c; ctx.fillText(d.brand, 0, 0);
    ctx.font = `700 ${H * 0.12}px Georgia, serif`; ctx.fillStyle = b; ctx.fillText(d.sub.toUpperCase(), 0, s * 0.72); ctx.restore(); return;
  }
  ctx.save(); ctx.translate(0, -300 * S); EMBLEMS[d.category](ctx, 165 * S, d.colors, rnd, d); ctx.restore();
  if (d.category === 'beer' || d.category === 'food' || d.category === 'vintage') { // faixa
    ctx.fillStyle = shade(a, lum(a) > 0.6 ? 0.4 : -0.55); ctx.strokeStyle = b; ctx.lineWidth = 9 * S;
    ctx.beginPath(); ctx.moveTo(-470 * k, -88 * S); ctx.quadraticCurveTo(0, -150 * S, 470 * k, -88 * S); ctx.lineTo(440 * k, 20 * S); ctx.lineTo(470 * k, 124 * S); ctx.quadraticCurveTo(0, 62 * S, -470 * k, 124 * S); ctx.lineTo(-440 * k, 20 * S); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  const banner = ['beer', 'food', 'vintage'].includes(d.category);
  const words = !banner && d.brand.includes(' ') ? d.brand.split(' ') : [d.brand];
  let y = words.length > 1 ? -45 * S : 5 * S;
  if (d.category === 'soda') { ctx.save(); ctx.rotate(-0.09); }
  for (const w of words) {
    const s = fit(ctx, w, tpl, (words.length > 1 ? 215 : 250) * S, (banner ? 790 : 800) * k);
    ctx.lineWidth = s * 0.15; ctx.strokeStyle = banner ? shade(a, lum(a) > 0.6 ? 0.6 : -0.7) : dark; ctx.strokeText(w, 0, y + s * 0.03);
    ctx.fillStyle = c; ctx.fillText(w, 0, y);
    if (d.category === 'soda' && w === words.at(-1)) { ctx.strokeStyle = b; ctx.lineWidth = 11 * S; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-330 * k, y + s * 0.62); ctx.bezierCurveTo(-100 * k, y + s * 0.42, 100 * k, y + s * 0.85, 360 * k, y + s * 0.45); ctx.stroke(); }
    y += s * 0.93;
  }
  if (d.category === 'soda') ctx.restore();
  ctx.fillStyle = b; fit(ctx, d.sub.toUpperCase(), '800 {}px "Avenir Next Condensed", "Arial Narrow", Arial, sans-serif', 62 * S, 560 * k);
  const sy = (banner ? 185 : words.length > 1 ? 330 : 190) * S;
  ctx.fillText(d.sub.toUpperCase(), 0, sy);
  ctx.fillStyle = c; ctx.font = `600 ${26 * S}px Arial, sans-serif`;
  ctx.fillText('· SCRAP TO SHELF SELECTION ·', 0, sy + 58 * S);
  ctx.font = `700 ${34 * S}px Arial, sans-serif`; ctx.fillText(d.category === 'food' ? 'NET WT 14 OZ (400 g)' : d.category === 'vintage' ? 'ONE PINT · 473 ML' : `${Math.round(Math.PI * d.r * d.r * d.h * 0.82 / 5) * 5} ML ℮`, 0, Math.min(H * 0.46, sy + 250 * S));
  ctx.restore();
}

function barcode(ctx, x, y, w, h, rnd, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = '#fbfbf8'; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = '#111'; const u = w / 118; let cx = -w / 2 + u * 9, n = 0, bar = true;
  while (n < 100) { const q = 1 + Math.floor(rnd() * 3.4); if (bar) ctx.fillRect(cx, -h * 0.42, q * u, h * (n % 46 < 4 ? 0.8 : 0.68)); cx += q * u; n += q; bar = !bar; }
  ctx.font = `600 ${h * 0.13}px Menlo, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('7 ' + Array.from({ length: 12 }, () => Math.floor(rnd() * 10)).join('').replace(/(.{6})/, '$1 '), 0, h * 0.44); ctx.restore();
}
function wrap(ctx, text, x, y, w, lh, maxY) {
  let line = '';
  for (const word of text.split(' ')) { const t = line + word + ' '; if (ctx.measureText(t).width > w && line) { ctx.fillText(line, x, y); y += lh; line = word + ' '; if (y > maxY) return y; } else line = t; }
  ctx.fillText(line, x, y); return y + lh;
}

export function drawLabel(ctx, d, W, Hpx) {
  const k = W / 2000, H = Hpx / k, rnd = rng(d.id), [a, b, c] = d.colors, flat = H < 500;
  ctx.save(); ctx.scale(k, k);
  background(ctx, d, H, rnd);
  frontPanel(ctx, d, H, 500, 0.78, rnd); frontPanel(ctx, d, H, 1500, 0.78, rnd);
  // lateral A: tabela nutricional e texto miúdo
  const ink = c, S = flat ? H / 1150 * 1.9 : Math.min(1, H / 1100);
  const nx = 898, nw = 205, ny = flat ? H * 0.1 : H * 0.17, lh = flat ? H * 0.085 : 29 * S;
  ctx.fillStyle = '#fbfaf4'; ctx.fillRect(nx, ny, nw, lh * (FACTS.length + 2.1));
  ctx.strokeStyle = '#161616'; ctx.lineWidth = 3; ctx.strokeRect(nx + 6, ny + 6, nw - 12, lh * (FACTS.length + 2.1) - 12);
  ctx.fillStyle = '#161616'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = `900 ${lh * 0.86}px Arial, sans-serif`; ctx.fillText('Nutrition Facts', nx + 14, ny + lh * 1.15, nw - 28);
  ctx.fillRect(nx + 12, ny + lh * 1.4, nw - 24, 5); ctx.font = `600 ${lh * 0.6}px Arial, sans-serif`;
  FACTS.forEach((t, i) => { const y = ny + lh * (2.15 + i * 0.95), j = t.search(/\d/); ctx.fillText(t.slice(0, j), nx + 14, y); ctx.textAlign = 'right'; ctx.fillText(t.slice(j), nx + nw - 14, y); ctx.textAlign = 'left'; ctx.fillRect(nx + 12, y + lh * 0.18, nw - 24, 1.2); });
  ctx.fillStyle = ink;
  if (!flat) {
    ctx.font = `600 ${19 * S}px Arial, sans-serif`;
    const y = wrap(ctx, `INGREDIENTS: sparkling water, natural flavours, a little patience. ${d.brand.toUpperCase()} IS A FICTIONAL BRAND. ${FINE}`, nx, ny + lh * (FACTS.length + 3.2), nw + 10, 24 * S, H * 0.84);
    ctx.lineWidth = 7 * S; ctx.strokeStyle = ink; ctx.save(); ctx.translate(nx + 50 * S, Math.min(y + 45 * S, H * 0.91)); // reciclagem
    for (let i = 0; i < 3; i++) { ctx.rotate((Math.PI * 2) / 3); ctx.beginPath(); ctx.arc(0, 0, 32 * S, 0.25, 1.75); ctx.stroke(); ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(-18 * S, 32 * S); ctx.lineTo(4 * S, 18 * S); ctx.lineTo(4 * S, 46 * S); ctx.fill(); }
    ctx.font = `800 ${24 * S}px Arial`; ctx.restore(); ctx.font = `800 ${26 * S}px Arial`; ctx.fillText('alu 41', nx + 100 * S, Math.min(y + 54 * S, H * 0.92));
  }
  // lateral B: código de barras, selo e texto vertical
  if (flat) barcode(ctx, 1870, H * 0.5, 220, H * 0.7, rnd);
  else {
    barcode(ctx, 1880, H * 0.3, 210, 190 * S, rnd);
    ctx.save(); ctx.translate(1880, H * 0.56); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = b; ctx.beginPath(); ctx.arc(0, 0, 92 * S, 0, 7); ctx.fill();
    ctx.fillStyle = a; ctx.beginPath(); ctx.arc(0, 0, 84 * S, 0, 7); ctx.fill(); ctx.fillStyle = c; ctx.font = `800 ${19 * S}px Arial`; arcText(ctx, 'QUALITY METAL · MAKER GRADE · ', 64 * S, 0, 1.13); ctx.fillStyle = b; star(ctx, 42 * S); ctx.fill(); ctx.restore();
    ctx.fillStyle = ink; ctx.font = `600 ${19 * S}px Arial, sans-serif`; wrap(ctx, FINE + FINE, 1775, H * 0.7, 215, 24 * S, H * 0.86);
    ctx.font = `800 ${30 * S}px "Arial Narrow", Arial`; for (const [x, r] of [[868, -1], [1132, 1]]) { ctx.save(); ctx.translate(x, H * 0.48); ctx.rotate((r * Math.PI) / 2); ctx.textAlign = 'center'; ctx.fillText(`${d.brand.toUpperCase()} · ${d.sub.toUpperCase()} · ${d.brand.toUpperCase()}`, 0, 0, H * 0.72); ctx.restore(); }
  }
  // cintas superior e inferior
  const band = flat ? H * 0.07 : 34 * S;
  for (const [y, f] of [[0, b], [H - band, b]]) { ctx.fillStyle = f; ctx.fillRect(0, y, 2000, band); ctx.fillStyle = shade(a, -0.3); ctx.fillRect(0, y ? y - band * 0.35 : band, 2000, band * 0.18); }
  if (!flat) { ctx.fillStyle = lum(b) > 0.5 ? shade(a, lum(a) > 0.6 ? -0.8 : -0.5) : '#fff'; ctx.font = `800 ${21 * S}px Arial`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; const t = `${d.brand.toUpperCase()}  ★  `; const w = ctx.measureText(t).width, n = Math.round(2000 / w); for (let i = 0; i < n; i++) for (const y of [band / 2, H - band / 2]) ctx.fillText(t, (i * 2000) / n, y); }
  ctx.restore();
}
