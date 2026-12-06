import {
  HeadphoneScene,
  FINISH_PRESETS,
  EDITION_PRESETS,
  LAYER_SPECS
} from './scene.js';
import { SpatialAudioEngine } from './audio.js';

/**
 * Main DOM Orchestration, Scroll Choreography, Custom Cursor & UI Bindings
 */

const state = {
  finishKey: 'obsidian',
  editionKey: 'standard',
  isolatedLayer: 'all',
  isLightTheme: false,
  isFolded: false,
  serialCode: generateSerial()
};

function generateSerial() {
  const num = String(Math.floor(1000 + Math.random() * 8999));
  return `XM6-TYO-${num}`;
}

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.hidden = true;
  }, 2600);
}

// ------------------------------------------------------------------
// INITIALIZE 3D SCENE & PRELOADER CURTAIN
// ------------------------------------------------------------------
const preloader = document.getElementById('preloader');
const preloaderFill = document.getElementById('preloader-fill');
const preloaderPct = document.getElementById('preloader-pct');
const preloaderStage = document.getElementById('preloader-stage');

document.body.classList.add('is-locked');

const audioEngine = new SpatialAudioEngine();

const sceneEngine = new HeadphoneScene({
  canvas: document.getElementById('webgl-canvas'),
  stageEl: document.getElementById('webgl-stage'),
  onProgress: (pct, label) => {
    if (preloaderFill) preloaderFill.style.width = `${pct}%`;
    if (preloaderPct) preloaderPct.textContent = `${String(pct).padStart(3, '0')}%`;
    if (preloaderStage && label) preloaderStage.textContent = label;
  },
  onReady: () => {
    setTimeout(() => {
      if (preloader) preloader.classList.add('is-done');
      document.body.classList.remove('is-locked');
    }, 360);
  }
});

// Sync real-time audio energy & scroll-driven explode readout
function tickTelemetry() {
  if (audioEngine.isEnabled) {
    sceneEngine.setAudioEnergy(audioEngine.sampleEnergy());
  } else {
    sceneEngine.setAudioEnergy(0);
  }

  const pct = sceneEngine.getExplodePercentage();
  const explodeBadge = document.getElementById('explode-pct-badge');
  if (explodeBadge) {
    explodeBadge.textContent = `EXPANSION: ${String(pct).padStart(3, '0')}%`;
  }
  const explodeSliderEl = document.getElementById('explode-slider');
  if (explodeSliderEl && sceneEngine.explodeSyncScroll && document.activeElement !== explodeSliderEl) {
    explodeSliderEl.value = String(pct);
  }
  requestAnimationFrame(tickTelemetry);
}
requestAnimationFrame(tickTelemetry);

// ------------------------------------------------------------------
// SCROLL CHOREOGRAPHY & PROGRESS SPINE
// ------------------------------------------------------------------
const scenes = Array.from(document.querySelectorAll('.scene'));
const navLinks = Array.from(document.querySelectorAll('.nav-link'));
const spineDots = Array.from(document.querySelectorAll('.spine-dot'));
const spineCurrent = document.getElementById('spine-current');
const spineName = document.getElementById('spine-name');
const spineFill = document.getElementById('spine-fill');

function updateScroll() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  sceneEngine.setScrollProgress(progress);

  if (spineFill) {
    spineFill.style.height = `${12 + progress * 88}%`;
  }
}

window.addEventListener('scroll', updateScroll, { passive: true });
window.addEventListener('resize', updateScroll);
updateScroll();

function setActiveSceneUI(index) {
  const activeScene = scenes[index];
  if (!activeScene) return;
  const label = activeScene.dataset.sceneName || 'STAGE';

  if (spineCurrent) spineCurrent.textContent = String(index + 1).padStart(2, '0');
  if (spineName) spineName.textContent = label;

  navLinks.forEach((link, idx) => link.classList.toggle('is-active', idx === index));
  spineDots.forEach((dot, idx) => dot.classList.toggle('is-active', idx === index));
}

const sceneObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const idx = Number(entry.target.dataset.sceneIndex || 0);
        setActiveSceneUI(idx);
      }
    });
  },
  { threshold: 0.35 }
);

scenes.forEach((s) => sceneObserver.observe(s));

