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

export function badgeClassForTone(tone) {
  if (tone === 'success') return 'badge-success';
  if (tone === 'warning') return 'badge-warning';
  if (tone === 'danger') return 'badge-danger';
  return 'badge-info';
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
  const labels = ['Year 1 (T-4)', 'Year 2 (T-3)', 'Year 3 (T-2)', 'Year 4 (T-1)', 'Year 5 (T)'];
  const seriesContrib = audit.partII.annualLine4;
  const seriesFees = audit.partII.annualLine12;
  const seriesInvUbti = audit.partIII.annualLine11;

  const totals = labels.map((_, i) => seriesContrib[i] + seriesFees[i] + seriesInvUbti[i]);
  const maxVal = Math.max(100, ...totals);

  const w = 620;
  const h = 210;
  const padL = 56;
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
      const val = fmtMoney(maxVal * t);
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

      const cH = (cVal / maxVal) * plotH;
      const fH = (fVal / maxVal) * plotH;
      const invH = (invVal / maxVal) * plotH;

      const yC = padT + plotH - cH;
      const yF = yC - fH;
      const yInv = yF - invH;

      return `
        <g>
          <rect x="${x}" y="${yC}" width="${barW}" height="${cH}" fill="#1d4ed8">
            <title>${lbl} Contributions & Gov Support: ${fmtMoney(cVal)}</title>
          </rect>
          <rect x="${x}" y="${yF}" width="${barW}" height="${fH}" fill="#047857">
            <title>${lbl} Program & Service Fees: ${fmtMoney(fVal)}</title>
          </rect>
          <rect x="${x}" y="${yInv}" width="${barW}" height="${invH}" fill="#d97706">
            <title>${lbl} Investment & UBTI: ${fmtMoney(invVal)}</title>
          </rect>
          <text x="${x + barW / 2}" y="${h - 12}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#334155">${escapeHtml(lbl)}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" height="210" role="img" aria-label="5-Year Support Composition Chart">
      ${gridLines}
      ${bars}
    </svg>
    <div style="display:flex;gap:16px;flex-wrap:wrap;font-size:12px;color:#526071;margin-top:6px;">
      <span><span style="display:inline-block;width:10px;height:10px;background:#1d4ed8;border-radius:2px;margin-right:5px;"></span>Gifts, Grants &amp; Gov Support</span>
      <span><span style="display:inline-block;width:10px;height:10px;background:#047857;border-radius:2px;margin-right:5px;"></span>Exempt-Function Gross Receipts</span>
      <span><span style="display:inline-block;width:10px;height:10px;background:#d97706;border-radius:2px;margin-right:5px;"></span>Investment &amp; Post-1975 UBTI</span>
    </div>
  `;
}
