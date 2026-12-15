import { evaluateCompliance, createDefaultState } from '../engine/calculator.js';
import { PRESETS } from '../engine/presets.js';
import {
  loadSavedState,
  saveState,
  downloadTextFile,
  exportLedgerCsv,
  parseSheetCsvIntoRows,
} from '../io/storage.js';
import { renderPrintableReport } from '../io/report.js';
import {
  analyzeWorksheetWithGemini,
  readUploadedFileForAi,
} from '../io/aiImporter.js';
import { renderDashboard } from './dashboard.js';
import { renderIntake } from './intake.js';
import { renderLedger } from './ledger.js?v=20261214c';
import { renderAiImport } from './aiImport.js';
import { renderAdjustments } from './adjustments.js';
import { renderSchedules } from './schedules.js';
import { renderGuide } from './guide.js';

const AI_KEY_SESSION = 'irs990_gemini_key_session';
const AI_KEY_LOCAL = 'irs990_gemini_key_local';

function loadInitialAiKey() {
  try {
    const local = window.localStorage.getItem(AI_KEY_LOCAL);
    if (local) return { apiKey: local, rememberKey: true };
    const sess = window.sessionStorage.getItem(AI_KEY_SESSION);
    if (sess) return { apiKey: sess, rememberKey: false };
  } catch (_) {
    // Ignore storage read errors
  }
  return { apiKey: '', rememberKey: false };
}

function persistAiKey(apiKey, rememberKey) {
  try {
    if (!apiKey) {
      window.localStorage.removeItem(AI_KEY_LOCAL);
      window.sessionStorage.removeItem(AI_KEY_SESSION);
      return;
    }
    if (rememberKey) {
      window.localStorage.setItem(AI_KEY_LOCAL, apiKey);
      window.sessionStorage.removeItem(AI_KEY_SESSION);
    } else {
      window.sessionStorage.setItem(AI_KEY_SESSION, apiKey);
      window.localStorage.removeItem(AI_KEY_LOCAL);
    }
  } catch (_) {
    // Ignore storage errors
  }
}

let state = loadSavedState();
const initialKeyCfg = loadInitialAiKey();
const aiSession = {
  apiKey: initialKeyCfg.apiKey,
  rememberKey: initialKeyCfg.rememberKey,
  showKey: false,
  model: 'gemini-4-hydrogen',
  taxYear: Number(state.org.taxYear) || 2026,
  userNotes: '',
  pastedText: '',
  filePayload: null,
  loading: false,
  error: '',
  preview: null,
};
let activeTab = 'dashboard';
let toastTimer = null;

const mainEl = document.getElementById('main-content');
const orgPillEl = document.getElementById('header-org-pill');
const statusPillEl = document.getElementById('header-status-pill');
const printReportEl = document.getElementById('print-report');
const toastEl = document.getElementById('toast');

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 2800);
}

function render(preserveFocus = false) {
  const focusInfo = preserveFocus ? captureFocusInfo() : null;
  const audit = evaluateCompliance(state);

  orgPillEl.textContent = state.org.name || 'Unnamed Nonprofit';
  statusPillEl.textContent = audit.master.badge;
  statusPillEl.className = `status-pill ${audit.master.tone}`;

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const isActive = btn.dataset.tab === activeTab;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });

  if (activeTab === 'dashboard') {
    mainEl.innerHTML = renderDashboard(state, audit);
  } else if (activeTab === 'intake') {
    mainEl.innerHTML = renderIntake(state, audit);
  } else if (activeTab === 'ledger') {
    mainEl.innerHTML = renderLedger(state, audit);
  } else if (activeTab === 'ai-import') {
    mainEl.innerHTML = renderAiImport(state, aiSession);
  } else if (activeTab === 'adjustments') {
    mainEl.innerHTML = renderAdjustments(state, audit);
  } else if (activeTab === 'schedules') {
    mainEl.innerHTML = renderSchedules(state, audit);
  } else if (activeTab === 'guide') {
    mainEl.innerHTML = renderGuide(state, audit);
  }

  printReportEl.innerHTML = renderPrintableReport(audit);
  saveState(state);

  if (focusInfo) restoreFocusInfo(focusInfo);
}

function captureFocusInfo() {
  const el = document.activeElement;
  if (!el || !mainEl.contains(el)) return null;
  return {
    id: el.id || null,
    tag: el.tagName,
    attrs: Array.from(el.attributes)
      .filter((a) => a.name.startsWith('data-'))
      .map((a) => [a.name, a.value]),
    selStart: typeof el.selectionStart === 'number' ? el.selectionStart : null,
    selEnd: typeof el.selectionEnd === 'number' ? el.selectionEnd : null,
  };
}