function scrollToScene(index) {
  const target = scenes[index];
  if (!target) return;
  audioEngine.playClick(1.0 + index * 0.08);
  target.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

document.querySelectorAll('[data-scene-target]').forEach((el) => {
  el.addEventListener('click', (e) => {
    e.preventDefault();
    const idx = Number(el.dataset.sceneTarget || 0);
    scrollToScene(idx);
  });
});

// ------------------------------------------------------------------
// HERO ACTIONS & FOLD KINEMATICS
// ------------------------------------------------------------------
const heroExploreBtn = document.getElementById('hero-explore-btn');
const heroResetBtn = document.getElementById('hero-reset-btn');
const heroFoldBtn = document.getElementById('hero-fold-btn');
const foldBtnLabel = document.getElementById('fold-btn-label');
const inspectorFoldBtn = document.getElementById('inspector-fold-btn');

if (heroExploreBtn) {
  heroExploreBtn.addEventListener('click', () => scrollToScene(2));
}

if (heroResetBtn) {
  heroResetBtn.addEventListener('click', () => {
    audioEngine.playClick(1.15);
    sceneEngine.resetOrbit();
    showToast('3D ORBIT ANGLE RESET');
  });
}

function toggleFoldState() {
  state.isFolded = !state.isFolded;
  sceneEngine.setFolded(state.isFolded);
  audioEngine.playClick(state.isFolded ? 0.85 : 1.15);

  if (heroFoldBtn) heroFoldBtn.setAttribute('aria-pressed', String(state.isFolded));
  if (foldBtnLabel) foldBtnLabel.textContent = state.isFolded ? 'UNFOLD HINGES' : 'FOLD HINGES';
  if (inspectorFoldBtn) inspectorFoldBtn.classList.toggle('is-active', state.isFolded);

  showToast(state.isFolded ? 'XM6 FOLDING HINGES ENGAGED' : 'XM6 HEADPHONES UNFOLDED');
}

if (heroFoldBtn) heroFoldBtn.addEventListener('click', toggleFoldState);
if (inspectorFoldBtn) inspectorFoldBtn.addEventListener('click', toggleFoldState);

// ------------------------------------------------------------------
// TOPBAR CONTROLS: THEME, AUDIO, PNG SNAPSHOT
// ------------------------------------------------------------------
const themeToggleBtn = document.getElementById('theme-toggle');
const themeLabel = document.getElementById('theme-label');

if (themeToggleBtn) {
  themeToggleBtn.addEventListener('click', () => {
    state.isLightTheme = !state.isLightTheme;
    document.documentElement.setAttribute('data-theme', state.isLightTheme ? 'light' : 'dark');
    themeToggleBtn.setAttribute('aria-pressed', String(state.isLightTheme));
    if (themeLabel) themeLabel.textContent = state.isLightTheme ? 'STUDIO: DAYLIGHT' : 'STUDIO: DARK';
    sceneEngine.setLightTheme(state.isLightTheme);
    audioEngine.playClick(state.isLightTheme ? 1.25 : 0.9);
  });
}

const audioToggleBtn = document.getElementById('audio-toggle');
const audioLabel = document.getElementById('audio-label');

if (audioToggleBtn) {
  audioToggleBtn.addEventListener('click', async () => {
    const active = await audioEngine.toggle();
    audioToggleBtn.setAttribute('aria-pressed', String(active));
    if (audioLabel) audioLabel.textContent = active ? 'SOUND: ON' : 'SOUND: OFF';
  });
}

const snapshotBtn = document.getElementById('snapshot-btn');
if (snapshotBtn) {
  snapshotBtn.addEventListener('click', () => {
    audioEngine.playSoftChime();
    const dataUrl = sceneEngine.captureSnapshotDataURL();
    const link = document.createElement('a');
    link.download = `sony-wh1000xm6-${state.finishKey}.png`;
    link.href = dataUrl;
    link.click();
    showToast('STUDIO SNAPSHOT EXPORTED');
  });
}

// ------------------------------------------------------------------
// SCENE 03: EXPLODED INSPECTOR & LAYER TELEMETRY
// ------------------------------------------------------------------
const explodeSlider = document.getElementById('explode-slider');
const explodeSyncBtn = document.getElementById('explode-sync-btn');
const layerTabs = Array.from(document.querySelectorAll('.layer-tab'));

const specSubsystem = document.getElementById('spec-subsystem');
const specMaterial = document.getElementById('spec-material');
const specTolerance = document.getElementById('spec-tolerance');
const specNotes = document.getElementById('spec-notes');

function setExplodeSync(synced) {
  sceneEngine.setExplodeSyncScroll(synced);
  if (explodeSyncBtn) explodeSyncBtn.classList.toggle('is-active', synced);
}

if (explodeSlider) {
  explodeSlider.addEventListener('input', () => {
    setExplodeSync(false);
    sceneEngine.setManualExplode(Number(explodeSlider.value) / 100);
    if (state.isFolded) {
      state.isFolded = false;
      sceneEngine.setFolded(false);
      if (heroFoldBtn) heroFoldBtn.setAttribute('aria-pressed', 'false');
      if (foldBtnLabel) foldBtnLabel.textContent = 'FOLD HINGES';
      if (inspectorFoldBtn) inspectorFoldBtn.classList.remove('is-active');
    }
  });
}

if (explodeSyncBtn) {
  explodeSyncBtn.addEventListener('click', () => {
    const next = !explodeSyncBtn.classList.contains('is-active');
    setExplodeSync(next);
    if (!next && explodeSlider) {
      sceneEngine.setManualExplode(Number(explodeSlider.value) / 100);
    }
    audioEngine.playClick(1.1);
  });
}

layerTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const layerId = tab.dataset.layer || 'all';
    state.isolatedLayer = layerId;
    sceneEngine.setIsolatedLayer(layerId);
    audioEngine.playClick(1.05);

    layerTabs.forEach((t) => {
      const selected = t === tab;
      t.classList.toggle('is-active', selected);
      t.setAttribute('aria-selected', String(selected));
    });

    const spec = LAYER_SPECS[layerId] || LAYER_SPECS.all;
    if (specSubsystem) specSubsystem.textContent = spec.subsystem;
    if (specMaterial) specMaterial.textContent = spec.material;
    if (specTolerance) specTolerance.textContent = spec.tolerance;
    if (specNotes) specNotes.textContent = spec.notes;
  });
});

