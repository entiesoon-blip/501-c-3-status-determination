import { PRESETS } from '../engine/presets.js';
import {
  escapeHtml,
  fmtMoney,
  fmtPct,
  renderThresholdBarSvg,
  renderFiveYearChartSvg,
} from './format.js';

export function renderDashboard(state, audit) {
  const { master, partII, partIII, lifetime, alerts } = audit;

  const p2Badge =
    partII.classification === 'QUALIFIED_33_PERCENT' ||
    partII.classification === 'FIRST_5_YEARS' ||
    partII.classification === 'QUALIFIED_PRIOR_YEAR' ||
    partII.classification === 'QUALIFIED_10_PERCENT_FC'
      ? '<span class="badge badge-success">Pass</span>'
      : partII.classification === 'CONDITIONAL_10_PERCENT_FC'
      ? '<span class="badge badge-warning">Conditional ≥10%</span>'
      : partII.classification === 'BARRED_GROSS_RECEIPTS'
      ? '<span class="badge badge-danger">Barred (§ 1.170A-9(f)(7)(iii))</span>'
      : '<span class="badge badge-danger">Failed</span>';

  const p3Pass =
    partIII.classification === 'QUALIFIED_509A2' ||
    partIII.classification === 'FIRST_5_YEARS' ||
    partIII.classification === 'QUALIFIED_PRIOR_YEAR';
  const p3Badge = p3Pass
    ? '<span class="badge badge-success">Pass</span>'
    : '<span class="badge badge-danger">Failed</span>';

  const invPass = partIII.line17 <= 1 / 3;
  const invBadge = invPass
    ? '<span class="badge badge-success">Within 33⅓% Cap</span>'
    : '<span class="badge badge-danger">Exceeds 33⅓%</span>';

  return `
    <section class="hero-banner ${escapeHtml(master.tone)}">
      <div>
        <div class="hero-eyebrow">Master IRS Schedule A Determination • Tax Year ${escapeHtml(state.org.taxYear)}</div>
        <h2 class="hero-title">${escapeHtml(master.title)}</h2>
        <p class="hero-summary">${escapeHtml(master.summary)}</p>
      </div>
      <div class="citation-chip">${escapeHtml(master.citation)}</div>
    </section>

    <section class="grid-4">
      <div class="kpi-card">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span class="kpi-label">Part II: § 170(b)(1)(A)(vi)</span>
            ${p2Badge}
          </div>
          <div class="kpi-value num">${fmtPct(partII.line14)}</div>
          ${renderThresholdBarSvg(partII.line14, 1 / 3, false)}
        </div>
        <div class="kpi-meta num">
          Numerator ${fmtMoney(partII.line6)} / Denom ${fmtMoney(partII.line11)}<br/>
          2% Donor Cap: ${fmtMoney(partII.twoPercentCap)} (Excess: ${fmtMoney(partII.line5)})
        </div>
      </div>

      <div class="kpi-card">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span class="kpi-label">Part III: § 509(a)(2) Support</span>
            ${p3Badge}
          </div>
          <div class="kpi-value num">${fmtPct(partIII.line15)}</div>
          ${renderThresholdBarSvg(partIII.line15, 1 / 3, false)}
        </div>
        <div class="kpi-meta num">
          Numerator ${fmtMoney(partIII.line8)} / Denom ${fmtMoney(partIII.line13)}<br/>
          Line 7a DQ Bar: ${fmtMoney(partIII.line7a)} • Line 7b Excess: ${fmtMoney(partIII.line7b)}
        </div>
      </div>

      <div class="kpi-card">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span class="kpi-label">Part III: Inv + Post-1975 UBTI</span>
            ${invBadge}
          </div>
          <div class="kpi-value num">${fmtPct(partIII.line17)}</div>
          ${renderThresholdBarSvg(partIII.line17, 1 / 3, true)}
        </div>
        <div class="kpi-meta num">
          Inv ${fmtMoney(partIII.line10a)} + UBTI ${fmtMoney(partIII.line10b)}<br/>
          Ceiling: ≤ 33.33% of ${fmtMoney(partIII.line13)}
        </div>
      </div>

      <div class="kpi-card">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span class="kpi-label">Lifetime 2% Substantial Contributor Benchmark</span>
            <span class="badge badge-info">IRC § 507(d)(2)</span>
          </div>
          <div class="kpi-value num">${fmtMoney(lifetime.twoPercentBenchmark)}</div>
        </div>
        <div class="kpi-meta num">
          Inception Contributions: ${fmtMoney(lifetime.totalContributions)}<br/>
          Disqualified if &gt; $5,000 AND &gt; ${fmtMoney(lifetime.twoPercentBenchmark)}
        </div>
      </div>
    </section>

    <section class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">5-Year Rolling Support Composition</h3>
            <p class="card-subtitle">Annual inflows across Contributions, Exempt-Function Gross Receipts, and Investment/UBTI</p>
          </div>
        </div>
        ${renderFiveYearChartSvg(audit)}
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Compliance Audit Findings &amp; Tipping Alerts</h3>
            <p class="card-subtitle">Automated checks across Part I, Safe Harbors, Attribution, Anti-Abuse, and Unusual Grants</p>
          </div>
        </div>
        ${
          alerts.length === 0
            ? `<div class="alert-item success"><div class="alert-title">No Statutory Traps Triggered</div><div class="alert-detail">All active inflows, attribution groups, and thresholds evaluated cleanly without special warnings.</div></div>`
            : `<div class="alert-list">
                ${alerts
                  .map(
                    (a) => `
                  <div class="alert-item ${escapeHtml(a.severity)}">
                    <div class="alert-title">${escapeHtml(a.title)}</div>
                    <div class="alert-detail">${escapeHtml(a.detail)}</div>
                  </div>
                `
                  )
                  .join('')}
              </div>`
        }
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Scenario Presets (Test Real IRS Edge Cases)</h3>
          <p class="card-subtitle">Load your original Google Sheet baseline or explore statutory edge cases fixed in this audit</p>
        </div>
      </div>
      <div class="preset-grid">
        ${PRESETS.map(
          (p) => `
          <div class="preset-card">
            <div>
              <div class="preset-head">
                <span class="preset-name">${escapeHtml(p.name)}</span>
                <span class="badge badge-neutral">${escapeHtml(p.badge)}</span>
              </div>
              <p class="preset-desc">${escapeHtml(p.description)}</p>
            </div>
            <div>
              <button type="button" class="btn btn-secondary btn-sm" data-action="load-preset" data-preset="${escapeHtml(p.id)}">Load Scenario</button>
            </div>
          </div>
        `
        ).join('')}
      </div>
    </section>
  `;
}
