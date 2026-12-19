import { evaluateCompliance, createDefaultState, normalizeState } from '../engine/calculator.js';
import { REVENUE_TYPES } from '../engine/constants.js';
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
  mergeExtractedAdjustments,
  readUploadedFileForAi,
} from '../io/aiImporter.js';
import { fmtMoney } from './format.js';
import { renderDashboard } from './dashboard.js';
import { renderIntake } from './intake.js';
import { renderLedger } from './ledger.js';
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
  taxYearManual: false,
  userNotes: '',
  pastedText: '',
  filePayload: null,
  loading: false,
  abortController: null,
  error: '',
  preview: null,
  applyAdjustments: true,
  overwriteAdjustmentsWithZeros: false,
};
// Keep UI-only state separate so it never pollutes localStorage or exported JSON
const dqCheckerState = {
  role: 'none',
  familyRel: 'none',
  ownershipPct: 0,
  lifetimeAmt: 0,
  totalInceptionContrib: 100000,
};
const uiState = {
  ledgerSearch: '',
  grantGuideOpen: false,
};

let activeTab = 'dashboard';
let toastTimer = null;
let isPointerDownInMain = false;
let pendingDeferredRender = false;

const mainEl = document.getElementById('main-content');
const orgPillEl = document.getElementById('header-org-pill');
const statusPillEl = document.getElementById('header-status-pill');
const printReportEl = document.getElementById('print-report');
const toastEl = document.getElementById('toast');
const presetSelectEl = document.getElementById('select-preset-scenario');

