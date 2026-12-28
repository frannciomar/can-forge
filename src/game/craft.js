/* Direção do artesanato: projeto atual, estoque de chapas, etapas por estação, gravação.

   ── PARA A INTERFACE ────────────────────────────────────────────────────────
   O retrato da oficina sai em `ui:context` (craft-context.js); tudo volta por events.emit('craft:command', { cmd, arg }):
     start <modelId> · exit · station <left|center|right> · restartModel (=restart) · restartPart (devolve a chapa) · undo · redo
     panel <parts|shapes|cans|null> · can <canId> · sheet <índice> · stock <pet|mesh> · cancel (larga o preparo ou o corte)
     fit (encaixa a peça) · skip/done (conclui a etapa opcional) · skipTime · hint/help (repete a dica) · photo · album
     Só no Criador: shape <id> · freehand · cut · smaller · larger · rotate <graus> · tool <fold|curl|dome|twist|sand> · angle <v> · opposite · flip · bent
     mount · discard · hardware <tipo> · sub <rotate|size|null> · turn <x|y|z> · reverse · tip · roll · axis · lift <cm> · scale <fator>
     magnet · mirror · duplicate · delete · save · new
   Eventos extras emitidos: project:resume {modelId, mounted:[partId]} · blueprint:open {modelId} (toque no cartão)
     craft:stage {station, kind, partId} · toast {key, vars, icon} (nome de ferramenta, lata embrulhada, foto)
   Dicas (hint.key) têm prefixo craft. (craft-text.js); key null limpa. Cada dica pertence a uma estação e some quando o jogador sai dela.
   Rótulos de timers: craft.cure.glue | craft.cure.solder | craft.cure.varnish. app.craft.timerAnchor(id) → {x,y}|null em px.
*/
import * as THREE from 'three';
import { MODEL_BY_ID } from '../data/models/index.js';
import { CAN_BY_ID } from '../data/cans.js';
import { canMaterial, getMaterial } from '../render/materials.js';
import { buildModel } from '../sheet/assemble.js';
import { JARS } from '../scene/stations.js';
import { registerCraftText } from './craft-text.js';
import { V, clamp, polyArea, createScraps } from './craft-kit.js';
import { startPrep } from './craft-prep.js';
import { startCut, startSand, layFlat } from './craft-cut.js';
import { startShape, startHardware, opBatches } from './craft-shape.js';
import { createContext } from './craft-context.js';
import { createPanels } from './craft-panels.js';
import { createBoard, flickMode, startMount, startVarnish, blueprintImage } from './craft-mount.js';
import { createCreator } from './creator.js';

const VARNISH_S = 90;
// estação de cada dica; as que não estão aqui valem onde o jogador estiver
const HOME = {}; for (const [st, l] of Object.entries({ left: 'pick pickfor open slit unroll roll sheet pet mesh cr.start', right: 'cut hole back sand fold curl dome twist hw.punch hw.bend hw.twist hw.press hw.snip hw.screw hw.sand cr.shape cr.trace cr.bend cr.angle cr.small cr.free cr.foldmid cr.line', center: 'place waitglue varnish drying play cr.place cr.parts cr.pick cr.edit cr.saved' })) for (const k of l.split(' ')) HOME[`craft.${k}`] = st;
// ferramenta da etapa → objeto na bancada, e objeto → nome na interface
const TOOL_OBJ = { opener: 'opener', roller: 'roller', knife: 'seam', snips: 'snips', sand: 'wool', wool: 'wool', pliers: 'pliers', hammer: 'hammer', punch: 'hammer', glue: 'glue', varnish: 'spray', spray: 'spray' }, TOOL_NAME = { seam: 'knife', spray: 'varnish' };

