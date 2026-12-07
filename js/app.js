/**
 * Main application controller: state, URL sync, event delegation, and root render.
 */
import { SHORTCUTS, SHORTCUT_CATEGORIES } from '../data/shortcuts.js';
import { FORMULAS, FORMULA_CATEGORIES } from '../data/formulas.js';
import { EXCEL_ERRORS } from '../data/errors.js';
import { LANGUAGES, getLocalizedFormulaName } from '../data/locales.js';
import { searchShortcuts, searchFormulas } from './search.js';
import { createTrainerState, buildPool, normalizeKeyboardEvent, matchesBinding, renderTrainerView } from './trainer.js';
import { createSandboxState, renderSandboxView } from './sandbox.js';
import { answerQuestion } from './bot.js';
import {
  BRAND_LOGO_SVG,
  ICONS,
  escapeHtml,
  formatFormulaString,
  buildFormulaFromArgs,
  renderKeyCombo,
  renderShortcutCard,
  renderCompactShortcuts,
  renderCompareTable,
  renderFormulaCard,
  renderCompactFormulas,
  renderErrorCard,
  renderFormulaModal,
  renderMacGuideModal,
  renderCommandPalette,
  renderBotWidget,
} from './views.js';

const STORAGE_KEYS = {
  os: 'excel_shortcut_keys_os',
  theme: 'excel_shortcut_keys_theme',
  favShortcuts: 'excel_shortcut_keys_fav_shortcuts',
  favFormulas: 'excel_shortcut_keys_fav_formulas',
  separator: 'excel_shortcut_keys_separator',
  lang: 'excel_shortcut_keys_lang',
  density: 'excel_shortcut_keys_density',
  trainerBest60: 'excel_shortcut_keys_trainer_best60',
};

const VALID_OS = new Set(['windows', 'mac', 'web']);
const VALID_TABS = new Set(['shortcuts', 'formulas', 'errors', 'trainer', 'sandbox', 'favorites']);
const VALID_LANGS = new Set(LANGUAGES.map((l) => l.code));
const VALID_VERSIONS = new Set(['All', '365', '2019', 'Legacy']);
const VALID_DENSITY = new Set(['cards', 'compact', 'compare']);
const VALID_SHORTCUT_IDS = new Set(SHORTCUTS.map((s) => s.id));
const VALID_FORMULA_NAMES = new Set(FORMULAS.map((f) => f.name));

const safeGetStorage = (key, fallback = null) => {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
};

const safeSetStorage = (key, val) => {
  try {
    localStorage.setItem(key, val);
  } catch {
    // Ignore storage quota/security errors in restricted contexts
  }
};

const loadSet = (key, validSet) => {
  try {
    const arr = JSON.parse(safeGetStorage(key, '[]'));
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.filter((v) => typeof v === 'string' && (!validSet || validSet.has(v))));
  } catch {
    return new Set();
  }
};

const saveSet = (key, set) => safeSetStorage(key, JSON.stringify([...set]));
const urlParams = new URLSearchParams(window.location.search);

const pickValid = (val, validSet, fallback) => (validSet.has(val) ? val : fallback);
const defaultOs = navigator.userAgent.toLowerCase().includes('mac') ? 'mac' : 'windows';
const rawOs = urlParams.get('os') || safeGetStorage(STORAGE_KEYS.os);
const rawSep = urlParams.get('sep') || safeGetStorage(STORAGE_KEYS.separator);

const state = {
  os: pickValid(rawOs, VALID_OS, defaultOs),
  tab: pickValid(urlParams.get('tab'), VALID_TABS, 'shortcuts'),
  shortcutCategory: 'All',
  formulaCategory: 'All',
  formulaVersion: pickValid(urlParams.get('ver'), VALID_VERSIONS, 'All'),
  query: urlParams.get('q') || '',
  separator: rawSep === ';' ? ';' : ',',
  lang: pickValid(urlParams.get('lang') || safeGetStorage(STORAGE_KEYS.lang), VALID_LANGS, 'en'),
  density: pickValid(safeGetStorage(STORAGE_KEYS.density), VALID_DENSITY, 'cards'),
  macGuideOpen: false,
  theme: safeGetStorage(STORAGE_KEYS.theme, 'light') === 'dark' ? 'dark' : 'light',
  favShortcuts: loadSet(STORAGE_KEYS.favShortcuts, VALID_SHORTCUT_IDS),
  favFormulas: loadSet(STORAGE_KEYS.favFormulas, VALID_FORMULA_NAMES),
  trainer: createTrainerState(SHORTCUTS),
  sandbox: createSandboxState(),
  cmdOpen: false,
  cmdQuery: '',
  cmdIndex: 0,
  selectedFormula: urlParams.get('formula') || null,
  builderArgs: {},
  botOpen: false,
  botInput: '',
  botMessages: [
    {
      role: 'bot',
      res: {
        type: 'fallback',
        text: 'Hi! Ask me how to use any formula, find a shortcut for Windows/Mac/Web, or fix an #ERROR. Try:',
        suggestions: ['How to use VLOOKUP?', 'Shortcut in Mac for AutoFit Row Height', 'Why do I get #SPILL!?', 'VLOOKUP vs XLOOKUP'],
      },
    },
  ],
  toast: '',
};