// Populate footer sample scenario dropdown
if (presetSelectEl) {
  for (const p of PRESETS) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.name} (${p.badge})`;
    presetSelectEl.appendChild(opt);
  }
  presetSelectEl.addEventListener('change', (e) => {
    const id = e.target.value;
    if (!id) return;
    const preset = PRESETS.find((p) => p.id === id);
    e.target.value = '';
    if (!preset) return;
    const hasRows = state.rows.length > 0;
    if (
      hasRows &&
      !window.confirm(`Load sample scenario "${preset.name}"? This will replace your current workspace.`)
    ) {
      return;
    }
    state = normalizeState(preset.build());
    if (!aiSession.taxYearManual) aiSession.taxYear = Number(state.org.taxYear) || 2026;
    uiState.ledgerSearch = '';
    activeTab = 'dashboard';
    render(false);
    showToast(`Loaded scenario: ${preset.name}`);
  });
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 2800);
}

function syncHeaderPills(audit) {
  orgPillEl.textContent = state.org.name || 'Unnamed Nonprofit';
  statusPillEl.textContent = audit.master.badge;
  statusPillEl.className = `status-pill ${audit.master.tone}`;
}

function render(preserveFocus = false) {
  pendingDeferredRender = false;
  const focusInfo = preserveFocus ? captureFocusInfo() : null;
  const existingGuide = document.getElementById('grant-guide-details');
  if (existingGuide) {
    uiState.grantGuideOpen = existingGuide.open;
  }

  const audit = evaluateCompliance(state);
  syncHeaderPills(audit);

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const isActive = btn.dataset.tab === activeTab;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    btn.setAttribute('tabindex', isActive ? '0' : '-1');
  });
  mainEl.setAttribute('aria-labelledby', `tab-${activeTab}`);

  if (activeTab === 'dashboard') {
    mainEl.innerHTML = renderDashboard(state, audit);
  } else if (activeTab === 'intake') {
    mainEl.innerHTML = renderIntake(state, audit);
  } else if (activeTab === 'ledger') {
    mainEl.innerHTML = renderLedger(state, audit, uiState);
  } else if (activeTab === 'ai-import') {
    mainEl.innerHTML = renderAiImport(state, aiSession);
  } else if (activeTab === 'adjustments') {
    mainEl.innerHTML = renderAdjustments(state, audit);
  } else if (activeTab === 'schedules') {
    mainEl.innerHTML = renderSchedules(state, audit);
  } else if (activeTab === 'guide') {
    mainEl.innerHTML = renderGuide(state, audit, dqCheckerState);
  }

  printReportEl.innerHTML = renderPrintableReport(audit, state);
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

// Navigation tabs (click + arrow key support)
const tabbarEl = document.querySelector('.tabbar');
tabbarEl.addEventListener('click', (e) => {
  const btn = e.target.closest('.tab-btn');
  if (!btn) return;
  activeTab = btn.dataset.tab;
  render(false);
});

tabbarEl.addEventListener('keydown', (e) => {
  const tabs = Array.from(tabbarEl.querySelectorAll('.tab-btn'));
  const currentIdx = tabs.indexOf(document.activeElement);
  if (currentIdx === -1) return;
  let nextIdx = -1;
  if (e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % tabs.length;
  else if (e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + tabs.length) % tabs.length;
  else if (e.key === 'Home') nextIdx = 0;
  else if (e.key === 'End') nextIdx = tabs.length - 1;
  if (nextIdx >= 0) {
    e.preventDefault();
    activeTab = tabs[nextIdx].dataset.tab;
    render(false);
    tabs[nextIdx].focus();
  }
});

// Topbar buttons
document.getElementById('btn-export-json').addEventListener('click', () => {
  const safeName = (state.org.name || '501c3').replace(/[^a-z0-9-_]+/gi, '_').toLowerCase();
  const cleanState = normalizeState(state);
  downloadTextFile(`${safeName}_schedule_a.json`, JSON.stringify(cleanState, null, 2), 'application/json');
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
    if (!parsed || typeof parsed !== 'object' || !parsed.org || !Array.isArray(parsed.rows)) {
      throw new Error('Invalid workspace JSON structure');
    }
    state = normalizeState(parsed);
    if (!aiSession.taxYearManual) aiSession.taxYear = Number(state.org.taxYear) || 2026;
    uiState.ledgerSearch = '';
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
    if (
      state.rows.length > 0 &&
      !window.confirm(
        `Replace your existing ${state.rows.length} ledger row(s) with ${rows.length} imported CSV row(s)?`
      )
    ) {
      return;
    }
    state.rows = rows;
    uiState.ledgerSearch = '';
    activeTab = 'ledger';
    render(false);
    showToast(`Imported ${rows.length} rows from CSV`);
  } catch (err) {
    showToast(`CSV import failed: ${err.message}`);
  } finally {
    e.target.value = '';
  }
});

document.getElementById('btn-print-report').addEventListener('click', () => {
  const audit = evaluateCompliance(state);
  printReportEl.innerHTML = renderPrintableReport(audit, state);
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
  aiSession.taxYearManual = false;
  uiState.ledgerSearch = '';
  activeTab = 'intake';
  render(false);
  showToast('Started a new blank workspace');
});

// Track pointer-down inside mainEl so a blur->change event never wipes the DOM before a button click completes
mainEl.addEventListener('pointerdown', () => {
  isPointerDownInMain = true;
});

window.addEventListener('pointerup', () => {
  if (!isPointerDownInMain) return;
  isPointerDownInMain = false;
  if (pendingDeferredRender) {
    setTimeout(() => {
      if (pendingDeferredRender) render(false);
    }, 0);
  }
});

window.addEventListener('pointercancel', () => {
  isPointerDownInMain = false;
});

// Drag & Drop support for AI Worksheet Importer
async function handleAiFileSelection(file) {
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
}

mainEl.addEventListener('dragover', (e) => {
  const dz = e.target.closest('#ai-dropzone');
  if (!dz) return;
  e.preventDefault();
  dz.classList.add('drag-over');
});

mainEl.addEventListener('dragleave', (e) => {
  const dz = e.target.closest('#ai-dropzone');
  if (!dz) return;
  if (!dz.contains(e.relatedTarget)) {
    dz.classList.remove('drag-over');
  }
});

mainEl.addEventListener('drop', async (e) => {
  const dz = e.target.closest('#ai-dropzone');
  if (!dz) return;
  e.preventDefault();
  dz.classList.remove('drag-over');
  const file = e.dataTransfer?.files?.[0];
  if (file) await handleAiFileSelection(file);
});

// Preserve Grant Guide <details> toggle state
mainEl.addEventListener(
  'toggle',
  (e) => {
    if (e.target && e.target.id === 'grant-guide-details') {
      uiState.grantGuideOpen = Boolean(e.target.open);
    }
  },
  true
);

// Delegated click actions inside main container
function previewRowToLedgerRow(r) {
  const kind = REVENUE_TYPES[r.type]?.kind;
  return {
    id: r.id,
    name: r.name,
    type: r.type,
    isInsider: Boolean(r.isInsider),
    priorSubstantialContributor: Boolean(r.priorSubstantialContributor),
    terminated507d2C: false,
    isEarmarked: Boolean(r.isEarmarked),
    isSpouse: Boolean(r.isSpouse),
    attributionGroup: r.attributionGroup || '',
    years: [...r.years],
    lifetimeGiving: kind === 'gross_receipt' ? 0 : Number(r.lifetimeGiving) || 0,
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
    } else if (aiAction === 'cancel-analyze') {
      if (aiSession.abortController) {
        aiSession.abortController.abort();
      }
    } else if (aiAction === 'analyze') {
      aiSession.loading = true;
      aiSession.error = '';
      aiSession.abortController = new AbortController();
      render(false);
      try {
        aiSession.preview = await analyzeWorksheetWithGemini({
          apiKey: aiSession.apiKey,
          model: aiSession.model,
          taxYear: aiSession.taxYear,
          userNotes: aiSession.userNotes,
          pastedText: aiSession.pastedText,
          filePayload: aiSession.filePayload,
          signal: aiSession.abortController.signal,
        });
        showToast(`Extracted ${aiSession.preview.rows.length} rows for review`);
      } catch (err) {
        aiSession.error = err.message || 'Failed to analyze worksheet.';
      } finally {
        aiSession.loading = false;
        aiSession.abortController = null;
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
      if (aiSession.applyAdjustments) {
        state.adjustments = mergeExtractedAdjustments(
          state.adjustments,
          aiSession.preview.adjustments,
          aiSession.overwriteAdjustmentsWithZeros
        );
      }
      aiSession.preview = null;
      uiState.ledgerSearch = '';
      activeTab = 'ledger';
      render(false);
      showToast(`Applied ${selected.length} rows and extracted totals`);
    } else if (aiAction === 'apply-append' && aiSession.preview) {
      const selected = aiSession.preview.rows.filter((r) => r.selected).map(previewRowToLedgerRow);
      state.rows = [...state.rows, ...selected];
      if (aiSession.applyAdjustments) {
        state.adjustments = mergeExtractedAdjustments(
          state.adjustments,
          aiSession.preview.adjustments,
          false
        );
      }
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
      isSpouse: false,
      attributionGroup: '',
      years: [0, 0, 0, 0, 0],
      lifetimeGiving: 0,
    });
    uiState.ledgerSearch = '';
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

// Mutate in-memory state from a form element; returns { needsFullRender, preserveFocus }
function applyFieldMutation(t) {
  // Ledger search filter
  if (t.dataset.uiField === 'ledgerSearch') {
    uiState.ledgerSearch = t.value;
    return { needsFullRender: true, preserveFocus: true };
  }

  // AI Importer controls
  if (t.dataset.aiField) {
    aiSession[t.dataset.aiField] = t.value;
    if (t.dataset.aiField === 'apiKey') {
      persistAiKey(aiSession.apiKey, aiSession.rememberKey);
    }
    return { needsFullRender: t.tagName === 'SELECT', preserveFocus: true };
  }
  if (t.dataset.aiBool) {
    aiSession[t.dataset.aiBool] = Boolean(t.checked);
    if (t.dataset.aiBool === 'rememberKey') {
      persistAiKey(aiSession.apiKey, aiSession.rememberKey);
    }
    return { needsFullRender: true, preserveFocus: false };
  }
  if (t.dataset.aiNum) {
    aiSession[t.dataset.aiNum] = Number(t.value) || 2026;
    if (t.dataset.aiNum === 'taxYear') aiSession.taxYearManual = true;
    return { needsFullRender: true, preserveFocus: true };
  }
  if (t.dataset.aiToggleRow !== undefined && aiSession.preview) {
    const rIdx = Number(t.dataset.aiToggleRow);
    if (aiSession.preview.rows[rIdx]) {
      aiSession.preview.rows[rIdx].selected = Boolean(t.checked);
    }
    return { needsFullRender: true, preserveFocus: false };
  }
  if (t.dataset.aiRowField && t.dataset.aiRowIdx !== undefined && aiSession.preview) {
    const rIdx = Number(t.dataset.aiRowIdx);
    const pRow = aiSession.preview.rows[rIdx];
    if (pRow) {
      pRow[t.dataset.aiRowField] = t.value;
      if (t.dataset.aiRowField === 'type') {
        const kind = REVENUE_TYPES[pRow.type]?.kind;
        if (kind === 'gross_receipt') pRow.lifetimeGiving = 0;
        else pRow.lifetimeGiving = Math.max(Number(pRow.lifetimeGiving) || 0, pRow.fiveYearTotal || 0);
      }
    }
    return { needsFullRender: t.tagName === 'SELECT', preserveFocus: true };
  }

  // Organization fields
  if (t.dataset.orgField) {
    const k = t.dataset.orgField;
    state.org[k] = k === 'taxYear' ? Number(t.value) || 2026 : t.value;
    if (k === 'taxYear' && !aiSession.taxYearManual) {
      aiSession.taxYear = state.org.taxYear;
    }
    return { needsFullRender: true, preserveFocus: true };
  }
  if (t.dataset.orgBool) {
    state.org[t.dataset.orgBool] = Boolean(t.checked);
    return { needsFullRender: true, preserveFocus: false };
  }
  if (t.dataset.orgPct) {
    state.org[t.dataset.orgPct] = Math.max(0, (Number(t.value) || 0) / 100);
    return { needsFullRender: true, preserveFocus: true };
  }
  if (t.dataset.orgNum) {
    state.org[t.dataset.orgNum] = Math.max(0, Number(t.value) || 0);
    return { needsFullRender: true, preserveFocus: true };
  }

  // Ledger rows
  if (t.dataset.idx !== undefined) {
    const idx = Number(t.dataset.idx);
    const row = state.rows[idx];
    if (!row) return null;

    if (t.dataset.rowField) {
      row[t.dataset.rowField] = t.value;
      if (t.dataset.rowField === 'type') {
        const kind = REVENUE_TYPES[t.value]?.kind;
        if (t.value === 'unusual_grant' && !row.unusualGrantCriteria) {
          row.unusualGrantCriteria = {
            disinterestedParty: !row.isInsider,
            attractedByPublicNature: true,
            unusualAndUnexpected: true,
            adverseImpactIfIncluded: true,
          };
        }
        if (kind === 'gross_receipt') {
          row.lifetimeGiving = 0;
        } else {
          const sum5 = (row.years || []).reduce((a, b) => a + (Number(b) || 0), 0);
          if ((Number(row.lifetimeGiving) || 0) < sum5) row.lifetimeGiving = sum5;
        }
      }
      return { needsFullRender: true, preserveFocus: t.tagName === 'INPUT' };
    }
    if (t.dataset.rowBool) {
      row[t.dataset.rowBool] = Boolean(t.checked);
      return { needsFullRender: true, preserveFocus: false };
    }
    if (t.dataset.rowUg) {
      row.unusualGrantCriteria = row.unusualGrantCriteria || {
        disinterestedParty: !row.isInsider,
        attractedByPublicNature: true,
        unusualAndUnexpected: true,
        adverseImpactIfIncluded: true,
      };
      row.unusualGrantCriteria[t.dataset.rowUg] = Boolean(t.checked);
      return { needsFullRender: true, preserveFocus: false };
    }
    if (t.dataset.rowYear !== undefined) {
      const yi = Number(t.dataset.rowYear);
      row.years = row.years || [0, 0, 0, 0, 0];
      row.years[yi] = Math.max(0, Number(t.value) || 0);
      const sum5 = row.years.reduce((a, b) => a + (Number(b) || 0), 0);
      const isGrossReceipt = REVENUE_TYPES[row.type]?.kind === 'gross_receipt';
      if (!isGrossReceipt && (Number(row.lifetimeGiving) || 0) < sum5) {
        row.lifetimeGiving = sum5;
        const lifeInput = document.getElementById(`row-life-${idx}`);
        if (lifeInput) lifeInput.value = String(sum5);
      }
      // Live update the row's 5-yr total badge immediately even while typing
      const totalBox = document.getElementById(`row-total-${idx}`);
      if (totalBox) totalBox.textContent = fmtMoney(sum5);
      return { needsFullRender: true, preserveFocus: true };
    }
    if (t.dataset.rowNum) {
      row[t.dataset.rowNum] = Math.max(0, Number(t.value) || 0);
      return { needsFullRender: true, preserveFocus: true };
    }
  }

  // Adjustments matrix
  if (t.dataset.adjKey !== undefined && t.dataset.adjYear !== undefined) {
    const key = t.dataset.adjKey;
    const yi = Number(t.dataset.adjYear);
    state.adjustments[key] = state.adjustments[key] || [0, 0, 0, 0, 0];
    state.adjustments[key][yi] = Math.max(0, Number(t.value) || 0);
    return { needsFullRender: true, preserveFocus: true };
  }

  // 10% Facts & Circumstances checklist
  if (t.dataset.fcKey) {
    state.factsAndCircumstances[t.dataset.fcKey] = Boolean(t.checked);
    return { needsFullRender: true, preserveFocus: false };
  }

  // IRC 4946 interactive screener (stored outside state so JSON stays clean)
  if (t.dataset.dqField) {
    dqCheckerState[t.dataset.dqField] = t.value;
    return { needsFullRender: true, preserveFocus: false };
  }
  if (t.dataset.dqNum) {
    dqCheckerState[t.dataset.dqNum] = Math.max(0, Number(t.value) || 0);
    return { needsFullRender: true, preserveFocus: true };
  }

  return null;
}

// Keep in-memory state & header pills synced live on every keystroke without tearing down the DOM
mainEl.addEventListener('input', (e) => {
  const t = e.target;
  if (t.type === 'checkbox' || t.tagName === 'SELECT' || t.type === 'file') return;
  const result = applyFieldMutation(t);
  if (!result) return;
  if (t.dataset.uiField === 'ledgerSearch') {
    render(true);
    return;
  }
  const audit = evaluateCompliance(state);
  syncHeaderPills(audit);
  saveState(state);
});

// Full re-render on commit (change), deferred if user is mid-click on a button inside mainEl
mainEl.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.id === 'ai-file-input') {
    const file = t.files?.[0];
    if (file) await handleAiFileSelection(file);
    return;
  }

  const result = applyFieldMutation(t);
  if (!result || !result.needsFullRender) return;

  const isTextLike =
    t.tagName === 'TEXTAREA' ||
    (t.tagName === 'INPUT' && t.type !== 'checkbox' && t.type !== 'radio');

  if (isTextLike && isPointerDownInMain) {
    // Defer DOM rebuild until after the click completes so clicks are never swallowed
    pendingDeferredRender = true;
    const audit = evaluateCompliance(state);
    syncHeaderPills(audit);
    saveState(state);
    return;
  }

  render(result.preserveFocus);
});

// Initial render
render(false);
