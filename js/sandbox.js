/**
 * Live Mini Formula Sandbox (5 rows x 4 columns: A1:D5)
 */

export function createSandboxState() {
  return {
    grid: [
      ['Product', 'Region', 'Sales', 'Units'],
      ['Laptop', 'East', '1200', '4'],
      ['Monitor', 'West', '450', '3'],
      ['Keyboard', 'East', '150', '10'],
      ['Desk', 'West', '800', '2'],
    ],
    formula: '=SUM(C2:C5)',
  };
}

function colLetterToIndex(letter) {
  return letter.toUpperCase().charCodeAt(0) - 65;
}

function parseCellRef(ref) {
  const m = /^([A-D])([1-5])$/i.exec(ref.trim());
  if (!m) return null;
  return { r: parseInt(m[2], 10) - 1, c: colLetterToIndex(m[1]) };
}

function getRangeValues(rangeStr, grid) {
  const parts = rangeStr.split(':').map((s) => s.trim());
  if (parts.length === 1) {
    const pos = parseCellRef(parts[0]);
    if (!pos) return [];
    return [grid[pos.r][pos.c]];
  }
  const start = parseCellRef(parts[0]);
  const end = parseCellRef(parts[1]);
  if (!start || !end) return [];
  const vals = [];
  for (let r = Math.min(start.r, end.r); r <= Math.max(start.r, end.r); r++) {
    for (let c = Math.min(start.c, end.c); c <= Math.max(start.c, end.c); c++) {
      vals.push(grid[r][c]);
    }
  }
  return vals;
}