// ------------------------------------------------------------------
// SCENE 04: LIVE MATERIAL & FINISH ATELIER
// ------------------------------------------------------------------
const swatchCards = Array.from(document.querySelectorAll('.swatch-card'));
const pbrCoat = document.getElementById('pbr-coat');
const pbrMetal = document.getElementById('pbr-metal');
const pbrRough = document.getElementById('pbr-rough');
const pbrAccent = document.getElementById('pbr-accent');

function applyFinish(key) {
  const preset = FINISH_PRESETS[key];
  if (!preset) return;
  state.finishKey = key;
  sceneEngine.setFinish(key);

  document.documentElement.style.setProperty('--accent', preset.accentHex);

  swatchCards.forEach((card) => {
    const active = card.dataset.finish === key;
    card.classList.toggle('is-selected', active);
    card.setAttribute('aria-checked', String(active));
  });

  if (pbrCoat) pbrCoat.textContent = preset.shellHex;
  if (pbrMetal) pbrMetal.textContent = preset.metalness.toFixed(2);
  if (pbrRough) pbrRough.textContent = preset.roughness.toFixed(2);
  if (pbrAccent) pbrAccent.textContent = preset.accentHex;
}

swatchCards.forEach((card) => {
  card.addEventListener('click', () => {
    applyFinish(card.dataset.finish);
    audioEngine.playSoftChime();
  });
});

// ------------------------------------------------------------------
// SCENE 05: EDITION SILHOUETTE MORPH & RESERVATION MODAL
// ------------------------------------------------------------------
const editionCards = Array.from(document.querySelectorAll('.edition-card'));

function applyEdition(key) {
  const preset = EDITION_PRESETS[key];
  if (!preset) return;
  state.editionKey = key;
  sceneEngine.setEdition(key);

  editionCards.forEach((card) => {
    const active = card.dataset.edition === key;
    card.classList.toggle('is-selected', active);
    card.setAttribute('aria-checked', String(active));
  });
}

editionCards.forEach((card) => {
  card.addEventListener('click', () => {
    applyEdition(card.dataset.edition);
    audioEngine.playClick(1.18);
  });
});

