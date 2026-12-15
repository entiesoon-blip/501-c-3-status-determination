import { FACTS_CIRCUMSTANCES_FACTORS } from '../engine/constants.js';
import { escapeHtml, fmtMoney, fmtPct } from './format.js';

const ADJ_ROWS = [
  {
    key: 'taxRevenues',
    label: 'Tax Revenues Levied for Organization Benefit',
    ref: 'Part II Ln 2 / Part III Ln 4',
    note: 'Counts 100% in numerator and denominator with no 2% cap.',
  },
  {
    key: 'freeGovServices',
    label: 'Value of Services / Facilities Furnished by Gov Unit',
    ref: 'Part II Ln 3 / Part III Ln 5',
    note: 'Counts 100% in numerator and denominator with no 2% cap.',
  },
  {
    key: 'investmentIncome',
    label: 'Gross Investment Income (Interest, Dividends, Rents, Royalties)',
    ref: 'Part II Ln 8 / Part III Ln 10a',
    note: 'IRC § 509(e). Enters denominator in Part II & Part III; subject to ≤33⅓% ceiling in Part III.',
  },
  {
    key: 'ubtiPartII',
    label: 'Net Unrelated Business Income — All Activities (Part II Only)',
    ref: 'Part II Line 9',
    note: 'Includes net unrelated business income whether or not regularly carried on (and pre-1975 activities).',
  },
  {
    key: 'ubtiPartIII',
    label: 'Post-June 30, 1975 Net UBTI (§ 512 less § 511 Tax — Part III Only)',
    ref: 'Part III Line 10b',
    note: 'Only trades or businesses acquired or commenced AFTER June 30, 1975 count toward the Part III ≤33⅓% ceiling.',
  },
  {
    key: 'otherIncome',
    label: 'Other Income (Not Included Above)',
    ref: 'Part II Ln 10 / Part III Ln 12',
    note: 'Enters denominator only (Line 11 / Line 13); does not count as public support.',
  },
  {
    key: 'capitalGains',
    label: 'Net Capital Gains / (Losses) (Informational Exclusion)',
    ref: 'IRC § 509(d) Excluded',
    note: 'Statutorily excluded from both numerator and denominator of Schedule A public support tests.',
  },
];

export function renderAdjustments(state, audit) {
  const { org, adjustments, factsAndCircumstances } = state;
  const { partII } = audit;
  const yearHeaders = [0, 1, 2, 3, 4].map(
    (i) => `Year ${i + 1} (${Number(org.taxYear) - 4 + i})`
  );

  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Other Support, Investment Income &amp; Separate UBTI Lines</h2>
          <p class="card-subtitle">Audited separation between Part II Line 9 and Part III Line 10b (Post-June 30, 1975), plus tax levies and free government facilities</p>
        </div>
      </div>

      <div class="table-wrap">
        <table class="ledger-table">
          <thead>
            <tr>
              <th style="min-width:250px;">Schedule A Line Item</th>
              <th>Line Reference</th>
              ${yearHeaders.map((yh) => `<th class="th-num">${escapeHtml(yh)}</th>`).join('')}
              <th class="th-num">5-Year Total</th>
            </tr>
          </thead>
          <tbody>
            ${ADJ_ROWS.map((item) => {
              const vals = adjustments[item.key] || [0, 0, 0, 0, 0];
              const total = vals.reduce((a, b) => a + (Number(b) || 0), 0);
              return `
                <tr>
                  <td>
                    <strong>${escapeHtml(item.label)}</strong>
                    <div class="field-help">${escapeHtml(item.note)}</div>
                  </td>
                  <td><span class="badge badge-neutral">${escapeHtml(item.ref)}</span></td>
                  ${[0, 1, 2, 3, 4]
                    .map(
                      (yi) => `
                    <td class="td-num">
                      <input type="number" min="0" step="100" data-adj-key="${escapeHtml(item.key)}" data-adj-year="${yi}" value="${Number(vals[yi]) || 0}" />
                    </td>
                  `
                    )
                    .join('')}
                  <td class="td-num"><strong>${fmtMoney(total)}</strong></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">10% Facts &amp; Circumstances Test Worksheet (Treas. Reg. § 1.170A-9(f)(3))</h2>
          <p class="card-subtitle">
            Current Part II Public Support: <strong class="num">${fmtPct(partII.line14)}</strong> &nbsp;|&nbsp;
            Status: ${
              partII.antiAbuseBarred
                ? '<span class="badge badge-danger">Barred (§ 1.170A-9(f)(7)(iii))</span>'
                : partII.line14 >= 1 / 3
                ? '<span class="badge badge-success">Not Needed (≥ 33.33% Met)</span>'
                : partII.fcMet
                ? '<span class="badge badge-success">Qualified under 10% F&amp;C</span>'
                : partII.fcEligible
                ? '<span class="badge badge-warning">Incomplete — Check Factors Below</span>'
                : '<span class="badge badge-danger">Below 10% Statutory Floor</span>'
            }
          </p>
        </div>
      </div>

      <div class="alert-list" style="margin-bottom:14px;">
        <div class="alert-item info">
          <div class="alert-title">How the Sliding Scale Works</div>
          <div class="alert-detail">
            To qualify between <strong>10.00%</strong> and <strong>33.32%</strong> under Part II, the organization must satisfy the <strong>mandatory</strong> continuous public solicitation program AND demonstrate additional qualifying factors (higher percentages closer to 33⅓% require fewer additional factors; below 20%, at least 2 supporting factors are required here).
          </div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:10px;">
        ${FACTS_CIRCUMSTANCES_FACTORS.map(
          (f) => `
          <label class="checkbox-card">
            <input type="checkbox" data-fc-key="${escapeHtml(f.key)}" ${factsAndCircumstances[f.key] ? 'checked' : ''} />
            <div>
              <strong>${f.mandatory ? '<span class="badge badge-warning" style="margin-right:6px;">Mandatory</span>' : ''}${escapeHtml(f.label)}</strong>
            </div>
          </label>
        `
        ).join('')}
      </div>
    </section>
  `;
}
