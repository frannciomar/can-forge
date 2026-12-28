import { createEvents } from './core/events.js';
import { createSave } from './core/save.js';
import { i18n } from './core/i18n.js';
import { createGfx } from './render/gfx.js';
import { createAudio } from './audio/audio.js';
import { createWorkshop } from './scene/workshop.js';
import { createMeta } from './game/meta.js';
import { createCraft } from './game/craft.js';
import { createUI } from './ui/ui.js';

const events = createEvents();
const save = createSave();
const settings = {
  lang: save.get('lang', i18n.detect()),
  quality: save.get('quality', (navigator.hardwareConcurrency || 4) <= 4 ? 'low' : 'medium'),
  sound: save.get('sound', true),
};
i18n.setLang(settings.lang);

const app = { canvas: document.getElementById('c'), events, save, i18n, settings };

async function boot() {
  app.gfx = createGfx(app);
  // primeira abertura em GPU modesta começa no gráfico leve
  if (app.gfx.weak && save.get('quality', null) === null) settings.quality = 'low';
  app.audio = createAudio(app);
  app.workshop = createWorkshop(app);
  app.meta = createMeta(app);
  app.craft = createCraft(app);
  app.ui = createUI(app);

  events.on('quality', ({ level }) => { settings.quality = level; save.set('quality', level); app.gfx.setQuality(level); });
  events.on('lang', ({ lang }) => { settings.lang = lang; save.set('lang', lang); i18n.setLang(lang); });

  app.gfx.setQuality(settings.quality);
  const resize = () => app.gfx.resize();
  addEventListener('resize', resize);
  resize();

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    for (const m of [app.workshop, app.craft, app.meta, app.ui, app.gfx]) m.update?.(dt);
    app.gfx.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  events.emit('app:ready');
}

boot().catch((err) => {
  console.error(err);
  document.getElementById('boot')?.replaceChildren(document.createTextNode(String(err)));
});

window.__canforge = app; // depuração
