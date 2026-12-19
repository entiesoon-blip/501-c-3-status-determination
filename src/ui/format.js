export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function fmtMoney(val) {
  const n = Number(val) || 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(n);
}

export function fmtPct(ratio) {
  const n = Number(ratio) || 0;
  return `${(n * 100).toFixed(2)}%`;
}

const CLASSIFICATION_LABELS = {
  FIRST_5_YEARS: 'First 5 Years Safe Harbor',
  QUALIFIED_33_PERCENT: 'Qualified (≥ 33⅓%)',
  QUALIFIED_PRIOR_YEAR: 'Prior-Year Safe Harbor (Ln 16b / 19b)',
  QUALIFIED_PRIOR_YEAR_FC: 'Prior-Year 10% F&C Safe Harbor (Ln 17b)',
  QUALIFIED_10_PERCENT_FC: 'Qualified (10% Facts & Circumstances)',
  CONDITIONAL_10_PERCENT_FC: 'Conditional ≥ 10% (Checklist Incomplete)',
  BARRED_GROSS_RECEIPTS: 'Barred (§ 1.170A-9(f)(7)(iii))',
  FAILED_PART_II: 'Failed Part II',
  QUALIFIED_509A2: 'Qualified (§ 509(a)(2))',
  FAILED_PART_III: 'Failed Part III',
};

export function formatClassificationLabel(code) {
  return CLASSIFICATION_LABELS[code] || code;
}

export function fmtMoneyCompact(val) {
  const n = Number(val) || 0;
  const abs = Math.abs(n);
  if (abs >= 1e9) return `$${(n / 1e9).toFixed(1).replace(/\.0$/, '')}B`;
  if (abs >= 1e6) return `$${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
  if (abs >= 1e4) return `$${(n / 1e3).toFixed(0)}k`;
  return fmtMoney(n);
}

export function renderThresholdBarSvg(ratio, threshold, invert = false) {
  const pct = Math.max(0, Math.min(1, ratio || 0));
  const mark = Math.max(0, Math.min(1, threshold || 1 / 3));
  const pass = invert ? pct <= mark : pct >= mark;
  const fill = pass ? '#047857' : pct >= 0.1 && !invert ? '#b45309' : '#b91c1c';
  const widthPct = (pct * 100).toFixed(1);
  const markPct = (mark * 100).toFixed(1);

  return `
    <svg viewBox="0 0 220 22" width="100%" height="22" role="img" aria-label="Threshold bar ${fmtPct(pct)}">
      <rect x="0" y="6" width="220" height="10" rx="5" fill="#e2e8f0" />
      <rect x="0" y="6" width="${(pct * 220).toFixed(1)}" height="10" rx="5" fill="${fill}" />
      <line x1="${(mark * 220).toFixed(1)}" y1="2" x2="${(mark * 220).toFixed(1)}" y2="20" stroke="#0f2942" stroke-width="2" stroke-dasharray="2,2" />
      <title>${widthPct}% vs ${markPct}% threshold</title>
    </svg>
  `;
}

export function renderFiveYearChartSvg(audit) {
  const taxYear = Number(audit?.org?.taxYear) || 2026;
  const labels = [0, 1, 2, 3, 4].map((i) => `${taxYear - 4 + i} (Yr ${i + 1})`);
  const seriesContrib = audit.partII.annualLine4;
  const seriesFees = audit.partII.annualLine12;
  const seriesInvUbti = audit.partIII.annualLine11;
  const seriesOther = audit.partII.annualLine10 || [0, 0, 0, 0, 0];

  const totals = labels.map(
    (_, i) => seriesContrib[i] + seriesFees[i] + seriesInvUbti[i] + seriesOther[i]
  );
  const maxVal = Math.max(100, ...totals);

  const w = 620;
  const h = 215;
  const padL = 66;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const barW = 54;
  const gap = (plotW - barW * 5) / 4;

  const yTicks = [0, 0.5, 1];
  const gridLines = yTicks
    .map((t) => {
      const y = padT + plotH * (1 - t);
      const val = fmtMoneyCompact(maxVal * t);
      return `
        <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#e2e8f0" stroke-width="1" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="#526071">${escapeHtml(val)}</text>
      `;
    })
    .join('');

  const bars = labels
    .map((lbl, i) => {
      const x = padL + i * (barW + gap);
      const cVal = seriesContrib[i];
      const fVal = seriesFees[i];
      const invVal = seriesInvUbti[i];
      const othVal = seriesOther[i];

      const cH = (cVal / maxVal) * plotH;
      const fH = (fVal / maxVal) * plotH;
      const invH = (invVal / maxVal) * plotH;
      const othH = (othVal / maxVal) * plotH;

      const yC = padT + plotH - cH;
      const yF = yC - fH;
      const yInv = yF - invH;
      const yOth = yInv - othH;

      return `
        <g>
          <rect x="${x}" y="${yC}" width="${barW}" height="${cH}" fill="#1d4ed8">
            <title>${lbl} Contributions &amp; Gov Support: ${fmtMoney(cVal)}</title>
          </rect>
          <rect x="${x}" y="${yF}" width="${barW}" height="${fH}" fill="#047857">
            <title>${lbl} Program &amp; Service Fees: ${fmtMoney(fVal)}</title>
          </rect>
          <rect x="${x}" y="${yInv}" width="${barW}" height="${invH}" fill="#d97706">
            <title>${lbl} Investment &amp; Post-1975 UBTI: ${fmtMoney(invVal)}</title>
          </rect>
          <rect x="${x}" y="${yOth}" width="${barW}" height="${othH}" fill="#64748b">
            <title>${lbl} Other Income: ${fmtMoney(othVal)}</title>
          </rect>
          <text x="${x + barW / 2}" y="${h - 12}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#334155">${escapeHtml(lbl)}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" height="215" role="img" aria-label="5-Year Support Composition Chart">
      ${gridLines}
      ${bars}
    </svg>
    <div style="display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:#526071;margin-top:6px;">
      <span><span style="display:inline-block;width:10px;height:10px;background:#1d4ed8;border-radius:2px;margin-right:5px;"></span>Gifts, Grants &amp; Gov Support</span>
      <span><span style="display:inline-block;width:10px;height:10px;background:#047857;border-radius:2px;margin-right:5px;"></span>Exempt-Function Gross Receipts</span>
      <span><span style="display:inline-block;width:10px;height:10px;background:#d97706;border-radius:2px;margin-right:5px;"></span>Investment &amp; Post-1975 UBTI</span>
      <span><span style="display:inline-block;width:10px;height:10px;background:#64748b;border-radius:2px;margin-right:5px;"></span>Other Income</span>
    </div>
  `;
}
