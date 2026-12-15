import { REVENUE_TYPES, UNUSUAL_GRANT_CRITERIA } from '../engine/constants.js';
import { escapeHtml, fmtMoney } from './format.js';

export function renderLedger(state, audit) {
  const { org } = state;
  const { lifetime, partII } = audit;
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
        <button type="button" class="btn btn-primary btn-sm" data-action="add-row">+ Add Contributor / Payor</button>
      </div>

      <div class="ledger-list">
        ${
          audit.rows.length === 0
            ? `<div class="ledger-empty">No rows yet. Click "+ Add Contributor / Payor" or load a preset from the Dashboard.</div>`
            : audit.rows
                .map((r, idx) => {
                  const rowState = state.rows[idx];
                  const showEarmark = r.rawType === 'gov_grant' || r.rawType === 'pc_170_grant';
                  const showUG = r.rawType === 'unusual_grant';

                  const dqBadge = r.isDisqualifiedPerson
                    ? `<span class="badge badge-danger" title="100% excluded from Part III Line 7a">DQ Person (§ 4946)</span>`
                    : `<span class="badge badge-success">Non-DQ</span>`;

                  const scBadge = r.isSubstantialContributor
                    ? `<span class="badge badge-warning">Substantial Contributor</span>`
                    : '';

                  const excessBits = [];
                  if (r.partIIExcessPreview > 0) {
                    excessBits.push(`Part II Excess: ${fmtMoney(r.partIIExcessPreview)}`);
                  }
                  if (r.partIIIExcluded7a > 0) {
                    excessBits.push(`Part III Ln 7a: ${fmtMoney(r.partIIIExcluded7a)}`);
                  }
                  if (r.partIIIExcluded7b > 0) {
                    excessBits.push(`Part III Ln 7b: ${fmtMoney(r.partIIIExcluded7b)}`);
                  }
                  if (r.unusualGrantDisqualified) {
                    excessBits.push('Unusual Grant Failed 4-Factor Test');
                  }

                  const revenueGroups = [];
  for (const rt of Object.values(REVENUE_TYPES)) {
    let grp = revenueGroups.find((g) => g.label === rt.group);
    if (!grp) {
      grp = { label: rt.group, items: [] };
      revenueGroups.push(grp);
    }
    grp.items.push(rt);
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
                          <div class="ledger-total-box num">${fmtMoney(r.fiveYearTotal)}</div>
                        </div>

                        <div class="ledger-field">
                          <label for="row-life-${idx}">Lifetime Giving</label>
                          <input type="number" id="row-life-${idx}" min="0" step="100" data-row-num="lifetimeGiving" data-idx="${idx}" value="${Number(rowState.lifetimeGiving) || 0}" />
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
                            rowState.priorSubstantialContributor || r.isSubstantialContributor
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
    </section>
  `;
}