// Modal Logic & Keyboard Accessibility
const modal = document.getElementById('reservation-modal');
const modalFormView = document.getElementById('modal-form-view');
const modalSuccessView = document.getElementById('modal-success-view');
const modalSerial = document.getElementById('modal-serial');
const modalEdition = document.getElementById('modal-edition');
const modalFinish = document.getElementById('modal-finish');
const modalPrice = document.getElementById('modal-price');
const reserveForm = document.getElementById('reservation-form');
const reserveEmail = document.getElementById('reserve-email');
const confirmedSerial = document.getElementById('confirmed-serial');
const confirmedBuild = document.getElementById('confirmed-build');
const confirmedEmail = document.getElementById('confirmed-email');

let lastFocusedEl = null;

function openReservationModal() {
  if (!modal) return;
  lastFocusedEl = document.activeElement;
  state.serialCode = generateSerial();

  const edition = EDITION_PRESETS[state.editionKey] || EDITION_PRESETS.standard;
  const finish = FINISH_PRESETS[state.finishKey] || FINISH_PRESETS.obsidian;

  if (modalSerial) modalSerial.textContent = state.serialCode;
  if (modalEdition) modalEdition.textContent = edition.name;
  if (modalFinish) modalFinish.textContent = finish.name;
  if (modalPrice) modalPrice.textContent = edition.price;

  if (modalFormView) modalFormView.hidden = false;
  if (modalSuccessView) modalSuccessView.hidden = true;

  modal.hidden = false;
  document.body.classList.add('is-locked');
  audioEngine.playSoftChime();

  setTimeout(() => {
    if (reserveEmail) reserveEmail.focus();
  }, 60);
}

function closeReservationModal() {
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.body.classList.remove('is-locked');
  audioEngine.playClick(0.9);
  if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
    lastFocusedEl.focus();
  }
}

document.getElementById('reserve-cta-btn')?.addEventListener('click', openReservationModal);
document.getElementById('nav-reserve-btn')?.addEventListener('click', openReservationModal);

document.querySelectorAll('[data-modal-close]').forEach((el) => {
  el.addEventListener('click', closeReservationModal);
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modal && !modal.hidden) {
    closeReservationModal();
  }
});

if (reserveForm) {
  reserveForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const edition = EDITION_PRESETS[state.editionKey] || EDITION_PRESETS.standard;
    const finish = FINISH_PRESETS[state.finishKey] || FINISH_PRESETS.obsidian;
    const emailVal = reserveEmail?.value.trim() || 'listener@atelier.jp';

    if (confirmedSerial) confirmedSerial.textContent = state.serialCode;
    if (confirmedBuild) confirmedBuild.textContent = `${edition.name} · ${finish.name}`;
    if (confirmedEmail) confirmedEmail.textContent = emailVal;

    if (modalFormView) modalFormView.hidden = true;
    if (modalSuccessView) modalSuccessView.hidden = false;
    audioEngine.playSoftChime();
  });
}

// ------------------------------------------------------------------
// CUSTOM SMOOTH-LERPED RETICLE CURSOR (DESKTOP FINE POINTER)
// ------------------------------------------------------------------
const cursorEl = document.getElementById('custom-cursor');
const cursorLabelEl = document.getElementById('cursor-label');
const hasFinePointer = window.matchMedia('(pointer: fine)').matches;

if (cursorEl && hasFinePointer) {
  let targetX = -100;
  let targetY = -100;
  let curX = -100;
  let curY = -100;

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    targetX = e.clientX;
    targetY = e.clientY;
    cursorEl.classList.add('is-visible');

    const hoverTarget = e.target.closest('[data-cursor]');
    if (hoverTarget) {
      cursorEl.classList.add('is-active');
      if (cursorLabelEl) cursorLabelEl.textContent = hoverTarget.dataset.cursor || 'INSPECT';
    } else {
      cursorEl.classList.remove('is-active');
      if (cursorLabelEl) cursorLabelEl.textContent = 'ORBIT 3D';
    }
  }, { passive: true });

  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    cursorEl.classList.add('is-dragging');
  });

  window.addEventListener('pointerup', () => {
    cursorEl.classList.remove('is-dragging');
  });

  document.addEventListener('mouseleave', () => {
    cursorEl.classList.remove('is-visible');
  });

  function updateCursor() {
    curX += (targetX - curX) * 0.22;
    curY += (targetY - curY) * 0.22;
    cursorEl.style.transform = `translate3d(${curX}px, ${curY}px, 0)`;
    requestAnimationFrame(updateCursor);
  }
  requestAnimationFrame(updateCursor);
}
