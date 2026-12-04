import './style.css';
import type { Panel } from './types';
import { panels, getPanel } from './panels';
import { loadEffects, saveEffects } from './lib/storage';
import { previewFor } from './lib/preview';

const app = document.getElementById('app') as HTMLElement;

/** Cleanup for whatever view is on screen (grid or panel). */
let teardown: (() => void) | null = null;
/** '' = grid, a panel id = that panel, null = nothing rendered yet. */
let lastRoute: string | null = null;
/** True when the open panel was reached from the grid, so "back" can use history.back(). */
let cameFromGrid = false;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function routeId(): string {
  const m = /^#\/([\w-]+)\/?$/.exec(location.hash);
  return m ? m[1] : '';
}

function route(): void {
  const id = routeId();
  const panel = id ? getPanel(id) : undefined;
  if (id && !panel) history.replaceState(null, '', '#/');

  const previous = lastRoute;
  teardown?.();
  teardown = null;
  app.replaceChildren();

  if (panel) {
    cameFromGrid = previous === '';
    lastRoute = panel.id;
    teardown = openPanel(panel);
  } else {
    lastRoute = '';
    teardown = openGrid(previous);
  }
}

function goHome(): void {
  if (cameFromGrid) history.back();
  else location.hash = '#/';
}

/* ---------------------------------------------------------------- grid */

function openGrid(previous: string | null): () => void {
  document.title = 'Ambient Panels';
  const view = el('main', 'grid-view');
  const header = el('header', 'grid-header');
  header.append(
    el('h1', '', 'Ambient Panels'),
    el('p', 'hint', 'Pick a panel. Inside one: Esc back · F fullscreen · Space pause · 1–9 effects'),
  );

  const grid = el('div', 'grid');
  const thumbs: [Panel, HTMLImageElement][] = [];
  let focusTarget: HTMLAnchorElement | null = null;

  for (const p of panels) {
    const card = el('a', 'card');
    card.href = `#/${p.id}`;
    card.dataset.panel = p.id;
    const thumb = el('div', 'thumb');
    const img = el('img');
    img.alt = '';
    img.decoding = 'async';
    thumb.append(img);
    const meta = el('div', 'meta');
    meta.append(el('h2', '', p.name), el('p', '', p.description));
    card.append(thumb, meta);
    grid.append(card);
    thumbs.push([p, img]);
    if (p.id === previous) focusTarget = card;
  }

  view.append(header, grid);
  app.append(view);
  focusTarget?.focus({ preventScroll: false });

  // Render the static previews one per tick so the grid paints immediately.
  let i = 0;
  let timer = 0;
  const next = (): void => {
    if (i >= thumbs.length) return;
    const [p, img] = thumbs[i++];
    try {
      img.src = previewFor(p, loadEffects(p));
      img.classList.add('ready');
    } catch (err) {
      console.warn(`Ambient Panels: preview failed for ${p.id}`, err);
    }
    timer = window.setTimeout(next, 0);
  };
  timer = window.setTimeout(next, 0);

  return () => clearTimeout(timer);
}

/* --------------------------------------------------------------- panel */

const IDLE_MS = 3000;

function isFormField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.matches('input, textarea, select');
}

function toggleFullscreen(): void {
  const warn = (err: unknown): void => console.warn('Ambient Panels: fullscreen request failed', err);
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(warn);
  } else if (document.fullscreenEnabled) {
    // Needs a real user gesture (key press or click); browsers reject it otherwise.
    document.documentElement.requestFullscreen().catch(warn);
  }
}

