import { escapeHtml, fmtMoney, fmtPct, formatClassificationLabel } from './format.js';

function renderYearCells(arr) {
  return [0, 1, 2, 3, 4].map((i) => `<td class="td-num">${fmtMoney(arr?.[i] || 0)}</td>`).join('');
}

function renderBlankYearCells() {
  return '<td class="td-num">—</td>'.repeat(5);
}

export function renderSchedules(state, audit) {
  const { partII, partIII, exclusions } = audit;
  const taxYear = Number(state.org.taxYear) || 2026;
  const colLetters = ['(a)', '(b)', '(c)', '(d)', '(e)'];
  const yearCols = [0, 1, 2, 3, 4].map((i) => `${colLetters[i]} ${taxYear - 4 + i}`);

  const p2Pass =
    partII.line16aMet ||
    partII.line16bMet ||
    partII.fcMet ||
    partII.line17bMet ||
    state.org.withinFirst5Years;
  const p3Pass = partIII.line19aMet || partIII.line19bMet || state.org.withinFirst5Years;

  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Form 990 Schedule A, Part II (§ 170(b)(1)(A)(vi) / § 170(b)(1)(A)(iv))</h2>
          <p class="card-subtitle">Support Schedule for Donative Public Charities — Columns (a) ${taxYear - 4} through (e) ${taxYear} &amp; (f) Total</p>
        </div>
        <span class="badge ${p2Pass ? 'badge-success' : partII.fcEligible ? 'badge-warning' : 'badge-danger'}">${escapeHtml(formatClassificationLabel(partII.classification))}</span>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Schedule A Part II Line</th>
              ${yearCols.map((yc) => `<th class="th-num">${escapeHtml(yc)}</th>`).join('')}
              <th class="th-num">(f) Total</th>
            </tr>
          </thead>
          <tbody>
            <tr class="section-row"><td colspan="7">Section A. Public Support</td></tr>
            <tr><td>Line 1 — Gifts, grants, contributions &amp; membership fees</td>${renderYearCells(partII.annualLine1Contrib)}<td class="td-num">${fmtMoney(partII.line1)}</td></tr>
            <tr><td>Line 2 — Tax revenues levied for organization’s benefit</td>${renderYearCells(partII.annualLine2)}<td class="td-num">${fmtMoney(partII.line2)}</td></tr>
            <tr><td>Line 3 — Value of services/facilities furnished by gov unit</td>${renderYearCells(partII.annualLine3)}<td class="td-num">${fmtMoney(partII.line3)}</td></tr>
            <tr class="total-row"><td>Line 4 — Total (Lines 1 through 3)</td>${renderYearCells(partII.annualLine4)}<td class="td-num">${fmtMoney(partII.line4)}</td></tr>
            <tr><td>Line 5 — Excess contributions over 2% of Line 11 (${fmtMoney(partII.twoPercentCap)})</td>${renderBlankYearCells()}<td class="td-num">(${fmtMoney(partII.line5)})</td></tr>
            <tr class="total-row"><td>Line 6 — Public Support (Line 4 minus Line 5)</td>${renderBlankYearCells()}<td class="td-num">${fmtMoney(partII.line6)}</td></tr>

            <tr class="section-row"><td colspan="7">Section B. Total Support</td></tr>
            <tr><td>Line 7 — Amounts from Line 4</td>${renderYearCells(partII.annualLine4)}<td class="td-num">${fmtMoney(partII.line4)}</td></tr>
            <tr><td>Line 8 — Gross investment income (interest, dividends, rents, royalties)</td>${renderYearCells(partII.annualLine8)}<td class="td-num">${fmtMoney(partII.line8)}</td></tr>
            <tr><td>Line 9 — Net income from unrelated business activities</td>${renderYearCells(partII.annualLine9)}<td class="td-num">${fmtMoney(partII.line9)}</td></tr>
            <tr><td>Line 10 — Other income</td>${renderYearCells(partII.annualLine10)}<td class="td-num">${fmtMoney(partII.line10)}</td></tr>
            <tr class="total-row"><td>Line 11 — Total Support (Denominator)</td>${renderYearCells(partII.annualLine11)}<td class="td-num">${fmtMoney(partII.line11)}</td></tr>
            <tr><td>Line 12 — Gross receipts from related activities (informational)</td>${renderYearCells(partII.annualLine12)}<td class="td-num">${fmtMoney(partII.line12)}</td></tr>

            <tr class="section-row"><td colspan="7">Section C. Computation of Public Support Percentage</td></tr>
            <tr><td colspan="6">Line 13 — First 5 years safe harbor active?</td><td class="td-num">${state.org.withinFirst5Years ? 'Yes' : 'No'}</td></tr>
            <tr class="total-row"><td colspan="6">Line 14 — Public support percentage (Line 6 ÷ Line 11)</td><td class="td-num">${fmtPct(partII.line14)}</td></tr>
            <tr><td colspan="6">Line 15 — Public support percentage from prior year Schedule A</td><td class="td-num">${fmtPct(state.org.priorYearPartIIPct)}</td></tr>
            <tr><td colspan="6">Line 16a — 33⅓% test (current year)</td><td class="td-num">${partII.line16aMet ? '✓ Met' : 'Not Met'}</td></tr>
            <tr><td colspan="6">Line 16b — 33⅓% test (prior year safe harbor)</td><td class="td-num">${partII.line16bMet ? '✓ Met' : 'Not Met'}</td></tr>
            <tr><td colspan="6">Line 17a — 10% facts &amp; circumstances test (current year)</td><td class="td-num">${partII.fcMet ? '✓ Met' : partII.fcEligible ? 'Incomplete' : 'Not Met'}</td></tr>
            <tr><td colspan="6">Line 17b — 10% facts &amp; circumstances test (prior year safe harbor)</td><td class="td-num">${partII.line17bMet ? '✓ Met' : 'Not Met'}</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Form 990 Schedule A, Part III (§ 509(a)(2))</h2>
          <p class="card-subtitle">Dual-Test Schedule for Fee-for-Service &amp; Broadly Supported Charities — Columns (a) ${taxYear - 4} through (e) ${taxYear} &amp; (f) Total</p>
        </div>
        <span class="badge ${p3Pass ? 'badge-success' : 'badge-danger'}">${escapeHtml(formatClassificationLabel(partIII.classification))}</span>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Schedule A Part III Line</th>
              ${yearCols.map((yc) => `<th class="th-num">${escapeHtml(yc)}</th>`).join('')}
              <th class="th-num">(f) Total</th>
            </tr>
          </thead>
          <tbody>
            <tr class="section-row"><td colspan="7">Section A. Public Support</td></tr>
            <tr><td>Line 1 — Gifts, grants, contributions &amp; membership fees</td>${renderYearCells(partIII.annualLine1)}<td class="td-num">${fmtMoney(partIII.line1)}</td></tr>
            <tr><td>Line 2 — Gross receipts from admissions, services &amp; gov contracts</td>${renderYearCells(partIII.annualLine2)}<td class="td-num">${fmtMoney(partIII.line2)}</td></tr>
            <tr><td>Line 3 — Gross receipts from non-§ 513 unrelated activities</td>${renderYearCells(partIII.annualLine3)}<td class="td-num">${fmtMoney(partIII.line3)}</td></tr>
            <tr><td>Line 4 — Tax revenues levied for organization’s benefit</td>${renderYearCells(partIII.annualLine4)}<td class="td-num">${fmtMoney(partIII.line4)}</td></tr>
            <tr><td>Line 5 — Value of services/facilities furnished by gov unit</td>${renderYearCells(partIII.annualLine5)}<td class="td-num">${fmtMoney(partIII.line5)}</td></tr>
            <tr class="total-row"><td>Line 6 — Total (Lines 1 through 5)</td>${renderYearCells(partIII.annualLine6)}<td class="td-num">${fmtMoney(partIII.line6)}</td></tr>
            <tr><td>Line 7a — Amounts received from Disqualified Persons (100% barred)</td>${renderBlankYearCells()}<td class="td-num">(${fmtMoney(partIII.line7a)})</td></tr>
            <tr><td>Line 7b — Non-DQ payor receipts exceeding greater of $5k or 1%</td>${renderBlankYearCells()}<td class="td-num">(${fmtMoney(partIII.line7b)})</td></tr>
            <tr class="total-row"><td>Line 8 — Public Support (Line 6 minus Line 7c)</td>${renderBlankYearCells()}<td class="td-num">${fmtMoney(partIII.line8)}</td></tr>

            <tr class="section-row"><td colspan="7">Section B. Total Support</td></tr>
            <tr><td>Line 9 — Amounts from Line 6</td>${renderYearCells(partIII.annualLine6)}<td class="td-num">${fmtMoney(partIII.line6)}</td></tr>
            <tr><td>Line 10a — Gross investment income (IRC § 509(e))</td>${renderYearCells(partIII.annualLine10a)}<td class="td-num">${fmtMoney(partIII.line10a)}</td></tr>
            <tr><td>Line 10b — Post-June 30, 1975 UBTI (§ 512 less § 511 tax)</td>${renderYearCells(partIII.annualLine10b)}<td class="td-num">${fmtMoney(partIII.line10b)}</td></tr>
            <tr><td>Line 11 — Total Investment + Post-1975 UBTI (Lines 10a + 10b)</td>${renderYearCells(partIII.annualLine11)}<td class="td-num">${fmtMoney(partIII.line11)}</td></tr>
            <tr><td>Line 12 — Other income</td>${renderYearCells(partIII.annualLine12)}<td class="td-num">${fmtMoney(partIII.line12)}</td></tr>
            <tr class="total-row"><td>Line 13 — Total Support (Denominator)</td>${renderYearCells(partIII.annualLine13)}<td class="td-num">${fmtMoney(partIII.line13)}</td></tr>
            <tr><td>Annual Major-Payor Cap — max($5,000, 1% of Line 13)</td>${renderYearCells(partIII.annualCap)}<td class="td-num">—</td></tr>

            <tr class="section-row"><td colspan="7">Section C &amp; D. Dual-Test Percentages</td></tr>
            <tr><td colspan="6">Line 14 — First 5 years safe harbor active?</td><td class="td-num">${state.org.withinFirst5Years ? 'Yes' : 'No'}</td></tr>
            <tr class="total-row"><td colspan="6">Line 15 — Public support percentage (must be &gt; 33⅓%)</td><td class="td-num">${fmtPct(partIII.line15)}</td></tr>
            <tr class="total-row"><td colspan="6">Line 17 — Investment + UBTI percentage (must be ≤ 33⅓%)</td><td class="td-num">${fmtPct(partIII.line17)}</td></tr>
            <tr><td colspan="6">Line 19a / 19b — Current / Prior year dual test</td><td class="td-num">${partIII.line19aMet ? '✓ Current Met' : partIII.line19bMet ? '✓ Prior-Yr Safe Harbor' : 'Not Met'}</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Part II Sub-Schedule: 2% Cap by Attribution Group</h3>
            <p class="card-subtitle">2% Ceiling: <strong class="num">${fmtMoney(partII.twoPercentCap)}</strong> • Spouses, family &amp; &gt;35% entities share one cap</p>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Donor / Attribution Group</th>
                <th>Status</th>
                <th class="th-num">5-Yr Giving</th>
                <th class="th-num">Allowable</th>
                <th class="th-num">Line 5 Excess</th>
              </tr>
            </thead>
            <tbody>
              ${
                partII.capSchedule.length === 0
                  ? `<tr><td colspan="5" style="text-align:center;color:#526071;">No 2%-capped donors or groups.</td></tr>`
                  : partII.capSchedule
                      .map(
                        (g) => `
                      <tr>
                        <td>
                          <strong>${escapeHtml(g.name)}</strong>
                          ${g.sources.length > 1 ? `<div class="field-help">${escapeHtml(g.sources.join(', '))}</div>` : ''}
                        </td>
                        <td>${g.isDisqualifiedPerson ? '<span class="badge badge-danger">DQ Person</span>' : '<span class="badge badge-neutral">Non-DQ</span>'}</td>
                        <td class="td-num">${fmtMoney(g.totalFiveYear)}</td>
                        <td class="td-num">${fmtMoney(g.allowable)}</td>
                        <td class="td-num">${fmtMoney(g.excess)}</td>
                      </tr>
                    `
                      )
                      .join('')
              }
              <tr class="total-row">
                <td colspan="2">Total Part II Capped Donors / Groups</td>
                <td class="td-num">${fmtMoney(partII.capSchedule.reduce((a, b) => a + b.totalFiveYear, 0))}</td>
                <td class="td-num">${fmtMoney(partII.capSchedule.reduce((a, b) => a + b.allowable, 0))}</td>
                <td class="td-num">${fmtMoney(partII.line5)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Part III Sub-Schedule: Non-DQ Major Payors ($5k / 1%)</h3>
            <p class="card-subtitle">Disqualified Persons are already 100% excluded on Line 7a and are never double-counted here</p>
          </div>
        </div>
        <div class="table-wrap">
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
              ${
                partIII.majorPayorsSchedule.length === 0
                  ? `<tr><td colspan="4" style="text-align:center;color:#526071;">No non-DQ major payor gross receipts.</td></tr>`
                  : partIII.majorPayorsSchedule
                      .map(
                        (p) => `
                      <tr>
                        <td><strong>${escapeHtml(p.name)}</strong></td>
                        <td class="td-num">${fmtMoney(p.fiveYearTotal)}</td>
                        <td class="td-num">${fmtMoney(p.allowable)}</td>
                        <td class="td-num">${fmtMoney(p.totalExcess)}</td>
                      </tr>
                    `
                      )
                      .join('')
              }
              <tr class="total-row">
                <td>Total Non-DQ Major Payors (Exclusions: Cap Gains ${fmtMoney(exclusions.capitalGains)}, Unusual Grants ${fmtMoney(exclusions.unusualGrants)})</td>
                <td class="td-num">${fmtMoney(partIII.majorPayorsSchedule.reduce((a, b) => a + b.fiveYearTotal, 0))}</td>
                <td class="td-num">${fmtMoney(partIII.majorPayorsSchedule.reduce((a, b) => a + b.allowable, 0))}</td>
                <td class="td-num">${fmtMoney(partIII.line7b)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  `;
}