function restoreFocusInfo(info) {
  let target = info.id ? document.getElementById(info.id) : null;
  if (!target && info.attrs.length > 0) {
    const selector = info.attrs.map(([k, v]) => `[${k}="${CSS.escape(v)}"]`).join('');
    target = mainEl.querySelector(selector);
  }
  if (target) {
    target.focus();
    if (info.selStart !== null && typeof target.setSelectionRange === 'function') {
      try {
        target.setSelectionRange(info.selStart, info.selEnd);
      } catch (_) {
        // Ignore for input types that disallow selectionRange (e.g., number)
      }
    }
  }
}

// Navigation tabs
document.querySelector('.tabbar').addEventListener('click', (e) => {
  const btn = e.target.closest('.tab-btn');
  if (!btn) return;
  activeTab = btn.dataset.tab;
  render(false);
});

// Topbar & Footer buttons
document.getElementById('btn-export-json').addEventListener('click', () => {
  const safeName = (state.org.name || '501c3').replace(/[^a-z0-9-_]+/gi, '_').toLowerCase();
  downloadTextFile(`${safeName}_schedule_a.json`, JSON.stringify(state, null, 2), 'application/json');
  showToast('Workspace JSON downloaded');
});

document.getElementById('btn-import-json').addEventListener('click', () => {
  document.getElementById('file-input-json').click();
});

document.getElementById('file-input-json').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed || !parsed.org || !Array.isArray(parsed.rows)) {
      throw new Error('Invalid workspace JSON structure');
    }
    state = parsed;
    render(false);
    showToast('Workspace JSON loaded');
  } catch (err) {
    showToast(`Failed to load JSON: ${err.message}`);
  } finally {
    e.target.value = '';
  }
});

document.getElementById('btn-export-csv').addEventListener('click', () => {
  const audit = evaluateCompliance(state);
  const csv = exportLedgerCsv(audit);
  downloadTextFile('501c3_donor_payor_ledger.csv', csv, 'text/csv;charset=utf-8');
  showToast('Ledger CSV exported');
});

document.getElementById('btn-import-sheet-csv').addEventListener('click', () => {
  document.getElementById('file-input-csv').click();
});

document.getElementById('file-input-csv').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const rows = parseSheetCsvIntoRows(await file.text());
    if (rows.length === 0) {
      throw new Error('No contributor/payor rows detected in CSV');
    }
    state.rows = rows;
    activeTab = 'ledger';
    render(false);
    showToast(`Imported ${rows.length} rows from Google Sheet CSV`);
  } catch (err) {
    showToast(`CSV import failed: ${err.message}`);
  } finally {
    e.target.value = '';
  }
});

document.getElementById('btn-print-report').addEventListener('click', () => {
  const audit = evaluateCompliance(state);
  printReportEl.innerHTML = renderPrintableReport(audit);
  window.print();
});

document.getElementById('btn-new-workspace').addEventListener('click', () => {
  const hasData = state.rows.length > 0 || (state.org.name && state.org.name.trim() !== '');
  if (
    hasData &&
    !window.confirm(
      'Start a new blank workspace? Unsaved changes will be cleared (click Save JSON first if you want to keep your current work).'
    )
  ) {
    return;
  }
  const fresh = createDefaultState();
  fresh.org.name = '';
  state = fresh;
  aiSession.preview = null;
  aiSession.error = '';
  aiSession.filePayload = null;
  aiSession.pastedText = '';
  aiSession.taxYear = fresh.org.taxYear;
  activeTab = 'intake';
  render(false);
  showToast('Started a new blank workspace');
});

document.getElementById('btn-reset-baseline').addEventListener('click', () => {
  state = PRESETS[0].build();
  activeTab = 'dashboard';
  render(false);
  showToast('Loaded sample data (A & b)');
});

// Delegated click actions inside main container
function previewRowToLedgerRow(r) {
  return {
    id: r.id,
    name: r.name,
    type: r.type,
    isInsider: Boolean(r.isInsider),
    priorSubstantialContributor: Boolean(r.priorSubstantialContributor),
    terminated507d2C: false,
    isEarmarked: Boolean(r.isEarmarked),
    attributionGroup: r.attributionGroup || '',
    years: [...r.years],
    lifetimeGiving: Number(r.lifetimeGiving) || 0,
  };
}

