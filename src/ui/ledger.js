import { REVENUE_TYPES, UNUSUAL_GRANT_CRITERIA } from '../engine/constants.js';
import { escapeHtml, fmtMoney } from './format.js';

export function renderLedger(state, audit) {
  const { org } = state;
  const { lifetime, partII } = audit;
  const yearHeaders = [0, 1, 2, 3, 4].map(
    (i) => `Year ${i + 1} (${Number(org.taxYear) - 4 + i})`
  );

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

      <div class="table-wrap">
        <table class="ledger-table">
          <thead>
            <tr>
              <th style="min-width:170px;">Payer / Contributor Name</th>
              <th style="min-width:210px;">Payment / Revenue Type &amp; Flags</th>
              <th style="min-width:140px;">Attribution Group ID</th>
              ${yearHeaders.map((yh) => `<th class="th-num">${escapeHtml(yh)}</th>`).join('')}
              <th class="th-num">5-Yr Total</th>
              <th class="th-num">Lifetime Giving</th>
              <th style="min-width:185px;">Audit Status (Part II / III)</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${
              audit.rows.length === 0
                ? `<tr><td colspan="12" style="text-align:center;padding:24px;color:#526071;">No rows yet. Click "+ Add Contributor / Payor" or load a preset from the Dashboard.</td></tr>`
                : audit.rows
                    .map((r, idx) => {
                      const showEarmark = r.rawType === 'gov_grant' || r.rawType === 'pc_170_grant';
                      const showUG = r.rawType === 'unusual_grant';

                      const dqBadge = r.isDisqualifiedPerson
                        ? `<span class="badge badge-danger" title="100% excluded from Part III Line 7a">DQ Person (§ 4946)</span>`
                        : `<span class="badge badge-success">Non-DQ</span>`;

                      const scBadge = r.isSubstantialContributor
                        ? `<span class="badge badge-warning">Subst. Contrib.</span>`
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

                      return `
                        <tr data-row-index="${idx}">
                          <td>
                            <input type="text" data-row-field="name" data-idx="${idx}" value="${escapeHtml(state.rows[idx].name)}" placeholder="Legal name" />
                            <div class="ledger-row-flags" style="margin-top:6px;">
                              <label class="mini-check" title="Officer, Director, Trustee, or Key Insider under IRC § 4946(a)(1)(B)">
                                <input type="checkbox" data-row-bool="isInsider" data-idx="${idx}" ${state.rows[idx].isInsider ? 'checked' : ''} />
                                Insider / Trustee
                              </label>
                              <label class="mini-check" title="Donor exceeded >$5,000 and >2% in any prior tax year (Once SC, Always SC)">
                                <input type="checkbox" data-row-bool="priorSubstantialContributor" data-idx="${idx}" ${state.rows[idx].priorSubstantialContributor ? 'checked' : ''} />
                                Prior SC
                              </label>
                              ${
                                state.rows[idx].priorSubstantialContributor || r.isSubstantialContributor
                                  ? `<label class="mini-check" title="IRC § 507(d)(2)(C): 10 yrs zero gifts, zero governance roles, and IRS insignificant determination">
                                      <input type="checkbox" data-row-bool="terminated507d2C" data-idx="${idx}" ${state.rows[idx].terminated507d2C ? 'checked' : ''} />
                                      10-Yr Relief
                                    </label>`
                                  : ''
                              }
                            </div>
                          </td>
                          <td>
                            <select data-row-field="type" data-idx="${idx}">
                              ${Object.values(REVENUE_TYPES)
                                .map(
                                  (rt) =>
                                    `<option value="${escapeHtml(rt.id)}" ${state.rows[idx].type === rt.id ? 'selected' : ''}>${escapeHtml(rt.label)}</option>`
                                )
                                .join('')}
                            </select>
                            ${
                              showEarmark
                                ? `<div style="margin-top:5px;">
                                    <label class="mini-check" title="Treas. Reg. § 1.170A-9(f)(6)(v): Earmarked pass-through grants lose exemption from the 2% cap">
                                      <input type="checkbox" data-row-bool="isEarmarked" data-idx="${idx}" ${state.rows[idx].isEarmarked ? 'checked' : ''} />
                                      Earmarked by outside donor (2% capped)
                                    </label>
                                  </div>`
                                : ''
                            }
                            ${
                              showUG
                                ? `<div class="ug-box">
                                    <strong style="font-size:11px;color:#0f2942;">Unusual Grant 4-Factor Test:</strong>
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
                          </td>
                          <td>
                            <input type="text" data-row-field="attributionGroup" data-idx="${idx}" value="${escapeHtml(state.rows[idx].attributionGroup || '')}" placeholder="e.g. Smith Family" title="Group spouses, ancestors, descendants, and >35% controlled entities into one 2% cap & DQ pool" />
                          </td>
                          ${[0, 1, 2, 3, 4]
                            .map(
                              (yi) => `
                            <td class="td-num">
                              <input type="number" min="0" step="100" data-row-year="${yi}" data-idx="${idx}" value="${Number(state.rows[idx].years?.[yi]) || 0}" />
                            </td>
                          `
                            )
                            .join('')}
                          <td class="td-num"><strong>${fmtMoney(r.fiveYearTotal)}</strong></td>
                          <td class="td-num">
                            <input type="number" min="0" step="100" data-row-num="lifetimeGiving" data-idx="${idx}" value="${Number(state.rows[idx].lifetimeGiving) || 0}" />
                          </td>
                          <td>
                            <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:4px;">
                              ${dqBadge} ${scBadge}
                            </div>
                            <div style="font-size:11.5px;color:#526071;">
                              ${excessBits.length > 0 ? escapeHtml(excessBits.join(' • ')) : 'Fully Credited'}
                            </div>
                          </td>
                          <td>
                            <button type="button" class="btn btn-danger-ghost btn-sm" data-action="delete-row" data-idx="${idx}" title="Remove row">✕</button>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>
    </section>
  `;
}