function splitArgs(argsStr) {
  const args = [];
  let cur = '';
  let inQuotes = false;
  let depth = 0;
  for (let i = 0; i < argsStr.length; i++) {
    const ch = argsStr[i];
    if (ch === '"') inQuotes = !inQuotes;
    if (!inQuotes) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if ((ch === ',' || ch === ';') && depth === 0) {
        args.push(cur.trim());
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim() !== '') args.push(cur.trim());
  return args;
}

function toNum(v) {
  const n = Number(v);
  return v !== '' && !Number.isNaN(n) ? n : null;
}

function stripQuotes(s) {
  if (s.startsWith('"') && s.endsWith('"')) return s.slice(1, -1);
  return s;
}

function compareOp(lhsRaw, op, rhsRaw) {
  const lhs = toNum(lhsRaw);
  const rhs = toNum(rhsRaw);
  if (lhs !== null && rhs !== null) {
    if (op === '>') return lhs > rhs;
    if (op === '<') return lhs < rhs;
    if (op === '>=') return lhs >= rhs;
    if (op === '<=') return lhs <= rhs;
    if (op === '<>') return lhs !== rhs;
    return lhs === rhs;
  }
  const l = String(lhsRaw).toLowerCase();
  const r = String(rhsRaw).toLowerCase();
  return op === '<>' ? l !== r : l === r;
}

function matchesCriteria(cellVal, criteriaRaw) {
  const crit = stripQuotes(criteriaRaw);
  const opMatch = /^(>=|<=|<>|>|<|=)(.*)$/.exec(crit);
  return opMatch ? compareOp(cellVal, opMatch[1], opMatch[2]) : compareOp(cellVal, '=', crit);
}

function getNumericArgs(args, grid) {
  return args.flatMap((a) => getRangeValues(a, grid)).map(toNum).filter((n) => n !== null);
}

export function evaluateSandboxFormula(rawFormula, grid, depth = 0) {
  if (depth > 20) return '#ERROR!';
  const f = rawFormula.trim();
  if (!f.startsWith('=')) return f;

  const fnMatch = /^=([A-Z0-9_.]+)\((.*)\)$/i.exec(f);
  if (!fnMatch) return '#SYNTAX!';

  const fn = fnMatch[1].toUpperCase();
  const args = splitArgs(fnMatch[2]);

  const resolveArgVal = (arg) => {
    const trimmed = arg.trim();
    if (/^[A-Z0-9_.]+\(.*\)$/i.test(trimmed)) {
      return evaluateSandboxFormula(`=${trimmed}`, grid, depth + 1);
    }
    const pos = parseCellRef(trimmed);
    if (pos) return grid[pos.r][pos.c];
    return stripQuotes(trimmed);
  };

  try {
    switch (fn) {
      case 'SUM':
        return getNumericArgs(args, grid).reduce((acc, n) => acc + n, 0);
      case 'AVERAGE': {
        const vals = getNumericArgs(args, grid);
        return vals.length ? (vals.reduce((acc, n) => acc + n, 0) / vals.length).toFixed(2) : '#DIV/0!';
      }
      case 'MIN': {
        const vals = getNumericArgs(args, grid);
        return vals.length ? Math.min(...vals) : 0;
      }
      case 'MAX': {
        const vals = getNumericArgs(args, grid);
        return vals.length ? Math.max(...vals) : 0;
      }
      case 'COUNT':
        return getNumericArgs(args, grid).length;
      case 'COUNTA':
        return args.flatMap((a) => getRangeValues(a, grid)).filter((v) => String(v).trim() !== '').length;
      case 'LEN':
        return String(resolveArgVal(args[0] || '')).length;
      case 'TRIM':
        return String(resolveArgVal(args[0] || '')).replace(/\s+/g, ' ').trim();
      case 'UPPER':
        return String(resolveArgVal(args[0] || '')).toUpperCase();
      case 'LOWER':
        return String(resolveArgVal(args[0] || '')).toLowerCase();
      case 'ROUND': {
        const n = toNum(resolveArgVal(args[0] || ''));
        const digits = toNum(resolveArgVal(args[1] || '0')) ?? 0;
        if (n === null) return '#VALUE!';
        const factor = Math.pow(10, digits);
        return Math.round(n * factor) / factor;
      }
      case 'VLOOKUP': {
        const lookupVal = String(resolveArgVal(args[0] || '')).toLowerCase();
        const tableParts = (args[1] || '').split(':').map((s) => s.trim());
        const start = parseCellRef(tableParts[0] || '');
        const end = parseCellRef(tableParts[1] || tableParts[0] || '');
        const colIdx = toNum(resolveArgVal(args[2] || '1'));
        if (!start || !end || !colIdx || colIdx < 1) return '#VALUE!';
        const minR = Math.min(start.r, end.r);
        const maxR = Math.max(start.r, end.r);
        const minC = Math.min(start.c, end.c);
        const maxC = Math.max(start.c, end.c);
        const targetCol = minC + colIdx - 1;
        if (targetCol > maxC) return '#REF!';
        for (let r = minR; r <= maxR; r++) {
          if (String(grid[r][minC]).toLowerCase() === lookupVal) {
            return grid[r][targetCol];
          }
        }
        return '#N/A';
      }
      case 'MATCH': {
        const lookupVal = String(resolveArgVal(args[0] || '')).toLowerCase();
        const arr = getRangeValues(args[1] || '', grid);
        const idx = arr.findIndex((v) => String(v).toLowerCase() === lookupVal);
        return idx >= 0 ? idx + 1 : '#N/A';
      }
      case 'INDEX': {
        const arr = getRangeValues(args[0] || '', grid);
        const rowNum = toNum(resolveArgVal(args[1] || '1'));
        if (!rowNum || rowNum < 1 || rowNum > arr.length) return '#REF!';
        return arr[rowNum - 1];
      }
      case 'IF': {
        const rawCond = (args[0] || '').trim();
        let ok;
        if (/^(TRUE|FALSE)$/i.test(rawCond)) {
          ok = rawCond.toUpperCase() === 'TRUE';
        } else {
          const comp = /^(.*?)(>=|<=|<>|>|<|=)(.*)$/.exec(rawCond);
          if (!comp) return '#VALUE!';
          ok = compareOp(resolveArgVal(comp[1].trim()), comp[2], resolveArgVal(comp[3].trim()));
        }
        return ok ? resolveArgVal(args[1] || '') : resolveArgVal(args[2] || '');
      }
      case 'SUMIF': {
        const critRange = getRangeValues(args[0] || '', grid);
        const crit = args[1] || '';
        const sumRange = getRangeValues(args[2] || args[0] || '', grid);
        let total = 0;
        for (let i = 0; i < critRange.length; i++) {
          if (matchesCriteria(critRange[i], crit)) {
            const n = toNum(sumRange[i]);
            if (n !== null) total += n;
          }
        }
        return total;
      }
      case 'COUNTIF': {
        const critRange = getRangeValues(args[0] || '', grid);
        const crit = args[1] || '';
        return critRange.filter((v) => matchesCriteria(v, crit)).length;
      }
      case 'XLOOKUP': {
        const lookupVal = String(resolveArgVal(args[0] || '')).toLowerCase();
        const lookupArr = getRangeValues(args[1] || '', grid);
        const returnArr = getRangeValues(args[2] || '', grid);
        const fallback = args[3] ? resolveArgVal(args[3]) : '#N/A';
        const idx = lookupArr.findIndex((v) => String(v).toLowerCase() === lookupVal);
        return idx >= 0 && idx < returnArr.length ? returnArr[idx] : fallback;
      }
      case 'TEXTJOIN': {
        const delim = stripQuotes(args[0] || '');
        const ignoreEmpty = (args[1] || 'TRUE').toUpperCase() === 'TRUE';
        const vals = args.slice(2).flatMap((a) => getRangeValues(a, grid));
        return (ignoreEmpty ? vals.filter((v) => String(v).trim() !== '') : vals).join(delim);
      }
      case 'UNIQUE': {
        const vals = getRangeValues(args[0] || '', grid).filter((v) => String(v).trim() !== '');
        return [...new Set(vals)];
      }
      case 'SORT': {
        const vals = getRangeValues(args[0] || '', grid).filter((v) => String(v).trim() !== '');
        const order = toNum(resolveArgVal(args[2] || '1')) ?? 1;
        return [...vals].sort((a, b) => {
          const na = toNum(a);
          const nb = toNum(b);
          const cmp = na !== null && nb !== null ? na - nb : String(a).localeCompare(String(b));
          return order < 0 ? -cmp : cmp;
        });
      }
      case 'FILTER': {
        const vals = getRangeValues(args[0] || '', grid);
        const comp = /^(.*?)(>=|<=|<>|>|<|=)(.*)$/.exec(args[1] || '');
        if (!comp) return '#VALUE!';
        const critRange = getRangeValues(comp[1].trim(), grid);
        const rhs = resolveArgVal(comp[3].trim());
        const out = [];
        for (let i = 0; i < critRange.length && i < vals.length; i++) {
          if (compareOp(critRange[i], comp[2], rhs)) out.push(vals[i]);
        }
        return out.length ? out : args[2] ? resolveArgVal(args[2]) : '#CALC!';
      }
      default:
        return `#NAME? (${fn} not in mini-sandbox yet)`;
    }
  } catch {
    return '#ERROR!';
  }
}

export function renderSandboxView(sandbox, separator, escapeHtml) {
  const sep = separator === ';' ? '; ' : ', ';
  const presets = [
    `=SUM(C2:C5)`,
    `=IF(SUM(C2:C5)>2000${sep}"Target Met"${sep}"Below")`,
    `=XLOOKUP("Laptop"${sep}A2:A5${sep}C2:C5${sep}"Not Found")`,
    `=FILTER(A2:A5${sep}B2:B5="East"${sep}"None")`,
    `=UNIQUE(B2:B5)`,
    `=SORT(A2:A5)`,
    `=SUMIF(B2:B5${sep}"East"${sep}C2:C5)`,
  ];

  const result = evaluateSandboxFormula(sandbox.formula, sandbox.grid);
  const isSpill = Array.isArray(result);
  const isError = typeof result === 'string' && result.startsWith('#');
  const cols = ['A', 'B', 'C', 'D'];

  const rowsHtml = sandbox.grid
    .map(
      (row, rIdx) => `
      <tr>
        <th scope="row" class="sb-row-hdr">${rIdx + 1}</th>
        ${row
          .map(
            (val, cIdx) => `
          <td>
            <input
              class="sb-cell ${rIdx === 0 ? 'sb-cell-hdr' : ''}"
              data-sb-r="${rIdx}"
              data-sb-c="${cIdx}"
              value="${escapeHtml(val)}"
              aria-label="${cols[cIdx]}${rIdx + 1}"
            />
          </td>
        `
          )
          .join('')}
      </tr>
    `
    )
    .join('');

  return `
    <div class="sandbox-wrap">
      <div class="sandbox-bar">
        <span class="fx-badge">fx</span>
        <input
          id="sandbox-formula"
          class="sandbox-input"
          aria-label="Formula input"
          value="${escapeHtml(sandbox.formula)}"
          placeholder="Type a formula like =SUM(C2:C5)"
        />
        <div class="sandbox-result ${isError ? 'is-error' : ''}" role="status" aria-live="polite">
          <span style="font-size:11px;opacity:0.85">${isError ? 'ERROR' : isSpill ? `SPILLED (${result.length} ROWS)` : 'RESULT'}</span>
          <strong>${escapeHtml(isSpill ? result.join(', ') : String(result))}</strong>
        </div>
      </div>

      ${
        isSpill
          ? `<div class="spill-preview">
               <span style="font-size:11.5px;color:var(--text-subtle);font-weight:600">Dynamic Array Spill Output:</span>
               <div class="pills" style="margin-top:6px">
                 ${result.map((v) => `<span class="tag tag-version">${escapeHtml(String(v))}</span>`).join('')}
               </div>
             </div>`
          : ''
      }

      <div class="pills" style="margin:12px 0;align-items:center">
        <span style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-subtle)">Presets:</span>
        ${presets
          .map(
            (p) =>
              `<button class="preset-chip ${sandbox.formula === p ? 'active' : ''}" data-sb-preset="${escapeHtml(p)}"><code>${escapeHtml(p)}</code></button>`
          )
          .join('')}
      </div>

      <div class="compare-wrap" style="margin-top:8px">
        <table class="sb-table">
          <thead>
            <tr>
              <th scope="col" class="sb-row-hdr"></th>
              ${cols.map((c) => `<th scope="col"><button class="link-chip" style="border:none;background:transparent" data-sb-insert="${c}2:${c}5" title="Insert ${c}2:${c}5 into formula">${c}</button></th>`).join('')}
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <p style="font-size:12.5px;color:var(--text-subtle)">
        Tip: Click a column header (<strong>A–D</strong>) to insert its range, or <strong>Alt/Option + Click</strong> any cell to insert its reference. Supports <code>SUM</code>, <code>AVERAGE</code>, <code>MIN</code>, <code>MAX</code>, <code>COUNT</code>, <code>COUNTA</code>, <code>ROUND</code>, <code>IF</code>, <code>SUMIF</code>, <code>COUNTIF</code>, <code>XLOOKUP</code>, <code>VLOOKUP</code>, <code>INDEX</code>, <code>MATCH</code>, <code>FILTER</code>, <code>UNIQUE</code>, <code>SORT</code>, <code>TEXTJOIN</code>, <code>TRIM</code>, <code>UPPER</code>, <code>LOWER</code>, <code>LEN</code>.
      </p>
      <button class="icon-btn" id="sandbox-reset">↺ Reset Sample Data</button>
    </div>
  `;
}
