import { AI_MODELS } from '../io/aiImporter.js';
import { REVENUE_TYPES } from '../engine/constants.js';
import { escapeHtml, fmtMoney } from './format.js';

function sumArr(arr) {
  return (arr || []).reduce((a, b) => a + (Number(b) || 0), 0);
}

function getReferrerHint() {
  try {
    if (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin !== 'null') {
      return `${window.location.origin}/*`;
    }
  } catch (_) {
    // Ignore
  }
  return 'https://your-site.github.io/*';
}

export function renderAiImport(state, aiSession) {
  const {
    apiKey,
    rememberKey,
    showKey,
    model,
    taxYear,
    userNotes,
    pastedText,
    filePayload,
    loading,
    error,
    preview,
    applyAdjustments = true,
    overwriteAdjustmentsWithZeros = false,
  } = aiSession;

  const selectedCount = preview ? preview.rows.filter((r) => r.selected).length : 0;
  const referrerHint = getReferrerHint();
  const revTypeList = Object.values(REVENUE_TYPES);
  const previewYears = preview
    ? [0, 1, 2, 3, 4].map((i) => preview.taxYear - 4 + i)
    : [];
  const hasNonZeroExtractedAdj = preview
    ? Object.values(preview.adjustments || {}).some((arr) => sumArr(arr) > 0)
    : false;

  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">AI Worksheet Importer (Bring Your Own Google AI Studio Key)</h2>
          <p class="card-subtitle">Upload any CSV, Excel (.xlsx), PDF, Word (.docx), screenshot, or pasted table — Gemini structures the data for your review before entering the deterministic IRS calculator</p>
        </div>
        <span class="badge badge-info">store: false • Direct Browser → Gemini</span>
      </div>

      <div class="alert-item info" style="margin-bottom:16px;">
        <div class="alert-title">API Key Safety &amp; Donor Privacy</div>
        <div class="alert-detail">
          Your API key is <strong>never</strong> stored in GitHub or sent anywhere except Google’s Gemini API (<code>generativelanguage.googleapis.com</code>) with <code>store: false</code>.
          Get a key at <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a> and optionally restrict it to <code>${escapeHtml(referrerHint)}</code>.
          <em>Note:</em> Under Google AI Studio terms, free-tier API keys may allow Google to use prompts for product improvement while paid-tier keys do not—consider coding donor names if using a free-tier key.
        </div>
      </div>

      <div class="form-grid" style="margin-bottom:16px;">
        <div class="field">
          <label for="ai-api-key">Google AI Studio API Key</label>
          <div class="ai-key-row">
            <input
              type="${showKey ? 'text' : 'password'}"
              id="ai-api-key"
              data-ai-field="apiKey"
              value="${escapeHtml(apiKey)}"
              placeholder="AIza..."
              autocomplete="off"
            />
            <button type="button" class="btn btn-secondary btn-sm" data-ai-action="toggle-show-key">${showKey ? 'Hide' : 'Show'}</button>
            <button type="button" class="btn btn-secondary btn-sm" data-ai-action="clear-key">Clear</button>
          </div>
          <label class="mini-check" style="margin-top:4px;">
            <input type="checkbox" data-ai-bool="rememberKey" ${rememberKey ? 'checked' : ''} />
            Remember key in this browser (<code>localStorage</code>); unchecked keeps it only for this tab session
          </label>
        </div>

        <div class="field">
          <label for="ai-model">Gemini Model</label>
          <select id="ai-model" data-ai-field="model">
            ${AI_MODELS.map(
              (m) =>
                `<option value="${escapeHtml(m.id)}" ${model === m.id ? 'selected' : ''}>${escapeHtml(m.label)}</option>`
            ).join('')}
          </select>
          <span class="field-help">Gemini 4 Hydrogen is recommended for spreadsheets and PDFs; use Neon for complex multi-tab workbooks.</span>
        </div>

        <div class="field">
          <label for="ai-tax-year">Target Filing Tax Year (Year 5 / T)</label>
          <input type="number" id="ai-tax-year" data-ai-num="taxYear" min="1970" max="2100" value="${Number(taxYear) || Number(state.org.taxYear) || 2026}" />
          <span class="field-help">Transactions will be aggregated into the 5-year window ${(Number(taxYear) || 2026) - 4}–${Number(taxYear) || 2026}.</span>
        </div>

        <div class="field">
          <label for="ai-notes">Optional Context (Board Insiders, Families, Grantors)</label>
          <input type="text" id="ai-notes" data-ai-field="userNotes" value="${escapeHtml(userNotes)}" placeholder="e.g., Board members: Jane Doe, John Smith; Acme LLC owned by Jane" />
          <span class="field-help">Helps Gemini flag IRC § 4946 insiders and family/entity attribution groups accurately.</span>
        </div>
      </div>

      <div class="form-grid" style="margin-bottom:14px;">
        <div class="field">
          <label for="ai-file-input">Upload or Drag &amp; Drop Worksheet / Report (Max 15 MB)</label>
          <div class="ai-dropzone" id="ai-dropzone">
            <input type="file" id="ai-file-input" accept=".csv,.tsv,.txt,.xlsx,.pdf,.docx,.png,.jpg,.jpeg,.webp" />
            ${
              filePayload
                ? `<div class="ai-file-chip">
                    <span><strong>Selected:</strong> ${escapeHtml(filePayload.name)} (${Math.max(1, Math.round(filePayload.size / 1024))} KB${filePayload.extractedLocally ? ' • parsed locally' : ''})</span>
                    <button type="button" class="btn btn-danger-ghost btn-sm" data-ai-action="clear-file">✕ Remove</button>
                  </div>`
                : `<div class="field-help">Drop a file here or browse — supports QuickBooks/CRM CSVs, Excel (.xlsx), Form 990 PDFs, Word (.docx), or table screenshots.</div>`
            }
          </div>
        </div>

        <div class="field">
          <label for="ai-pasted-text">Or Paste Raw Table / Spreadsheet Rows</label>
          <textarea id="ai-pasted-text" class="ai-textarea" data-ai-field="pastedText" placeholder="Paste rows from Excel, Google Sheets, QuickBooks, or a donor ledger...">${escapeHtml(pastedText)}</textarea>
        </div>
      </div>

      ${
        error
          ? `<div class="alert-item danger" style="margin-bottom:14px;">
              <div class="alert-title">AI Import Error</div>
              <div class="alert-detail">${escapeHtml(error)}</div>
            </div>`
          : ''
      }

      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary" data-ai-action="analyze" ${loading ? 'disabled' : ''}>
          ${loading ? 'Analyzing Worksheet with Gemini…' : 'Analyze Worksheet with Gemini'}
        </button>
        ${
          loading
            ? `<button type="button" class="btn btn-secondary btn-sm" data-ai-action="cancel-analyze">Cancel</button>
               <span class="field-help">Parsing columns, classifying revenue types, and building preview…</span>`
            : ''
        }
      </div>
    </section>

    ${
      preview
        ? `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Review Extracted Data Before Applying</h2>
            <p class="card-subtitle">
              ${preview.orgName ? `Detected Org: <strong>${escapeHtml(preview.orgName)}</strong> &nbsp;|&nbsp; ` : ''}
              Window: <strong>${preview.taxYear - 4}–${preview.taxYear}</strong> &nbsp;|&nbsp;
              Selected Rows: <strong>${selectedCount} of ${preview.rows.length}</strong>
            </p>
          </div>
          <div class="btn-group">
            <button type="button" class="btn btn-primary btn-sm" data-ai-action="apply-replace">Replace Ledger &amp; Apply Extracted Data</button>
            <button type="button" class="btn btn-secondary btn-sm" data-ai-action="apply-append">Append Selected Rows</button>
            <button type="button" class="btn btn-danger-ghost btn-sm" data-ai-action="discard-preview">Discard</button>
          </div>
        </div>

        ${
          preview.warnings.length > 0
            ? `<div class="alert-item warning" style="margin-bottom:14px;">
                <div class="alert-title">Assumptions &amp; Items to Verify (${preview.warnings.length})</div>
                <ul style="margin:6px 0 0;padding-left:18px;font-size:12.5px;">
                  ${preview.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}
                </ul>
              </div>`
            : ''
        }

        <div class="table-wrap" style="margin-bottom:14px;">
          <table class="ledger-table">
            <thead>
              <tr>
                <th>Include</th>
                <th>Source / Contributor</th>
                <th>Revenue Type (Editable)</th>
                <th>Group (Editable)</th>
                <th>Insider</th>
                ${previewYears.map((yr) => `<th class="th-num">${yr}</th>`).join('')}
                <th class="th-num">5-Yr Total</th>
                <th class="th-num">Lifetime</th>
                <th>Confidence &amp; Rationale</th>
              </tr>
            </thead>
            <tbody>
              ${
                preview.rows.length === 0
                  ? `<tr><td colspan="13" style="text-align:center;color:#526071;">No donor or payor rows were extracted.</td></tr>`
                  : preview.rows
                      .map((r, idx) => {
                        const isGrossReceipt = REVENUE_TYPES[r.type]?.kind === 'gross_receipt';
                        const confClass =
                          r.confidence === 'high'
                            ? 'badge-success'
                            : r.confidence === 'low'
                            ? 'badge-danger'
                            : 'badge-warning';
                        return `
                        <tr>
                          <td>
                            <input type="checkbox" data-ai-toggle-row="${idx}" ${r.selected ? 'checked' : ''} aria-label="Include ${escapeHtml(r.name)}" />
                          </td>
                          <td><strong>${escapeHtml(r.name)}</strong></td>
                          <td>
                            <select data-ai-row-field="type" data-ai-row-idx="${idx}" style="min-width:170px;">
                              ${revTypeList
                                .map(
                                  (rt) =>
                                    `<option value="${escapeHtml(rt.id)}" ${r.type === rt.id ? 'selected' : ''}>${escapeHtml(rt.shortLabel)}</option>`
                                )
                                .join('')}
                            </select>
                          </td>
                          <td>
                            <input type="text" data-ai-row-field="attributionGroup" data-ai-row-idx="${idx}" value="${escapeHtml(r.attributionGroup || '')}" placeholder="Group" style="min-width:110px;" />
                          </td>
                          <td>${r.isInsider ? '<span class="badge badge-danger">Insider</span>' : 'No'}</td>
                          ${[0, 1, 2, 3, 4]
                            .map((yi) => `<td class="td-num">${fmtMoney(r.years?.[yi] || 0)}</td>`)
                            .join('')}
                          <td class="td-num"><strong>${fmtMoney(r.fiveYearTotal)}</strong></td>
                          <td class="td-num">${isGrossReceipt ? '<span class="field-help">N/A</span>' : fmtMoney(r.lifetimeGiving)}</td>
                          <td>
                            <span class="badge ${confClass}" style="margin-right:5px;">${escapeHtml(r.confidence)}</span>
                            <span class="field-help">${escapeHtml(r.rationale)}</span>
                          </td>
                        </tr>
                      `;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <div class="ledger-row-flags">
            <label class="mini-check">
              <input type="checkbox" data-ai-bool="applyAdjustments" ${applyAdjustments ? 'checked' : ''} />
              Apply non-zero extracted adjustments (Investment, UBTI, Tax Rev, Cap Gains)
            </label>
            <label class="mini-check" title="If unchecked, zero values in the extraction will NOT wipe out adjustments you already entered">
              <input type="checkbox" data-ai-bool="overwriteAdjustmentsWithZeros" ${overwriteAdjustmentsWithZeros ? 'checked' : ''} ${!applyAdjustments ? 'disabled' : ''} />
              Overwrite existing adjustments with zeros when replacing
            </label>
          </div>
          ${!hasNonZeroExtractedAdj ? `<span class="field-help">No non-ledger income detected in upload — existing adjustments will be preserved unless overwrite is checked.</span>` : ''}
        </div>

        <div class="field-help">
          Extracted non-ledger totals — Investment Income: <strong>${fmtMoney(sumArr(preview.adjustments.investmentIncome))}</strong> •
          Part II Ln 9 UBTI: <strong>${fmtMoney(sumArr(preview.adjustments.ubtiPartII))}</strong> •
          Part III Ln 10b UBTI: <strong>${fmtMoney(sumArr(preview.adjustments.ubtiPartIII))}</strong> •
          Tax Revenues: <strong>${fmtMoney(sumArr(preview.adjustments.taxRevenues))}</strong> •
          Other Income: <strong>${fmtMoney(sumArr(preview.adjustments.otherIncome))}</strong> •
          Capital Gains: <strong>${fmtMoney(sumArr(preview.adjustments.capitalGains))}</strong>
        </div>
      </section>
    `
        : ''
    }
  `;
}