if (state.theme === 'dark') document.documentElement.classList.add('dark');

function syncUrlState() {
  const params = new URLSearchParams();
  params.set('os', state.os);
  params.set('tab', state.tab);
  if (state.query) params.set('q', state.query);
  if (state.separator !== ',') params.set('sep', state.separator);
  if (state.lang !== 'en') params.set('lang', state.lang);
  if (state.formulaVersion !== 'All') params.set('ver', state.formulaVersion);
  if (state.selectedFormula) params.set('formula', state.selectedFormula);
  window.history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`);
}

let toastTimerId = null;
function showToast(msg) {
  if (toastTimerId) clearTimeout(toastTimerId);
  state.toast = msg;
  render();
  toastTimerId = setTimeout(() => {
    if (state.toast === msg) {
      state.toast = '';
      render();
    }
  }, 2000);
}

function copyText(text) {
  navigator.clipboard?.writeText(text).then(
    () => showToast(`Copied: ${text}`),
    () => showToast('Copy failed — please copy manually')
  );
}

function toggleFav(set, key, id) {
  if (set.has(id)) set.delete(id);
  else set.add(id);
  saveSet(key, set);
  render();
}

function getCmdResults() {
  const scMatches = searchShortcuts(SHORTCUTS, state.cmdQuery, state.os).slice(0, 6);
  const fmMatches = searchFormulas(FORMULAS, state.cmdQuery).slice(0, 5);
  return { scMatches, fmMatches, total: scMatches.length + fmMatches.length };
}

let trainerTimerId = null;
function stopTrainerTimer() {
  if (trainerTimerId) {
    clearInterval(trainerTimerId);
    trainerTimerId = null;
  }
}

function startTrainer60s() {
  stopTrainerTimer();
  const t = state.trainer;
  Object.assign(t, {
    pool: buildPool(SHORTCUTS, t.category),
    index: 0,
    score: 0,
    attempts: 0,
    streak: 0,
    missed: [],
    revealed: false,
    feedback: null,
    pressedKeys: [],
    timedFinished: false,
    timedActive: true,
    timeLeft: 60,
  });
  render();
  setTimeout(() => document.getElementById('trainer-capture')?.focus(), 0);
  trainerTimerId = setInterval(() => {
    t.timeLeft--;
    if (t.timeLeft <= 0) {
      stopTrainerTimer();
      t.timedActive = false;
      t.timedFinished = true;
      if (t.score > t.highScore60) {
        t.highScore60 = t.score;
        safeSetStorage(STORAGE_KEYS.trainerBest60, String(t.highScore60));
      }
      render();
      return;
    }
    const timerValEl = document.getElementById('trainer-timer-val');
    const timerFillEl = document.getElementById('trainer-timer-fill');
    if (timerValEl) timerValEl.textContent = `${t.timeLeft}s`;
    if (timerFillEl) timerFillEl.style.transform = `scaleX(${t.timeLeft / 60})`;
  }, 1000);
}

function renderEmptyFilterState(noun) {
  const msg = state.query.trim()
    ? `No ${noun} match "<strong>${escapeHtml(state.query)}</strong>".`
    : `No ${noun} match the selected filters.`;
  return `<div class="empty-state"><p style="margin:0 0 12px">${msg}</p><button class="icon-btn" id="clear-filters-btn">Reset Filters</button></div>`;
}

function renderMainContent() {
  if (state.tab === 'shortcuts') {
    const base = state.shortcutCategory === 'All' ? SHORTCUTS : SHORTCUTS.filter((s) => s.category === state.shortcutCategory);
    const items = searchShortcuts(base, state.query, state.os);
    if (!items.length) return renderEmptyFilterState('shortcuts');
    if (state.density === 'compare') return renderCompareTable(items, state);
    if (state.density === 'compact') return renderCompactShortcuts(items, state);
    return `<div class="grid">${items.map((s) => renderShortcutCard(s, state)).join('')}</div>`;
  }

  if (state.tab === 'formulas') {
    let base = state.formulaCategory === 'All' ? FORMULAS : FORMULAS.filter((f) => f.category === state.formulaCategory);
    if (state.formulaVersion === 'Legacy') base = base.filter((f) => f.minVersion === 'All');
    else if (state.formulaVersion !== 'All') base = base.filter((f) => f.minVersion === state.formulaVersion);
    const items = searchFormulas(base, state.query);
    if (!items.length) return renderEmptyFilterState('formulas');
    return state.density === 'compact'
      ? renderCompactFormulas(items, state)
      : `<div class="grid">${items.map((f) => renderFormulaCard(f, state)).join('')}</div>`;
  }

  if (state.tab === 'errors') {
    const q = state.query.trim().toLowerCase();
    const errs = q ? EXCEL_ERRORS.filter((e) => [e.code, e.title, e.meaning, ...e.causes, ...e.fixes].join(' ').toLowerCase().includes(q)) : EXCEL_ERRORS;
    return errs.length ? `<div class="grid">${errs.map(renderErrorCard).join('')}</div>` : renderEmptyFilterState('error codes');
  }

  if (state.tab === 'trainer') return renderTrainerView(state.trainer, state.os, SHORTCUT_CATEGORIES, renderKeyCombo, escapeHtml);
  if (state.tab === 'sandbox') return renderSandboxView(state.sandbox, state.separator, escapeHtml);

  const favCount = state.favShortcuts.size + state.favFormulas.size;
  if (!favCount) {
    return `<div class="empty-state"><p style="margin:0 0 12px">Your personal cheat sheet is empty. Click <strong>☆</strong> on any shortcut or formula to pin it here, then print or export.</p><button class="icon-btn" data-tab="shortcuts">Browse Shortcuts</button></div>`;
  }
  const pinnedSc = SHORTCUTS.filter((s) => state.favShortcuts.has(s.id));
  const pinnedFm = FORMULAS.filter((f) => state.favFormulas.has(f.name));
  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;gap:10px;flex-wrap:wrap" class="no-print">
      <p style="margin:0;color:var(--text-muted);font-size:13.5px">Showing your pinned items for <strong>${escapeHtml(state.os.toUpperCase())}</strong>.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="icon-btn" id="export-md-btn">${ICONS.copy} Copy Markdown</button>
        <button class="icon-btn" id="export-json-btn">${ICONS.download} Export JSON</button>
        <label class="icon-btn" style="cursor:pointer">${ICONS.upload} Import JSON<input type="file" id="import-json-input" accept=".json" style="display:none" /></label>
        <button class="icon-btn" id="print-btn">${ICONS.print} Print / Save PDF</button>
        <button class="icon-btn" id="clear-favs-btn">Clear All</button>
      </div>
    </div>
    ${pinnedSc.length ? `<h3 style="margin:18px 0 4px">Pinned Shortcuts</h3><div class="grid">${pinnedSc.map((s) => renderShortcutCard(s, state)).join('')}</div>` : ''}
    ${pinnedFm.length ? `<h3 style="margin:18px 0 4px">Pinned Formulas</h3><div class="grid">${pinnedFm.map((f) => renderFormulaCard(f, state)).join('')}</div>` : ''}
  `;
}