mainEl.addEventListener('click', async (e) => {
  const aiBtn = e.target.closest('[data-ai-action]');
  if (aiBtn) {
    const aiAction = aiBtn.dataset.aiAction;
    if (aiAction === 'toggle-show-key') {
      aiSession.showKey = !aiSession.showKey;
      render(false);
    } else if (aiAction === 'clear-key') {
      aiSession.apiKey = '';
      persistAiKey('', false);
      render(false);
      showToast('API key cleared from browser');
    } else if (aiAction === 'clear-file') {
      aiSession.filePayload = null;
      aiSession.error = '';
      render(false);
    } else if (aiAction === 'discard-preview') {
      aiSession.preview = null;
      render(false);
    } else if (aiAction === 'analyze') {
      aiSession.loading = true;
      aiSession.error = '';
      render(false);
      try {
        aiSession.preview = await analyzeWorksheetWithGemini({
          apiKey: aiSession.apiKey,
          model: aiSession.model,
          taxYear: aiSession.taxYear,
          userNotes: aiSession.userNotes,
          pastedText: aiSession.pastedText,
          filePayload: aiSession.filePayload,
        });
        showToast(`Extracted ${aiSession.preview.rows.length} rows for review`);
      } catch (err) {
        aiSession.error = err.message || 'Failed to analyze worksheet.';
      } finally {
        aiSession.loading = false;
        render(false);
      }
    } else if (aiAction === 'apply-replace' && aiSession.preview) {
      const selected = aiSession.preview.rows.filter((r) => r.selected).map(previewRowToLedgerRow);
      state.rows = selected;
      if (aiSession.preview.orgName) state.org.name = aiSession.preview.orgName;
      if (aiSession.preview.taxYear) state.org.taxYear = aiSession.preview.taxYear;
      if (aiSession.preview.priorHistoricalContributions > 0) {
        state.org.priorHistoricalContributions = aiSession.preview.priorHistoricalContributions;
      }
      state.adjustments = { ...state.adjustments, ...aiSession.preview.adjustments };
      aiSession.preview = null;
      activeTab = 'ledger';
      render(false);
      showToast(`Applied ${selected.length} rows and extracted totals`);
    } else if (aiAction === 'apply-append' && aiSession.preview) {
      const selected = aiSession.preview.rows.filter((r) => r.selected).map(previewRowToLedgerRow);
      state.rows = [...state.rows, ...selected];
      aiSession.preview = null;
      activeTab = 'ledger';
      render(false);
      showToast(`Appended ${selected.length} rows to ledger`);
    }
    return;
  }

  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;

  if (action === 'add-row') {
    const newIdx = state.rows.length;
    state.rows.push({
      id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: '',
      type: 'donation',
      isInsider: false,
      priorSubstantialContributor: false,
      terminated507d2C: false,
      isEarmarked: false,
      attributionGroup: '',
      years: [0, 0, 0, 0, 0],
      lifetimeGiving: 0,
    });
    render(false);
    const nameInput = document.getElementById(`row-name-${newIdx}`);
    if (nameInput) {
      nameInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      nameInput.focus();
    }
  } else if (action === 'delete-row') {
    const idx = Number(btn.dataset.idx);
    if (Number.isInteger(idx) && idx >= 0 && idx < state.rows.length) {
      state.rows.splice(idx, 1);
      render(false);
    }
  }
});

