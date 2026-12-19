import { PART_I_CATEGORIES } from '../engine/constants.js';
import { escapeHtml, fmtPct } from './format.js';

export function renderIntake(state) {
  const { org } = state;

  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Organization Profile &amp; Schedule A Part I Pathway</h2>
          <p class="card-subtitle">Certain 501(c)(3) categories qualify as public charities automatically under Part I without needing the Part II or Part III math</p>
        </div>
      </div>

      <div class="form-grid">
        <div class="field">
          <label for="org-name">Organization Legal Name</label>
          <input type="text" id="org-name" data-org-field="name" value="${escapeHtml(org.name)}" />
        </div>

        <div class="field">
          <label for="org-tax-year">Current Filing Tax Year (Year 5 / T)</label>
          <input type="number" id="org-tax-year" data-org-field="taxYear" min="1970" max="2100" value="${escapeHtml(org.taxYear)}" />
        </div>

        <div class="field" style="grid-column: 1 / -1;">
          <label for="org-part1">Schedule A, Part I Statutory Classification</label>
          <select id="org-part1" data-org-field="partICategory">
            ${PART_I_CATEGORIES.map(
              (c) =>
                `<option value="${escapeHtml(c.id)}" ${org.partICategory === c.id ? 'selected' : ''}>${escapeHtml(c.label)} — ${escapeHtml(c.citation)}</option>`
            ).join('')}
          </select>
          <span class="field-help">Churches, schools, hospitals, governmental units, § 509(a)(3) supporting orgs, and § 509(a)(4) orgs bypass the public support tests. State college endowments (§ 170(b)(1)(A)(iv), Part I Line 5) must still complete Part II.</span>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Statutory Safe Harbors ("Normally" Publicly Supported Rules)</h2>
          <p class="card-subtitle">Treas. Reg. §§ 1.170A-9(f)(4) &amp; 1.509(a)-3(c) — First-5-Years exemption and 2-consecutive-year tipping rule</p>
        </div>
      </div>

      <div style="margin-bottom: 16px;">
        <label class="checkbox-card">
          <input type="checkbox" data-org-bool="withinFirst5Years" ${org.withinFirst5Years ? 'checked' : ''} />
          <div>
            <strong>Organization is within its First 5 Tax Years (Part II Line 13 / Part III Line 14)</strong>
            <div class="field-help">New 501(c)(3) organizations automatically retain Public Charity status during their first 5 tax years regardless of their initial public support fraction.</div>
          </div>
        </label>
      </div>

      <div class="form-grid">
        <div class="field">
          <label for="prior-p2">Prior-Year Schedule A, Part II Public Support % (Line 15)</label>
          <input type="number" id="prior-p2" data-org-pct="priorYearPartIIPct" step="0.01" min="0" max="100" value="${((Number(org.priorYearPartIIPct) || 0) * 100).toFixed(2)}" />
          <span class="field-help">Enter percentage (e.g., 35.20 for 35.20%). If ≥ 33.33% last year, preserves § 509(a)(1) status for 1 grace year (Line 16b). Current: ${fmtPct(org.priorYearPartIIPct)}</span>
          <label class="mini-check" style="margin-top:4px;">
            <input type="checkbox" data-org-bool="priorYearPartIIFcMet" ${org.priorYearPartIIFcMet ? 'checked' : ''} />
            Prior year qualified under 10% Facts &amp; Circumstances (Part II, Line 17b safe harbor if Line 15 ≥ 10%)
          </label>
        </div>

        <div class="field">
          <label for="prior-hist">Pre-Window Historical Contributions (Since Inception)</label>
          <input type="number" id="prior-hist" data-org-num="priorHistoricalContributions" min="0" step="100" value="${Number(org.priorHistoricalContributions) || 0}" />
          <span class="field-help">Cumulative gifts received prior to Year 1 from donors no longer in the 5-year table. Prevents overstating the 2% lifetime Substantial Contributor threshold.</span>
        </div>

        <div class="field">
          <label for="prior-p3-pub">Prior-Year Schedule A, Part III Public Support % (Line 16)</label>
          <input type="number" id="prior-p3-pub" data-org-pct="priorYearPartIIIPublicPct" step="0.01" min="0" max="100" value="${((Number(org.priorYearPartIIIPublicPct) || 0) * 100).toFixed(2)}" />
          <span class="field-help">Used with Line 18 below for § 509(a)(2) 1-year grace period (&gt; 33.33% required).</span>
        </div>

        <div class="field">
          <label for="prior-p3-inv">Prior-Year Schedule A, Part III Investment + UBTI % (Line 18)</label>
          <input type="number" id="prior-p3-inv" data-org-pct="priorYearPartIIIInvPct" step="0.01" min="0" max="100" value="${((Number(org.priorYearPartIIIInvPct) || 0) * 100).toFixed(2)}" />
          <span class="field-help">Prior-year Schedule A Part III Line 18 must also have been ≤ 33.33% to claim the § 509(a)(2) prior-year safe harbor.</span>
        </div>
      </div>
    </section>
  `;
}
