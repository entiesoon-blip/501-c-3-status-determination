import { AI_MODELS } from '../io/aiImporter.js';
import { REVENUE_TYPES } from '../engine/constants.js';
import { escapeHtml, fmtMoney } from './format.js';

function sumArr(arr) {
  return (arr || []).reduce((a, b) => a + (Number(b) || 0), 0);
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
  } = aiSession;

  const selectedCount = preview ? preview.rows.filter((r) => r.selected).length : 0;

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
          Get a key at <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a> and optionally restrict it to <code>https://entiesoon-blip.github.io/*</code>.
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
          <label for="ai-file-input">Upload Any Worksheet or Report (Max 15 MB)</label>
          <div class="ai-dropzone">
            <input type="file" id="ai-file-input" accept=".csv,.tsv,.txt,.xlsx,.pdf,.docx,.png,.jpg,.jpeg,.webp" />
            ${
              filePayload
                ? `<div class="ai-file-chip">
                    <span><strong>Selected:</strong> ${escapeHtml(filePayload.name)} (${Math.max(1, Math.round(filePayload.size / 1024))} KB)</span>
                    <button type="button" class="btn btn-danger-ghost btn-sm" data-ai-action="clear-file">✕ Remove</button>
                  </div>`
                : `<div class="field-help">Supports QuickBooks/CRM CSVs, Excel (.xlsx), Form 990 PDFs, Word (.docx), or table screenshots.</div>`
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
        ${loading ? `<span class="field-help">Parsing columns, classifying revenue types, and building preview…</span>` : ''}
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
          <table>
            <thead>
              <tr>
                <th>Include</th>
                <th>Source / Contributor</th>
                <th>Suggested Revenue Type</th>
                <th>Group</th>
                <th>Insider</th>
                <th class="th-num">5-Yr Total</th>
                <th class="th-num">Lifetime</th>
                <th>Confidence &amp; Rationale</th>
              </tr>
            </thead>
            <tbody>
              ${
                preview.rows.length === 0
                  ? `<tr><td colspan="8" style="text-align:center;color:#526071;">No donor or payor rows were extracted.</td></tr>`
                  : preview.rows
                      .map((r, idx) => {
                        const typeLabel = REVENUE_TYPES[r.type]?.shortLabel || r.type;
                        const confClass =
                          r.confidence === 'high'
                            ? 'badge-success'
                            : r.confidence === 'low'
                            ? 'badge-danger'
                            : 'badge-warning';
                        return `
                        <tr>
                          <td>
                            <input type="checkbox" data-ai-toggle-row="${idx}" ${r.selected ? 'checked' : ''} />
                          </td>
                          <td><strong>${escapeHtml(r.name)}</strong></td>
                          <td>${escapeHtml(typeLabel)}</td>
                          <td>${escapeHtml(r.attributionGroup || '—')}</td>
                          <td>${r.isInsider ? '<span class="badge badge-danger">Insider</span>' : 'No'}</td>
                          <td class="td-num">${fmtMoney(r.fiveYearTotal)}</td>
                          <td class="td-num">${fmtMoney(r.lifetimeGiving)}</td>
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

        <div class="field-help">
          Extracted non-ledger totals — Investment Income: <strong>${fmtMoney(sumArr(preview.adjustments.investmentIncome))}</strong> •
          Part II Ln 9 UBTI: <strong>${fmtMoney(sumArr(preview.adjustments.ubtiPartII))}</strong> •
          Part III Ln 10b UBTI: <strong>${fmtMoney(sumArr(preview.adjustments.ubtiPartIII))}</strong> •
          Tax Revenues: <strong>${fmtMoney(sumArr(preview.adjustments.taxRevenues))}</strong> •
          Capital Gains: <strong>${fmtMoney(sumArr(preview.adjustments.capitalGains))}</strong>
        </div>
      </section>
    `
        : ''
    }
  `;
}
