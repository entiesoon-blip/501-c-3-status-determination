import { escapeHtml, fmtMoney, fmtPct } from '../ui/format.js';

export function renderPrintableReport(audit) {
  const { org, master, partII, partIII, lifetime, alerts } = audit;
  const now = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return `
    <div class="print-header">
      <h1>IRS Form 990 Schedule A — Public Charity Compliance Audit Memo</h1>
      <p style="margin:4px 0 0;font-size:12px;">
        <strong>Organization:</strong> ${escapeHtml(org.name)} &nbsp;|&nbsp;
        <strong>Tax Year:</strong> ${escapeHtml(org.taxYear)} &nbsp;|&nbsp;
        <strong>Generated:</strong> ${escapeHtml(now)}
      </p>
    </div>

    <div class="print-section">
      <h2 style="font-size:14px;margin:0 0 6px;">1. Master Statutory Determination</h2>
      <p style="margin:0 0 4px;"><strong>Classification:</strong> ${escapeHtml(master.title)}</p>
      <p style="margin:0 0 4px;"><strong>Authority:</strong> ${escapeHtml(master.citation)}</p>
      <p style="margin:0;">${escapeHtml(master.summary)}</p>
    </div>

    <div class="print-section">
      <h2 style="font-size:14px;margin:0 0 6px;">2. Key Support Metrics (5-Year Rolling Window)</h2>
      <table>
        <thead>
          <tr>
            <th>Schedule A Test</th>
            <th class="th-num">Numerator</th>
            <th class="th-num">Denominator</th>
            <th class="th-num">Computed %</th>
            <th>Threshold / Status</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Part II: § 170(b)(1)(A)(vi) Donative</td>
            <td class="td-num">${fmtMoney(partII.line6)}</td>
            <td class="td-num">${fmtMoney(partII.line11)}</td>
            <td class="td-num">${fmtPct(partII.line14)}</td>
            <td>≥ 33.33% (or ≥ 10% F&amp;C) — ${escapeHtml(partII.classification)}</td>
          </tr>
          <tr>
            <td>Part III: § 509(a)(2) Public Support</td>
            <td class="td-num">${fmtMoney(partIII.line8)}</td>
            <td class="td-num">${fmtMoney(partIII.line13)}</td>
            <td class="td-num">${fmtPct(partIII.line15)}</td>
            <td>Strictly &gt; 33.33% — ${escapeHtml(partIII.classification)}</td>
          </tr>
          <tr>
            <td>Part III: Investment + Post-1975 UBTI</td>
            <td class="td-num">${fmtMoney(partIII.line11)}</td>
            <td class="td-num">${fmtMoney(partIII.line13)}</td>
            <td class="td-num">${fmtPct(partIII.line17)}</td>
            <td>≤ 33.33% Ceiling</td>
          </tr>
          <tr>
            <td>Lifetime Inception (§ 507(d)(2)) 2% Benchmark</td>
            <td class="td-num">${fmtMoney(lifetime.twoPercentBenchmark)}</td>
            <td class="td-num">${fmtMoney(lifetime.totalContributions)}</td>
            <td class="td-num">2.00%</td>
            <td>Substantial Contributor triggers if &gt; $5,000 AND &gt; 2%</td>
          </tr>
        </tbody>
      </table>
    </div>

    ${
      alerts.length > 0
        ? `<div class="print-section">
            <h2 style="font-size:14px;margin:0 0 6px;">3. Audit Findings &amp; Compliance Warnings</h2>
            <ul style="margin:0;padding-left:18px;font-size:12px;">
              ${alerts
                .map(
                  (a) =>
                    `<li style="margin-bottom:4px;"><strong>${escapeHtml(a.title)}:</strong> ${escapeHtml(a.detail)}</li>`
                )
                .join('')}
            </ul>
          </div>`
        : ''
    }

    <div class="print-section">
      <h2 style="font-size:14px;margin:0 0 6px;">4. Contributor &amp; Payor Audit Ledger</h2>
      <table>
        <thead>
          <tr>
            <th>Source</th>
            <th>Type</th>
            <th>Group</th>
            <th>DQ (§ 4946)</th>
            <th class="th-num">5-Yr Total</th>
            <th class="th-num">Lifetime</th>
          </tr>
        </thead>
        <tbody>
          ${audit.rows
            .map(
              (r) => `
            <tr>
              <td>${escapeHtml(r.name)}</td>
              <td>${escapeHtml(r.typeMeta.shortLabel)}</td>
              <td>${escapeHtml(r.attributionGroup || '—')}</td>
              <td>${r.isDisqualifiedPerson ? 'Yes' : 'No'}</td>
              <td class="td-num">${fmtMoney(r.fiveYearTotal)}</td>
              <td class="td-num">${fmtMoney(r.lifetimeGiving)}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}