let lastFocusedEl = null;

function captureFocusSelector() {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  if (el.id) return { selector: `#${CSS.escape(el.id)}`, selStart: el.selectionStart };
  for (const attr of ['data-tab', 'data-os', 'data-cat', 'data-density', 'data-sep', 'data-fav-shortcut', 'data-fav-formula']) {
    if (el.hasAttribute(attr)) {
      return { selector: `[${attr}="${CSS.escape(el.getAttribute(attr))}"]`, selStart: null };
    }
  }
  return null;
}

function render() {
  const favCount = state.favShortcuts.size + state.favFormulas.size;
  const categories = state.tab === 'shortcuts' ? SHORTCUT_CATEGORIES : FORMULA_CATEGORIES;
  const activeCat = state.tab === 'shortcuts' ? state.shortcutCategory : state.formulaCategory;
  const focusInfo = captureFocusSelector();

  document.getElementById('app').innerHTML = `
    <a class="skip-link no-print" href="#main-content">Skip to main content</a>
    <header class="site-header">
      <div class="container header-inner">
        <div class="brand">
          <div class="brand-logo">${BRAND_LOGO_SVG}</div>
          <h1 class="brand-title">Excel Shortcut Keys</h1>
        </div>
        ${
          ['shortcuts', 'formulas', 'errors'].includes(state.tab)
            ? `<div class="search-box header-search no-print">
                <span class="search-icon" aria-hidden="true">${ICONS.search}</span>
                <input id="main-search" type="text" class="search-input" aria-label="Filter ${escapeHtml(state.tab)}" placeholder="Filter ${escapeHtml(state.tab)}..." value="${escapeHtml(state.query)}" />
                ${
                  state.query
                    ? `<button type="button" class="search-clear-btn" id="clear-search-btn" aria-label="Clear search">×</button>`
                    : `<span class="search-kbd-hint" aria-hidden="true">${state.os === 'mac' ? '⌘K' : 'Ctrl+K'}</span>`
                }
              </div>`
            : `<button class="icon-btn header-jump-btn no-print" id="cmd-open-btn" title="Quick Search (Cmd/Ctrl + K)">${ICONS.search} Quick Jump <kbd class="kbd-mini">${state.os === 'mac' ? '⌘K' : 'Ctrl+K'}</kbd></button>`
        }
        <div class="header-controls no-print">
          <div class="os-switcher" role="group" aria-label="Operating System">
            <button class="os-btn ${state.os === 'windows' ? 'active' : ''}" data-os="windows" aria-pressed="${state.os === 'windows'}">${ICONS.windows} Windows</button>
            <button class="os-btn ${state.os === 'mac' ? 'active' : ''}" data-os="mac" aria-pressed="${state.os === 'mac'}">⌘ macOS</button>
            <button class="os-btn ${state.os === 'web' ? 'active' : ''}" data-os="web" aria-pressed="${state.os === 'web'}">${ICONS.web} Web</button>
          </div>
          ${
            ['shortcuts', 'formulas', 'errors'].includes(state.tab)
              ? `<button class="icon-btn icon-btn--square" id="cmd-open-btn" aria-label="Quick Jump" title="Quick Search (Cmd/Ctrl + K)">${ICONS.search}</button>`
              : ''
          }
          <button class="icon-btn icon-btn--square" id="theme-toggle" aria-label="Toggle Dark/Light Theme" title="Toggle Dark/Light Theme">${state.theme === 'dark' ? ICONS.sun : ICONS.moon}</button>
        </div>
      </div>
    </header>

    <div class="container workspace">
      <aside class="sidebar no-print" aria-label="Workspace navigation">
        <div class="sidebar-group">
          <div class="sidebar-label">Workspace</div>
          <nav class="tabs" role="tablist" aria-label="Sections">
            <button class="tab-btn ${state.tab === 'shortcuts' ? 'active' : ''}" role="tab" aria-selected="${state.tab === 'shortcuts'}" data-tab="shortcuts">${ICONS.keyboard}<span>Shortcuts</span><span class="badge-count">${SHORTCUTS.length}</span></button>
            <button class="tab-btn ${state.tab === 'formulas' ? 'active' : ''}" role="tab" aria-selected="${state.tab === 'formulas'}" data-tab="formulas"><span class="fx-tab-glyph" aria-hidden="true">fx</span><span>Formulas</span><span class="badge-count">${FORMULAS.length}</span></button>
            <button class="tab-btn ${state.tab === 'errors' ? 'active' : ''}" role="tab" aria-selected="${state.tab === 'errors'}" data-tab="errors">${ICONS.alert}<span>Errors</span><span class="badge-count">${EXCEL_ERRORS.length}</span></button>
            <button class="tab-btn ${state.tab === 'trainer' ? 'active' : ''}" role="tab" aria-selected="${state.tab === 'trainer'}" data-tab="trainer">${ICONS.target}<span>60s Trainer</span></button>
            <button class="tab-btn ${state.tab === 'sandbox' ? 'active' : ''}" role="tab" aria-selected="${state.tab === 'sandbox'}" data-tab="sandbox">${ICONS.flask}<span>fx Sandbox</span></button>
            <button class="tab-btn ${state.tab === 'favorites' ? 'active' : ''}" role="tab" aria-selected="${state.tab === 'favorites'}" data-tab="favorites"><span aria-hidden="true">★</span><span>Cheat Sheet</span><span class="badge-count">${favCount}</span></button>
          </nav>
        </div>

        ${
          state.tab === 'shortcuts' || state.tab === 'formulas'
            ? `<div class="sidebar-group">
                <div class="sidebar-label">Categories</div>
                <div class="pills" role="group" aria-label="Category Filter">
                  ${categories.map((c) => `<button class="pill ${activeCat === c ? 'active' : ''}" data-cat="${escapeHtml(c)}" aria-pressed="${activeCat === c}">${escapeHtml(c)}</button>`).join('')}
                </div>
              </div>`
            : ''
        }
      </aside>

      <main class="stage" id="main-content" tabindex="-1">
        <div class="stage-header no-print">
          <h2 class="stage-title">${escapeHtml(
            state.tab === 'favorites'
              ? 'My Cheat Sheet'
              : state.tab === 'errors'
                ? 'Error Decoder'
                : state.tab === 'trainer'
                  ? 'Muscle-Memory Trainer'
                  : state.tab === 'sandbox'
                    ? 'Live Formula Sandbox'
                    : state.tab.charAt(0).toUpperCase() + state.tab.slice(1)
          )}</h2>
          ${
            state.tab === 'shortcuts' || state.tab === 'formulas'
              ? `<div class="filter-controls">
                  ${
                    state.tab === 'shortcuts' && state.os === 'mac'
                      ? `<button class="icon-btn" id="mac-guide-btn">⌘ Mac Keybindings</button>`
                      : ''
                  }
                  ${
                    state.tab === 'formulas'
                      ? `<select id="version-select" class="select-input" aria-label="Excel Version">
                           <option value="All" ${state.formulaVersion === 'All' ? 'selected' : ''}>All Versions</option>
                           <option value="365" ${state.formulaVersion === '365' ? 'selected' : ''}>Excel 365</option>
                           <option value="2019" ${state.formulaVersion === '2019' ? 'selected' : ''}>Excel 2019+</option>
                           <option value="Legacy" ${state.formulaVersion === 'Legacy' ? 'selected' : ''}>Classic</option>
                         </select>
                         <select id="lang-select" class="select-input" aria-label="Excel Language">
                           ${LANGUAGES.map((l) => `<option value="${l.code}" ${state.lang === l.code ? 'selected' : ''}>${escapeHtml(l.label)}</option>`).join('')}
                         </select>
                         <div class="os-switcher" role="group" aria-label="Formula Argument Separator">
                           <button class="os-btn ${state.separator === ',' ? 'active' : ''}" data-sep="," aria-pressed="${state.separator === ','}">,</button>
                           <button class="os-btn ${state.separator === ';' ? 'active' : ''}" data-sep=";" aria-pressed="${state.separator === ';'}">;</button>
                         </div>`
                      : ''
                  }
                  <div class="os-switcher" role="group" aria-label="View Mode">
                    <button class="os-btn ${state.density === 'cards' ? 'active' : ''}" data-density="cards" aria-pressed="${state.density === 'cards'}">${ICONS.grid} Cards</button>
                    <button class="os-btn ${state.density === 'compact' ? 'active' : ''}" data-density="compact" aria-pressed="${state.density === 'compact'}">${ICONS.list} List</button>
                    ${state.tab === 'shortcuts' ? `<button class="os-btn ${state.density === 'compare' ? 'active' : ''}" data-density="compare" aria-pressed="${state.density === 'compare'}">${ICONS.compare} Compare</button>` : ''}
                  </div>
                </div>`
              : ''
          }
        </div>
        ${renderMainContent()}

        <footer class="site-footer no-print">
          <span>© 2026 Excel Shortcut Keys · Independent reference (not affiliated with Microsoft® or Apple®)</span>
          <nav class="footer-nav" aria-label="Footer navigation">
            <a href="./privacy.html">Privacy</a>
            <a href="./terms.html">Terms</a>
            <a href="./LICENSE">MIT License</a>
            <a href="./tests/test.html">Tests</a>
          </nav>
        </footer>
      </main>
    </div>

    ${renderFormulaModal(state)}
    ${renderMacGuideModal(state.macGuideOpen)}
    ${state.cmdOpen ? renderCommandPalette(state, getCmdResults()) : ''}
    ${renderBotWidget(state)}
    ${state.toast ? `<div class="toast" role="status" aria-live="polite">${escapeHtml(state.toast)}</div>` : ''}
  `;

  if (focusInfo) {
    const el = document.querySelector(focusInfo.selector);
    if (el) {
      el.focus();
      if (typeof focusInfo.selStart === 'number' && typeof el.setSelectionRange === 'function') {
        el.setSelectionRange(focusInfo.selStart, focusInfo.selStart);
      }
    }
  }
  const botMsgs = document.getElementById('bot-messages');
  if (botMsgs) botMsgs.scrollTop = botMsgs.scrollHeight;
  syncUrlState();
}

