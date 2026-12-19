import { REVENUE_TYPES, UNUSUAL_GRANT_CRITERIA } from '../engine/constants.js';
import { escapeHtml, fmtMoney } from './format.js';

export function renderLedger(state, audit, uiOpts = {}) {
  const { org } = state;
  const { lifetime, partII } = audit;
  const searchQuery = String(uiOpts.ledgerSearch || '').trim().toLowerCase();
  const grantGuideOpen = Boolean(uiOpts.grantGuideOpen);
  const yearHeaders = [0, 1, 2, 3, 4].map(
    (i) => `Yr ${i + 1} (${Number(org.taxYear) - 4 + i})`
  );

  const revenueGroups = [];
  for (const rt of Object.values(REVENUE_TYPES)) {
    let grp = revenueGroups.find((g) => g.label === rt.group);
    if (!grp) {
      grp = { label: rt.group, items: [] };
      revenueGroups.push(grp);
    }
    grp.items.push(rt);
  }

  const indexedRows = audit.rows.map((r, idx) => ({ r, idx }));
  const filteredRows = searchQuery
    ? indexedRows.filter(({ r }) => {
        const hay = `${r.name} ${r.attributionGroup} ${r.typeMeta.label} ${r.typeMeta.shortLabel}`.toLowerCase();
        return hay.includes(searchQuery);
      })
    : indexedRows;

  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Contributor &amp; Payor Audit Ledger (Unlimited Rows)</h2>
          <p class="card-subtitle">
            Part II 2% Cap: <strong class="num">${fmtMoney(partII.twoPercentCap)}</strong> &nbsp;|&nbsp;
            Lifetime § 507(d)(2) Benchmark (2% of ${fmtMoney(lifetime.totalContributions)}): <strong class="num">${fmtMoney(lifetime.twoPercentBenchmark)}</strong> (must also exceed $5,000)
          </p>
        </div>
        <div class="btn-group" style="align-items:center;">
          ${
            audit.rows.length > 3
              ? `<input type="search" id="ledger-search-input" data-ui-field="ledgerSearch" value="${escapeHtml(uiOpts.ledgerSearch || '')}" placeholder="Filter rows…" style="width:190px;padding:5px 9px;font-size:12.5px;" aria-label="Filter contributor and payor rows" />`
              : ''
          }
          <button type="button" class="btn btn-primary btn-sm" data-action="add-row">+ Add Contributor / Payor</button>
        </div>
      </div>

      <details class="grant-guide-panel" id="grant-guide-details" ${grantGuideOpen ? 'open' : ''}>
        <summary>
          <span>Which Grant Option Should I Choose? (Public Charity Box 7 vs. Box 10/12, Private Foundations &amp; Earmarked Pass-Throughs)</span>
        </summary>
        <div class="grant-guide-body">
          <div class="table-wrap" style="margin-bottom:10px;">
            <table>
              <thead>
                <tr>
                  <th>Grantor’s Tax Filing / Schedule A Part I Box</th>
                  <th>Option to Pick in Dropdown</th>
                  <th>Part II (2% Cap)</th>
                  <th>Part III (DQ Status)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Form 990 Schedule A, Box 7</strong> (<code>§ 170(b)(1)(A)(vi)</code> — Community Foundations, United Way, DAF sponsors)</td>
                  <td><strong>Public Charity Grant — § 170(b)(1)(A)(vi) (Box 7)</strong></td>
                  <td>100% Exempt (unless earmarked)</td>
                  <td>Never Disqualified</td>
                </tr>
                <tr>
                  <td><strong>Form 990 Schedule A, Box 10 or Box 12</strong> (<code>§ 509(a)(2)</code> / <code>§ 509(a)(3)</code>) or <strong>Boxes 1–4</strong> (Church/School/Hospital unless also <code>170(b)(1)(A)(vi)</code>)</td>
                  <td><strong>Public Charity Grant — § 509(a)(2)/(3) (Box 10/12)</strong></td>
                  <td>Subject to 2% Cap</td>
                  <td>Exempt from Substantial Contributor (<code>§ 1.507-6(a)(2)</code>)</td>
                </tr>
                <tr>
                  <td><strong>Form 990-PF</strong> filer (Private Foundation)</td>
                  <td><strong>Private Foundation Grant</strong></td>
                  <td>Subject to 2% Cap</td>
                  <td>Can become Substantial Contributor / DQ (&gt;$5k &amp; &gt;2%)</td>
                </tr>
                <tr>
                  <td>Federal / State / Local Agency (<strong>Box 6</strong> / <code>§ 170(c)(1)</code>)</td>
                  <td><strong>Governmental Grant</strong> (public benefit) or <strong>Gov Fee-for-Service Contract</strong> (direct services to agency)</td>
                  <td>Grant: 100% Exempt • Contract: Excluded</td>
                  <td>Grant: 100% Permitted • Contract: $5k/1% Cap</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="grant-guide-notes">
            <div><strong>How to check a grantor in 30 seconds:</strong> Look up the grantor on <a href="https://apps.irs.gov/app/eos/" target="_blank" rel="noopener noreferrer">IRS Tax Exempt Organization Search (TEOS)</a> and open their latest Form 990 → <em>Schedule A, Part I</em> to see whether Box 7, Box 10, or Box 12 is checked (or check their IRS determination letter).</div>
            <div><strong>Conservative default:</strong> If you are unsure whether a public charity grantor is Box 7 or Box 10/12, choose <strong>Public Charity Grant — § 509(a)(2)/(3) (Box 10/12)</strong> until you confirm Box 7 — it applies the stricter 2% Part II cap without overstating public support.</div>
            <div><strong>What “Earmarked Pass-Through” means:</strong> Under Treas. Reg. § 1.170A-9(f)(6)(v), if an original donor gave funds to a community foundation or government agency with a binding legal requirement to pass them straight to your org, check <em>Earmarked pass-through</em> so the 2% cap applies. Standard Donor-Advised Fund (DAF) grants where the sponsor keeps legal discretion are <strong>not</strong> earmarked.</div>
          </div>
        </div>
      </details>

      <div class="ledger-list">
        ${
          audit.rows.length === 0
            ? `<div class="ledger-empty">No rows yet. Click "+ Add Contributor / Payor" or use the AI Worksheet Importer.</div>`
            : filteredRows.length === 0
            ? `<div class="ledger-empty">No rows match "${escapeHtml(uiOpts.ledgerSearch || '')}".</div>`
            : filteredRows
                .map(({ r, idx }) => {
                  const rowState = state.rows[idx];
                  const isGrossReceipt = r.typeMeta.kind === 'gross_receipt';
                  const showEarmark = r.rawType === 'gov_grant' || r.rawType === 'pc_170_grant';
                  const showUG = r.rawType === 'unusual_grant';
                  const showSpouse =
                    Boolean((rowState.attributionGroup || '').trim()) && r.typeMeta.eligibleForSC;

                  const dqBadge = r.isDisqualifiedPerson
                    ? `<span class="badge badge-danger" title="100% excluded from Part III Line 7a">DQ Person (§ 4946)</span>`
                    : `<span class="badge badge-success">Non-DQ</span>`;

                  const scBadge = r.isSubstantialContributor
                    ? `<span class="badge badge-warning">Substantial Contributor</span>`
                    : '';

                  const excessBits = [];
                  if (r.partIIGroupExcess > 0) {
                    if (r.partIIGroupMemberCount > 1) {
                      excessBits.push(
                        `Group Part II Excess: ${fmtMoney(r.partIIGroupExcess)} (${r.partIIGroupMemberCount} rows)`
                      );
                    } else {
                      excessBits.push(`Part II Excess: ${fmtMoney(r.partIIExcessPreview)}`);
                    }
                  }
                  if (r.partIIIExcluded7a > 0) {
                    excessBits.push(`Part III Ln 7a: ${fmtMoney(r.partIIIExcluded7a)}`);
                  }
                  if (r.partIIIPayorTotalExcess > 0) {
                    if (r.partIIIPayorRowCount > 1) {
                      excessBits.push(
                        `Payor Part III Ln 7b: ${fmtMoney(r.partIIIPayorTotalExcess)} (${r.partIIIPayorRowCount} rows)`
                      );
                    } else {
                      excessBits.push(`Part III Ln 7b: ${fmtMoney(r.partIIIExcluded7b)}`);
                    }
                  }
                  if (r.unusualGrantDisqualified) {
                    excessBits.push('Unusual Grant Failed 4-Factor Test');
                  } else if (r.effectiveType === 'unusual_grant') {
                    excessBits.push('Excluded as Qualified Unusual Grant');
                  }

                  return `
                    <article class="ledger-item" data-row-index="${idx}">
                      <div class="ledger-item-top">
                        <div class="ledger-field">
                          <label for="row-name-${idx}">Payer / Contributor Name</label>
                          <input type="text" id="row-name-${idx}" data-row-field="name" data-idx="${idx}" value="${escapeHtml(rowState.name)}" placeholder="Legal name" />
                        </div>

                        <div class="ledger-field">
                          <label for="row-type-${idx}">Payment / Revenue Type</label>
                          <select id="row-type-${idx}" data-row-field="type" data-idx="${idx}">
                            ${revenueGroups
                              .map(
                                (grp) => `
                              <optgroup label="${escapeHtml(grp.label)}">
                                ${grp.items
                                  .map(
                                    (rt) =>
                                      `<option value="${escapeHtml(rt.id)}" ${rowState.type === rt.id ? 'selected' : ''}>${escapeHtml(rt.label)}</option>`
                                  )
                                  .join('')}
                              </optgroup>
                            `
                              )
                              .join('')}
                          </select>
                        </div>

                        <div class="ledger-field">
                          <label for="row-group-${idx}">Attribution Group ID</label>
                          <input type="text" id="row-group-${idx}" data-row-field="attributionGroup" data-idx="${idx}" value="${escapeHtml(rowState.attributionGroup || '')}" placeholder="e.g. Smith Family" title="Group spouses, ancestors, descendants, and >35% controlled entities into one 2% cap & DQ pool" />
                        </div>

                        <div class="ledger-delete-wrap">
                          <button type="button" class="btn btn-danger-ghost btn-sm" data-action="delete-row" data-idx="${idx}" title="Remove row" aria-label="Remove row ${idx + 1}">✕ Remove</button>
                        </div>
                      </div>

                      <div class="ledger-type-hint">
                        <strong>Rule:</strong> ${escapeHtml((REVENUE_TYPES[rowState.type] || r.typeMeta).help)}
                      </div>

                      <div class="ledger-amounts-grid">
                        ${[0, 1, 2, 3, 4]
                          .map(
                            (yi) => `
                          <div class="ledger-field">
                            <label for="row-${idx}-y${yi}">${escapeHtml(yearHeaders[yi])}</label>
                            <input type="number" id="row-${idx}-y${yi}" min="0" step="100" data-row-year="${yi}" data-idx="${idx}" value="${Number(rowState.years?.[yi]) || 0}" />
                          </div>
                        `
                          )
                          .join('')}

                        <div class="ledger-field">
                          <label>5-Yr Total</label>
                          <div class="ledger-total-box num" id="row-total-${idx}">${fmtMoney(r.fiveYearTotal)}</div>
                        </div>

                        <div class="ledger-field">
                          <label for="row-life-${idx}">Lifetime Giving</label>
                          ${
                            isGrossReceipt
                              ? `<div class="ledger-total-box ledger-na-box" title="Gross receipts / service fees are not contributions under IRC § 507(d)(2)">N/A (Fees)</div>`
                              : `<input type="number" id="row-life-${idx}" min="0" step="100" data-row-num="lifetimeGiving" data-idx="${idx}" value="${Number(rowState.lifetimeGiving) || 0}" />`
                          }
                        </div>
                      </div>

                      ${
                        showUG
                          ? `<div class="ug-box ug-grid">
                              <strong style="font-size:11px;color:#0f2942;grid-column:1 / -1;">Unusual Grant 4-Factor Test (All 4 Required):</strong>
                              ${UNUSUAL_GRANT_CRITERIA.map(
                                (c) => `
                                <label class="mini-check">
                                  <input type="checkbox" data-row-ug="${escapeHtml(c.key)}" data-idx="${idx}" ${r.unusualGrantCriteria[c.key] ? 'checked' : ''} />
                                  <span>${escapeHtml(c.label.split('(')[0].trim())}</span>
                                </label>
                              `
                              ).join('')}
                            </div>`
                          : ''
                      }

                      <div class="ledger-item-footer">
                        <div class="ledger-row-flags">
                          <label class="mini-check" title="Officer, Director, Trustee, or Key Insider under IRC § 4946(a)(1)(B)">
                            <input type="checkbox" data-row-bool="isInsider" data-idx="${idx}" ${rowState.isInsider ? 'checked' : ''} />
                            Insider / Trustee
                          </label>
                          <label class="mini-check" title="Donor exceeded >$5,000 and >2% in any prior tax year (Once a Substantial Contributor, always a Substantial Contributor)">
                            <input type="checkbox" data-row-bool="priorSubstantialContributor" data-idx="${idx}" ${rowState.priorSubstantialContributor ? 'checked' : ''} />
                            Prior Substantial Contributor
                          </label>
                          ${
                            showSpouse
                              ? `<label class="mini-check" title="IRC § 507(d)(2)(B)(ii): Check on both spouses in the same Attribution Group to pool their lifetime contributions for the $5,000 & 2% Substantial Contributor threshold">
                                  <input type="checkbox" data-row-bool="isSpouse" data-idx="${idx}" ${rowState.isSpouse ? 'checked' : ''} />
                                  Spouse Pair (§ 507(d)(2) pool)
                                </label>`
                              : ''
                          }
                          ${
                            rowState.priorSubstantialContributor || r.isSubstantialContributor || rowState.terminated507d2C
                              ? `<label class="mini-check" title="IRC § 507(d)(2)(C): 10 yrs zero gifts, zero governance roles, and IRS insignificant determination">
                                  <input type="checkbox" data-row-bool="terminated507d2C" data-idx="${idx}" ${rowState.terminated507d2C ? 'checked' : ''} />
                                  10-Yr Relief
                                </label>`
                              : ''
                          }
                          ${
                            showEarmark
                              ? `<label class="mini-check" title="Treas. Reg. § 1.170A-9(f)(6)(v): If the original donor legally directed the intermediary to pass these funds to your org, the 2% cap exemption is lost. Standard discretionary Donor-Advised Fund (DAF) grants are NOT earmarked.">
                                  <input type="checkbox" data-row-bool="isEarmarked" data-idx="${idx}" ${rowState.isEarmarked ? 'checked' : ''} />
                                  Earmarked pass-through — original donor legally restricted funds to this org (loses 2% cap exemption; standard discretionary DAFs are not earmarked)
                                </label>`
                              : ''
                          }
                        </div>

                        <div class="ledger-status-wrap">
                          ${dqBadge}
                          ${scBadge}
                          <span class="ledger-status-note">
                            ${excessBits.length > 0 ? escapeHtml(excessBits.join(' • ')) : '✓ Fully Credited'}
                          </span>
                        </div>
                      </div>
                    </article>
                  `;
                })
                .join('')
        }
      </div>

      <div class="ledger-sticky-bar">
        <span class="ledger-sticky-meta num">
          <strong>${audit.rows.length}</strong> ${audit.rows.length === 1 ? 'row' : 'rows'} &nbsp;|&nbsp;
          Part II 2% Cap: <strong>${fmtMoney(partII.twoPercentCap)}</strong>
        </span>
        <button type="button" class="btn btn-primary btn-sm" data-action="add-row">+ Add Contributor / Payor</button>
      </div>
    </section>
  `;
}
