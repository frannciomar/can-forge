// Tudo sintetizado: ruído filtrado + ressonâncias inarmônicas curtas, para soar como chapa fina.
const rnd = (a, b) => a + Math.random() * (b - a);
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

export function createAudio(app) {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master, dry, wet, echo, white, brown, crackle, ambience = null;
  const loops = new Map();
  const lastAt = new Map();
  let nextNote = 0, nextRoom = 0;

  const noiseBuffer = (seconds, isBrown) => {
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (isBrown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    if (isBrown) { // emenda sem estalo
      const f = ctx.sampleRate * 0.2 | 0;
      for (let i = 0; i < f; i++) d[i] = d[i] * (i / f) + d[d.length - f + i] * (1 - i / f);
      const out = ctx.createBuffer(1, d.length - f, ctx.sampleRate);
      out.getChannelData(0).set(d.subarray(0, d.length - f));
      return out;
    }
    return buf;
  };
  // estalinhos esparsos: atrás de um filtro ressonante viram chapa estalando, catraca, grão de lixa
  const crackleBuffer = () => {
    const sr = ctx.sampleRate, buf = ctx.createBuffer(1, sr * 3, sr), d = buf.getChannelData(0);
    for (let i = 0; i < d.length;) { const a = rnd(0.25, 1) * (Math.random() < 0.5 ? -1 : 1); for (let k = 0; k < 40 && i + k < d.length; k++) d[i + k] = a * Math.exp(-k / 9) * (Math.random() * 0.6 + 0.4); i += sr * rnd(0.014, 0.075) | 0; }
    return buf;
  };
  const roomImpulse = () => {
    const n = ctx.sampleRate * 0.9 | 0;
    const buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        lp += ((Math.random() * 2 - 1) - lp) * (0.75 - 0.6 * k);
        d[i] = lp * Math.pow(1 - k, 4);
      }
    }
    return buf;
  };

  const boot = () => {
    if (ctx || !AC) return Boolean(ctx);
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch { return false; }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -9; comp.ratio.value = 3; comp.attack.value = 0.002; comp.release.value = 0.12;
    master = ctx.createGain();
    master.gain.value = app.settings.sound ? 0.9 : 0;
    master.connect(comp).connect(ctx.destination);
    dry = ctx.createGain(); dry.connect(master);
    wet = ctx.createGain(); wet.gain.value = 0.22;
    const conv = ctx.createConvolver(); conv.buffer = roomImpulse();
    wet.connect(conv).connect(master);
    // eco macio em estéreo para as notas (sineta, combo, caixinha de música)
    echo = ctx.createGain(); echo.gain.value = 0.3;
    const dl = ctx.createDelay(1), dr = ctx.createDelay(1), fb = ctx.createGain(), damp = ctx.createBiquadFilter(), merge = ctx.createChannelMerger(2);
    dl.delayTime.value = 0.29; dr.delayTime.value = 0.31; fb.gain.value = 0.34; damp.type = 'lowpass'; damp.frequency.value = 2600;
    echo.connect(damp).connect(dl); dl.connect(dr).connect(fb).connect(damp); dl.connect(merge, 0, 0); dr.connect(merge, 0, 1); merge.connect(master); merge.connect(wet);
    white = noiseBuffer(2, false);
    brown = noiseBuffer(6, true);
    crackle = crackleBuffer();
    return true;
  };

  // ---- blocos ----
  const out = (pan = 0, send = 1, ring = 0) => {
    const g = ctx.createGain();
    let tail = g;
    if (pan && ctx.createStereoPanner) { tail = ctx.createStereoPanner(); tail.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(tail); }
    tail.connect(dry);
    if (send) { const s = ctx.createGain(); s.gain.value = send; tail.connect(s).connect(wet); }
    if (ring) { const e = ctx.createGain(); e.gain.value = ring; tail.connect(e).connect(echo); }
    return g;
  };
  const env = (param, t, peak, attack, decay) => {
    param.setValueAtTime(0.0001, t);
    param.linearRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    param.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  };
  const noise = (dest, t, { dur = 0.05, gain = 0.3, f = 4000, f2 = f, q = 1, type = 'bandpass', attack = 0.002 }) => {
    const s = ctx.createBufferSource(); s.buffer = white; s.loop = true;
    const b = ctx.createBiquadFilter(); b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t + attack + dur);
    const g = ctx.createGain(); env(g.gain, t, gain, attack, dur);
    s.connect(b).connect(g).connect(dest);
    s.start(t, Math.random() * 1.8); s.stop(t + attack + dur + 0.02);
  };
  const tone = (dest, t, { f = 440, f2 = f, dur = 0.2, gain = 0.2, attack = 0.001, type = 'sine' }) => {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2 !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    const g = ctx.createGain(); env(g.gain, t, gain, attack, dur);
    o.connect(g).connect(dest); o.start(t); o.stop(t + attack + dur + 0.02);
  };
  // chapa: parciais inarmônicas de placa, os agudos morrem antes
  const PLATE = [1, 1.59, 2.14, 2.83, 3.61, 4.97];
  const metal = (dest, t, { f = 1800, dur = 0.18, gain = 0.12, bright = 1, spread = 0.03 }) => {
    PLATE.forEach((r, i) => {
      const freq = f * r * rnd(1 - spread, 1 + spread);
      if (freq > 15000) return;
      tone(dest, t, { f: freq, dur: dur / (1 + i * 0.55 / bright), gain: gain * Math.pow(0.68 * bright, i), attack: 0.0008 });
    });
  };

  const SOUNDS = {
    snip(d, t, v, p) { // lâminas deslizam, fecham, chapa vibra
      noise(d, t, { dur: 0.055, gain: 0.16 * v, f: 3200 * p, f2: 7600 * p, q: 2.2, attack: 0.012 });
      noise(d, t + 0.058, { dur: 0.012, gain: 0.5 * v, f: 5200 * p, q: 0.8 });
      tone(d, t + 0.058, { f: 310 * p, f2: 150, dur: 0.03, gain: 0.22 * v });
      metal(d, t + 0.06, { f: rnd(2300, 2700) * p, dur: 0.11, gain: 0.05 * v });
      tone(d, t + 0.062, { f: rnd(560, 700) * p, f2: 430 * p, dur: 0.09, gain: 0.035 * v }); // a folha inteira responde
    },
    scrape(d, t, v, p) {
      noise(d, t, { dur: 0.2, gain: 0.16 * v, f: 2600 * p, f2: 5200 * p, q: 5, attack: 0.05 });
      noise(d, t, { dur: 0.18, gain: 0.08 * v, f: 7400 * p, q: 2, attack: 0.04 });
    },
    crease(d, t, v, p) { // série de estalinhos que assentam num "toc" surdo
      const n = 5 + (Math.random() * 3 | 0);
      let at = t;
      for (let i = 0; i < n; i++) {
        noise(d, at, { dur: 0.008, gain: rnd(0.12, 0.3) * v, f: rnd(2600, 5600) * p, q: 3 });
        metal(d, at, { f: rnd(900, 1500) * p, dur: 0.05, gain: 0.03 * v });
        at += rnd(0.012, 0.028);
      }
      tone(d, at, { f: 240 * p, f2: 120, dur: 0.07, gain: 0.3 * v });
      metal(d, at, { f: 760 * p, dur: 0.16, gain: 0.05 * v, bright: 0.8 });
      tone(d, at + 0.01, { f: rnd(330, 390) * p, f2: rnd(520, 600) * p, dur: 0.12, gain: 0.05 * v, attack: 0.012 }); // chapa tensionada: o tom sobe ao assentar
    },
    tap(d, t, v, p) {
      noise(d, t, { dur: 0.008, gain: 0.35 * v, f: 3800, q: 0.7 });
      tone(d, t, { f: 420 * p, f2: 260, dur: 0.05, gain: 0.3 * v });
      metal(d, t, { f: rnd(1250, 1400) * p, dur: 0.22, gain: 0.09 * v });
    },
    punch(d, t, v, p) {
      noise(d, t, { dur: 0.02, gain: 0.5 * v, f: 2200, q: 0.7 });
      tone(d, t, { f: 180 * p, f2: 62, dur: 0.13, gain: 0.6 * v });
      metal(d, t + 0.004, { f: 940 * p, dur: 0.3, gain: 0.08 * v });
      metal(d, t + 0.11, { f: rnd(3300, 3900) * p, dur: 0.12, gain: 0.03 * v }); // o disquinho cai
    },
    roll(d, t, v, p) {
      noise(d, t, { dur: 0.32, gain: 0.3 * v, f: 260 * p, f2: 420, q: 0.9, attack: 0.08 });
      for (let i = 0; i < 6; i++) metal(d, t + 0.04 + i * rnd(0.035, 0.05), { f: rnd(700, 1100) * p, dur: 0.05, gain: 0.018 * v });
    },
    sand(d, t, v, p) {
      noise(d, t, { dur: 0.16, gain: 0.2 * v, f: 5200 * p, f2: 6800 * p, q: 0.8, attack: 0.045 });
      noise(d, t, { dur: 0.12, gain: 0.08 * v, f: 1400 * p, q: 1, attack: 0.04 });
    },
    glue(d, t, v, p) {
      tone(d, t, { f: 170 * p, f2: 410 * p, dur: 0.09, gain: 0.2 * v, attack: 0.015 });
      tone(d, t + 0.09, { f: 520 * p, f2: 260 * p, dur: 0.06, gain: 0.14 * v, attack: 0.006 });
      noise(d, t + 0.02, { dur: 0.08, gain: 0.05 * v, f: 900, f2: 1900, q: 4, attack: 0.02 });
    },
    click(d, t, v, p) { // encaixe / interface: madeira com um fio de metal
      tone(d, t, { f: 900 * p, f2: 520 * p, dur: 0.025, gain: 0.2 * v });
      noise(d, t, { dur: 0.006, gain: 0.2 * v, f: 3000, q: 1 });
      metal(d, t, { f: 2600 * p, dur: 0.05, gain: 0.018 * v });
    },
    ding(d, t, v, p) { // sineta de balcão
      [[1, 1.5, 0.2], [2.76, 0.8, 0.09], [5.4, 0.35, 0.045]].forEach(([r, len, g]) => tone(d, t, { f: 1318 * p * r, dur: len, gain: g * v }));
      noise(d, t, { dur: 0.005, gain: 0.12 * v, f: 6000 });
    },
    combo(d, t, v, p, o) { // sobe a pentatônica com o combo
      const step = PENTA[Math.min(PENTA.length - 1, Math.max(0, o.step ?? 0))];
      const f = 523.25 * Math.pow(2, step / 12) * p;
      tone(d, t, { f, dur: 0.42, gain: 0.13 * v });
      if (step >= 9) tone(d, t + 0.05, { f: f * 1.5, dur: 0.36, gain: 0.05 * v }); // combo alto ganha uma quinta
      tone(d, t, { f: f * 3.93, dur: 0.12, gain: 0.04 * v });
      noise(d, t, { dur: 0.004, gain: 0.08 * v, f: 5000 });
    },
    success(d, t, v, p) {
      [0, 4, 7, 12, 16].forEach((s, i) => {
        const f = 392 * Math.pow(2, s / 12) * p, at = t + i * 0.105;
        tone(d, at, { f, dur: 1.1, gain: 0.13 * v });
        tone(d, at, { f: f * 3.93, dur: 0.25, gain: 0.035 * v });
        metal(d, at, { f: f * 4, dur: 0.09, gain: 0.01 * v });
      });
      [0, 7, 12, 16].forEach((s) => tone(d, t + 0.42, { f: 196 * Math.pow(2, s / 12) * p, dur: 2.1, gain: 0.04 * v, attack: 0.22, type: 'triangle' })); // acorde que sustenta
      for (let i = 0; i < 6; i++) metal(d, t + 0.62 + i * rnd(0.05, 0.1), { f: rnd(3200, 5200), dur: 0.16, gain: 0.008 * v });
    },
    whoosh(d, t, v, p) { noise(d, t, { dur: 0.22, gain: 0.13 * v, f: 420 * p, f2: 1500 * p, q: 0.9, attack: 0.09 }); },
    clink(d, t, v, p) {
      metal(d, t, { f: rnd(2500, 3000) * p, dur: 0.32, gain: 0.08 * v });
      if (Math.random() < 0.6) metal(d, t + rnd(0.05, 0.09), { f: rnd(2800, 3400) * p, dur: 0.2, gain: 0.035 * v });
    },
    'can-open'(d, t, v, p) { // lacre levanta, cede, gás escapa
      metal(d, t, { f: 2100 * p, dur: 0.05, gain: 0.06 * v });
      noise(d, t + 0.07, { dur: 0.018, gain: 0.6 * v, f: 2400 * p, q: 0.7 });
      tone(d, t + 0.07, { f: 520 * p, f2: 170, dur: 0.06, gain: 0.35 * v });
      noise(d, t + 0.085, { dur: 0.42, gain: 0.17 * v, f: 6800, f2: 3800, q: 0.6, attack: 0.01 });
      metal(d, t + 0.08, { f: 1150 * p, dur: 0.24, gain: 0.05 * v });
    },
    spin(d, t, v, p) {
      for (let i = 0; i < 9; i++) {
        const at = t + 0.028 * i + 0.006 * i * i;
        noise(d, at, { dur: 0.006, gain: 0.14 * v * (1 - i / 11), f: 4200 * p, q: 2 });
        metal(d, at, { f: 2900 * p, dur: 0.03, gain: 0.014 * v });
      }
    },
    ratchet(d, t, v, p) { // um dente da catraca da bancada: lingueta de aço batendo, com o corpo de ferro por baixo
      noise(d, t, { dur: 0.007, gain: 0.34 * v, f: 2700 * p, q: 2.4 });
      metal(d, t, { f: 1750 * p, dur: 0.045, gain: 0.035 * v });
      tone(d, t, { f: 210 * p, f2: 120 * p, dur: 0.035, gain: 0.17 * v });
      noise(d, t + 0.016, { dur: 0.004, gain: 0.1 * v, f: 4600 * p, q: 3 });
    },
    // interface
    paper(d, t, v, p) {
      noise(d, t, { dur: 0.13, gain: 0.1 * v, f: 1900 * p, f2: 4200 * p, q: 0.7, attack: 0.03 });
      noise(d, t + 0.07, { dur: 0.05, gain: 0.07 * v, f: 3400 * p, q: 1, attack: 0.008 });
    },
    stamp(d, t, v, p) {
      tone(d, t, { f: 150 * p, f2: 70, dur: 0.1, gain: 0.5 * v });
      noise(d, t, { dur: 0.025, gain: 0.22 * v, f: 900, q: 0.6 });
    },
  };

  // nivelamento medido em renderização offline
  const TRIM = { scrape: 2.8, roll: 2.6, whoosh: 2.5, paper: 2.2, spin: 2, sand: 1.5, clink: 1.2 };

  const RING = { ding: 0.7, combo: 0.8, success: 0.7 }; // quanto cada som manda para o eco

  // laços contínuos: ruído filtrado cuja intensidade o gesto controla
  // f2/q2/g2: segunda banda (corpo da chapa ou da madeira). ck: estalinhos [ganho, frequência, q, ritmo]
  const LOOPS = {
    scrape: { f: 3400, q: 4, gain: 0.286, wob: 11, depth: 0.35, f2: 1250, q2: 7, g2: 0.5, ck: [0.8, 4200, 6, 1.1] },
    sand:   { f: 5600, q: 0.8, gain: 0.352, wob: 7, depth: 0.6, f2: 1500, q2: 1.2, g2: 0.3, ck: [0.35, 7200, 3, 1.6] },
    roll:   { f: 320, q: 0.9, gain: 0.924, wob: 5, depth: 0.3, f2: 920, q2: 9, g2: 0.45, ck: [0.55, 1700, 9, 0.7] },
    spin:   { f: 2300, q: 7, gain: 0.264, wob: 15, depth: 0.8, f2: 640, q2: 3, g2: 0.35, ck: [0.9, 3100, 10, 1] },
    crease: { f: 2600, q: 5, gain: 0.198, wob: 23, depth: 0.9, f2: 780, q2: 8, g2: 0.6, ck: [2.2, 2300, 7, 0.9] },
    turn:   { f: 190, q: 1.4, gain: 0.6, wob: 13, depth: 0.45, f2: 520, q2: 6, g2: 0.35, ck: [0.3, 1100, 8, 0.6] }, // rolamento pesado do prato
    snip:   { f: 5200, q: 2.5, gain: 0.22, wob: 9, depth: 0.7, f2: 1900, q2: 6, g2: 0.4, ck: [1.1, 3600, 8, 0.8] },
  };
  const startLoop = (name) => {
    const c = LOOPS[name] || LOOPS.scrape;
    const band = (buf, f, q, rate = 1) => { const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = rate; const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; src.connect(b); src.start(0, Math.random() * 1.8); return [src, b]; };
    const am = ctx.createGain(); am.gain.value = 1 - c.depth / 2;
    const lfo = ctx.createOscillator(); lfo.type = 'triangle'; lfo.frequency.value = c.wob * rnd(0.9, 1.1);
    const lg = ctx.createGain(); lg.gain.value = c.depth / 2; lfo.connect(lg).connect(am.gain); lfo.start();
    const g = ctx.createGain(); g.gain.value = 0;
    const [s, b] = band(white, c.f, c.q), [s2, b2] = band(white, c.f2, c.q2), [s3, b3] = band(crackle, c.ck[1], c.ck[2], c.ck[3] * rnd(0.92, 1.08));
    const g2 = ctx.createGain(), g3 = ctx.createGain(); g2.gain.value = c.g2; g3.gain.value = c.ck[0];
    b.connect(am); b2.connect(g2).connect(am); b3.connect(g3).connect(g); am.connect(g).connect(out(0, 0.5));
    return { c, g, tunes: [[b, c.f], [b2, c.f2], [b3, c.ck[1]]], srcs: [s, s2, s3, lfo] };
  };

  const startAmbience = () => {
    if (ambience) return;
    const g = ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(1, ctx.currentTime + 4);
    g.connect(master);
    const room = ctx.createBufferSource(); room.buffer = brown; room.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    const rg = ctx.createGain(); rg.gain.value = 0.075;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 70;
    room.connect(lp).connect(hp).connect(rg).connect(g); room.start();
    // vento leve no telhado
    const wind = ctx.createBufferSource(); wind.buffer = brown; wind.loop = true; wind.playbackRate.value = 0.8;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 1.4;
    const wg = ctx.createGain(); wg.gain.value = 0.035;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lg = ctx.createGain(); lg.gain.value = 0.025; lfo.connect(lg).connect(wg.gain); lfo.start();
    wind.connect(bp).connect(wg).connect(g); wind.start();
    ambience = g;
    nextNote = ctx.currentTime + 5; nextRoom = ctx.currentTime + 9;
  };
  // caixinha de música esparsa + pequenos ruídos da oficina; agenda leve, sem temporizador próprio
  let phrase = 0;
  const tickAmbience = () => {
    const t = ctx.currentTime;
    if (t > nextNote) {
      const roots = [0, -3, -7, -5];
      const root = 261.63 * Math.pow(2, roots[phrase % 4] / 12);
      const n = 2 + (Math.random() * 3 | 0);
      const d = out(rnd(-0.4, 0.4), 1.8, 1.1);
      if (Math.random() < 0.55) for (const s of [0, 7, 16]) tone(d, t + 0.02, { f: root / 2 * Math.pow(2, s / 12), dur: 5, gain: 0.011, attack: 1.4 }); // cama de acorde bem baixa
      for (let i = 0; i < n; i++) {
        const f = root * Math.pow(2, PENTA[Math.random() * 7 | 0] / 12) * (Math.random() < 0.35 ? 2 : 1);
        const at = t + 0.05 + i * rnd(0.34, 0.62);
        tone(d, at, { f, dur: 1.9, gain: 0.032, attack: 0.004 });
        tone(d, at, { f: f * 3.93, dur: 0.3, gain: 0.006 });
      }
      phrase += Math.random() < 0.5 ? 1 : 0;
      nextNote = t + rnd(5, 11);
    }
    if (t > nextRoom) {
      const d = out(rnd(-0.8, 0.8), 2.5); const k = Math.random();
      if (k < 0.4) metal(d, t, { f: rnd(1500, 2600), dur: 0.3, gain: 0.008 });
      else if (k < 0.75) { // madeira estala
        tone(d, t, { f: rnd(170, 240), f2: 120, dur: 0.06, gain: 0.03 });
        tone(d, t + 0.09, { f: rnd(200, 280), f2: 140, dur: 0.05, gain: 0.02 });
      } else for (let i = 0; i < 3; i++) tone(d, t + i * rnd(0.12, 0.2), { f: rnd(2900, 3300), f2: rnd(3500, 4100), dur: 0.07, gain: 0.006, attack: 0.015 }); // passarinho longe
      nextRoom = t + rnd(8, 20);
    }
  };

  const api = {
    // opts: {volume 0..1, pitch, pan -1..1, step (combo)}
    play(name, opts = {}) {
      if (!ctx || ctx.state !== 'running' || !app.settings.sound || !SOUNDS[name]) return;
      const t = ctx.currentTime;
      if (t - (lastAt.get(name) ?? -1) < 0.028) return; // dois módulos pedindo o mesmo som
      lastAt.set(name, t);
      const pitch = (opts.pitch ?? 1) * (name === 'combo' || name === 'ding' || name === 'success' ? 1 : rnd(0.94, 1.06));
      SOUNDS[name](out(opts.pan || 0, 1, RING[name] || 0), t + 0.002, (opts.volume ?? 1) * (TRIM[name] ?? 1), pitch, opts);
    },
    // opts: {intensity 0..1, pitch}; chamar de novo com on=true só ajusta
    loop(name, on, opts = {}) {
      if (!ctx) return;
      let l = loops.get(name);
      const t = ctx.currentTime;
      if (on) {
        if (!l) { l = startLoop(name); loops.set(name, l); }
        l.g.gain.setTargetAtTime(l.c.gain * (opts.intensity ?? opts.volume ?? 1), t, 0.03);
        const k = (opts.pitch ?? 1) * (0.9 + 0.2 * Math.min(1, opts.intensity ?? opts.volume ?? 0.5)); // mais força, som mais claro
        for (const [b, f] of l.tunes) b.frequency.setTargetAtTime(f * k, t, 0.05);
      } else if (l) {
        loops.delete(name);
        l.g.gain.setTargetAtTime(0, t, 0.04);
        for (const x of l.srcs) x.stop(t + 0.3);
      }
    },
    unlock() {
      if (!boot()) return;
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      startAmbience();
    },
    setEnabled(on) {
      app.settings.sound = Boolean(on);
      app.save.set('sound', app.settings.sound);
      if (ctx) master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.05);
    },
    get context() { return ctx; },
    names: Object.keys(SOUNDS),
  };

  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown']) {
    addEventListener(ev, () => { if (!ctx || ctx.state !== 'running') api.unlock(); }, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { [...loops.keys()].forEach((n) => api.loop(n, false)); ctx.suspend(); } else ctx.resume().catch(() => {});
  });
  setInterval(() => { if (ctx?.state === 'running' && app.settings.sound) tickAmbience(); }, 500);

  return api;
}
