/**
 * Pure HTML view renderers for Excel Shortcut Keys.
 * Kept separate from app state & event delegation for clean separation of concerns.
 */
import { SHORTCUTS } from '../data/shortcuts.js';
import { FORMULAS } from '../data/formulas.js';
import { getLocalizedFormulaName } from '../data/locales.js';

const MAC_KEY_SYMBOLS = {
  Cmd: '⌘ Cmd',
  Option: '⌥ Option',
  Ctrl: '⌃ Ctrl',
  Shift: '⇧ Shift',
  Return: '↩ Return',
  Left: '←',
  Right: '→',
  Up: '↑',
  Down: '↓',
};

export const BRAND_LOGO_SVG = `
  <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <path d="M5.5 23.5c4.2-4.8 10.6-10.4 18.8-14.2 3.2-1.5 6.1-2.1 7.2-1.2 1.1.9-.6 3.1-3.3 5.1-5.8 4.3-11.2 9.4-14.8 14.3-1.4 1.9-3.4 2.8-4.7 1.8-1.4-1-.4-3.2 1.8-5.8z" fill="var(--accent)"/>
    <path d="M17.2 26.8c3.6-2.7 7.6-4.8 11.8-5.9 1.3-.3 2.2.1 2.1.8-.1.8-1.3 1.7-2.9 2.4-3.7 1.6-7.2 3.5-9.8 5.2-1.1.7-2.2.6-2.4-.1-.2-.6.3-1.6 1.2-2.4z" fill="var(--accent)" fill-opacity="0.72"/>
  </svg>
`;

