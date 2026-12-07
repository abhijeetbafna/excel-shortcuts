import { SHORTCUTS } from '../data/shortcuts.js';
import { FORMULAS } from '../data/formulas.js';
import { EXCEL_ERRORS } from '../data/errors.js';
import { FORMULA_TRANSLATIONS, getLocalizedFormulaName } from '../data/locales.js';
import { searchShortcuts, searchFormulas } from './search.js';

const SYNONYMS = {
  hotkey: 'shortcut',
  keystroke: 'shortcut',
  lock: 'absolute',
  anchor: 'absolute',
  dollar: 'absolute',
  'auto fit': 'autofit',
  'line break': 'newline',
  'new line': 'newline',
  dupes: 'duplicates',
  dup: 'duplicates',
  combine: 'concat',
  join: 'textjoin',
  lookup: 'xlookup',
};

const STOP_WORDS = new Set([
  'what', 'is', 'the', 'a', 'an', 'how', 'to', 'use', 'in', 'on', 'for', 'of',
  'excel', 'shortcut', 'shortcuts', 'hotkey', 'key', 'keys', 'do', 'i', 'can',
  'you', 'tell', 'me', 'please', 'explain', 'example', 'syntax', 'show', 'with',
  'why', 'get', 'my', 'does', 'it', 'say', 'fix', 'formula', 'function',
  'mac', 'macos', 'apple', 'windows', 'win', 'pc', 'web', 'online', 'browser',
]);

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const SYNONYM_MATCHERS = Object.entries(SYNONYMS).map(([k, v]) => [
  new RegExp(`\\b${escapeRegex(k)}\\b`, 'g'),
  v,
]);

const FORMULA_MATCHERS = FORMULAS.map((f) => {
  const names = [f.name, ...Object.values(FORMULA_TRANSLATIONS[f.name] || {})];
  return {
    formula: f,
    patterns: names.map((name) => new RegExp(`\\b${escapeRegex(name.toUpperCase())}\\b`)),
  };
});

function detectOsFromQuery(q, fallbackOs) {
  if (/\b(mac|macos|apple|osx)\b/i.test(q)) return 'mac';
  if (/\b(windows|win|pc)\b/i.test(q)) return 'windows';
  if (/\b(web|online|browser)\b/i.test(q)) return 'web';
  return fallbackOs;
}

function cleanQuery(raw) {
  let q = raw.toLowerCase().replace(/[?!.,]+/g, ' ');
  for (const [re, v] of SYNONYM_MATCHERS) {
    q = q.replace(re, v);
  }
  const tokens = q.split(/\s+/).filter((t) => t && !STOP_WORDS.has(t));
  return tokens.join(' ');
}

function findMentionedFormulas(raw) {
  const upper = raw.toUpperCase();
  const hits = [];
  for (const { formula, patterns } of FORMULA_MATCHERS) {
    if (patterns.some((re) => re.test(upper))) {
      hits.push(formula);
    }
  }
  return hits;
}

export function answerQuestion(rawText, { os, separator, lang }) {
  const raw = rawText.trim();
  if (!raw) return null;

  const targetOs = detectOsFromQuery(raw, os);
  const joiner = separator === ';' ? '; ' : ', ';

  // 1. Error code detection (#N/A, #SPILL!, etc.)
  const errMatch = EXCEL_ERRORS.find(
    (e) =>
      raw.toUpperCase().includes(e.code) ||
      raw.toLowerCase().includes(e.title.toLowerCase())
  );
  if (errMatch) {
    return {
      type: 'error',
      title: `${errMatch.code} — ${errMatch.title}`,
      text: errMatch.meaning,
      bullets: errMatch.fixes,
      formulas: errMatch.relatedFormulas || [],
    };
  }

  // 2. Formula comparison (e.g. "VLOOKUP vs XLOOKUP")
  const mentionedFormulas = findMentionedFormulas(raw);
  if (/\b(vs|versus|difference|compare)\b/i.test(raw) && mentionedFormulas.length >= 2) {
    const [a, b] = mentionedFormulas;
    return {
      type: 'compare',
      title: `${a.name} vs ${b.name}`,
      items: [a, b].map((f) => ({
        name: getLocalizedFormulaName(f.name, lang),
        rawName: f.name,
        version: f.minVersion,
        summary: f.summary,
        syntax: `=${getLocalizedFormulaName(f.name, lang)}(${f.syntaxArgs.join(joiner)})`,
      })),
    };
  }

  const wantsShortcut = /\b(shortcut|hotkey|key|keys|keyboard|press|mac|macos|windows|pc|web)\b/i.test(raw) &&
    !/\b(how to use|syntax|formula|function)\b/i.test(raw);

  // 3. Formula how-to (explicit formula mention and not purely asking for a shortcut)
  if (mentionedFormulas.length >= 1 && !wantsShortcut) {
    const f = mentionedFormulas[0];
    const dName = getLocalizedFormulaName(f.name, lang);
    const syntax = `=${dName}(${f.syntaxArgs.join(joiner)})`;
    const ex = f.examples[0];
    const exStr = ex ? `=${dName}(${ex.formulaArgs.join(joiner)})` : null;
    return {
      type: 'formula',
      title: `${dName} (Excel ${f.minVersion})`,
      rawName: f.name,
      text: f.summary,
      syntax,
      example: exStr ? `${exStr} → ${ex.result}` : null,
      explanation: ex?.explanation || '',
    };
  }

  // 4. Shortcut lookup
  const cleaned = cleanQuery(raw);
  const scMatches = searchShortcuts(SHORTCUTS, cleaned || raw, targetOs);
  if (scMatches.length > 0 && (wantsShortcut || cleaned.length > 1)) {
    const top = scMatches[0];
    const binding = top.bindings[targetOs] || top.bindings.windows;
    return {
      type: 'shortcut',
      os: targetOs,
      item: top,
      binding,
      alternatives: scMatches.slice(1, 3),
    };
  }

  // 5. Fallback formula search if user typed a partial concept
  const fmMatches = searchFormulas(FORMULAS, cleaned || raw);
  if (fmMatches.length > 0) {
    const f = fmMatches[0];
    const dName = getLocalizedFormulaName(f.name, lang);
    return {
      type: 'formula',
      title: `${dName} (Excel ${f.minVersion})`,
      rawName: f.name,
      text: f.summary,
      syntax: `=${dName}(${f.syntaxArgs.join(joiner)})`,
      example: f.examples[0]
        ? `=${dName}(${f.examples[0].formulaArgs.join(joiner)}) → ${f.examples[0].result}`
        : null,
      explanation: f.examples[0]?.explanation || '',
    };
  }

  return {
    type: 'fallback',
    text: "I couldn't find an exact match. Try asking about a specific formula, shortcut, or error code:",
    suggestions: [
      'How to use XLOOKUP?',
      'Shortcut in Mac for AutoFit Row Height',
      'Why do I get #SPILL!?',
      'VLOOKUP vs XLOOKUP',
    ],
  };
}