// --- Event Delegation ---
document.addEventListener('click', (e) => {
  if (e.altKey && e.target.dataset?.sbR !== undefined) {
    e.preventDefault();
    const cols = ['A', 'B', 'C', 'D'];
    state.sandbox.formula += `${cols[Number(e.target.dataset.sbC)]}${Number(e.target.dataset.sbR) + 1}`;
    return render();
  }
  const target = e.target.closest('button, [data-close-modal], [data-close-cmd], [data-close-mac-guide]');
  if (!target) return;

  if (target.dataset.os) {
    state.os = target.dataset.os;
    if (state.density === 'compare') state.density = 'cards';
    safeSetStorage(STORAGE_KEYS.os, state.os);
    render();
  } else if (target.dataset.tab) {
    if (target.dataset.tab !== 'trainer') stopTrainerTimer();
    state.tab = target.dataset.tab;
    render();
    if (target.classList.contains('footer-link-btn')) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  } else if (target.dataset.cat) {
    if (state.tab === 'shortcuts') state.shortcutCategory = target.dataset.cat;
    else state.formulaCategory = target.dataset.cat;
    render();
  } else if (target.id === 'clear-search-btn') {
    state.query = '';
    render();
    document.getElementById('main-search')?.focus();
  } else if (target.id === 'clear-filters-btn') {
    state.query = '';
    state.shortcutCategory = 'All';
    state.formulaCategory = 'All';
    state.formulaVersion = 'All';
    render();
  } else if (target.dataset.sep) {
    state.separator = target.dataset.sep;
    safeSetStorage(STORAGE_KEYS.separator, state.separator);
    render();
  } else if (target.dataset.density) {
    state.density = target.dataset.density;
    safeSetStorage(STORAGE_KEYS.density, state.density);
    render();
  } else if (target.id === 'theme-toggle') {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    safeSetStorage(STORAGE_KEYS.theme, state.theme);
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
    render();
  } else if (target.dataset.favShortcut) {
    toggleFav(state.favShortcuts, STORAGE_KEYS.favShortcuts, target.dataset.favShortcut);
  } else if (target.dataset.favFormula) {
    toggleFav(state.favFormulas, STORAGE_KEYS.favFormulas, target.dataset.favFormula);
  } else if (target.dataset.copy) {
    copyText(target.dataset.copy);
  } else if (target.dataset.openFormula) {
    lastFocusedEl = document.activeElement;
    state.cmdOpen = false;
    state.selectedFormula = target.dataset.openFormula;
    state.builderArgs = {};
    render();
    document.querySelector('.modal [data-close-modal]')?.focus();
  } else if (target.dataset.jumpShortcut || target.dataset.cmdShortcut) {
    state.cmdOpen = false;
    state.tab = 'shortcuts';
    state.shortcutCategory = 'All';
    state.query = target.dataset.jumpShortcut || target.dataset.cmdShortcut;
    render();
  } else if (target.id === 'cmd-open-btn') {
    lastFocusedEl = document.activeElement;
    state.cmdOpen = true;
    state.cmdQuery = '';
    state.cmdIndex = 0;
    render();
    setTimeout(() => document.getElementById('cmd-input')?.focus(), 0);
  } else if (target.dataset.closeModal && (e.target === target || target.tagName === 'BUTTON')) {
    state.selectedFormula = null;
    render();
    lastFocusedEl?.focus?.();
  } else if (target.dataset.closeCmd && (e.target === target || target.tagName === 'BUTTON')) {
    state.cmdOpen = false;
    render();
    lastFocusedEl?.focus?.();
  } else if (target.id === 'mac-guide-btn') {
    lastFocusedEl = document.activeElement;
    state.macGuideOpen = true;
    render();
    document.querySelector('.modal [data-close-mac-guide]')?.focus();
  } else if (target.dataset.closeMacGuide && (e.target === target || target.tagName === 'BUTTON')) {
    state.macGuideOpen = false;
    render();
    lastFocusedEl?.focus?.();
  } else if (target.id === 'print-btn') {
    window.print();
  } else if (target.id === 'clear-favs-btn') {
    state.favShortcuts.clear();
    state.favFormulas.clear();
    saveSet(STORAGE_KEYS.favShortcuts, state.favShortcuts);
    saveSet(STORAGE_KEYS.favFormulas, state.favFormulas);
    showToast('Cleared saved cheat sheet');
  } else if (target.id === 'export-md-btn') {
    const scRows = SHORTCUTS.filter((s) => state.favShortcuts.has(s.id)).map((s) => `| ${s.title} | ${s.bindings[state.os].supported ? s.bindings[state.os].keys.join(' + ') : 'N/A'} | ${s.category} |`);
    const fmRows = FORMULAS.filter((f) => state.favFormulas.has(f.name)).map((f) => `| ${getLocalizedFormulaName(f.name, state.lang)} | \`${formatFormulaString(getLocalizedFormulaName(f.name, state.lang), f.syntaxArgs, state.separator)}\` | Excel ${f.minVersion} |`);
    copyText([scRows.length ? `### Excel Shortcuts (${state.os.toUpperCase()})\n| Action | Shortcut | Category |\n| :--- | :--- | :--- |\n${scRows.join('\n')}` : '', fmRows.length ? `### Excel Formulas\n| Formula | Syntax | Version |\n| :--- | :--- | :--- |\n${fmRows.join('\n')}` : ''].filter(Boolean).join('\n\n'));
  } else if (target.id === 'export-json-btn') {
    const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([JSON.stringify({ shortcuts: [...state.favShortcuts], formulas: [...state.favFormulas] }, null, 2)], { type: 'application/json' }));
    a.href = url;
    a.download = 'excel-shortcut-keys-cheatsheet.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Exported excel-shortcut-keys-cheatsheet.json');
  } else if (target.id === 'trainer-reveal') {
    state.trainer.revealed = true;
    const cur = state.trainer.pool[state.trainer.index];
    if (state.trainer.timedActive && cur && !state.trainer.missed.some((m) => m.id === cur.id)) state.trainer.missed.push(cur);
    render();
  } else if (target.id === 'trainer-start-60') {
    startTrainer60s();
  } else if (target.id === 'trainer-free-mode') {
    stopTrainerTimer();
    Object.assign(state.trainer, { timedActive: false, timedFinished: false });
    render();
  } else if (target.id === 'trainer-next') {
    Object.assign(state.trainer, { index: (state.trainer.index + 1) % state.trainer.pool.length, revealed: false, feedback: null, pressedKeys: [] });
    render();
    setTimeout(() => document.getElementById('trainer-capture')?.focus(), 0);
  } else if (target.dataset.sbPreset) {
    state.sandbox.formula = target.dataset.sbPreset;
    render();
  } else if (target.dataset.sbInsert) {
    state.sandbox.formula += target.dataset.sbInsert;
    render();
  } else if (target.id === 'sandbox-reset') {
    state.sandbox = createSandboxState();
    render();
  } else if (target.id === 'bot-toggle') {
    state.botOpen = !state.botOpen;
    if (state.botOpen) lastFocusedEl = document.activeElement;
    render();
    if (state.botOpen) setTimeout(() => document.getElementById('bot-input')?.focus(), 0);
  } else if (target.id === 'bot-close') {
    state.botOpen = false;
    render();
    lastFocusedEl?.focus?.();
  } else if (target.id === 'bot-send' || target.dataset.botAsk) {
    const q = (target.dataset.botAsk || state.botInput).trim();
    if (q) {
      state.botMessages.push({ role: 'user', text: q }, { role: 'bot', res: answerQuestion(q, { os: state.os, separator: state.separator, lang: state.lang }) });
      state.botInput = '';
      render();
      setTimeout(() => document.getElementById('bot-input')?.focus(), 0);
    }
  }
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'lang-select') {
    state.lang = e.target.value;
    safeSetStorage(STORAGE_KEYS.lang, state.lang);
    render();
  } else if (e.target.id === 'version-select') {
    state.formulaVersion = e.target.value;
    render();
  } else if (e.target.id === 'trainer-cat') {
    Object.assign(state.trainer, { category: e.target.value, pool: buildPool(SHORTCUTS, e.target.value), index: 0, revealed: false, feedback: null, pressedKeys: [] });
    render();
  } else if (e.target.dataset.sbR !== undefined) {
    state.sandbox.grid[Number(e.target.dataset.sbR)][Number(e.target.dataset.sbC)] = e.target.value;
    render();
  } else if (e.target.id === 'import-json-input' && e.target.files?.[0]) {
    const file = e.target.files[0];
    e.target.value = '';
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid format');
        const validSc = Array.isArray(data.shortcuts) ? data.shortcuts.filter((id) => typeof id === 'string' && VALID_SHORTCUT_IDS.has(id)) : [];
        const validFm = Array.isArray(data.formulas) ? data.formulas.filter((n) => typeof n === 'string' && VALID_FORMULA_NAMES.has(n)) : [];
        validSc.forEach((id) => state.favShortcuts.add(id));
        validFm.forEach((n) => state.favFormulas.add(n));
        saveSet(STORAGE_KEYS.favShortcuts, state.favShortcuts);
        saveSet(STORAGE_KEYS.favFormulas, state.favFormulas);
        showToast(`Imported ${validSc.length + validFm.length} cheat sheet item(s)!`);
      } catch {
        showToast('Invalid JSON file');
      }
    };
    reader.readAsText(file);
  }
});

