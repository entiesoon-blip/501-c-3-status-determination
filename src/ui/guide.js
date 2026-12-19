import { escapeHtml } from './format.js';

export function renderGuide(state, audit, dqChecker) {
  const q = dqChecker || {
    role: 'none',
    familyRel: 'none',
    ownershipPct: 0,
    lifetimeAmt: 0,
    totalInceptionContrib: Math.max(100000, audit?.lifetime?.totalContributions || 0),
  };

  const twoPct = 0.02 * (Number(q.totalInceptionContrib) || 0);
  const isSC = Number(q.lifetimeAmt) > 5000 && Number(q.lifetimeAmt) > twoPct;
  const isManager = q.role === 'officer_director';
  const is20Owner = q.role === 'owner_20';
  const isFamilyIncluded = ['spouse', 'ancestor', 'descendant', 'descendant_spouse'].includes(q.familyRel);
  const is35Entity = Number(q.ownershipPct) > 35;
  const isDQ = isSC || isManager || is20Owner || isFamilyIncluded || is35Entity;

  const reasons = [];
  if (isSC) reasons.push('Exceeds $5,000 AND 2% of lifetime inception contributions (§ 507(d)(2))');
  if (isManager) reasons.push('Officer, Director, Trustee, or similar authority (§ 4946(b))');
  if (is20Owner) reasons.push('>20% owner of an entity that is a Substantial Contributor (§ 4946(a)(1)(C))');
  if (isFamilyIncluded) reasons.push('Included family member under § 4946(d)');
  if (is35Entity) reasons.push('Entity >35% owned by Disqualified Persons (§ 4946(a)(1)(E)-(G))');

  return `
    <section class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Interactive IRC § 4946 Disqualified Person Screener</h2>
            <p class="card-subtitle">Quickly screen whether a donor, vendor, board relative, or corporate sponsor is a Disqualified Person</p>
          </div>
        </div>

        <div class="form-grid" style="margin-bottom:14px;">
          <div class="field">
            <label for="dq-role">Governance / Ownership Role</label>
            <select id="dq-role" data-dq-field="role">
              <option value="none" ${q.role === 'none' ? 'selected' : ''}>None (Outside Individual / Entity)</option>
              <option value="officer_director" ${q.role === 'officer_director' ? 'selected' : ''}>Officer, Director, Trustee, or Executive</option>
              <option value="owner_20" ${q.role === 'owner_20' ? 'selected' : ''}>&gt;20% Owner of a Substantial Contributor Entity</option>
            </select>
          </div>

          <div class="field">
            <label for="dq-family">Family Relationship to a Category 1–3 Person</label>
            <select id="dq-family" data-dq-field="familyRel">
              <option value="none" ${q.familyRel === 'none' ? 'selected' : ''}>None / Unrelated</option>
              <option value="spouse" ${q.familyRel === 'spouse' ? 'selected' : ''}>Spouse (Included)</option>
              <option value="ancestor" ${q.familyRel === 'ancestor' ? 'selected' : ''}>Parent / Grandparent / Ancestor (Included)</option>
              <option value="descendant" ${q.familyRel === 'descendant' ? 'selected' : ''}>Child / Grandchild / Great-Grandchild (Included)</option>
              <option value="descendant_spouse" ${q.familyRel === 'descendant_spouse' ? 'selected' : ''}>Spouse of Child / Grandchild / Great-Grandchild (Included)</option>
              <option value="sibling" ${q.familyRel === 'sibling' ? 'selected' : ''}>Sibling — Brother or Sister (EXCLUDED under § 4946(d))</option>
              <option value="extended" ${q.familyRel === 'extended' ? 'selected' : ''}>Aunt, Uncle, Niece, Nephew, or Cousin (EXCLUDED)</option>
            </select>
          </div>

          <div class="field">
            <label for="dq-own">Combined Ownership by DPs if Entity (%)</label>
            <input type="number" id="dq-own" data-dq-num="ownershipPct" min="0" max="100" value="${Number(q.ownershipPct) || 0}" />
          </div>

          <div class="field">
            <label for="dq-life">Cumulative Lifetime Contributions ($)</label>
            <input type="number" id="dq-life" data-dq-num="lifetimeAmt" min="0" step="500" value="${Number(q.lifetimeAmt) || 0}" />
          </div>

          <div class="field" style="grid-column:1 / -1;">
            <label for="dq-inc">Organization Total Lifetime Contributions Since Inception ($)</label>
            <input type="number" id="dq-inc" data-dq-num="totalInceptionContrib" min="0" step="1000" value="${Number(q.totalInceptionContrib) || 0}" />
          </div>
        </div>

        <div class="alert-item ${isDQ ? 'danger' : 'success'}">
          <div class="alert-title">${isDQ ? '⚠️ STATUTORY DISQUALIFIED PERSON (IRC § 4946)' : '✓ NOT A DISQUALIFIED PERSON'}</div>
          <div class="alert-detail">
            ${
              isDQ
                ? `Triggered by: ${escapeHtml(reasons.join('; '))}. In Part III, 100% of gifts and service fees are barred on Line 7a; in Part II, aggregate with related family/entities under one 2% cap.`
                : q.familyRel === 'sibling' || q.familyRel === 'extended'
                ? 'Note: Under IRC § 4946(d), siblings, aunts, uncles, nieces, nephews, and cousins are statutorily EXCLUDED from Disqualified Person family attribution (unless they independently qualify as a manager or substantial contributor).'
                : 'Does not trigger any of the 5 statutory § 4946(a)(1) categories based on the inputs above.'
            }
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">IRC § 4946 &amp; § 507(d)(2) Statutory Reference</h2>
            <p class="card-subtitle">Key distinctions between Schedule A Part II and Part III</p>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Rule / Category</th>
                <th>Schedule A Part II (§ 170(b)(1)(A)(vi))</th>
                <th>Schedule A Part III (§ 509(a)(2))</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Disqualified Persons</strong></td>
                <td>Allowed in numerator up to 2% of 5-year support (family &amp; controlled entities aggregated into ONE 2% cap).</td>
                <td><strong>100% barred from numerator (Line 7a)</strong> for both gifts and service fees, while staying in denominator.</td>
              </tr>
              <tr>
                <td><strong>Substantial Contributor (§ 507(d)(2))</strong></td>
                <td>N/A — Part II caps every non-exempt donor at 2% of 5-year support regardless of lifetime giving.</td>
                <td>&gt; $5,000 AND &gt; 2% of cumulative inception gifts. Permanent unless 10-yr § 507(d)(2)(C) relief applies (zero gifts/roles + IRS insignificant determination).</td>
              </tr>
              <tr>
                <td><strong>Grants from Other Public Charities</strong></td>
                <td>§ 170(b)(1)(A)(vi) &amp; Gov grants = 100% uncapped (unless earmarked). <strong>§ 509(a)(2)/(3) grants = 2% capped!</strong></td>
                <td>§ 509(a)(1), (2), (3) orgs are excluded from Substantial Contributor status (§ 1.507-6(a)(2)).</td>
              </tr>
              <tr>
                <td><strong>Gross Receipts / Service Fees</strong></td>
                <td>Excluded from Part II; if ≥ 90% of inflows and public gifts &lt; 10%, <strong>Part II is barred</strong> (§ 1.170A-9(f)(7)(iii)).</td>
                <td>Included in Line 2/3; non-DQ payors capped annually at greater of $5,000 or 1% of annual support (Line 7b).</td>
              </tr>
              <tr>
                <td><strong>UBTI</strong></td>
                <td>Line 9: net unrelated business income whether or not regularly carried on.</td>
                <td>Line 10b: § 512 UBTI minus § 511 tax for trades/businesses acquired <strong>after June 30, 1975</strong>.</td>
              </tr>
              <tr>
                <td><strong>Tipping Safe Harbor</strong></td>
                <td colspan="2">First 5 tax years exempt; thereafter passing in either current OR prior year preserves status (tips after 2 consecutive failures).</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  `;
}