function openPanel(panel: Panel): () => void {
  const ac = new AbortController();
  const { signal } = ac;
  document.title = `${panel.name} · Ambient Panels`;

  const effects = loadEffects(panel);
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let paused = reducedMotion;

  const view = el('div', 'panel-view');
  const canvas = el('canvas', 'stage');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `${panel.name} visual`);

  const bar = el('div', 'bar');
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', `${panel.name} controls`);

  const back = el('button', 'btn', '← Panels');
  back.type = 'button';
  back.title = 'Back to panels (Esc)';

  const toggles = el('div', 'toggles');
  const toggleButtons = new Map<string, HTMLButtonElement>();
  panel.effects.forEach((fx, i) => {
    const b = el('button', 'btn toggle');
    b.type = 'button';
    b.title = `${fx.label} (${i + 1})`;
    b.append(el('kbd', '', String(i + 1)), document.createTextNode(fx.label));
    b.addEventListener('click', (e) => {
      toggleEffect(fx.id);
      if (e.detail > 0) b.blur(); // mouse click: don't leave focus on the button
    });
    toggleButtons.set(fx.id, b);
    toggles.append(b);
  });

  const pauseBtn = el('button', 'btn');
  pauseBtn.type = 'button';
  const fsBtn = el('button', 'btn');
  fsBtn.type = 'button';
  fsBtn.hidden = !document.fullscreenEnabled;

  bar.append(back, el('span', 'title', panel.name), toggles, pauseBtn, fsBtn);

  const playOverlay = el('button', 'play-overlay');
  playOverlay.type = 'button';
  playOverlay.append(
    el('span', 'play-icon', '▶'),
    el(
      'span',
      'play-label',
      reducedMotion ? 'Paused because reduced motion is on. Press to play.' : 'Paused. Press to play.',
    ),
  );

  view.append(canvas, playOverlay, bar);
  app.append(view);

  // Mount after the canvas is in the DOM so it can measure itself.
  panel.mount(canvas, { effects: { ...effects }, paused });

  const renderEffects = (): void =>
    toggleButtons.forEach((b, id) => b.setAttribute('aria-pressed', String(effects[id])));
  const renderPause = (): void => {
    pauseBtn.textContent = paused ? 'Play' : 'Pause';
    pauseBtn.title = `${paused ? 'Play' : 'Pause'} (Space)`;
    playOverlay.hidden = !paused;
  };
  const renderFullscreen = (): void => {
    fsBtn.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
    fsBtn.title = `${fsBtn.textContent} (F)`;
  };

  function toggleEffect(id: string): void {
    effects[id] = !effects[id];
    panel.setEffect(id, effects[id]);
    saveEffects(panel.id, effects);
    renderEffects();
  }

  function setPaused(p: boolean): void {
    paused = p;
    panel.setPaused(p);
    renderPause();
  }

  // Auto-hide the bar and cursor after IDLE_MS without mouse movement.
  let idleTimer = 0;
  const wake = (): void => {
    view.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => view.classList.add('idle'), IDLE_MS);
  };

  back.addEventListener('click', goHome);
  pauseBtn.addEventListener('click', (e) => {
    setPaused(!paused);
    if (e.detail > 0) pauseBtn.blur();
  });
  playOverlay.addEventListener('click', () => setPaused(false));
  fsBtn.addEventListener('click', (e) => {
    toggleFullscreen();
    if (e.detail > 0) fsBtn.blur();
  });

  window.addEventListener('mousemove', wake, { signal });
  window.addEventListener('pointerdown', wake, { signal });
  document.addEventListener('fullscreenchange', renderFullscreen, { signal });
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isFormField(e.target)) return;
      const k = e.key;
      const isShortcut = k === 'Escape' || k === 'f' || k === 'F' || k === ' ' || /^[1-9]$/.test(k);
      if (!isShortcut) return;
      e.preventDefault();
      if (e.repeat) return;

      if (k === 'Escape') {
        goHome();
        return;
      }
      if (k === 'f' || k === 'F') toggleFullscreen();
      else if (k === ' ') setPaused(!paused);
      else {
        const fx = panel.effects[Number(k) - 1];
        if (fx) toggleEffect(fx.id);
      }
      wake(); // show the bar briefly so the change is visible
    },
    { signal },
  );

  renderEffects();
  renderPause();
  renderFullscreen();
  wake();

  return () => {
    ac.abort();
    clearTimeout(idleTimer);
    panel.unmount();
  };
}

window.addEventListener('hashchange', route);
route();