export function createCraft(app) {
  const ws = app.workshop, { rig, input, cues } = ws, { events, save, i18n } = app;
  registerCraftText(i18n);
  const stages = { left: null, center: null, right: null };
  let mode = null, project = null, model = null, board = null, partNow = null, need = null, lastHint = null, shown = null, tool = null, waits = [], settled = 0, blueprint = null, reHint = 0, menuOpen = false, haloed = [];
  let sheets = save.get('craft.sheets', []), sel = Math.max(0, sheets.length - 1);
  const stock = save.get('craft.stock', { pet: 0, mesh: 0 });

  const toolAt = {}, hints = { left: null, center: null, right: null }, say = (h) => { shown = h; reHint = 0; events.emit('hint', h ? { ...h } : { key: null }); };

  /* ---------- serviços para as etapas ---------- */
  const ctx = {
    app, ws,
    play: (n, o) => app.audio?.play?.(n, o), loop: (n, on, o) => app.audio?.loop?.(n, on, o),
    hint(key, vars) { lastHint = { key, vars }; hints[HOME[key] || rig.station] = lastHint; say(lastHint); },
    // cada bancada lembra a sua ferramenta: preparar outra lata não troca o selo da etapa que ficou esperando
    tool(id) { toolAt[HOME[lastHint?.key] || rig.station] = id; if (tool !== id) { tool = id; events.emit('tool', { id }); } },
    name: (p) => i18n.L(p.name) || p.id, canColor: (id) => CAN_BY_ID[id]?.colors[0] || '#cfd4d8',
    refocus(st) { if (st === 'center') ws.setCenterView(stages.center?.view || board?.view?.() || null); else rig.setFocus(st, stages[st]?.view || (st === 'left' && need === 'can' ? ws.usableCansView() : null)); settled = 0; },
    whenReady(station, fn) { waits.push({ station, fn }); },
    sheetsChanged: () => drawRack(),
    // onde a chapa nova vai parar no porta-chapas (a mais recente fica na frente)
    rackPose(canId) { const k = clamp(sheets.length - 1, 0, 5), c = CAN_BY_ID[canId], q = ws.quat('right', [Math.PI / 2 - 0.16, 0, 0]); return { quat: q, pos: ws.rack.localToWorld(new V(0, 1.4 + c.h * 0.26 + 1.3, -1.85 + k * 0.92)) }; },
    get timers() { return app.meta?.timers || fallbackTimers; },
    get board() { return board; }, stages, setStage, sheets: () => sheets, cost, takeSheet, store,
  };
  ctx.scraps = createScraps(ctx);
  const local = new Map(), fallbackTimers = { start: (id, s) => local.set(id, performance.now() + s * 1000), remaining: (id) => Math.max(0, ((local.get(id) || 0) - performance.now()) / 1000), done: (id) => fallbackTimers.remaining(id) <= 0, skip: (id) => local.delete(id) };
  ctx.toast = (key, vars, icon) => events.emit('toast', { key, vars, icon });
  const G = { toolAt: (st) => toolAt[st] || tool, get mode() { return mode; }, stages, get project() { return project; }, get model() { return model; }, get part() { return partNow; }, get need() { return need; }, get board() { return board; }, get tool() { return tool; }, get sheets() { return sheets; }, get creator() { return creator; }, get panels() { return panels; }, canUndo: () => canUndo() };
  const panels = (ctx.panels = createPanels(ctx, G)), context = createContext(ctx, G), creator = createCreator(ctx);

  function setStage(st, s) { if (stages[st] && stages[st] !== s) stages[st].dispose?.(); stages[st] = s || null; if (!s) hints[st] = null; ctx.refocus(st); events.emit('craft:stage', { station: st, kind: s?.kind || null, partId: partNow?.id || null }); return s; }
  function store() { save.set('craft.sheets', sheets); save.set('craft.stock', stock); if (project) { const all = { ...save.get('craft.projects', {}) }; all[project.modelId] = project; save.set('craft.projects', all); } }

  /* ---------- estoque de chapas ---------- */
  function cost(part, canId) { const c = CAN_BY_ID[canId], a = Math.abs(polyArea(part.outline)) / (c ? c.r * 6.283 * c.h : 250); return clamp(a * 1.3, 0.09, 0.5); }
  function takeSheet(part, canId) { const s = sheets.find((x) => x.canId === canId && x.left >= 0.05); if (!s) return 0; const had = s.left; s.left -= cost(part, canId); let spent = had - s.left; if (s.left < 0.09) { spent = had; sheets.splice(sheets.indexOf(s), 1); sel = Math.max(0, sheets.length - 1); } drawRack(); store(); return spent; }
  function giveBack(canId, k) { let s = sheets.find((x) => x.canId === canId && x.left + k <= 1.001); if (s) s.left = Math.min(1, s.left + k); else sheets.push((s = { canId, left: Math.min(1, k) })); sel = sheets.indexOf(s); drawRack(); }
  const usable = (part) => { const ok = (s) => s && s.left >= Math.min(0.4, cost(part, s.canId) * 0.8); if (ok(sheets[sel])) return sel; for (let i = sheets.length - 1; i >= 0; i--) if (ok(sheets[i])) return i; return -1; };
  const rackItems = []; const rackGeo = new THREE.PlaneGeometry(1, 1); rackGeo.userData.shared = true;
  function drawRack() {
    rackItems.splice(0).forEach((r) => { r.off(); r.o.removeFromParent(); });
    sheets.slice(-6).forEach((s, k) => {
      const i = sheets.length - Math.min(6, sheets.length) + k, c = CAN_BY_ID[s.canId]; if (!c) return; const w = Math.min(12.5, c.r * 6.283 * 0.55) * (0.45 + 0.55 * s.left), h = c.h * 0.52, o = new THREE.Group();
      const f = new THREE.Mesh(rackGeo, canMaterial(s.canId)), b = new THREE.Mesh(rackGeo, getMaterial('inner')); f.scale.set(w, h, 1); b.scale.set(-w, h, 1); b.position.z = -0.03; f.castShadow = true; o.add(f, b); o.position.set(0, 1.4 + h / 2 + (i === sel ? 1.3 : 0), -1.85 + k * 0.92); o.rotation.x = -0.16; ws.rack.add(o);
      rackItems.push({ o, off: input.add({ obj: o, station: 'right', px: 0, tap: () => pickSheet(i) }) });
    });
  }
  function pickSheet(i) {
    if (!sheets[i]) return; sel = i; ctx.play('clink', { volume: 0.6 }); drawRack(); const st = stages.right;
    if (mode === 'creator') return creator.useSheet(sheets[i].canId);
    if (st?.kind === 'cut' && st.untouched && partNow?.kind === 'sheet' && ['can', 'inner'].includes(partNow.stock || 'can')) beginCut(partNow, sheets[i].canId);
  }

  /* ---------- latas ---------- */
  for (const c of Object.values(ws.cans)) input.add({ obj: c.group, station: 'left', px: 20, bias: 4, point: (v) => v.set(0, c.def.h / 2, 0).applyMatrix4(c.group.matrixWorld), enabled: () => !!mode && !busyLeft(), press: () => { if (c.unlocked) { c.lift = 1.3; ctx.play('clink', { volume: 0.25 }); } }, release: () => { c.lift = haloed.includes(c) ? 0.7 : 0; }, tap: () => pickCan(c.def.id) });
  const busyLeft = () => stages.left && stages.left.mode;
  function pickCan(id) {
    const c = ws.cans[id]; if (!c || !mode) return; if (!c.unlocked) { ctx.play('tap'); ctx.toast('craft.lockedhow', { how: panels.lockNote(id) }, 'lock'); c.lift = 0.6; setTimeout(() => (c.lift = 0), 180); return; }
    if (busyLeft()) return; panels.close(); glowCans([]); need = need === 'can' ? 'prep' : need; rig.goto('left');
    const s = startPrep(ctx, id, (canId) => { sheets.push({ canId, left: 1 }); if (sheets.length > 8) sheets.shift(); sel = sheets.length - 1; store(); ctx.hint('craft.sheet'); setTimeout(() => sheetReady(canId), 260); });
    const dispose = s.dispose; s.dispose = () => { dispose(); if (stages.left === s) { stages.left = null; hints.left = null; ctx.refocus('left'); } }; setStage('left', s);
  }
  function sheetReady(canId) {
    if (mode === 'creator') { rig.goto('right'); return creator.useSheet(canId); } if (!project) return; need = null; const st = stages.right;
    if (!st || (st.kind === 'cut' && st.untouched)) { if (partNow?.kind === 'sheet' && ['can', 'inner'].includes(partNow.stock || 'can') && !project.wip) beginCut(partNow, canId); else next(); } rig.goto(stages.center?.kind === 'mount' ? 'center' : 'right');
  }
  const glowCans = (ids) => { haloed.forEach((c) => { c.lift = 0; c.halo = cues.remove(c.halo); c.dot = cues.remove(c.dot); }); haloed = ids.map((id) => ws.cans[id]).filter((c) => c?.unlocked); haloed.forEach((c) => { c.lift = 0.7; c.halo = cues.halo(c.group, { px: 130, off: [0, c.def.h / 2, 0] }); c.dot = cues.marker('dot', undefined, 40); c.dot.position.copy(ws.toWorld('left', [c.slot[0], c.slot[1] + c.def.h + 1.6, c.slot[2] + 2])); }); };
  // materiais avulsos: garrafa PET e rolo de malha
  let stockHalo = null;
  for (const [k, o, h] of [['pet', ws.pet, 6], ['mesh', ws.meshRoll, 2]]) input.add({ obj: o, station: 'left', px: 34, point: (v) => v.set(0, h, 0).applyMatrix4(o.matrixWorld), enabled: () => !!mode && !busyLeft(), tap: () => {
    takeStock(k); } });
  function takeStock(k) {
    const o = k === 'pet' ? ws.pet : ws.meshRoll; ctx.play('clink'); if (mode === 'creator') { rig.goto('right'); return creator.useStock(k); } stock[k] = Math.max(stock[k], 4); store(); if (need !== k) return; need = null; stockHalo = cues.remove(stockHalo); const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), getMaterial(k)); m.position.copy(ws.toWorld('left', [o.position.x, 11, o.position.z])); app.scene.add(m);
    ws.fly(m, ws.toWorld('right', [0, 2, 6]), { sec: 0.8, lift: 14, quat: ws.quat('right').multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))), done: () => { app.scene.remove(m); m.geometry.dispose(); } }); rig.goto('right'); beginCut(partNow, sheets[sel]?.canId || 'ruby-cola');
  }
  for (const j of Object.values(ws.jars)) input.add({ obj: j.group, station: 'left', px: 30, point: (v) => v.set(0, 3, 0).applyMatrix4(j.group.matrixWorld), enabled: () => !!mode && !busyLeft(), tap: () => { j.wob = 1; ctx.play('clink'); if (mode === 'creator') creator.jar(j.id); } });
  // tocar na parede da estante aproxima; tocar de novo afasta
  input.onBlank = (p) => {
    if (!mode) return; if (panels.id) return panels.close(); if (mode === 'creator' && rig.station === 'center' && creator.pieces.length) return creator.deselect();
    if (rig.station === 'left' && !stages.left) { const f = rig.getFocus('left'); if (f && need !== 'can') rig.setFocus('left', null); else if (!f && p.y < p.h * 0.45) rig.setFocus('left', ws.usableCansView()); }
    if (rig.station === 'center' && !stages.center && p.y < p.h * 0.36) ws.setCenterView(rig.getFocus('center') ? null : ws.view.shelfModels);
  };

  /* ---------- cartão do molde ---------- */
  input.add({ obj: ws.card.group, station: 'center', px: 0, enabled: () => !!mode, tap: () => { ctx.play('paper'); if (model) events.emit('blueprint:open', { modelId: model.id }); else if (mode === 'creator') creator.cardTap(); else app.ui?.openAlbum?.(); } });
  function paintCard() {
    ws.card.paint((g, w, h) => {
      g.fillStyle = '#1d4f82'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(200,225,255,.13)'; g.lineWidth = 1; for (let i = 0; i < w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); } for (let i = 0; i < h; i += 32) { g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
      if (blueprint) g.drawImage(blueprint, 32, 128, w - 64, (w - 64) * 0.82); g.strokeStyle = '#dcecff'; g.lineWidth = 5; g.strokeRect(20, 20, w - 40, h - 40);
      g.fillStyle = '#f2f8ff'; g.textAlign = 'left'; g.font = '700 54px ui-rounded, system-ui, sans-serif'; g.fillText(model ? i18n.L(model.name) : i18n.t(mode === 'creator' ? 'craft.card.free' : 'craft.card.tap'), 48, 96, w - 96); if (!model) return;
      const n = project ? Object.keys(project.done).length : board?.finished ? model.parts.length : 0, total = model.parts.length; g.fillRect(48, 700, w - 96, 3); g.font = '600 38px ui-rounded, system-ui, sans-serif'; g.fillText(n >= total ? i18n.t('craft.card.done') : i18n.t('craft.card.step', { n: n + 1, total }), 48, 756, w - 96); if (partNow) { g.font = '500 36px ui-rounded, system-ui, sans-serif'; g.fillStyle = '#ffdf8c'; g.fillText(ctx.name(partNow), 48, 806, w - 96); }
      const cw = (w - 96) / total; for (let i = 0; i < total; i++) { g.fillStyle = n >= total || project?.done[model.parts[i].id] ? '#ffdf8c' : 'rgba(220,236,255,.28)'; g.fillRect(48 + i * cw, 844, Math.max(2, cw - 4), 26); }
    });
  }

  /* ---------- fluxo da peça ---------- */
  function openProject(id, fresh) {
    closeProject(); model = MODEL_BY_ID[id]; if (!model) { console.warn('[canforge] modelo desconhecido', id); return; } mode = 'story'; const old = save.get('craft.projects', {})[id]; project = !fresh && old ? old : { modelId: id, done: {}, accs: [], cans: [], wip: null, varnished: false }; ws.refreshCans();
    const ids = new Set(Object.keys(project.done)), canBy = Object.fromEntries(Object.entries(project.done).map(([k, d]) => [k, d.canId])); board = createBoard(ctx, model, canBy, ids); store(); refreshShelf(); paintCard(); drawRack(); blueprintSoon(model); ws.setCenterView(board.view()); if (ids.size) events.emit('project:resume', { modelId: id, mounted: [...ids] });
    setTimeout(() => { if (project?.modelId === id) next(); }, 500);
  }
  let bpKey = null; function blueprintSoon(m) { if (bpKey === m.id && blueprint) return; bpKey = m.id; blueprint = null; setTimeout(() => { if (model !== m) return; try { blueprint = blueprintImage(app, m); } catch (e) { console.warn('[canforge] molde', e); } paintCard(); }, 900); }
  function closeProject() { store(); for (const s of Object.keys(stages)) { stages[s]?.dispose?.(); stages[s] = null; } waits = []; glowCans([]); stockHalo = cues.remove(stockHalo); need = null; board?.dispose(); board = null; project = model = partNow = null; lastHint = null; tool = null; hints.left = hints.center = hints.right = null; panels.close(); anchors.clear(); ws.setCenterView(null); rig.setFocus('left', null); rig.setFocus('right', null); }
  const varnishOn = () => app.meta?.isUnlocked?.('tool', 'varnish') ?? true, sandOn = () => app.meta?.isUnlocked?.('tool', 'sand') ?? true, solderOn = () => app.meta?.isUnlocked?.('tool', 'solder') ?? true;
  const glueId = (pid) => `glue:${project.modelId}:${pid}`, varnishId = () => `varnish:${project.modelId}`;

  function next() {
    if (!project) return; partNow = model.parts.find((p) => !project.done[p.id]) || null; paintCard(); if (!partNow) return allMounted();
    const p = partNow, w = project.wip?.pid === p.id ? project.wip : (project.wip = null); setStage('right', null);
    const needCan = () => { need = 'can'; ctx.refocus('left'); rig.goto('left'); ctx.hint('craft.pickfor', { part: ctx.name(p) }); const sug = (model.suggestedCans || []).filter((id) => ws.cans[id]?.unlocked); glowCans(sug.length ? sug : Object.keys(ws.cans).filter((id) => ws.cans[id].unlocked).slice(0, 2)); };
    // fundos, tampas e rodas saem de uma lata: sem nenhuma aberta, começa por ela
    if (p.kind === 'hardware' && (/^can/.test(p.type) || p.material === 'print') && !w && !sheets.length && !project.cans.length && !stages.left) return needCan();
    if (p.kind === 'hardware') { if (w?.stage === 'carry') return carry(p, w.canId); rig.goto('right'); return setStage('right', startHardware(ctx, p, w?.canId || currentCan(), (acc, H) => { project.wip = { pid: p.id, stage: 'carry', canId: currentCan(), n: project.accs.length }; store(); carry(p, currentCan(), H.holder); H.drop(); }, { easy: Object.keys(project.done).some((k) => { const q = model.parts.find((x) => x.id === k); return q?.type === p.type; }) })); }
    if (w && w.stage !== 'cut') { rig.goto('right'); return w.stage === 'carry' ? carry(p, w.canId) : resumeShape(p, w); }
    const s = p.stock || 'can'; if (s === 'pet' || s === 'mesh') { if (stock[s] > 0) { rig.goto('right'); return beginCut(p, currentCan()); } need = s; rig.setFocus('left', null); rig.goto('left'); ctx.hint(`craft.${s}`); stockHalo = cues.remove(stockHalo); stockHalo = cues.halo(s === 'pet' ? ws.pet : ws.meshRoll, { px: 150, off: [0, 5, 0] }); return; }
    const i = usable(p); if (i >= 0) { sel = i; drawRack(); rig.goto('right'); return beginCut(p, sheets[i].canId); }
    if (!stages.left) needCan();
  }
  const currentCan = () => sheets[sel]?.canId || project?.cans.at(-1) || model?.suggestedCans?.[0] || 'ruby-cola';
  function beginCut(p, canId) {
    project.wip = null; setStage('right', startCut(ctx, p, canId, (acc, S) => {
      const s = p.stock || 'can'; let spent = 0; if (s === 'pet' || s === 'mesh') stock[s]--; else spent = takeSheet(p, canId); project.wip = { pid: p.id, stage: 'shape', canId, ops: 0, acc, spent, n: project.accs.length }; project.accs.push(acc); store(); stages.right = null;
      if (sandOn() && s !== 'mesh') { const st = startSand(ctx, p, canId, S, () => { if (stages.right === st) stages.right = null; shape(p, canId, S, 0); }); setStage('right', st); } else shape(p, canId, S, 0);
    }));
  }
  function resumeShape(p, w, counted = 0) { const S = layFlat(ctx, p, w.canId); S.api.setCut(1); shape(p, w.canId, S, w.ops || 0, counted); }
  function shape(p, canId, S, from, counted = 0) {
    const end = () => { project.wip = { ...project.wip, pid: p.id, stage: 'carry', canId }; store(); const pos = S.holder.position.clone(); stages.right = null; ctx.refocus('right'); carry(p, canId, S.holder, S.sheet, pos); app.scene.remove(S.holder); };
    if (!p.ops?.length || from >= p.ops.length) { S.api.setOps((p.ops || []).map(() => 1)); return end(); }
    setStage('right', startShape(ctx, p, canId, S, (acc) => { project.accs.push(acc); end(); }, { from, counted, onOp: (n) => { if (project?.wip?.pid === p.id) { project.wip.ops = n; store(); } } }));
  }
  function carry(p, canId, holder, sheet) {
    const from = holder ? holder.getWorldPosition(new V()) : null, hw = holder && !sheet ? holder.children[0]?.children[0]?.children[0] : null; if (stages.right) { stages.right.kept = true; stages.right.dispose(); stages.right = null; ctx.refocus('right'); } hints.right = null; rig.goto('center');
    setStage('center', startMount(ctx, board, p, { obj: sheet || hw || undefined, canId, from }, (at) => {
      const sec = p.glue ?? 20; project.done[p.id] = { canId: p.kind === 'hardware' ? canId : ['pet', 'mesh'].includes(p.stock) ? canId : canId, t: Date.now() }; if (p.kind !== 'hardware' && !['pet', 'mesh'].includes(p.stock) && !project.cans.includes(canId)) project.cans.push(canId); project.wip = null; anchors.set(glueId(p.id), board.root.worldToLocal(at.clone()));
      if (sec > 0) ctx.timers.start(glueId(p.id), sec, solderOn() && p.kind === 'hardware' && p.material !== 'rubber' ? 'craft.cure.solder' : 'craft.cure.glue'); events.emit('part:mounted', { partId: p.id, modelId: model.id, canId, cureSeconds: sec }); store(); paintCard(); const id = project; setTimeout(() => { if (project === id) { setStage('center', null); next(); } }, 1150);
    }));
  }
  // refaz a peça atual do zero: a chapa gasta volta para o porta-chapas
  function restartPart() {
    const p = partNow, mid = stages.center, w = project?.wip; if (!project || !p || (mid && !(mid.kind === 'mount' && mid.mode))) return;
    if (w?.pid === p.id) { if (p.kind !== 'hardware') { const s = p.stock || 'can'; if (s === 'pet' || s === 'mesh') stock[s]++; else giveBack(w.canId, w.spent ?? cost(p, w.canId)); } if (w.n != null) project.accs.length = Math.min(project.accs.length, w.n); }
    project.wip = null; panels.close(); if (mid) setStage('center', null); setStage('right', null); store(); ctx.play('paper'); next();
  }
  // desfaz a última dobra, mesmo com a peça já a caminho da montagem
  const canUndo = () => { const r = stages.right, m = stages.center; return r?.kind === 'shape' ? !!r.canUndo : !!(m?.kind === 'mount' && m.mode && partNow?.kind !== 'hardware' && partNow?.ops?.length && project?.wip?.stage === 'carry'); };
  function undoStory() {
    if (!canUndo()) return; if (stages.right?.kind === 'shape') { rig.goto('right'); return stages.right.undo(); }
    const p = partNow, l = opBatches(p.ops), w = (project.wip = { ...project.wip, stage: 'shape', ops: l.at(-1)[0] }); project.accs.pop(); setStage('center', null); store(); ctx.play('crease', { volume: 0.4 }); rig.goto('right'); resumeShape(p, w, l.length);
  }
  function cancelPrep() { if (!busyLeft()) return; setStage('left', null); ctx.play('clink'); if (need === 'prep') { need = null; next(); } else if (mode === 'creator') creator.hintHere(); }
  const anchors = new Map(), drops = new Map(); let dropAt = 0;
  // gota de cola sobre a peça: o anel fecha conforme seca
  function drawDrops(dt) {
    for (const d of drops.values()) d.s.visible = rig.station === 'center' && !menuOpen; if ((dropAt += dt) < 0.2) return; dropAt = 0; const T = ctx.timers;
    if (board && project) for (const [id, a] of anchors) if (id.split(':')[1] === project.modelId && !T.done(id) && !drops.has(id) && drops.size < 6) { const c = document.createElement('canvas'); c.width = c.height = 64; const s = cues.marker('ring', '#ffffff', 34, false); s.material.map = new THREE.CanvasTexture(c); s.material.map.colorSpace = THREE.SRGBColorSpace; drops.set(id, { s, c, a, total: Math.max(1, T.remaining(id)) }); }
    for (const [id, d] of drops) {
      if (!board || T.done(id)) { d.s.material.map.dispose(); if (board && rig.station === 'center') { app.gfx?.particles?.glint?.(d.s.position.clone()); ctx.play('click', { volume: 0.35 }); } cues.remove(d.s); drops.delete(id); anchors.delete(id); continue; }
      d.s.position.copy(board.root.localToWorld(d.a.clone())); const g = d.c.getContext('2d'), k = 1 - T.remaining(id) / d.total; g.clearRect(0, 0, 64, 64); g.fillStyle = 'rgba(24,15,8,.72)'; g.beginPath(); g.arc(32, 32, 29, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(32, 32, 23, 0, 7); g.stroke(); g.strokeStyle = '#ffd257'; g.lineCap = 'round'; g.beginPath(); g.arc(32, 32, 23, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.stroke(); g.fillStyle = '#ffe9b0'; g.beginPath(); g.moveTo(32, 18); g.quadraticCurveTo(44, 33, 40, 39); g.arc(32, 38, 8.4, 0.2, Math.PI - 0.2); g.quadraticCurveTo(20, 33, 32, 18); g.fill(); d.s.material.map.needsUpdate = true;
    }
  }
  function allMounted() {
    rig.goto('center'); const m = flickMode(ctx, board);
    if (project.varnished) return drying(); ctx.hint('craft.waitglue');
    setStage('center', { station: 'center', kind: 'wait', view: board.view(), mode: m, dispose() {}, update() { if (busyLeft()) return; if (Object.keys(project.done).some((k) => !ctx.timers.done(glueId(k)))) return; if (varnishOn()) setStage('center', startVarnish(ctx, board, () => { project.varnished = true; ctx.timers.start(varnishId(), VARNISH_S, 'craft.cure.varnish'); anchors.set(varnishId(), new V(0, (model.size?.[1] || 12) * 0.6, 0)); store(); drying(); })); else complete(); } });
  }
  function drying() { ctx.hint('craft.drying'); setStage('center', { station: 'center', kind: 'drying', view: board.view(), mode: flickMode(ctx, board), dispose() {}, update() { if (!busyLeft() && ctx.timers.done(varnishId())) complete(); } }); }
  function complete() {
    const p = project, m = model; if (!p || p.completed) return; p.completed = true; const accuracy = p.accs.length ? p.accs.reduce((a, b) => a + b, 0) / p.accs.length : 0.85, canByPart = Object.fromEntries(Object.entries(p.done).map(([k, d]) => [k, d.canId])), data = { modelId: m.id, canByPart, accuracy, cans: [...p.cans], date: Date.now() };
    save.set('craft.shelf', [...save.get('craft.shelf', []), data].slice(-48)); const all = { ...save.get('craft.projects', {}) }; delete all[m.id]; save.set('craft.projects', all); project = null; partNow = null; refreshShelf();
    rig.goto('center'); ws.spinTable(3.4); board.kick(5); ctx.play('success'); input.vibrate(40); const c = ws.toWorld('center', [0, 8, 5]); for (let i = 0; i < 6; i++) setTimeout(() => app.gfx?.particles?.glint?.(c.clone().add(new V((Math.random() - 0.5) * 14, (Math.random() - 0.3) * 9, (Math.random() - 0.5) * 8))), i * 160);
    // o cartão de resultado cobre a metade de baixo: o modelo sobe na tela até ele fechar
    const v = board.view(), high = { ...v, t: [0, v.t[1] - v.h * 0.34, v.t[2]], w: v.w * 1.12, h: v.h * 1.25 }, st = setStage('center', { station: 'center', kind: 'play', view: high, mode: flickMode(ctx, board), dispose() {} }); const off = events.on('menu', ({ open }) => { if (open) return; off(); if (stages.center === st) { st.view = v; ctx.refocus('center'); } }); board.finished = true; paintCard(); ctx.hint('craft.play'); events.emit('model:completed', { modelId: m.id, cans: data.cans, accuracy, save: data }); board.finished = true;
  }

  /* ---------- estante ---------- */
  const shelfKey = (ctx.shelfKey = (d) => `${d.date}:${d.rev || 0}`); // muda quando a criação é guardada de novo
  ws.shelfOpen = () => (mode === 'creator' ? [undefined, 'cr-place', 'play'].includes(stages.center?.kind) : !!mode && !project);
  function refreshShelf() {
    const list = save.get('craft.shelf', []); ws.shelf.set(list.slice(-ws.shelf.per).map((d) => ({ key: shelfKey(d), build: () => buildModel(d.creator || MODEL_BY_ID[d.modelId], { defaultCan: d.cans?.[0], canByPart: d.canByPart, quality: 'low' }), tap: () => show(d) })).filter((_, i) => { const d = list.slice(-ws.shelf.per)[i]; return d.creator || MODEL_BY_ID[d.modelId]; }));
  }
  // traz um modelo pronto da estante para brincar no tapete
  function show(d) {
    if (mode === 'creator' && d.creator) { ctx.play('clink'); return creator.reopen(d); } if (mode === 'creator' && !creator.canShow()) { ctx.play('tap'); return ctx.hint('craft.cr.clear'); } if (project) return ctx.play('tap'); ctx.play('clink'); board?.dispose(); const m = d.creator || MODEL_BY_ID[d.modelId]; if (mode !== 'creator') { model = d.creator ? null : m; if (model) blueprintSoon(model); }
    board = createBoard(ctx, m, d.canByPart || {}); board.finished = true; setStage('center', { station: 'center', kind: 'play', view: board.view(), mode: flickMode(ctx, board), dispose() {} }); paintCard(); board.kick(3); ctx.hint('craft.play');
  }

  /* ---------- eventos ---------- */
  events.on('mode:start', (e) => { creator.stop(); if (e?.mode === 'creator') { closeProject(); mode = 'creator'; ws.refreshCans(); refreshShelf(); drawRack(); creator.start(); blueprint = null; bpKey = null; paintCard(); } else if (e?.modelId) openProject(e.modelId); else { closeProject(); mode = 'story'; refreshShelf(); } });
  events.on('menu', ({ open }) => { menuOpen = open; if (open) for (const n of ['snip', 'scrape', 'roll', 'sand', 'crease', 'spin']) ctx.loop(n, false); else if (mode) setTimeout(() => mode && say(hints[rig.station]), 500); });
  // cada estação mostra só a própria dica
  events.on('station', ({ id: st }) => { if (!mode) return; const h = hints[st]; if (mode === 'creator' && !(st === 'left' && busyLeft()) && (!h || h !== lastHint)) return creator.hintHere(); if (h !== shown) say(h); });
  events.on('lang', () => setTimeout(paintCard)); events.on('app:ready', () => { paintCard(); refreshShelf(); drawRack(); });
  events.on('craft:command', ({ cmd, arg } = {}) => {
    if (cmd === 'start') { creator.stop(); openProject(arg); } else if (cmd === 'exit') { creator.stop(); closeProject(); mode = null; rig.goto('center'); refreshShelf(); paintCard(); } else if (cmd === 'restart' || cmd === 'restartModel') { const id = project?.modelId || model?.id; if (id) { const T = ctx.timers, drop = (k) => (T.cancel ? T.cancel(k) : T.skip?.(k)); if (project) { Object.keys(project.done).forEach((k) => drop(glueId(k))); drop(varnishId()); } openProject(id, true); } }
    else if (cmd === 'station') rig.goto(arg); else if (cmd === 'can') pickCan(arg); else if (cmd === 'hint' || cmd === 'help') { const h = hints[rig.station] || lastHint; if (h) say(h); } else if (cmd === 'photo') photo();
    else if (cmd === 'panel') openPanel(arg); else if (cmd === 'done' || cmd === 'skip') (stages[rig.station]?.skip ? stages[rig.station] : stages.right)?.skip?.(); else if (cmd === 'skipTime') app.meta?.skipTime?.(); else if (cmd === 'fit') stages.center?.fit?.();
    else if (cmd === 'prepare') openPanel('cans'); else if (cmd === 'sheet') { panels.close(); pickSheet(+arg); } else if (cmd === 'stock') { panels.close(); takeStock(arg); } else if (cmd === 'cancel' && busyLeft() && rig.station === 'left') cancelPrep();
    else if (mode === 'creator') creator.command(cmd, arg); else if (cmd === 'restartPart') restartPart(); else if (cmd === 'undo') undoStory();
    context.emit();
  });
  function openPanel(id) {
    if (!mode || !id) return panels.close(); if (id === 'cans' && rig.station !== 'right') rig.goto('left'); if (id === 'shapes') rig.goto('right'); if (id === 'parts' && rig.station === 'right') rig.goto('center'); panels.open(id);
  }

  /* ---------- ferramentas da bancada: toque diz o nome; a errada faz a certa brilhar ---------- */
  let glow = null;
  function flashTool() { const t = ws.tools[TOOL_OBJ[tool]]; if (!t || t.station !== rig.station || glow) return; const h = (glow = cues.halo(t.obj, { px: 130 })), m = cues.marker('ring', undefined, 62); m.position.copy(t.obj.position); setTimeout(() => { cues.remove(h); cues.remove(m); glow = null; }, 1800); }
  function tapTool(t) {
    const name = TOOL_NAME[t.id] || t.id; ctx.play('clink', { volume: 0.45 }); ctx.toast(`ui.tool.${name}`, null, name); if (mode === 'creator' && creator.toolTap(t.id)) return;
    const s = stages[t.station]; if (!s || !tool || !TOOL_OBJ[tool] || /^(wait|drying|play|cr-place)$/.test(s.kind)) return; if (ws.tools[TOOL_OBJ[tool]] !== t) flashTool(); else if (hints[t.station]) say(hints[t.station]);
  }
  for (const t of Object.values(ws.tools)) { const mid = new THREE.Box3().setFromObject(t.obj).getCenter(new V()); input.add({ obj: t.obj, station: t.station, px: 25, bias: 12, point: (v) => v.copy(mid), enabled: () => !!mode && !t.busy && !ws.card.zoomed, tap: () => tapTool(t) }); }
  // toque solto dentro de uma etapa que ocupa o tapete inteiro ainda alcança a ferramenta
  ctx.toolUnder = (p) => { const t = Object.values(ws.tools).find((x) => x.station === rig.station && !x.busy && input.raycast(p, x.obj).length); if (t) tapTool(t); return !!t; };
  input.onKey = (k) => { if (mode === 'creator' && !menuOpen) creator.key(k); };

  // foto limpa: sem setas, contornos, etiquetas nem gotas de cola
  function photo() {
    const off = []; const hide = (o) => { if (o.visible) { o.visible = false; off.push(o); } }; hide(cues.root); app.scene.traverse((o) => { if (o.isSprite || o.name === 'fantasma') hide(o); }); app.gfx.render();
    app.canvas.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `canforge-${Date.now()}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/png'); off.forEach((o) => (o.visible = true)); ctx.play('click'); ctx.toast('craft.cr.photo', null, 'photo');
  }
  ctx.photo = photo; ctx.refreshShelf = refreshShelf; ctx.anchors = anchors;
  ctx.setBoard = (b) => { board?.dispose(); board = b; };
  addEventListener('pagehide', () => { store(); if (creator.active) creator.persist(); save.flush?.(); });

  const proxy = (s) => ({ down: (p) => { const m = s.mode, r = m?.down(p); return r === true ? { move: (q) => m.move?.(q), up: (q) => m.up?.(q), cancel: (q) => (m.cancel ? m.cancel(q) : m.up?.(q)) } : r; }, pinch: (k, a) => s.mode?.pinch?.(k, a), wheel: (d, p) => s.mode?.wheel?.(d, p) });
  // em tela larga a gaveta fica presa à direita: conta como área coberta
  const dockWidth = () => { if (!mode || !panels.id || innerWidth < 760) return 0; const r = document.querySelector('.cf-drawer.on')?.getBoundingClientRect(); return r && r.width < innerWidth * 0.6 && r.right > innerWidth - 40 ? innerWidth - r.left : 0; };
  let env = 0.72, proxyFor = null, prox = null, insetAt = 0;
  return {
    get stage() { return stages[rig.station]?.kind || null; }, stages, get project() { return project; }, get board() { return board; }, get need() { return need; }, get part() { return partNow; }, get sheets() { return sheets; }, creator, panels, context,
    mounted: () => Object.keys(project?.done || {}),
    // onde desenhar a etiqueta de um cronômetro; null se fora da vista
    timerAnchor(id) { const a = anchors.get(id); if (!a || !board || rig.station !== 'center') return null; const q = input.project(board.root.localToWorld(a.clone())); return q.behind ? null : { x: q.x, y: q.y }; },
    update(dt) {
      const s = stages[rig.station]; if (s?.mode) { if (proxyFor !== s) { proxyFor = s; prox = proxy(s); } input.mode = prox; } else input.mode = null;
      settled = rig.settled ? settled + dt : 0; if (waits.length && settled > 0.32 && !menuOpen) { const run = waits.filter((w) => w.station === rig.station); waits = waits.filter((w) => w.station !== rig.station); run.forEach((w) => w.fn()); }
      // chapa deitada espelha o teto: baixa o reflexo para a estampa continuar legível
      const base = app.settings.quality === 'low' ? 0.95 : 0.72, dim = /^(cut|sand|cr-shape|shape|cr-bend|cr-cut)$/.test(s?.kind) ? 0.5 : 1; env += (base * dim - env) * Math.min(1, dt * 3); if (app.scene) app.scene.environmentIntensity = env;
      for (const st of Object.values(stages)) st?.update?.(dt); board?.update(dt); drawDrops(dt); creator.update?.(dt); panels.update(); context.update(dt);
      // a cena se enquadra na área livre entre o cabeçalho e a bandeja
      if ((insetAt += dt) > 0.4 && !input.active && !menuOpen) { insetAt = 0; const f = mode ? app.ui?.insets : null; rig.setInsets(f?.top || 0, f?.bottom || 0, f?.right ?? dockWidth()); }
      if (mode && !menuOpen && hints[rig.station] && input.idle > 14 && (reHint += dt) > 16) say(hints[rig.station]);
    },
  };
}
