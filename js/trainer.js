/**
 * Interactive Shortcut Muscle-Memory Trainer
 */

function safeReadHighScore() {
  try {
    return Number(localStorage.getItem('excel_shortcut_keys_trainer_best60') || 0);
  } catch {
    return 0;
  }
}

export function createTrainerState(shortcuts) {
  return {
    category: 'All',
    index: 0,
    streak: 0,
    bestStreak: 0,
    highScore60: safeReadHighScore(),
    score: 0,
    attempts: 0,
    revealed: false,
    feedback: null, // { ok: boolean, text: string }
    pressedKeys: [],
    pool: buildPool(shortcuts, 'All'),
    timedActive: false,
    timedFinished: false,
    timeLeft: 60,
    missed: [],
  };
}

export function buildPool(shortcuts, category) {
  const filtered = shortcuts.filter(
    (s) =>
      (category === 'All' || s.category === category) &&
      s.bindings.windows.supported // ensure valid baseline
  );
  const arr = [...filtered];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function normalizeKeyboardEvent(e) {
  const keys = [];
  if (e.metaKey) keys.push('Cmd');
  if (e.ctrlKey) keys.push('Ctrl');
  if (e.altKey) keys.push('Alt');
  if (e.shiftKey) keys.push('Shift');

  const raw = e.key;
  const ignore = ['Meta', 'Control', 'Alt', 'Shift', 'CapsLock', 'Tab'];
  if (!ignore.includes(raw)) {
    if (raw.startsWith('Arrow')) keys.push(raw.replace('Arrow', ''));
    else if (raw === ' ') keys.push('Space');
    else if (raw === 'Enter') keys.push('Enter');
    else if (raw === 'Backspace') keys.push('Backspace');
    else if (raw === 'Home') keys.push('Home');
    else if (raw === 'End') keys.push('End');
    else if (raw === 'PageDown') keys.push('PgDn');
    else if (raw === 'PageUp') keys.push('PgUp');
    else if (/^F\d{1,2}$/i.test(raw)) keys.push(raw.toUpperCase());
    else keys.push(raw.length === 1 ? raw.toUpperCase() : raw);
  }
  return keys;
}

export function matchesBinding(pressed, targetKeys) {
  const norm = (k) => {
    const low = k.toLowerCase();
    if (low === 'return') return 'enter';
    if (low === 'option') return 'alt';
    return low;
  };
  const arrowDirs = new Set(['left', 'right', 'up', 'down']);
  const a = [...new Set(pressed.map(norm))].sort();
  const b = [...new Set(targetKeys.map(norm))].sort();
  if (a.length !== b.length) return false;
  if (a.every((v, i) => v === b[i])) return true;
  if (b.includes('arrow')) {
    const aNorm = a.map((k) => (arrowDirs.has(k) ? 'arrow' : k)).sort();
    return aNorm.every((v, i) => v === b[i]);
  }
  return false;
}

export function renderTrainerView(trainer, os, categories, renderKeyCombo, escapeHtml) {
  if (trainer.timedFinished) {
    const missedHtml = trainer.missed.length
      ? `<div style="text-align:left;max-width:540px;margin:16px auto 0">
           <h4 style="margin:0 0 8px;font-size:13px;text-transform:uppercase;color:var(--text-subtle)">Missed / Revealed Shortcuts (${trainer.missed.length})</h4>
           <div style="display:flex;flex-direction:column;gap:8px">
             ${trainer.missed
               .map(
                 (m) => `
                 <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;padding:8px 12px;background:var(--surface-muted);border-radius:8px">
                   <span style="font-size:13px;font-weight:600">${escapeHtml(m.title)}</span>
                   ${renderKeyCombo(m.bindings[os], os)}
                 </div>`
               )
               .join('')}
           </div>
         </div>`
      : `<p style="color:var(--accent);font-weight:600">Zero misses — clean sweep!</p>`;

    return `
      <div class="trainer-wrap">
        <div class="trainer-card">
          <div class="tag tag-version">60s Challenge Complete</div>
          <h2 class="trainer-prompt">Final Score: ${trainer.score} / ${trainer.attempts}</h2>
          <p class="card-desc">Personal Best (60s): <strong>${trainer.highScore60}</strong> · Best Streak: <strong>${trainer.bestStreak}</strong></p>
          ${missedHtml}
          <div class="trainer-actions">
            <button class="icon-btn active" id="trainer-start-60">Play 60s Again</button>
            <button class="icon-btn" id="trainer-free-mode">Practice Mode</button>
          </div>
        </div>
      </div>
    `;
  }

  const current = trainer.pool[trainer.index];
  if (!current) {
    return `<div class="empty-state">No shortcuts available for this category.</div>`;
  }
  const binding = current.bindings[os] || current.bindings.windows;

  return `
    <div class="trainer-wrap">
      <div class="trainer-stats">
        <div class="stat-pill">Score: <strong>${trainer.score}/${trainer.attempts}</strong></div>
        <div class="stat-pill">Streak: <strong>${trainer.streak}</strong></div>
        <div class="stat-pill">Best 60s: <strong>${trainer.highScore60}</strong></div>
        ${
          trainer.timedActive
            ? `<div class="stat-pill" style="border-color:var(--accent);color:var(--accent)">Time: <strong id="trainer-timer-val">${trainer.timeLeft}s</strong></div>`
            : `<button class="icon-btn active" id="trainer-start-60">Start 60s Challenge</button>`
        }
        <select id="trainer-cat" class="select-input" aria-label="Trainer Category" ${trainer.timedActive ? 'disabled' : ''}>
          ${categories
            .map(
              (c) =>
                `<option value="${escapeHtml(c)}" ${trainer.category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`
            )
            .join('')}
        </select>
      </div>

      ${
        trainer.timedActive
          ? `<div class="timer-bar"><div id="trainer-timer-fill" class="timer-fill" style="width:${(trainer.timeLeft / 60) * 100}%"></div></div>`
          : ''
      }

      <div class="trainer-card">
        <div class="tag">${escapeHtml(current.category)} · ${escapeHtml(os.toUpperCase())}</div>
        <h2 class="trainer-prompt">${escapeHtml(current.title)}</h2>
        <p class="card-desc">${escapeHtml(current.description)}</p>

        ${
          !binding.supported
            ? `<div class="callout callout-danger" style="max-width:480px;margin:12px auto">
                 Not natively supported on ${escapeHtml(os.toUpperCase())}. ${escapeHtml(binding.workaround || '')}
               </div>`
            : `<div class="trainer-capture-box" tabindex="0" id="trainer-capture" role="application" aria-label="Shortcut key capture area">
                 ${
                   trainer.pressedKeys.length
                     ? `<div class="key-combo">${trainer.pressedKeys.map((k) => `<kbd class="kbd">${escapeHtml(k)}</kbd>`).join('<span class="key-sep">+</span>')}</div>`
                     : `<span style="color:var(--text-subtle)">Press the key combination on your keyboard...</span>`
                 }
               </div>`
        }

        ${
          trainer.feedback
            ? `<div class="callout ${trainer.feedback.ok ? 'callout-success' : 'callout-danger'}" role="status" aria-live="polite" style="max-width:480px;margin:12px auto">
                 ${escapeHtml(trainer.feedback.text)}
               </div>`
            : ''
        }

        ${
          trainer.revealed
            ? `<div style="margin-top:14px">
                 <div style="font-size:12px;color:var(--text-subtle);margin-bottom:6px">Expected on ${escapeHtml(os.toUpperCase())}:</div>
                 ${renderKeyCombo(binding, os)}
               </div>`
            : ''
        }

        <div class="trainer-actions">
          <button class="icon-btn" id="trainer-reveal">Reveal Answer</button>
          <button class="icon-btn" id="trainer-next">Next Shortcut →</button>
        </div>
        <p style="font-size:12px;color:var(--text-subtle);margin-top:12px">
          Tip: Some browser shortcuts (like Ctrl/Cmd + T or W) are intercepted by your browser—use <strong>Reveal Answer</strong> for those.
        </p>
      </div>
    </div>
  `;
}