// Delegated change/input handlers
async function handleFormUpdate(e) {
  const t = e.target;

  // AI Importer controls
  if (t.id === 'ai-file-input') {
    const file = t.files?.[0];
    if (!file) return;
    aiSession.error = '';
    try {
      aiSession.filePayload = await readUploadedFileForAi(file);
      showToast(`Loaded file: ${file.name}`);
    } catch (err) {
      aiSession.filePayload = null;
      aiSession.error = err.message;
    }
    render(false);
    return;
  }
  if (t.dataset.aiField) {
    aiSession[t.dataset.aiField] = t.value;
    if (t.dataset.aiField === 'apiKey') {
      persistAiKey(aiSession.apiKey, aiSession.rememberKey);
    }
    render(true);
    return;
  }
  if (t.dataset.aiBool) {
    aiSession[t.dataset.aiBool] = Boolean(t.checked);
    if (t.dataset.aiBool === 'rememberKey') {
      persistAiKey(aiSession.apiKey, aiSession.rememberKey);
    }
    render(false);
    return;
  }
  if (t.dataset.aiNum) {
    aiSession[t.dataset.aiNum] = Number(t.value) || 2026;
    render(true);
    return;
  }
  if (t.dataset.aiToggleRow !== undefined && aiSession.preview) {
    const rIdx = Number(t.dataset.aiToggleRow);
    if (aiSession.preview.rows[rIdx]) {
      aiSession.preview.rows[rIdx].selected = Boolean(t.checked);
    }
    render(false);
    return;
  }

  // Organization fields
  if (t.dataset.orgField) {
    const k = t.dataset.orgField;
    state.org[k] = k === 'taxYear' ? Number(t.value) || 2026 : t.value;
    render(true);
    return;
  }
  if (t.dataset.orgBool) {
    state.org[t.dataset.orgBool] = Boolean(t.checked);
    render(false);
    return;
  }
  if (t.dataset.orgPct) {
    state.org[t.dataset.orgPct] = Math.max(0, (Number(t.value) || 0) / 100);
    render(true);
    return;
  }
  if (t.dataset.orgNum) {
    state.org[t.dataset.orgNum] = Math.max(0, Number(t.value) || 0);
    render(true);
    return;
  }

  // Ledger rows
  if (t.dataset.idx !== undefined) {
    const idx = Number(t.dataset.idx);
    const row = state.rows[idx];
    if (!row) return;

    if (t.dataset.rowField) {
      row[t.dataset.rowField] = t.value;
      if (t.dataset.rowField === 'type' && t.value === 'unusual_grant' && !row.unusualGrantCriteria) {
        row.unusualGrantCriteria = {
          disinterestedParty: !row.isInsider,
          attractedByPublicNature: true,
          unusualAndUnexpected: true,
          adverseImpactIfIncluded: true,
        };
      }
      render(t.tagName === 'INPUT');
      return;
    }
    if (t.dataset.rowBool) {
      row[t.dataset.rowBool] = Boolean(t.checked);
      render(false);
      return;
    }
    if (t.dataset.rowUg) {
      row.unusualGrantCriteria = row.unusualGrantCriteria || {
        disinterestedParty: !row.isInsider,
        attractedByPublicNature: true,
        unusualAndUnexpected: true,
        adverseImpactIfIncluded: true,
      };
      row.unusualGrantCriteria[t.dataset.rowUg] = Boolean(t.checked);
      render(false);
      return;
    }
    if (t.dataset.rowYear !== undefined) {
      const yi = Number(t.dataset.rowYear);
      row.years = row.years || [0, 0, 0, 0, 0];
      row.years[yi] = Math.max(0, Number(t.value) || 0);
      const sum5 = row.years.reduce((a, b) => a + (Number(b) || 0), 0);
      if ((Number(row.lifetimeGiving) || 0) < sum5) {
        row.lifetimeGiving = sum5;
      }
      render(true);
      return;
    }
    if (t.dataset.rowNum) {
      row[t.dataset.rowNum] = Math.max(0, Number(t.value) || 0);
      render(true);
      return;
    }
  }

  // Adjustments matrix
  if (t.dataset.adjKey !== undefined && t.dataset.adjYear !== undefined) {
    const key = t.dataset.adjKey;
    const yi = Number(t.dataset.adjYear);
    state.adjustments[key] = state.adjustments[key] || [0, 0, 0, 0, 0];
    state.adjustments[key][yi] = Math.max(0, Number(t.value) || 0);
    render(true);
    return;
  }

  // 10% Facts & Circumstances checklist
  if (t.dataset.fcKey) {
    state.factsAndCircumstances[t.dataset.fcKey] = Boolean(t.checked);
    render(false);
    return;
  }

  // IRC 4946 interactive screener
  if (t.dataset.dqField) {
    state._dqChecker = state._dqChecker || {
      role: 'none',
      familyRel: 'none',
      ownershipPct: 0,
      lifetimeAmt: 0,
      totalInceptionContrib: 100000,
    };
    state._dqChecker[t.dataset.dqField] = t.value;
    render(false);
    return;
  }
  if (t.dataset.dqNum) {
    state._dqChecker = state._dqChecker || {
      role: 'none',
      familyRel: 'none',
      ownershipPct: 0,
      lifetimeAmt: 0,
      totalInceptionContrib: 100000,
    };
    state._dqChecker[t.dataset.dqNum] = Math.max(0, Number(t.value) || 0);
    render(true);
  }
}

mainEl.addEventListener('change', handleFormUpdate);

// Initial render
render(false);