document.addEventListener('input', (e) => {
  if (e.target.dataset.builderIdx !== undefined) {
    state.builderArgs[Number(e.target.dataset.builderIdx)] = e.target.value;
    const item = FORMULAS.find((f) => f.name === state.selectedFormula);
    if (item) {
      const built = buildFormulaFromArgs(item, state.builderArgs, state.lang, state.separator);
      const outEl = document.getElementById('builder-output');
      if (outEl) {
        outEl.textContent = built;
        outEl.nextElementSibling?.setAttribute('data-copy', built);
      }
    }
    return;
  }
  if (e.target.id === 'main-search') {
    state.query = e.target.value;
    render();
  } else if (e.target.id === 'cmd-input') {
    state.cmdQuery = e.target.value;
    state.cmdIndex = 0;
    render();
  } else if (e.target.id === 'sandbox-formula') {
    state.sandbox.formula = e.target.value;
    render();
  } else if (e.target.id === 'bot-input') {
    state.botInput = e.target.value;
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && document.activeElement?.id === 'bot-input') {
    e.preventDefault();
    document.getElementById('bot-send')?.click();
    return;
  }
  if (state.cmdOpen) {
    const { scMatches, fmMatches, total } = getCmdResults();
    if (e.key === 'ArrowDown' && total > 0) {
      e.preventDefault();
      state.cmdIndex = (state.cmdIndex + 1) % total;
      return render();
    }
    if (e.key === 'ArrowUp' && total > 0) {
      e.preventDefault();
      state.cmdIndex = (state.cmdIndex - 1 + total) % total;
      return render();
    }
    if (e.key === 'Enter' && total > 0) {
      e.preventDefault();
      state.cmdOpen = false;
      if (state.cmdIndex < scMatches.length) {
        state.tab = 'shortcuts';
        state.shortcutCategory = 'All';
        state.query = scMatches[state.cmdIndex].title;
      } else {
        state.selectedFormula = fmMatches[state.cmdIndex - scMatches.length].name;
        state.builderArgs = {};
      }
      return render();
    }
  }
  if (state.tab === 'trainer' && document.activeElement?.id === 'trainer-capture') {
    const keys = normalizeKeyboardEvent(e);
    if (!keys.length) return;
    e.preventDefault();
    const t = state.trainer;
    t.pressedKeys = keys;
    const cur = t.pool[t.index];
    const binding = cur?.bindings[state.os];
    if (binding?.supported && keys.some((k) => !['Cmd', 'Ctrl', 'Alt', 'Shift'].includes(k))) {
      t.attempts++;
      if (matchesBinding(keys, binding.keys)) {
        t.score++;
        t.streak++;
        if (t.streak > t.bestStreak) t.bestStreak = t.streak;
        if (t.timedActive) {
          Object.assign(t, { index: (t.index + 1) % t.pool.length, revealed: false, pressedKeys: [], feedback: { ok: true, text: 'Correct! Next one...' } });
        } else {
          Object.assign(t, { feedback: { ok: true, text: 'Correct! Great muscle memory.' }, revealed: true });
        }
      } else {
        t.streak = 0;
        if (t.timedActive && cur && !t.missed.some((m) => m.id === cur.id)) t.missed.push(cur);
        t.feedback = { ok: false, text: 'Not quite — try again or click Reveal Answer.' };
      }
    }
    render();
    document.getElementById('trainer-capture')?.focus();
    return;
  }
  if (e.key === 'Tab' && (state.cmdOpen || state.selectedFormula || state.macGuideOpen || state.botOpen)) {
    const dialog = document.querySelector('.modal') || document.getElementById('bot-drawer');
    if (dialog) {
      const focusable = [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')];
      if (focusable.length) {
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
          e.preventDefault();
          first.focus();
        }
      }
    }
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (!state.cmdOpen) lastFocusedEl = document.activeElement;
    state.cmdOpen = !state.cmdOpen;
    state.cmdQuery = '';
    state.cmdIndex = 0;
    render();
    if (state.cmdOpen) setTimeout(() => document.getElementById('cmd-input')?.focus(), 0);
    else lastFocusedEl?.focus?.();
  } else if (e.key === 'Escape' && (state.cmdOpen || state.selectedFormula || state.macGuideOpen || state.botOpen)) {
    state.cmdOpen = false;
    state.selectedFormula = null;
    state.macGuideOpen = false;
    state.botOpen = false;
    render();
    lastFocusedEl?.focus?.();
  }
});

render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
