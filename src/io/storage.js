import { PRESETS } from '../engine/presets.js';
import { REVENUE_TYPES } from '../engine/constants.js';
import { normalizeState } from '../engine/calculator.js';

const STORAGE_KEY = 'irs990_schedule_a_state_v1';

export function loadSavedState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return normalizeState(JSON.parse(raw));
    }
  } catch (_) {
    // Ignore storage read errors
  }
  return normalizeState(PRESETS[0].build());
}

export function saveState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (_) {
    // Ignore quota errors
  }
}

export function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportLedgerCsv(audit) {
  const headers = [
    'Payer / Contributor Legal Name',
    'Payment / Revenue Type',
    'Governance Insider / Trustee? (IRC § 4946)',
    'Year 1 (T-4)',
    'Year 2 (T-3)',
    'Year 3 (T-2)',
    'Year 4 (T-1)',
    'Year 5 (T)',
    '5-Year Rolling Total',
    'Lifetime Cumulative Giving',
    'Substantial Contributor? (§ 507(d)(2))',
    'Statutory Disqualified Person? (IRC § 4946)',
    'Attribution Group ID',
    'Prior-Year Substantial Contributor?',
    'Earmarked Pass-Through?',
    '10-Yr Relief (§ 507(d)(2)(C))',
    'Spouse Pair (§ 507(d)(2))',
    'Unusual Grant 4-Factor Criteria',
  ];

  const csvCell = (val) => {
    let s = String(val ?? '');
    // Neutralize spreadsheet formula injection on string cells
    if (typeof val === 'string' && /^[=+\-@\t\r]/.test(s)) {
      s = `'${s}`;
    }
    if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const formatUgCriteria = (r) => {
    if (r.rawType !== 'unusual_grant' || !r.unusualGrantCriteria) return '';
    const c = r.unusualGrantCriteria;
    return [
      `disinterestedParty=${c.disinterestedParty ? 1 : 0}`,
      `attractedByPublicNature=${c.attractedByPublicNature ? 1 : 0}`,
      `unusualAndUnexpected=${c.unusualAndUnexpected ? 1 : 0}`,
      `adverseImpactIfIncluded=${c.adverseImpactIfIncluded ? 1 : 0}`,
    ].join(';');
  };

  const lines = [headers.map(csvCell).join(',')];
  for (const r of audit.rows) {
    const isGrossReceipt = r.typeMeta?.kind === 'gross_receipt';
    const line = [
      r.name,
      REVENUE_TYPES[r.rawType]?.sheetLabel || r.rawType,
      r.isInsider ? 'TRUE' : 'FALSE',
      r.years[0],
      r.years[1],
      r.years[2],
      r.years[3],
      r.years[4],
      r.fiveYearTotal,
      isGrossReceipt ? 0 : r.lifetimeGiving,
      r.isSubstantialContributor ? 'TRUE' : 'FALSE',
      r.isDisqualifiedPerson ? 'TRUE' : 'FALSE',
      r.attributionGroup,
      r.priorSubstantialContributor ? 'TRUE' : 'FALSE',
      r.isEarmarked ? 'TRUE' : 'FALSE',
      r.terminated507d2C ? 'TRUE' : 'FALSE',
      r.isSpouse ? 'TRUE' : 'FALSE',
      formatUgCriteria(r),
    ];
    lines.push(line.map(csvCell).join(','));
  }
  return lines.join('\n');
}

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function parseMoney(str) {
  const cleaned = String(str ?? '').replace(/[$,\s]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function parseBool(str) {
  const s = String(str ?? '').trim().toLowerCase();
  return s === 'true' || s === 'yes' || s === '1';
}

function mapSheetRevenueType(label) {
  const s = String(label ?? '').trim();
  const map = {
    'Donation': 'donation',
    'Small-Dollar Public Donations (Aggregate <2%)': 'small_dollar_public',
    'Governmental Grant': 'gov_grant',
    'Public Charity Grant': 'pc_170_grant',
    'Public Charity Grant (170(b)(1)(A)(vi))': 'pc_170_grant',
    'Public Charity Grant (509(a)(2)/(3))': 'pc_509a2_or_a3_grant',
    'Private Foundation Grant': 'private_foundation_grant',
    'Program / Service Fee': 'program_fee',
    'General Public Admissions (<$5k/1%)': 'small_dollar_program_fee',
    'Gov Fee-for-Service Contract': 'gov_service_contract',
    'Non-UBTI Receipts (513)': 'non_ubti_receipts',
    'Unusual Grant': 'unusual_grant',
  };
  return map[s] || 'donation';
}

function parseUgCriteria(str) {
  const s = String(str ?? '').trim();
  if (!s) return null;
  const out = {
    disinterestedParty: true,
    attractedByPublicNature: true,
    unusualAndUnexpected: true,
    adverseImpactIfIncluded: true,
  };
  for (const part of s.split(';')) {
    const [k, v] = part.split('=').map((x) => String(x || '').trim());
    if (k && Object.prototype.hasOwnProperty.call(out, k)) {
      out[k] = parseBool(v);
    }
  }
  return out;
}

/**
 * Parses CSV exported from the `Public Support Calculator` tab of the Google Sheet
 * (or exported from this app's Export CSV button).
 */
export function parseSheetCsvIntoRows(csvText) {
  const matrix = parseCsvRows(csvText);
  let headerIdx = matrix.findIndex(
    (r) => r[0] && r[0].toLowerCase().includes('payer / contributor')
  );
  if (headerIdx === -1) headerIdx = 0;

  const header = matrix[headerIdx] || [];
  const colIdx = (substr, fallback) => {
    const i = header.findIndex((h) => String(h || '').toLowerCase().includes(substr));
    return i >= 0 ? i : fallback;
  };

  const cName = colIdx('payer / contributor', 0);
  const cType = colIdx('revenue type', 1);
  const cInsider = colIdx('insider', 2);
  const cY1 = colIdx('year 1', 3);
  const cY2 = colIdx('year 2', 4);
  const cY3 = colIdx('year 3', 5);
  const cY4 = colIdx('year 4', 6);
  const cY5 = colIdx('year 5', 7);
  const cLife = colIdx('lifetime', 9);
  const cGroup = colIdx('attribution group', 18);
  const cPriorSC = colIdx('prior-year substantial', 19);
  const cEarmarked = colIdx('earmarked', -1);
  const cTerminated = colIdx('10-yr relief', -1);
  const cSpouse = colIdx('spouse pair', -1);
  const cUgCriteria = colIdx('unusual grant 4-factor', -1);

  const imported = [];
  for (let i = headerIdx + 1; i < matrix.length; i++) {
    const r = matrix[i];
    const name = String(r[cName] ?? '').trim();
    if (!name) continue;
    const type = mapSheetRevenueType(r[cType]);
    const isGrossReceipt = REVENUE_TYPES[type]?.kind === 'gross_receipt';
    const years = [
      parseMoney(r[cY1]),
      parseMoney(r[cY2]),
      parseMoney(r[cY3]),
      parseMoney(r[cY4]),
      parseMoney(r[cY5]),
    ];
    const fiveYr = years.reduce((a, b) => a + b, 0);
    const parsedLife = parseMoney(r[cLife]);
    const lifetimeGiving = isGrossReceipt ? parsedLife : Math.max(parsedLife, fiveYr);

    const row = {
      id: `imp_${Date.now()}_${i}`,
      name,
      type,
      isInsider: parseBool(r[cInsider]),
      years,
      lifetimeGiving,
      attributionGroup: cGroup >= 0 ? String(r[cGroup] ?? '').trim() : '',
      priorSubstantialContributor: cPriorSC >= 0 ? parseBool(r[cPriorSC]) : false,
      isEarmarked: cEarmarked >= 0 ? parseBool(r[cEarmarked]) : false,
      terminated507d2C: cTerminated >= 0 ? parseBool(r[cTerminated]) : false,
      isSpouse: cSpouse >= 0 ? parseBool(r[cSpouse]) : false,
    };
    const ugCriteria = cUgCriteria >= 0 ? parseUgCriteria(r[cUgCriteria]) : null;
    if (ugCriteria) {
      row.unusualGrantCriteria = ugCriteria;
    }
    imported.push(row);
  }

  return imported;
}
