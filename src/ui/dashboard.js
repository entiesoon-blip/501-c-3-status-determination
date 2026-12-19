import { PART_I_CATEGORIES } from '../engine/constants.js';
import {
  escapeHtml,
  fmtMoney,
  fmtPct,
  renderThresholdBarSvg,
  renderFiveYearChartSvg,
} from './format.js';

function renderStepPill(text, tone) {
  const cls =
    tone === 'success'
      ? 'badge-success'
      : tone === 'warning'
      ? 'badge-warning'
      : tone === 'danger'
      ? 'badge-danger'
      : 'badge-neutral';
  return `<span class="badge ${cls}">${escapeHtml(text)}</span>`;
}

function renderShowTheWork(state, audit) {
  const { org, master, partII, partIII, lifetime } = audit;
  const partICat =
    PART_I_CATEGORIES.find((c) => c.id === org.partICategory) || PART_I_CATEGORIES[0];

  // Step 1: Part I Automatic / Supporting Org
  const s1Decided = master.status === 'PUBLIC_CHARITY_PART_I';
  const s1State = s1Decided ? 'decided' : '';
  const s1Pill = s1Decided
    ? renderStepPill('Decided — Public Charity (Part I)', 'success')
    : renderStepPill('Not Triggered — Proceed to Support Tests', 'neutral');

  // Step 2: First 5 Tax Years Safe Harbor
  const s2Decided = master.status === 'PUBLIC_CHARITY_FIRST_5_YEARS';
  const s2State = s2Decided ? 'decided' : '';
  const s2Pill = s2Decided
    ? renderStepPill('Decided — Public Charity (First 5 Years)', 'success')
    : org.withinFirst5Years
    ? renderStepPill('Active (Bypassed by Part I)', 'neutral')
    : renderStepPill('Inactive — Proceed to 5-Year Math', 'neutral');

  // Step 3: Schedule A Part II
  const s3Decided = master.status === 'PUBLIC_CHARITY_509A1';
  const s3State = s3Decided ? 'decided' : partII.antiAbuseBarred ? 'danger' : '';
  const s3Pill = s3Decided
    ? renderStepPill('Decided — Public Charity (§ 509(a)(1))', 'success')
    : partII.antiAbuseBarred
    ? renderStepPill('Barred (§ 1.170A-9(f)(7)(iii))', 'danger')
    : partII.line16aMet
    ? renderStepPill('Passed ≥ 33.33%', 'success')
    : renderStepPill('Failed (< 33.33%) — Check Part III', 'danger');

  // Step 4: Schedule A Part III
  const s4Decided = master.status === 'PUBLIC_CHARITY_509A2';
  const s4State = s4Decided ? 'decided' : '';
  const s4Pill = s4Decided
    ? renderStepPill('Decided — Public Charity (§ 509(a)(2))', 'success')
    : partIII.line19aMet
    ? renderStepPill('Passed Dual Test', 'success')
    : renderStepPill('Failed — Check Fallbacks', 'danger');

  // Step 5: Fallbacks (Prior-Year Grace Period & 10% F&C or Private Foundation)
  let s5State = '';
  let s5Pill = renderStepPill('Not Needed', 'neutral');
  if (master.status === 'PUBLIC_CHARITY_PRIOR_YEAR_SAFE_HARBOR') {
    s5State = 'warning';
    s5Pill = renderStepPill('Decided — 1-Yr Grace Period Active', 'warning');
  } else if (master.status === 'PUBLIC_CHARITY_10_PERCENT_FC') {
    s5State = 'decided';
    s5Pill = renderStepPill('Decided — Public Charity (10% F&C)', 'success');
  } else if (master.status === 'CONDITIONAL_10_PERCENT_FC') {
    s5State = 'warning';
    s5Pill = renderStepPill('Conditional ≥10% (Checklist Incomplete)', 'warning');
  } else if (master.status === 'PRIVATE_FOUNDATION') {
    s5State = 'danger';
    s5Pill = renderStepPill('Defaulted — Private Foundation (§ 508(b))', 'danger');
  }

  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">How This Determination Was Reached (Show the Work)</h3>
          <p class="card-subtitle">Step-by-step IRS Schedule A decision waterfall from Part I automatic exemptions through Part II, Part III, and Safe Harbors</p>
        </div>
      </div>

      <div class="work-steps">
        <div class="work-step ${s1State}">
          <div class="work-step-head">
            <div class="work-step-title">
              <span class="work-step-num">Step 1</span>
              <strong>Schedule A, Part I Automatic / Supporting Org Pathway</strong>
              <span class="field-help">(IRC § 509(a)(1)/(3)/(4))</span>
            </div>
            ${s1Pill}
          </div>
          <div class="work-math num">
            Selected Category: <strong>${escapeHtml(partICat.label)}</strong> (${escapeHtml(partICat.scheduleALine)})
          </div>
        </div>

        <div class="work-step ${s2State}">
          <div class="work-step-head">
            <div class="work-step-title">
              <span class="work-step-num">Step 2</span>
              <strong>First 5 Tax Years Safe Harbor</strong>
              <span class="field-help">(Part II Ln 13 / Part III Ln 14)</span>
            </div>
            ${s2Pill}
          </div>
          <div class="work-math num">
            Within First 5 Tax Years: <strong>${org.withinFirst5Years ? 'Yes (Automatically Treated as Publicly Supported)' : 'No'}</strong>
          </div>
        </div>

        <div class="work-step ${s3State}">
          <div class="work-step-head">
            <div class="work-step-title">
              <span class="work-step-num">Step 3</span>
              <strong>Schedule A, Part II — Donative Public Support Test</strong>
              <span class="field-help">(IRC § 170(b)(1)(A)(vi) • Threshold ≥ 33.33%)</span>
            </div>
            ${s3Pill}
          </div>
          <div class="work-math num">
            <div>1. <strong>Denominator (Ln 11):</strong> Public-Type Support (Ln 4: ${fmtMoney(partII.line4)}) + Investment (Ln 8: ${fmtMoney(partII.line8)}) + Part II UBTI (Ln 9: ${fmtMoney(partII.line9)}) + Other (Ln 10: ${fmtMoney(partII.line10)}) = <strong>${fmtMoney(partII.line11)}</strong></div>
            <div>2. <strong>2% Donor/Group Cap (Ln 5):</strong> 2% × ${fmtMoney(partII.line11)} = <strong>${fmtMoney(partII.twoPercentCap)}</strong> per group → Excess Stripped Out across ${partII.capSchedule.length} capped group(s) = <strong>−${fmtMoney(partII.line5)}</strong></div>
            <div>3. <strong>Numerator &amp; Ratio:</strong> (${fmtMoney(partII.line4)} − ${fmtMoney(partII.line5)}) = <strong>${fmtMoney(partII.line6)}</strong> ÷ ${fmtMoney(partII.line11)} = <strong>${fmtPct(partII.line14)}</strong> (vs. ≥ 33.33%)</div>
            <div>4. <strong>Gross-Receipts Anti-Abuse Bar (§ 1.170A-9(f)(7)(iii)):</strong> Related Gross Receipts ${fmtMoney(partII.line12)} = <strong>${fmtPct(partII.receiptsShareOfCombined)}</strong> of combined inflows ${partII.antiAbuseBarred ? '— <strong>BARRED</strong> (≥ 90% fees &amp; &lt; 10% public gifts)' : '— Cleared'}</div>
          </div>
        </div>

        <div class="work-step ${s4State}">
          <div class="work-step-head">
            <div class="work-step-title">
              <span class="work-step-num">Step 4</span>
              <strong>Schedule A, Part III — Broadly Supported Dual-Test</strong>
              <span class="field-help">(IRC § 509(a)(2) • Support &gt; 33.33% AND Inv+UBTI ≤ 33.33%)</span>
            </div>
            ${s4Pill}
          </div>
          <div class="work-math num">
            <div>1. <strong>Test 1 (Public Support &gt; 33.33%):</strong> Permitted Inflows (Ln 6: ${fmtMoney(partIII.line6)}) − DQ Bar (Ln 7a: ${fmtMoney(partIII.line7a)}) − Non-DQ Major Payor &gt;max($5k,1%) Excess (Ln 7b: ${fmtMoney(partIII.line7b)}) = Numerator <strong>${fmtMoney(partIII.line8)}</strong> ÷ Denominator (Ln 13: ${fmtMoney(partIII.line13)}) = <strong>${fmtPct(partIII.line15)}</strong></div>
            <div>2. <strong>Test 2 (Inv + Post-1975 UBTI ≤ 33.33%):</strong> (${fmtMoney(partIII.line10a)} + ${fmtMoney(partIII.line10b)}) ÷ ${fmtMoney(partIII.line13)} = <strong>${fmtPct(partIII.line17)}</strong></div>
            <div>3. <strong>Lifetime Substantial Contributor Benchmark (§ 507(d)(2)):</strong> 2% × ${fmtMoney(lifetime.totalContributions)} = <strong>${fmtMoney(lifetime.twoPercentBenchmark)}</strong> (Donor becomes DQ if &gt; $5,000 AND &gt; ${fmtMoney(lifetime.twoPercentBenchmark)})</div>
          </div>
        </div>

        <div class="work-step ${s5State}">
          <div class="work-step-head">
            <div class="work-step-title">
              <span class="work-step-num">Step 5</span>
              <strong>Safe Harbor &amp; Qualitative Fallbacks</strong>
              <span class="field-help">(Prior-Year 2-Yr Rule &amp; 10% Facts &amp; Circumstances § 1.170A-9(f)(3))</span>
            </div>
            ${s5Pill}
          </div>
          <div class="work-math num">
            <div>1. <strong>Prior-Year Safe Harbor:</strong> Prior Part II = <strong>${fmtPct(org.priorYearPartIIPct)}</strong> (needs ≥ 33.33% for Ln 16b, or ≥ 10% + prior F&amp;C = <strong>${org.priorYearPartIIFcMet ? 'Yes' : 'No'}</strong> for Ln 17b) • Prior Part III = <strong>${fmtPct(org.priorYearPartIIIPublicPct)}</strong> support (&gt; 33.33%) &amp; <strong>${fmtPct(org.priorYearPartIIIInvPct)}</strong> inv+UBTI (≤ 33.33%)</div>
            <div>2. <strong>10% Facts &amp; Circumstances:</strong> Part II = <strong>${fmtPct(partII.line14)}</strong> (needs ≥ 10.00%, not barred) • Mandatory Public Solicitation = <strong>${state.factsAndCircumstances?.continuousPublicProgram ? 'Yes' : 'No'}</strong> • Supporting Factors Checked = <strong>${partII.fcOptionalCount}</strong></div>
          </div>
        </div>
      </div>
    </section>
  `;
}

export function renderDashboard(state, audit) {
  const { master, partII, partIII, lifetime, alerts } = audit;

  const p2Badge =
    partII.classification === 'QUALIFIED_33_PERCENT' ||
    partII.classification === 'FIRST_5_YEARS' ||
    partII.classification === 'QUALIFIED_PRIOR_YEAR' ||
    partII.classification === 'QUALIFIED_PRIOR_YEAR_FC' ||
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

    ${renderShowTheWork(state, audit)}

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
  `;
}