const svg = (paths, size = 14) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const ICONS = {
  windows: svg('<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>'),
  web: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>', 15),
  moon: svg('<path d="M20.354 15.354A9 9 0 0 1 8.646 3.646 9.003 9.003 0 0 0 12 21a9.003 9.003 0 0 0 8.354-5.646z"/>', 15),
  keyboard: svg('<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M8 13h.01M12 13h.01M16 13h.01M7 16h10"/>'),
  alert: svg('<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>'),
  target: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
  flask: svg('<path d="M9 3h6M10 3v5l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/>'),
  grid: svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
  list: svg('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
  compare: svg('<path d="M7 16V4m0 0L3 8m4-4 4 4M17 8v12m0 0 4-4m-4 4-4-4"/>'),
  copy: svg('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
  download: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>'),
  upload: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>'),
  print: svg('<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>'),
  chat: svg('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>', 15),
};

const SHORTCUT_BY_ID = new Map(SHORTCUTS.map((s) => [s.id, s]));

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatFormulaString(name, args, sep) {
  return `=${name}(${args.join(sep === ';' ? '; ' : ', ')})`;
}

export function buildFormulaFromArgs(item, builderArgs, lang, separator) {
  const dName = getLocalizedFormulaName(item.name, lang);
  const fields = item.syntaxArgs.filter((a) => a !== '...');
  const builtArgs = fields
    .map((a, i) => builderArgs[i] ?? a.replace(/^\[|\]$/g, ''))
    .filter((_, i) => !fields[i].startsWith('[') || (builderArgs[i] && builderArgs[i].trim() !== ''));
  return formatFormulaString(dName, builtArgs, separator);
}

/** Renders OS-specific keyboard badges (or an unsupported tag). */
export function renderKeyCombo(binding, os) {
  if (!binding.supported) {
    return `<span class="tag" style="background:var(--danger-bg);color:var(--danger-text)">Not natively supported</span>`;
  }
  const sep = binding.sequence ? '<span class="key-sep">then</span>' : '<span class="key-sep">+</span>';
  const keysHtml = binding.keys
    .map((k) => {
      const label = os === 'mac' && MAC_KEY_SYMBOLS[k] ? MAC_KEY_SYMBOLS[k] : k;
      return `<kbd class="kbd">${escapeHtml(label)}</kbd>`;
    })
    .join(sep);
  return `<div class="key-combo">${keysHtml}</div>`;
}

export function renderShortcutCard(item, state) {
  const binding = item.bindings[state.os] || item.bindings.windows;
  const isPinned = state.favShortcuts.has(item.id);
  const noteHtml =
    !binding.supported && binding.workaround
      ? `<div class="callout callout-danger"><strong>Workaround:</strong> ${escapeHtml(binding.workaround)}</div>`
      : binding.note
        ? `<div class="callout callout-warn"><strong>Note:</strong> ${escapeHtml(binding.note)}</div>`
        : '';

  const relatedHtml = (item.relatedFormulas || [])
    .map((f) => `<button class="link-chip" data-open-formula="${escapeHtml(f)}">fx ${escapeHtml(f)}</button>`)
    .join('');

  return `
    <article class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">${escapeHtml(item.title)}</h3>
          <div class="card-meta" style="margin-top:4px">
            <span class="tag">${escapeHtml(item.category)}</span>
            ${binding.sequence && binding.supported ? '<span class="tag">Sequence</span>' : ''}
          </div>
        </div>
        <button class="fav-btn no-print ${isPinned ? 'pinned' : ''}" data-fav-shortcut="${escapeHtml(item.id)}" aria-label="${isPinned ? 'Unpin' : 'Pin'} ${escapeHtml(item.title)}" aria-pressed="${isPinned ? 'true' : 'false'}" title="Pin to My Cheat Sheet">${isPinned ? '★' : '☆'}</button>
      </div>
      <div>${renderKeyCombo(binding, state.os)}</div>
      <p class="card-desc">${escapeHtml(item.description)}</p>
      ${noteHtml}
      ${relatedHtml ? `<div class="card-meta no-print">${relatedHtml}</div>` : ''}
    </article>
  `;
}

export function renderCompactShortcuts(items, state) {
  const rows = items
    .map((item) => {
      const isPinned = state.favShortcuts.has(item.id);
      const binding = item.bindings[state.os] || item.bindings.windows;
      return `<tr>
        <td><strong>${escapeHtml(item.title)}</strong></td>
        <td>${renderKeyCombo(binding, state.os)}</td>
        <td><span class="tag">${escapeHtml(item.category)}</span></td>
        <td class="no-print"><button class="fav-btn ${isPinned ? 'pinned' : ''}" data-fav-shortcut="${escapeHtml(item.id)}" aria-label="${isPinned ? 'Unpin' : 'Pin'} ${escapeHtml(item.title)}" aria-pressed="${isPinned ? 'true' : 'false'}" title="Pin to My Cheat Sheet">${isPinned ? '★' : '☆'}</button></td>
      </tr>`;
    })
    .join('');
  return `<div class="compare-wrap"><table class="compare-table"><thead><tr><th scope="col">Action</th><th scope="col">Shortcut (${escapeHtml(state.os.toUpperCase())})</th><th scope="col">Category</th><th scope="col" class="no-print">Pin</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

export function renderCompareTable(items, state) {
  const rows = items
    .map((item) => {
      const isPinned = state.favShortcuts.has(item.id);
      return `<tr>
        <td><div style="font-weight:700">${escapeHtml(item.title)}</div><div style="font-size:12px;color:var(--text-subtle)">${escapeHtml(item.category)}</div></td>
        <td>${renderKeyCombo(item.bindings.windows, 'windows')}</td>
        <td>${renderKeyCombo(item.bindings.mac, 'mac')}${item.bindings.mac.workaround ? `<div style="font-size:11.5px;color:var(--text-subtle);margin-top:4px">${escapeHtml(item.bindings.mac.workaround)}</div>` : ''}</td>
        <td>${renderKeyCombo(item.bindings.web, 'web')}${item.bindings.web.note ? `<div style="font-size:11.5px;color:var(--text-subtle);margin-top:4px">${escapeHtml(item.bindings.web.note)}</div>` : ''}</td>
        <td class="no-print"><button class="fav-btn ${isPinned ? 'pinned' : ''}" data-fav-shortcut="${escapeHtml(item.id)}" aria-label="${isPinned ? 'Unpin' : 'Pin'} ${escapeHtml(item.title)}" aria-pressed="${isPinned ? 'true' : 'false'}" title="Pin to My Cheat Sheet">${isPinned ? '★' : '☆'}</button></td>
      </tr>`;
    })
    .join('');
  return `<div class="compare-wrap"><table class="compare-table"><thead><tr><th scope="col">Action</th><th scope="col">Windows</th><th scope="col">macOS</th><th scope="col">Excel for Web</th><th scope="col" class="no-print">Pin</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

export function renderFormulaCard(item, state) {
  const isPinned = state.favFormulas.has(item.name);
  const dName = getLocalizedFormulaName(item.name, state.lang);
  const syntaxStr = formatFormulaString(dName, item.syntaxArgs, state.separator);
  const ex = item.examples[0];
  const exStr = ex ? formatFormulaString(dName, ex.formulaArgs, state.separator) : '';
  const osNote = item.osNotes?.[state.os];

  const relatedHtml = (item.relatedShortcuts || [])
    .map((sid) => SHORTCUT_BY_ID.get(sid))
    .filter(Boolean)
    .map((sc) => `<button class="link-chip" data-jump-shortcut="${escapeHtml(sc.title)}">⌨ ${escapeHtml(sc.title)}</button>`)
    .join('');

  return `
    <article class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">${escapeHtml(dName)}${dName !== item.name ? ` <span style="font-size:12px;font-weight:500;color:var(--text-subtle)">(${escapeHtml(item.name)})</span>` : ''}</h3>
          <div class="card-meta" style="margin-top:4px">
            <span class="tag">${escapeHtml(item.category)}</span>
            <span class="tag tag-version">Excel ${escapeHtml(item.minVersion)}</span>
          </div>
        </div>
        <button class="fav-btn no-print ${isPinned ? 'pinned' : ''}" data-fav-formula="${escapeHtml(item.name)}" aria-label="${isPinned ? 'Unpin' : 'Pin'} ${escapeHtml(item.name)}" aria-pressed="${isPinned ? 'true' : 'false'}" title="Pin to My Cheat Sheet">${isPinned ? '★' : '☆'}</button>
      </div>
      <p class="card-desc">${escapeHtml(item.summary)}</p>
      <div class="formula-syntax"><code>${escapeHtml(syntaxStr)}</code><button class="copy-btn no-print" data-copy="${escapeHtml(exStr || syntaxStr)}">Copy</button></div>
      ${ex ? `<div style="font-size:12.5px;color:var(--text-muted)"><strong>Example:</strong> <code>${escapeHtml(exStr)}</code> → <strong>${escapeHtml(ex.result)}</strong></div>` : ''}
      ${osNote ? `<div class="callout callout-warn">${escapeHtml(osNote)}</div>` : ''}
      <div class="card-meta card-footer-row no-print">
        <div style="display:flex;gap:6px;flex-wrap:wrap">${relatedHtml}</div>
        <button class="link-chip" data-open-formula="${escapeHtml(item.name)}">Details →</button>
      </div>
    </article>
  `;
}

export function renderCompactFormulas(items, state) {
  const rows = items
    .map((item) => {
      const isPinned = state.favFormulas.has(item.name);
      const dName = getLocalizedFormulaName(item.name, state.lang);
      return `<tr>
        <td><button class="link-chip" data-open-formula="${escapeHtml(item.name)}"><strong>${escapeHtml(dName)}</strong></button></td>
        <td><code>${escapeHtml(formatFormulaString(dName, item.syntaxArgs, state.separator))}</code></td>
        <td><span class="tag tag-version">Excel ${escapeHtml(item.minVersion)}</span></td>
        <td class="no-print"><button class="fav-btn ${isPinned ? 'pinned' : ''}" data-fav-formula="${escapeHtml(item.name)}" aria-label="${isPinned ? 'Unpin' : 'Pin'} ${escapeHtml(item.name)}" aria-pressed="${isPinned ? 'true' : 'false'}" title="Pin to My Cheat Sheet">${isPinned ? '★' : '☆'}</button></td>
      </tr>`;
    })
    .join('');
  return `<div class="compare-wrap"><table class="compare-table"><thead><tr><th scope="col">Formula</th><th scope="col">Syntax</th><th scope="col">Version</th><th scope="col" class="no-print">Pin</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

export function renderErrorCard(err) {
  return `
    <article class="card">
      <div class="card-header">
        <div>
          <div class="card-meta" style="margin-bottom:6px">
            <span class="error-code-pill">${escapeHtml(err.code)}</span>
            <span class="tag">${escapeHtml(err.severity)}</span>
          </div>
          <h3 class="card-title">${escapeHtml(err.title)}</h3>
        </div>
      </div>
      <p class="card-desc">${escapeHtml(err.meaning)}</p>
      <div style="font-size:12.5px">
        <strong>Common Causes:</strong>
        <ul style="margin:4px 0 8px;padding-left:18px;color:var(--text-muted)">${err.causes.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul>
        <strong>How to Fix:</strong>
        <ul style="margin:4px 0 0;padding-left:18px;color:var(--accent)">${err.fixes.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul>
      </div>
      ${
        err.relatedFormulas?.length || err.relatedShortcuts?.length
          ? `<div class="card-meta" style="margin-top:auto;padding-top:6px">
               ${(err.relatedFormulas || []).map((f) => `<button class="link-chip" data-open-formula="${escapeHtml(f)}">fx ${escapeHtml(f)}</button>`).join('')}
               ${(err.relatedShortcuts || [])
                 .map((sid) => SHORTCUT_BY_ID.get(sid))
                 .filter(Boolean)
                 .map((sc) => `<button class="link-chip" data-jump-shortcut="${escapeHtml(sc.title)}">⌨ ${escapeHtml(sc.title)}</button>`)
                 .join('')}
             </div>`
          : ''
      }
    </article>
  `;
}

export function renderFormulaModal(state) {
  if (!state.selectedFormula) return '';
  const item = FORMULAS.find((f) => f.name === state.selectedFormula);
  if (!item) return '';

  const dName = getLocalizedFormulaName(item.name, state.lang);
  const syntaxStr = formatFormulaString(dName, item.syntaxArgs, state.separator);
  const builderFields = item.syntaxArgs.filter((a) => a !== '...');
  const builtFormula = buildFormulaFromArgs(item, state.builderArgs, state.lang, state.separator);

  return `
    <div class="modal-backdrop" data-close-modal="true">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="formula-modal-title">
        <div class="modal-header">
          <div><strong id="formula-modal-title" style="font-size:17px">${escapeHtml(dName)}</strong><span class="tag tag-version" style="margin-left:8px">Excel ${escapeHtml(item.minVersion)}</span></div>
          <button class="icon-btn" data-close-modal="true" aria-label="Close formula details">✕ Close</button>
        </div>
        <div class="modal-body">
          <p style="margin-top:0;color:var(--text-muted)">${escapeHtml(item.summary)}</p>
          <div class="formula-syntax"><code>${escapeHtml(syntaxStr)}</code><button class="copy-btn" data-copy="${escapeHtml(syntaxStr)}">Copy Syntax</button></div>
          ${
            builderFields.length
              ? `<h4 style="margin:16px 0 6px;font-size:13px;text-transform:uppercase;color:var(--text-subtle)">Guided Formula Builder</h4>
                 <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;margin-bottom:10px">
                   ${builderFields.map((a, i) => `<label style="font-size:12px;color:var(--text-muted);display:flex;flex-direction:column;gap:4px"><span>${escapeHtml(a)}</span><input class="text-input builder-input" data-builder-idx="${i}" placeholder="${escapeHtml(a)}" value="${escapeHtml(state.builderArgs[i] ?? '')}" /></label>`).join('')}
                 </div>
                 <div class="formula-syntax"><code id="builder-output">${escapeHtml(builtFormula)}</code><button class="copy-btn" data-copy="${escapeHtml(builtFormula)}">Copy Built</button></div>`
              : ''
          }
          ${item.argDescriptions.length ? `<h4 style="margin:16px 0 6px;font-size:13px;text-transform:uppercase;color:var(--text-subtle)">Arguments</h4><ul style="margin:0;padding-left:18px;font-size:13.5px;display:flex;flex-direction:column;gap:4px">${item.argDescriptions.map((a) => `<li><code>${escapeHtml(a.arg)}</code> — <span style="color:var(--text-muted)">${escapeHtml(a.desc)}</span></li>`).join('')}</ul>` : ''}
          <h4 style="margin:16px 0 4px;font-size:13px;text-transform:uppercase;color:var(--text-subtle)">Examples (Separator: <code>${escapeHtml(state.separator)}</code>)</h4>
          ${item.examples
            .map((ex) => {
              const fStr = formatFormulaString(dName, ex.formulaArgs, state.separator);
              return `<div style="margin-top:10px;padding:12px;background:var(--surface-muted);border-radius:8px"><div style="font-weight:600;font-size:13px;margin-bottom:6px">${escapeHtml(ex.title)}</div><div class="formula-syntax"><code>${escapeHtml(fStr)}</code><button class="copy-btn" data-copy="${escapeHtml(fStr)}">Copy</button></div><div style="font-size:13px;margin-top:6px"><strong>Result:</strong> ${escapeHtml(ex.result)}</div><div style="font-size:12.5px;color:var(--text-muted);margin-top:2px">${escapeHtml(ex.explanation)}</div></div>`;
            })
            .join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderMacGuideModal(open) {
  if (!open) return '';
  const mappings = [
    ['AutoFit Row Height', 'Home | Format | AutoFit Row Height', 'Cmd + Option + A'],
    ['AutoFit Column Width', 'Home | Format | AutoFit Column Width', 'Cmd + Option + I'],
    ['Freeze Panes', 'View | Freeze Panes', 'Cmd + Option + F'],
    ['Paste Values', 'Edit | Paste Values', 'Cmd + Shift + V'],
    ['Wrap Text', 'Home | Wrap Text', 'Cmd + Option + W'],
  ];
  return `
    <div class="modal-backdrop" data-close-mac-guide="true">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="mac-guide-title">
        <div class="modal-header"><strong id="mac-guide-title">⌘ Mac Power Setup: Custom Keybindings</strong><button class="icon-btn" data-close-mac-guide="true" aria-label="Close Mac Keybindings Guide">✕ Close</button></div>
        <div class="modal-body">
          <p style="margin-top:0;color:var(--text-muted);font-size:13.5px">Excel for Mac lacks Windows <code>Alt</code> ribbon sequences, but you can bind any ribbon command natively in <strong>Tools → Customize Keyboard...</strong></p>
          <div class="compare-wrap" style="margin:12px 0"><table class="compare-table"><thead><tr><th scope="col">Action</th><th scope="col">Menu Command in Excel for Mac</th><th scope="col">Suggested Shortcut</th></tr></thead><tbody>${mappings.map(([a, c, k]) => `<tr><td><strong>${escapeHtml(a)}</strong></td><td><code>${escapeHtml(c)}</code></td><td><code>${escapeHtml(k)}</code></td></tr>`).join('')}</tbody></table></div>
        </div>
      </div>
    </div>
  `;
}

export function renderCommandPalette(state, { scMatches, fmMatches }) {
  if (!state.cmdOpen) return '';
  const scHtml = scMatches
    .map((s, i) => `<button class="cmd-item ${state.cmdIndex === i ? 'selected' : ''}" data-cmd-shortcut="${escapeHtml(s.title)}"><div><div style="font-weight:600;font-size:13.5px">${escapeHtml(s.title)}</div><div style="font-size:12px;color:var(--text-subtle)">Shortcut · ${escapeHtml(s.category)}</div></div>${renderKeyCombo(s.bindings[state.os], state.os)}</button>`)
    .join('');
  const fmHtml = fmMatches
    .map((f, i) => `<button class="cmd-item ${state.cmdIndex === scMatches.length + i ? 'selected' : ''}" data-open-formula="${escapeHtml(f.name)}"><div><div style="font-weight:600;font-size:13.5px">fx ${escapeHtml(f.name)}</div><div style="font-size:12px;color:var(--text-subtle)">Formula · ${escapeHtml(f.category)}</div></div><span class="tag tag-version">Excel ${escapeHtml(f.minVersion)}</span></button>`)
    .join('');

  return `
    <div class="modal-backdrop modal-backdrop--instant" data-close-cmd="true">
      <div class="modal modal--instant" role="dialog" aria-modal="true" aria-label="Quick Jump Command Palette">
        <div class="modal-header">
          <input id="cmd-input" type="text" class="text-input" style="flex:1;min-width:0" aria-label="Search shortcuts or formulas" placeholder="Search any shortcut, keystroke (F4, Cmd+T), or formula (XLOOKUP)..." value="${escapeHtml(state.cmdQuery)}" />
          <button class="icon-btn" data-close-cmd="true" aria-label="Close Quick Jump">Esc</button>
        </div>
        <div class="modal-body"><div class="cmd-results">${scHtml || fmHtml ? scHtml + fmHtml : '<div style="text-align:center;padding:24px;color:var(--text-subtle)">No matching shortcuts or formulas.</div>'}</div></div>
      </div>
    </div>
  `;
}

function renderBotReply(res) {
  if (res.type === 'shortcut') {
    const alts = (res.alternatives || []).map((a) => `<button class="link-chip" data-jump-shortcut="${escapeHtml(a.title)}">${escapeHtml(a.title)}</button>`).join('');
    return `
      <div style="font-weight:700;margin-bottom:4px">${escapeHtml(res.item.title)} (${escapeHtml(res.os.toUpperCase())})</div>
      <div style="margin:6px 0">${renderKeyCombo(res.binding, res.os)}</div>
      <div style="font-size:12px;color:var(--text-muted)">${escapeHtml(res.item.description)}</div>
      ${res.binding.workaround ? `<div class="callout callout-danger" style="margin-top:6px">${escapeHtml(res.binding.workaround)}</div>` : ''}
      ${res.binding.note ? `<div class="callout callout-warn" style="margin-top:6px">${escapeHtml(res.binding.note)}</div>` : ''}
      <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"><button class="link-chip" data-jump-shortcut="${escapeHtml(res.item.title)}">View Shortcut →</button>${alts}</div>
    `;
  }
  if (res.type === 'formula') {
    return `
      <div style="font-weight:700;margin-bottom:4px">${escapeHtml(res.title)}</div>
      <div style="font-size:12px;color:var(--text-muted);margin-bottom:6px">${escapeHtml(res.text)}</div>
      <div class="formula-syntax" style="font-size:11.5px;padding:6px 8px"><code>${escapeHtml(res.syntax)}</code><button class="copy-btn" data-copy="${escapeHtml(res.syntax)}">Copy</button></div>
      ${res.example ? `<div style="font-size:12px;margin-top:6px"><strong>Example:</strong> <code>${escapeHtml(res.example)}</code></div>` : ''}
      ${res.explanation ? `<div style="font-size:11.5px;color:var(--text-subtle);margin-top:2px">${escapeHtml(res.explanation)}</div>` : ''}
      <div style="margin-top:8px"><button class="link-chip" data-open-formula="${escapeHtml(res.rawName)}">Open Builder →</button></div>
    `;
  }
  if (res.type === 'error') {
    return `
      <div style="font-weight:700;color:var(--danger-text);margin-bottom:4px">${escapeHtml(res.title)}</div>
      <div style="font-size:12px;margin-bottom:6px">${escapeHtml(res.text)}</div>
      <ul style="margin:0;padding-left:16px;font-size:12px;color:var(--accent)">${res.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>
      <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">${res.formulas.map((f) => `<button class="link-chip" data-open-formula="${escapeHtml(f)}">fx ${escapeHtml(f)}</button>`).join('')}</div>
    `;
  }
  if (res.type === 'compare') {
    return `
      <div style="font-weight:700;margin-bottom:6px">${escapeHtml(res.title)}</div>
      ${res.items.map((it) => `<div style="margin-bottom:6px;padding:6px 8px;background:var(--surface);border-radius:6px;border:1px solid var(--border)"><strong>${escapeHtml(it.name)}</strong> <span class="tag tag-version">Excel ${escapeHtml(it.version)}</span><div style="font-size:11.5px;color:var(--text-muted);margin-top:2px">${escapeHtml(it.summary)}</div><button class="link-chip" style="margin-top:4px" data-open-formula="${escapeHtml(it.rawName)}">Open ${escapeHtml(it.name)} →</button></div>`).join('')}
    `;
  }
  return `<div>${escapeHtml(res.text)}</div><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${(res.suggestions || []).map((s) => `<button class="link-chip" data-bot-ask="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join('')}</div>`;
}

export function renderBotWidget(state) {
  const drawer = state.botOpen
    ? `<aside class="bot-drawer no-print" id="bot-drawer" aria-label="Excel Helper">
         <div class="bot-header"><span style="display:inline-flex;align-items:center;gap:6px">${ICONS.chat} Excel Helper</span><button class="copy-btn" id="bot-close" aria-label="Close Excel Helper">✕</button></div>
         <div class="bot-messages" id="bot-messages">
           ${state.botMessages.map((m) => (m.role === 'user' ? `<div class="bot-msg bot-msg-user">${escapeHtml(m.text)}</div>` : `<div class="bot-msg bot-msg-bot">${renderBotReply(m.res)}</div>`)).join('')}
         </div>
         <div class="bot-input-row">
           <input id="bot-input" class="text-input" style="flex:1;min-width:0;padding:8px 10px;font-size:13px" aria-label="Ask Excel Helper" placeholder="Ask about a shortcut, formula, or #error..." value="${escapeHtml(state.botInput)}" />
           <button class="pill active" id="bot-send" style="border-radius:8px;padding:8px 14px;flex-shrink:0">Ask</button>
         </div>
       </aside>`
    : '';
  return `${drawer}<button class="bot-fab no-print" id="bot-toggle" aria-expanded="${state.botOpen ? 'true' : 'false'}" aria-controls="bot-drawer">${ICONS.chat} Excel Helper</button>`;
}
