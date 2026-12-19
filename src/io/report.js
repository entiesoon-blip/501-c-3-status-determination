import { FACTS_CIRCUMSTANCES_FACTORS } from '../engine/constants.js';
import { escapeHtml, fmtMoney, fmtPct, formatClassificationLabel } from '../ui/format.js';

function yrCells(arr) {
  return [0, 1, 2, 3, 4].map((i) => `<td class="td-num">${fmtMoney(arr?.[i] || 0)}</td>`).join('');
}

export function renderPrintableReport(audit, state = null) {
  const { org, master, partII, partIII, lifetime, exclusions, alerts } = audit;
  const taxYear = Number(org.taxYear) || 2026;
  const yearHeaders = [0, 1, 2, 3, 4].map((i) => `${taxYear - 4 + i}`);
  const fc = state?.factsAndCircumstances || {};
  const now = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return `
    <div class="print-header">
      <h1>IRS Form 990 Schedule A — Public Charity Compliance Audit Memo</h1>
      <p style="margin:4px 0 0;font-size:12px;">
        <strong>Organization:</strong> ${escapeHtml(org.name || 'Unnamed Nonprofit')} &nbsp;|&nbsp;
        <strong>Tax Year:</strong> ${escapeHtml(taxYear)} (Window ${taxYear - 4}–${taxYear}) &nbsp;|&nbsp;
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
            <td>≥ 33.33% (or ≥ 10% F&amp;C) — ${escapeHtml(formatClassificationLabel(partII.classification))}</td>
          </tr>
          <tr>
            <td>Part III: § 509(a)(2) Public Support</td>
            <td class="td-num">${fmtMoney(partIII.line8)}</td>
            <td class="td-num">${fmtMoney(partIII.line13)}</td>
            <td class="td-num">${fmtPct(partIII.line15)}</td>
            <td>Strictly &gt; 33.33% — ${escapeHtml(formatClassificationLabel(partIII.classification))}</td>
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
      <h2 style="font-size:14px;margin:0 0 6px;">4. Form 990 Schedule A, Part II Line-by-Line (${taxYear - 4}–${taxYear})</h2>
      <table>
        <thead>
          <tr>
            <th>Part II Line</th>
            ${yearHeaders.map((y) => `<th class="th-num">${y}</th>`).join('')}
            <th class="th-num">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr><td>Ln 1 — Contributions &amp; grants</td>${yrCells(partII.annualLine1Contrib)}<td class="td-num">${fmtMoney(partII.line1)}</td></tr>
          <tr><td>Ln 2 — Tax revenues</td>${yrCells(partII.annualLine2)}<td class="td-num">${fmtMoney(partII.line2)}</td></tr>
          <tr><td>Ln 3 — Free gov services/facilities</td>${yrCells(partII.annualLine3)}<td class="td-num">${fmtMoney(partII.line3)}</td></tr>
          <tr class="total-row"><td>Ln 4 — Subtotal (Lns 1–3)</td>${yrCells(partII.annualLine4)}<td class="td-num">${fmtMoney(partII.line4)}</td></tr>
          <tr><td>Ln 5 — Excess &gt; 2% cap (${fmtMoney(partII.twoPercentCap)})</td><td colspan="5" class="td-num">—</td><td class="td-num">(${fmtMoney(partII.line5)})</td></tr>
          <tr class="total-row"><td>Ln 6 — Public Support (Ln 4 − Ln 5)</td><td colspan="5" class="td-num">—</td><td class="td-num">${fmtMoney(partII.line6)}</td></tr>
          <tr><td>Ln 8 — Gross investment income</td>${yrCells(partII.annualLine8)}<td class="td-num">${fmtMoney(partII.line8)}</td></tr>
          <tr><td>Ln 9 — Net unrelated business income</td>${yrCells(partII.annualLine9)}<td class="td-num">${fmtMoney(partII.line9)}</td></tr>
          <tr><td>Ln 10 — Other income</td>${yrCells(partII.annualLine10)}<td class="td-num">${fmtMoney(partII.line10)}</td></tr>
          <tr class="total-row"><td>Ln 11 — Total Support (Denominator)</td>${yrCells(partII.annualLine11)}<td class="td-num">${fmtMoney(partII.line11)}</td></tr>
          <tr><td>Ln 12 — Related gross receipts (info)</td>${yrCells(partII.annualLine12)}<td class="td-num">${fmtMoney(partII.line12)}</td></tr>
          <tr class="total-row"><td colspan="6">Ln 14 — Public Support % (Ln 6 ÷ Ln 11)</td><td class="td-num">${fmtPct(partII.line14)}</td></tr>
        </tbody>
      </table>
    </div>

    <div class="print-section">
      <h2 style="font-size:14px;margin:0 0 6px;">5. Form 990 Schedule A, Part III Line-by-Line (${taxYear - 4}–${taxYear})</h2>
      <table>
        <thead>
          <tr>
            <th>Part III Line</th>
            ${yearHeaders.map((y) => `<th class="th-num">${y}</th>`).join('')}
            <th class="th-num">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr><td>Ln 1 — Contributions &amp; grants</td>${yrCells(partIII.annualLine1)}<td class="td-num">${fmtMoney(partIII.line1)}</td></tr>
          <tr><td>Ln 2 — Admissions, services &amp; gov contracts</td>${yrCells(partIII.annualLine2)}<td class="td-num">${fmtMoney(partIII.line2)}</td></tr>
          <tr><td>Ln 3 — Non-§ 513 receipts</td>${yrCells(partIII.annualLine3)}<td class="td-num">${fmtMoney(partIII.line3)}</td></tr>
          <tr><td>Ln 4 — Tax revenues</td>${yrCells(partIII.annualLine4)}<td class="td-num">${fmtMoney(partIII.line4)}</td></tr>
          <tr><td>Ln 5 — Free gov services/facilities</td>${yrCells(partIII.annualLine5)}<td class="td-num">${fmtMoney(partIII.line5)}</td></tr>
          <tr class="total-row"><td>Ln 6 — Subtotal (Lns 1–5)</td>${yrCells(partIII.annualLine6)}<td class="td-num">${fmtMoney(partIII.line6)}</td></tr>
          <tr><td>Ln 7a — Disqualified Persons (100% barred)</td><td colspan="5" class="td-num">—</td><td class="td-num">(${fmtMoney(partIII.line7a)})</td></tr>
          <tr><td>Ln 7b — Non-DQ Major Payor excess (&gt;max($5k,1%))</td><td colspan="5" class="td-num">—</td><td class="td-num">(${fmtMoney(partIII.line7b)})</td></tr>
          <tr class="total-row"><td>Ln 8 — Public Support (Ln 6 − Ln 7c)</td><td colspan="5" class="td-num">—</td><td class="td-num">${fmtMoney(partIII.line8)}</td></tr>
          <tr><td>Ln 10a — Gross investment income</td>${yrCells(partIII.annualLine10a)}<td class="td-num">${fmtMoney(partIII.line10a)}</td></tr>
          <tr><td>Ln 10b — Post-June 30, 1975 UBTI</td>${yrCells(partIII.annualLine10b)}<td class="td-num">${fmtMoney(partIII.line10b)}</td></tr>
          <tr><td>Ln 12 — Other income</td>${yrCells(partIII.annualLine12)}<td class="td-num">${fmtMoney(partIII.line12)}</td></tr>
          <tr class="total-row"><td>Ln 13 — Total Support (Denominator)</td>${yrCells(partIII.annualLine13)}<td class="td-num">${fmtMoney(partIII.line13)}</td></tr>
          <tr class="total-row"><td colspan="6">Ln 15 — Public Support % (&gt; 33.33%) / Ln 17 — Inv+UBTI % (≤ 33.33%)</td><td class="td-num">${fmtPct(partIII.line15)} / ${fmtPct(partIII.line17)}</td></tr>
        </tbody>
      </table>
      <p style="margin:6px 0 0;font-size:11.5px;color:#526071;">
        Statutory Exclusions (outside support fraction): Capital Gains ${fmtMoney(exclusions.capitalGains)} • Qualified Unusual Grants ${fmtMoney(exclusions.unusualGrants)}.
      </p>
    </div>

    ${
      partII.capSchedule.length > 0
        ? `<div class="print-section">
            <h2 style="font-size:14px;margin:0 0 6px;">6. Part II 2% Cap Sub-Schedule (Ceiling: ${fmtMoney(partII.twoPercentCap)})</h2>
            <table>
              <thead>
                <tr>
                  <th>Donor / Attribution Group</th>
                  <th>DQ Status</th>
                  <th class="th-num">5-Yr Giving</th>
                  <th class="th-num">Allowable</th>
                  <th class="th-num">Line 5 Excess</th>
                </tr>
              </thead>
              <tbody>
                ${partII.capSchedule
                  .map(
                    (g) => `
                  <tr>
                    <td>${escapeHtml(g.name)}${g.sources.length > 1 ? ` (${escapeHtml(g.sources.join(', '))})` : ''}</td>
                    <td>${g.isDisqualifiedPerson ? 'DQ Person' : 'Non-DQ'}</td>
                    <td class="td-num">${fmtMoney(g.totalFiveYear)}</td>
                    <td class="td-num">${fmtMoney(g.allowable)}</td>
                    <td class="td-num">${fmtMoney(g.excess)}</td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
        : ''
    }

    ${
      partIII.majorPayorsSchedule.length > 0
        ? `<div class="print-section">
            <h2 style="font-size:14px;margin:0 0 6px;">7. Part III Non-DQ Major Payors Sub-Schedule ($5k / 1%)</h2>
            <table>
              <thead>
                <tr>
                  <th>Non-DQ Payor</th>
                  <th class="th-num">5-Yr Paid</th>
                  <th class="th-num">Allowable</th>
                  <th class="th-num">Line 7b Excess</th>
                </tr>
              </thead>
              <tbody>
                ${partIII.majorPayorsSchedule
                  .map(
                    (p) => `
                  <tr>
                    <td>${escapeHtml(p.name)}</td>
                    <td class="td-num">${fmtMoney(p.fiveYearTotal)}</td>
                    <td class="td-num">${fmtMoney(p.allowable)}</td>
                    <td class="td-num">${fmtMoney(p.totalExcess)}</td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
        : ''
    }

    ${
      partII.fcEligible || partII.fcMet || partII.line17bMet
        ? `<div class="print-section">
            <h2 style="font-size:14px;margin:0 0 6px;">8. 10% Facts &amp; Circumstances Checklist (Treas. Reg. § 1.170A-9(f)(3))</h2>
            <ul style="margin:0;padding-left:18px;font-size:11.5px;">
              ${FACTS_CIRCUMSTANCES_FACTORS.map(
                (f) => `<li>[${fc[f.key] ? '✓' : ' '}] ${escapeHtml(f.label)}</li>`
              ).join('')}
            </ul>
          </div>`
        : ''
    }

    <div class="print-section">
      <h2 style="font-size:14px;margin:0 0 6px;">9. Contributor &amp; Payor Audit Ledger</h2>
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
              <td class="td-num">${r.typeMeta.kind === 'gross_receipt' ? 'N/A' : fmtMoney(r.lifetimeGiving)}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}
