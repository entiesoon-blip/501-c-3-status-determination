import { THRESHOLDS, PART_I_CATEGORIES, REVENUE_TYPES } from './constants.js';

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function sumArr(arr) {
  return arr.reduce((acc, v) => acc + v, 0);
}

function zero5() {
  return [0, 0, 0, 0, 0];
}

function add5(target, source) {
  for (let i = 0; i < 5; i++) target[i] += source[i];
}

function normalizeYears(years) {
  const out = zero5();
  if (!Array.isArray(years)) return out;
  for (let i = 0; i < 5; i++) out[i] = num(years[i]);
  return out;
}

export function createDefaultState() {
  return {
    org: {
      name: 'Sample Nonprofit Organization',
      taxYear: 2026,
      partICategory: 'none',
      withinFirst5Years: false,
      priorYearPartIIPct: 0,
      priorYearPartIIFcMet: false,
      priorYearPartIIIPublicPct: 0,
      priorYearPartIIIInvPct: 0,
      priorHistoricalContributions: 0,
    },
    rows: [],
    adjustments: {
      taxRevenues: zero5(),
      freeGovServices: zero5(),
      investmentIncome: zero5(),
      ubtiPartII: zero5(),
      ubtiPartIII: zero5(),
      otherIncome: zero5(),
      capitalGains: zero5(),
    },
    factsAndCircumstances: {
      continuousPublicProgram: false,
      percentageSlidingScale: false,
      sourcesOfSupport: false,
      representativeGoverningBody: false,
      publicFacilitiesServices: false,
      membershipBroadlyAvailable: false,
    },
  };
}

/**
 * Safely merges partial, legacy, or imported JSON workspace state with defaults
 * and strips any transient UI-only properties (e.g., _dqChecker).
 */
export function normalizeState(rawState) {
  const defaults = createDefaultState();
  const rawOrg = rawState?.org || {};
  const rawAdj = rawState?.adjustments || {};
  const rawFc = rawState?.factsAndCircumstances || {};
  const rawRows = Array.isArray(rawState?.rows) ? rawState.rows : [];

  const rows = rawRows.map((r, idx) => {
    const type = REVENUE_TYPES[r?.type] ? r.type : 'donation';
    const years = normalizeYears(r?.years);
    const fiveYr = sumArr(years);
    const kind = REVENUE_TYPES[type].kind;
    const lifetimeGiving =
      kind === 'gross_receipt' ? num(r?.lifetimeGiving) : Math.max(num(r?.lifetimeGiving), fiveYr);

    const out = {
      id: String(r?.id || `row_${idx}`),
      name: String(r?.name ?? ''),
      type,
      isInsider: Boolean(r?.isInsider),
      priorSubstantialContributor: Boolean(r?.priorSubstantialContributor),
      terminated507d2C: Boolean(r?.terminated507d2C),
      isEarmarked: Boolean(r?.isEarmarked),
      isSpouse: Boolean(r?.isSpouse),
      attributionGroup: String(r?.attributionGroup ?? ''),
      years,
      lifetimeGiving,
    };
    if (r?.unusualGrantCriteria && typeof r.unusualGrantCriteria === 'object') {
      out.unusualGrantCriteria = {
        disinterestedParty: Boolean(r.unusualGrantCriteria.disinterestedParty),
        attractedByPublicNature: Boolean(r.unusualGrantCriteria.attractedByPublicNature),
        unusualAndUnexpected: Boolean(r.unusualGrantCriteria.unusualAndUnexpected),
        adverseImpactIfIncluded: Boolean(r.unusualGrantCriteria.adverseImpactIfIncluded),
      };
    }
    return out;
  });

  const taxYearNum = Number(rawOrg.taxYear);
  const taxYear =
    Number.isInteger(taxYearNum) && taxYearNum >= 1970 && taxYearNum <= 2100
      ? taxYearNum
      : defaults.org.taxYear;

  return {
    org: {
      name: typeof rawOrg.name === 'string' ? rawOrg.name : defaults.org.name,
      taxYear,
      partICategory: PART_I_CATEGORIES.some((c) => c.id === rawOrg.partICategory)
        ? rawOrg.partICategory
        : defaults.org.partICategory,
      withinFirst5Years: Boolean(rawOrg.withinFirst5Years),
      priorYearPartIIPct: num(rawOrg.priorYearPartIIPct),
      priorYearPartIIFcMet: Boolean(rawOrg.priorYearPartIIFcMet),
      priorYearPartIIIPublicPct: num(rawOrg.priorYearPartIIIPublicPct),
      priorYearPartIIIInvPct: num(rawOrg.priorYearPartIIIInvPct),
      priorHistoricalContributions: num(rawOrg.priorHistoricalContributions),
    },
    rows,
    adjustments: {
      taxRevenues: normalizeYears(rawAdj.taxRevenues),
      freeGovServices: normalizeYears(rawAdj.freeGovServices),
      investmentIncome: normalizeYears(rawAdj.investmentIncome),
      ubtiPartII: normalizeYears(rawAdj.ubtiPartII),
      ubtiPartIII: normalizeYears(rawAdj.ubtiPartIII),
      otherIncome: normalizeYears(rawAdj.otherIncome),
      capitalGains: normalizeYears(rawAdj.capitalGains),
    },
    factsAndCircumstances: {
      continuousPublicProgram: Boolean(rawFc.continuousPublicProgram),
      percentageSlidingScale: Boolean(rawFc.percentageSlidingScale),
      sourcesOfSupport: Boolean(rawFc.sourcesOfSupport),
      representativeGoverningBody: Boolean(rawFc.representativeGoverningBody),
      publicFacilitiesServices: Boolean(rawFc.publicFacilitiesServices),
      membershipBroadlyAvailable: Boolean(rawFc.membershipBroadlyAvailable),
    },
  };
}

/**
 * Pure compliance evaluation engine for IRS Form 990 Schedule A.
 * Zero DOM dependencies so it runs identically in browser and JSC tests.
 */
export function evaluateCompliance(rawState) {
  const defaults = createDefaultState();
  const org = { ...defaults.org, ...(rawState?.org || {}) };
  const rawAdj = rawState?.adjustments || {};
  const adjustments = {
    taxRevenues: normalizeYears(rawAdj.taxRevenues),
    freeGovServices: normalizeYears(rawAdj.freeGovServices),
    investmentIncome: normalizeYears(rawAdj.investmentIncome),
    ubtiPartII: normalizeYears(rawAdj.ubtiPartII),
    ubtiPartIII: normalizeYears(rawAdj.ubtiPartIII),
    otherIncome: normalizeYears(rawAdj.otherIncome),
    capitalGains: normalizeYears(rawAdj.capitalGains),
  };
  const fc = { ...defaults.factsAndCircumstances, ...(rawState?.factsAndCircumstances || {}) };
  const rawRows = Array.isArray(rawState?.rows) ? rawState.rows : [];

  const alerts = [];

  // 1. Normalize rows and validate Unusual Grants (4-factor test)
  const normalizedRows = rawRows.map((r, idx) => {
    const years = normalizeYears(r.years);
    const fiveYearTotal = sumArr(years);
    const rawType = REVENUE_TYPES[r.type] ? r.type : 'donation';
    const criteria = {
      disinterestedParty: r.unusualGrantCriteria?.disinterestedParty ?? !r.isInsider,
      attractedByPublicNature: r.unusualGrantCriteria?.attractedByPublicNature ?? true,
      unusualAndUnexpected: r.unusualGrantCriteria?.unusualAndUnexpected ?? true,
      adverseImpactIfIncluded: r.unusualGrantCriteria?.adverseImpactIfIncluded ?? true,
    };

    let effectiveType = rawType;
    let unusualGrantDisqualified = false;
    if (rawType === 'unusual_grant') {
      const allFourMet =
        Boolean(criteria.disinterestedParty) &&
        Boolean(criteria.attractedByPublicNature) &&
        Boolean(criteria.unusualAndUnexpected) &&
        Boolean(criteria.adverseImpactIfIncluded) &&
        !r.isInsider &&
        !r.priorSubstantialContributor;
      if (!allFourMet) {
        effectiveType = 'donation';
        unusualGrantDisqualified = true;
        alerts.push({
          severity: 'warning',
          code: 'UNUSUAL_GRANT_DISQUALIFIED',
          title: `Unusual Grant Disqualified: ${r.name || `Row ${idx + 1}`}`,
          detail:
            'Did not satisfy all 4 regulatory criteria (or came from an insider/prior Substantial Contributor). Reclassified as a standard donation subject to the 2% cap and § 507(d)(2).',
        });
      }
    }

    const typeMeta = REVENUE_TYPES[effectiveType];
    const lifetimeGiving =
      typeMeta.kind === 'gross_receipt'
        ? num(r.lifetimeGiving)
        : Math.max(num(r.lifetimeGiving), fiveYearTotal);
    const cleanName = String(r.name || '').trim() || `Unnamed Source ${idx + 1}`;
    const rawGroup = String(r.attributionGroup || '').trim();
    const groupDisplay = rawGroup || cleanName;
    const groupKey = groupDisplay.toLowerCase();

    return {
      id: r.id || `row_${idx}`,
      index: idx,
      name: cleanName,
      rawType,
      effectiveType,
      typeMeta,
      unusualGrantDisqualified,
      unusualGrantCriteria: criteria,
      isInsider: Boolean(r.isInsider),
      priorSubstantialContributor: Boolean(r.priorSubstantialContributor),
      terminated507d2C: Boolean(r.terminated507d2C),
      isEarmarked: Boolean(r.isEarmarked),
      isSpouse: Boolean(r.isSpouse),
      attributionGroup: rawGroup,
      groupDisplay,
      groupKey,
      years,
      fiveYearTotal,
      lifetimeGiving,
    };
  });

  // 2. Lifetime Inception Contributions Denominator (§ 507(d)(2))
  // Includes pre-window historical contributions + all contribution-kind rows + unusual grants.
  let windowAndListedLifetimeContrib = 0;
  for (const row of normalizedRows) {
    if (row.typeMeta.kind === 'contribution' || row.typeMeta.kind === 'unusual_grant') {
      windowAndListedLifetimeContrib += row.lifetimeGiving;
    }
  }
  const priorHistoricalContributions = num(org.priorHistoricalContributions);
  const lifetimeTotalContributions = priorHistoricalContributions + windowAndListedLifetimeContrib;
  const lifetimeTwoPercentBenchmark = THRESHOLDS.TWO_PERCENT * lifetimeTotalContributions;

  // 3. Evaluate Substantial Contributor (§ 507(d)(2)) per individual & spousal pair,
  // then propagate Disqualified Person status (§ 4946(a)(1)(D)-(G)) across attribution groups.
  const groupStats = new Map();
  for (const row of normalizedRows) {
    if (!groupStats.has(row.groupKey)) {
      groupStats.set(row.groupKey, {
        groupKey: row.groupKey,
        groupDisplay: row.groupDisplay,
        hasExplicitGroup: row.attributionGroup !== '',
        scEligibleLifetimeAll: 0,
        scEligibleRowCount: 0,
        spousePoolLifetime: 0,
        spouseActiveCount: 0,
        anyInsider: false,
        anySC: false,
      });
    }
    const gs = groupStats.get(row.groupKey);
    if (row.attributionGroup !== '') gs.hasExplicitGroup = true;
    if (row.isInsider) gs.anyInsider = true;

    const canBeSC = row.typeMeta.eligibleForSC && !row.terminated507d2C;
    if (canBeSC) {
      gs.scEligibleLifetimeAll += row.lifetimeGiving;
      gs.scEligibleRowCount += 1;
      if (row.isSpouse) {
        gs.spousePoolLifetime += row.lifetimeGiving;
        gs.spouseActiveCount += 1;
      }
    }
  }

  // Determine per-row Substantial Contributor status (individual, prior SC, or spouse-pooled under § 507(d)(2)(B)(ii))
  const rowSCFlags = normalizedRows.map((row) => {
    if (row.terminated507d2C) return false;
    if (row.priorSubstantialContributor) return true;
    if (!row.typeMeta.eligibleForSC) return false;

    const exceedsIndividual =
      row.lifetimeGiving > THRESHOLDS.FIVE_THOUSAND &&
      row.lifetimeGiving > lifetimeTwoPercentBenchmark;
    if (exceedsIndividual) return true;

    // IRC § 507(d)(2)(B)(ii): Spouses aggregate contributions to determine Substantial Contributor status
    const gs = groupStats.get(row.groupKey);
    if (row.isSpouse && gs.spouseActiveCount >= 2) {
      return (
        gs.spousePoolLifetime > THRESHOLDS.FIVE_THOUSAND &&
        gs.spousePoolLifetime > lifetimeTwoPercentBenchmark
      );
    }
    return false;
  });

  normalizedRows.forEach((row, i) => {
    const gs = groupStats.get(row.groupKey);
    if (rowSCFlags[i]) gs.anySC = true;
  });

  for (const gs of groupStats.values()) {
    gs.isSubstantialContributor = gs.anySC;
    gs.isDisqualifiedPerson = gs.anyInsider || gs.anySC;

    // Helpful advisory if multiple non-spouse-flagged rows in an attribution group would cross $5k & 2% if pooled
    if (
      gs.hasExplicitGroup &&
      !gs.anySC &&
      gs.scEligibleRowCount >= 2 &&
      gs.scEligibleLifetimeAll > THRESHOLDS.FIVE_THOUSAND &&
      gs.scEligibleLifetimeAll > lifetimeTwoPercentBenchmark
    ) {
      alerts.push({
        severity: 'info',
        code: 'GROUP_SPOUSE_SC_ADVISORY',
        title: `Check Spousal Aggregation for Group: ${gs.groupDisplay}`,
        detail: `Combined lifetime gifts across "${gs.groupDisplay}" exceed $5,000 and 2%, though no single donor crossed the threshold alone. Under IRC § 507(d)(2)(B)(ii), only spouses pool contributions to become Substantial Contributors (non-spouse family/entities do not). If any donors in this group are spouses, check "Spouse Pair" on both spouse rows.`,
      });
    }
  }

  // Annotate rows with group-resolved SC & DQ status
  const enrichedRows = normalizedRows.map((row, i) => {
    const gs = groupStats.get(row.groupKey);
    const isSubstantialContributor = rowSCFlags[i];
    // If any member in an attribution group is an Insider or Substantial Contributor,
    // related family members & >35% controlled entities in the group are Disqualified Persons (§ 4946(a)(1)(D)-(G)).
    const isDisqualifiedPerson = gs.isDisqualifiedPerson;
    return {
      ...row,
      isSubstantialContributor,
      isDisqualifiedPerson,
      groupLifetimeGiving: gs.scEligibleLifetimeAll,
    };
  });

  // 4. Build Line-by-Line Annual Arrays for Part II & Part III
  const annualContribDirectCappedNonDQ = zero5();
  const annualContribSmallDollar = zero5();
  const annualContribGovGrant = zero5();
  const annualContribPC170Grant = zero5();
  const annualContribDQ = zero5();

  const annualReceiptsLine2 = zero5(); // admissions, services, gov contracts
  const annualReceiptsLine3 = zero5(); // non-UBTI § 513
  const annualUnusualGrants = zero5();

  for (const row of enrichedRows) {
    if (row.effectiveType === 'unusual_grant') {
      add5(annualUnusualGrants, row.years);
      continue;
    }
    if (row.typeMeta.kind === 'gross_receipt') {
      if (row.typeMeta.partIIILine === 3) {
        add5(annualReceiptsLine3, row.years);
      } else {
        add5(annualReceiptsLine2, row.years);
      }
      continue;
    }
    // Contributions
    if (row.effectiveType === 'gov_grant') {
      add5(annualContribGovGrant, row.years);
    } else if (row.effectiveType === 'pc_170_grant') {
      add5(annualContribPC170Grant, row.years);
    } else if (row.effectiveType === 'small_dollar_public') {
      add5(annualContribSmallDollar, row.years);
    } else if (row.isDisqualifiedPerson) {
      add5(annualContribDQ, row.years);
    } else {
      add5(annualContribDirectCappedNonDQ, row.years);
    }
  }

  const annualLine1Contrib = zero5();
  for (let i = 0; i < 5; i++) {
    annualLine1Contrib[i] =
      annualContribDirectCappedNonDQ[i] +
      annualContribSmallDollar[i] +
      annualContribGovGrant[i] +
      annualContribPC170Grant[i] +
      annualContribDQ[i];
  }

  // 5. Part II Calculation (IRC § 170(b)(1)(A)(vi) / § 509(a)(1))
  const p2AnnualLine4 = zero5();
  const p2AnnualLine11 = zero5();
  const p2AnnualLine12 = zero5();
  for (let i = 0; i < 5; i++) {
    p2AnnualLine4[i] =
      annualLine1Contrib[i] + adjustments.taxRevenues[i] + adjustments.freeGovServices[i];
    p2AnnualLine11[i] =
      p2AnnualLine4[i] +
      adjustments.investmentIncome[i] +
      adjustments.ubtiPartII[i] +
      adjustments.otherIncome[i];
    p2AnnualLine12[i] = annualReceiptsLine2[i] + annualReceiptsLine3[i];
  }

  const p2Line1 = sumArr(annualLine1Contrib);
  const p2Line2 = sumArr(adjustments.taxRevenues);
  const p2Line3 = sumArr(adjustments.freeGovServices);
  const p2Line4 = sumArr(p2AnnualLine4);
  const p2Line8 = sumArr(adjustments.investmentIncome);
  const p2Line9 = sumArr(adjustments.ubtiPartII);
  const p2Line10 = sumArr(adjustments.otherIncome);
  const p2Line11 = sumArr(p2AnnualLine11);
  const p2Line12 = sumArr(p2AnnualLine12);
  const p2TwoPercentCap = THRESHOLDS.TWO_PERCENT * p2Line11;

  // Build Part II 2% Donor / Attribution Group Cap Schedule
  const partIICapGroupsMap = new Map();
  for (const row of enrichedRows) {
    const isCapped =
      row.typeMeta.subjectToPartIICap ||
      ((row.effectiveType === 'gov_grant' || row.effectiveType === 'pc_170_grant') &&
        row.isEarmarked);

    if (row.isEarmarked && (row.effectiveType === 'gov_grant' || row.effectiveType === 'pc_170_grant')) {
      alerts.push({
        severity: 'info',
        code: 'EARMARKED_GRANT_CAPPED',
        title: `Earmarked Grant Subject to 2% Cap: ${row.name}`,
        detail:
          'Under Treas. Reg. § 1.170A-9(f)(6)(v), earmarked pass-through grants lose governmental/public charity exemption and are capped at 2% in Part II.',
      });
    }

    if (!isCapped) continue;

    if (!partIICapGroupsMap.has(row.groupKey)) {
      partIICapGroupsMap.set(row.groupKey, {
        groupKey: row.groupKey,
        name: row.groupDisplay,
        isDisqualifiedPerson: row.isDisqualifiedPerson,
        totalFiveYear: 0,
        sources: [],
      });
    }
    const g = partIICapGroupsMap.get(row.groupKey);
    g.totalFiveYear += row.fiveYearTotal;
    if (row.isDisqualifiedPerson) g.isDisqualifiedPerson = true;
    g.sources.push(row.name);
  }

  const partIICapSchedule = [];
  let p2Line5 = 0;
  for (const g of partIICapGroupsMap.values()) {
    const allowable = Math.min(g.totalFiveYear, p2TwoPercentCap);
    const excess = Math.max(0, g.totalFiveYear - allowable);
    p2Line5 += excess;
    partIICapSchedule.push({
      ...g,
      allowable,
      excess,
    });
  }

  const p2Line6 = Math.max(0, p2Line4 - p2Line5);
  const p2Line14 = p2Line11 > 0 ? p2Line6 / p2Line11 : 0;

  // Anti-Abuse Bar: Treas. Reg. § 1.170A-9(f)(7)(iii)
  const totalCombinedSupportAndReceipts = p2Line11 + p2Line12;
  const receiptsShareOfCombined =
    totalCombinedSupportAndReceipts > 0 ? p2Line12 / totalCombinedSupportAndReceipts : 0;
  const publicContribShareOfCombined =
    totalCombinedSupportAndReceipts > 0 ? p2Line6 / totalCombinedSupportAndReceipts : 0;
  const antiAbuseBarred =
    totalCombinedSupportAndReceipts > 0 &&
    receiptsShareOfCombined >= THRESHOLDS.ANTI_ABUSE_RECEIPTS_RATIO &&
    publicContribShareOfCombined < THRESHOLDS.ANTI_ABUSE_PUBLIC_GIFT_RATIO;

  if (antiAbuseBarred) {
    alerts.push({
      severity: 'danger',
      code: 'PART_II_ANTI_ABUSE_BAR',
      title: 'Barred from Schedule A Part II (Treas. Reg. § 1.170A-9(f)(7)(iii))',
      detail: `Related-activity gross receipts represent ${(receiptsShareOfCombined * 100).toFixed(1)}% of total inflows while qualifying public contributions are only ${(publicContribShareOfCombined * 100).toFixed(1)}%. Organization cannot qualify under § 170(b)(1)(A)(vi) and must satisfy § 509(a)(2) (Part III).`,
    });
  }

  const p2Line16aMet = !antiAbuseBarred && p2Line14 >= THRESHOLDS.ONE_THIRD;
  const priorYearPartIIPct = num(org.priorYearPartIIPct);
  const p2Line16bMet = !antiAbuseBarred && !p2Line16aMet && priorYearPartIIPct >= THRESHOLDS.ONE_THIRD;

  // 10% Facts & Circumstances evaluation (Treas. Reg. § 1.170A-9(f)(3))
  const fcOptionalCount =
    (fc.percentageSlidingScale ? 1 : 0) +
    (fc.sourcesOfSupport ? 1 : 0) +
    (fc.representativeGoverningBody ? 1 : 0) +
    (fc.publicFacilitiesServices ? 1 : 0) +
    (fc.membershipBroadlyAvailable ? 1 : 0);
  const fcEligible = !antiAbuseBarred && p2Line14 >= THRESHOLDS.TEN_PERCENT && p2Line14 < THRESHOLDS.ONE_THIRD;
  const fcMet =
    fcEligible &&
    Boolean(fc.continuousPublicProgram) &&
    (p2Line14 >= 0.20 ? fcOptionalCount >= 1 : fcOptionalCount >= 2);
  // Schedule A Part II, Line 17b: Prior-year 10% Facts & Circumstances safe harbor
  const p2Line17bMet =
    !antiAbuseBarred &&
    !p2Line16aMet &&
    !p2Line16bMet &&
    !fcMet &&
    priorYearPartIIPct >= THRESHOLDS.TEN_PERCENT &&
    Boolean(org.priorYearPartIIFcMet);

  let partIIClassification = 'FAILED_PART_II';
  if (org.withinFirst5Years) {
    partIIClassification = 'FIRST_5_YEARS';
  } else if (antiAbuseBarred) {
    partIIClassification = 'BARRED_GROSS_RECEIPTS';
  } else if (p2Line16aMet) {
    partIIClassification = 'QUALIFIED_33_PERCENT';
  } else if (p2Line16bMet) {
    partIIClassification = 'QUALIFIED_PRIOR_YEAR';
  } else if (fcMet) {
    partIIClassification = 'QUALIFIED_10_PERCENT_FC';
  } else if (p2Line17bMet) {
    partIIClassification = 'QUALIFIED_PRIOR_YEAR_FC';
  } else if (fcEligible) {
    partIIClassification = 'CONDITIONAL_10_PERCENT_FC';
  }

  // 6. Part III Calculation (IRC § 509(a)(2))
  const p3AnnualLine6 = zero5();
  const p3AnnualLine11 = zero5();
  const p3AnnualLine13 = zero5();
  const p3AnnualCap = zero5();

  for (let i = 0; i < 5; i++) {
    p3AnnualLine6[i] =
      annualLine1Contrib[i] +
      annualReceiptsLine2[i] +
      annualReceiptsLine3[i] +
      adjustments.taxRevenues[i] +
      adjustments.freeGovServices[i];
    p3AnnualLine11[i] = adjustments.investmentIncome[i] + adjustments.ubtiPartIII[i];
    p3AnnualLine13[i] = p3AnnualLine6[i] + p3AnnualLine11[i] + adjustments.otherIncome[i];
    p3AnnualCap[i] = Math.max(THRESHOLDS.FIVE_THOUSAND, THRESHOLDS.ONE_PERCENT * p3AnnualLine13[i]);
  }

  const p3Line1 = p2Line1;
  const p3Line2 = sumArr(annualReceiptsLine2);
  const p3Line3 = sumArr(annualReceiptsLine3);
  const p3Line4 = p2Line2;
  const p3Line5 = p2Line3;
  const p3Line6 = sumArr(p3AnnualLine6);
  const p3Line10a = sumArr(adjustments.investmentIncome);
  const p3Line10b = sumArr(adjustments.ubtiPartIII);
  const p3Line11 = p3Line10a + p3Line10b;
  const p3Line12 = sumArr(adjustments.otherIncome);
  const p3Line13 = sumArr(p3AnnualLine13);

  // Part III Line 7a: 100% of ALL inflows (contributions + gross receipts) from Disqualified Persons
  let p3Line7a = 0;
  for (const row of enrichedRows) {
    if (row.effectiveType === 'unusual_grant') continue;
    if (row.isDisqualifiedPerson) {
      p3Line7a += row.fiveYearTotal;
    }
  }

  // Part III Line 7b: Non-DQ gross-receipt payors exceeding MAX($5,000, 1% of annual Line 13)
  // Crucially, Disqualified Persons are ALREADY 100% excluded in Line 7a and are NEVER double-counted here.
  // Aggregate small-dollar public fees (subjectToPartIIIPayorCap === false) are also exempt from single-payor cap.
  const majorPayorsMap = new Map();
  for (const row of enrichedRows) {
    if (row.typeMeta.kind !== 'gross_receipt') continue;
    if (!row.typeMeta.subjectToPartIIIPayorCap) continue;
    if (row.isDisqualifiedPerson) continue;
    const payorKey = row.name.toLowerCase();
    if (!majorPayorsMap.has(payorKey)) {
      majorPayorsMap.set(payorKey, {
        payorKey,
        name: row.name,
        years: zero5(),
      });
    }
    add5(majorPayorsMap.get(payorKey).years, row.years);
  }

  const majorPayorsSchedule = [];
  let p3Line7b = 0;
  for (const payor of majorPayorsMap.values()) {
    const annualExcess = zero5();
    for (let i = 0; i < 5; i++) {
      annualExcess[i] = Math.max(0, payor.years[i] - p3AnnualCap[i]);
    }
    const fiveYearTotal = sumArr(payor.years);
    const totalExcess = sumArr(annualExcess);
    p3Line7b += totalExcess;
    majorPayorsSchedule.push({
      ...payor,
      fiveYearTotal,
      annualExcess,
      totalExcess,
      allowable: fiveYearTotal - totalExcess,
    });
  }

  const p3Line7c = p3Line7a + p3Line7b;
  const p3Line8 = Math.max(0, p3Line6 - p3Line7c);
  const p3Line15 = p3Line13 > 0 ? p3Line8 / p3Line13 : 0;
  const p3Line17 = p3Line13 > 0 ? p3Line11 / p3Line13 : 0;

  const p3Line19aMet =
    p3Line15 > THRESHOLDS.ONE_THIRD && p3Line17 <= THRESHOLDS.ONE_THIRD;
  const priorYearPartIIIPublicPct = num(org.priorYearPartIIIPublicPct);
  const priorYearPartIIIInvPct = num(org.priorYearPartIIIInvPct);
  const p3Line19bMet =
    !p3Line19aMet &&
    priorYearPartIIIPublicPct > THRESHOLDS.ONE_THIRD &&
    priorYearPartIIIInvPct <= THRESHOLDS.ONE_THIRD;

  let partIIIClassification = 'FAILED_PART_III';
  if (org.withinFirst5Years) {
    partIIIClassification = 'FIRST_5_YEARS';
  } else if (p3Line19aMet) {
    partIIIClassification = 'QUALIFIED_509A2';
  } else if (p3Line19bMet) {
    partIIIClassification = 'QUALIFIED_PRIOR_YEAR';
  }

  // Track how many rows belong to each Part II cap group & Part III payor key for accurate row-level diagnostics
  const partIICapByKey = new Map(partIICapSchedule.map((g) => [g.groupKey, g]));
  const majorPayorByKey = new Map(majorPayorsSchedule.map((p) => [p.payorKey, p]));
  const majorPayorRowCounts = new Map();
  for (const row of enrichedRows) {
    if (row.typeMeta.kind === 'gross_receipt' && row.typeMeta.subjectToPartIIIPayorCap && !row.isDisqualifiedPerson) {
      const k = row.name.toLowerCase();
      majorPayorRowCounts.set(k, (majorPayorRowCounts.get(k) || 0) + 1);
    }
  }

  // Row-level diagnostics for UI table (group-aware for Part II 2% cap and payor-aware for Part III Ln 7b)
  const rowAuditResults = enrichedRows.map((row) => {
    const isPartIICapped =
      row.typeMeta.subjectToPartIICap ||
      ((row.effectiveType === 'gov_grant' || row.effectiveType === 'pc_170_grant') &&
        row.isEarmarked);

    let partIIAllowablePreview = 0;
    let partIIExcessPreview = 0;
    let partIIGroupExcess = 0;
    let partIIGroupMemberCount = 1;
    if (row.effectiveType === 'unusual_grant') {
      partIIAllowablePreview = 0;
      partIIExcessPreview = 0;
    } else if (row.typeMeta.kind === 'contribution') {
      if (isPartIICapped) {
        const capGrp = partIICapByKey.get(row.groupKey);
        if (capGrp) {
          partIIGroupMemberCount = capGrp.sources.length;
          partIIGroupExcess = capGrp.excess;
          // Proportional share of group allowable/excess for this row, while also exposing full group excess
          const ratio = capGrp.totalFiveYear > 0 ? row.fiveYearTotal / capGrp.totalFiveYear : 0;
          partIIAllowablePreview = capGrp.allowable * ratio;
          partIIExcessPreview = capGrp.excess * ratio;
        } else {
          partIIAllowablePreview = Math.min(row.fiveYearTotal, p2TwoPercentCap);
          partIIExcessPreview = Math.max(0, row.fiveYearTotal - partIIAllowablePreview);
          partIIGroupExcess = partIIExcessPreview;
        }
      } else {
        partIIAllowablePreview = row.fiveYearTotal;
      }
    }

    let partIIIExcluded7a = 0;
    let partIIIExcluded7b = 0;
    let partIIIPayorTotalExcess = 0;
    let partIIIPayorRowCount = 1;
    let partIIIAllowablePreview = 0;

    if (row.effectiveType !== 'unusual_grant') {
      if (row.isDisqualifiedPerson) {
        partIIIExcluded7a = row.fiveYearTotal;
      } else if (row.typeMeta.kind === 'gross_receipt' && row.typeMeta.subjectToPartIIIPayorCap) {
        const pKey = row.name.toLowerCase();
        const payorObj = majorPayorByKey.get(pKey);
        partIIIPayorRowCount = majorPayorRowCounts.get(pKey) || 1;
        if (payorObj) {
          partIIIPayorTotalExcess = payorObj.totalExcess;
          const ratio = payorObj.fiveYearTotal > 0 ? row.fiveYearTotal / payorObj.fiveYearTotal : 0;
          partIIIExcluded7b = payorObj.totalExcess * ratio;
          partIIIAllowablePreview = Math.max(0, row.fiveYearTotal - partIIIExcluded7b);
        } else {
          for (let i = 0; i < 5; i++) {
            partIIIExcluded7b += Math.max(0, row.years[i] - p3AnnualCap[i]);
          }
          partIIIPayorTotalExcess = partIIIExcluded7b;
          partIIIAllowablePreview = Math.max(0, row.fiveYearTotal - partIIIExcluded7b);
        }
      } else {
        partIIIAllowablePreview = row.fiveYearTotal;
      }
    }

    return {
      ...row,
      partIIAllowablePreview,
      partIIExcessPreview,
      partIIGroupExcess,
      partIIGroupMemberCount,
      partIIIExcluded7a,
      partIIIExcluded7b,
      partIIIPayorTotalExcess,
      partIIIPayorRowCount,
      partIIIAllowablePreview,
    };
  });

  // 7. Master Statutory Determination
  const partICatObj =
    PART_I_CATEGORIES.find((c) => c.id === org.partICategory) || PART_I_CATEGORIES[0];
  const isCollegeEndowment = partICatObj.id === 'college_endowment';

  let masterStatus = 'PRIVATE_FOUNDATION';
  let masterTitle = 'STATUTORY PRIVATE FOUNDATION (IRC § 508(b))';
  let masterBadge = 'Private Foundation';
  let masterTone = 'danger';
  let masterCitation = 'IRC § 508(b) / § 509(a)';
  let masterSummary =
    'Failed all public charity pathways (Part I, § 170(b)(1)(A)(vi) 33⅓% / 10% F&C, § 509(a)(2) dual test, First-5-Years, and Prior-Year Safe Harbor). Presumed to be a Private Foundation.';

  if (partICatObj.automatic) {
    masterStatus = 'PUBLIC_CHARITY_PART_I';
    masterTitle = `PUBLIC CHARITY (PART I): ${partICatObj.label}`;
    masterBadge = 'Public Charity (Part I)';
    masterTone = 'success';
    masterCitation = partICatObj.citation;
    masterSummary = `Qualifies automatically under ${partICatObj.scheduleALine} (${partICatObj.citation}) without needing to pass the Part II or Part III public support math.${partICatObj.note ? ' ' + partICatObj.note : ''}`;
  } else if (org.withinFirst5Years) {
    masterStatus = 'PUBLIC_CHARITY_FIRST_5_YEARS';
    masterTitle = 'PUBLIC CHARITY: FIRST 5 TAX YEARS SAFE HARBOR';
    masterBadge = 'Public Charity (First 5 Yrs)';
    masterTone = 'success';
    masterCitation = isCollegeEndowment
      ? 'IRC § 170(b)(1)(A)(iv) & Treas. Reg. § 1.170A-9(f)(4)'
      : 'Treas. Reg. §§ 1.170A-9(f)(4) & 1.509(a)-3(c)';
    masterSummary =
      'Newly formed § 501(c)(3) organizations are treated as publicly supported during their first 5 tax years (Schedule A Part II Ln 13 / Part III Ln 14). Current percentages are tracked as forward-looking projections.';
  } else if (p2Line16aMet) {
    masterStatus = 'PUBLIC_CHARITY_509A1';
    masterTitle = isCollegeEndowment
      ? 'PUBLIC CHARITY: § 509(a)(1) / § 170(b)(1)(A)(iv) STATE COLLEGE ENDOWMENT'
      : 'PUBLIC CHARITY: § 509(a)(1) / § 170(b)(1)(A)(vi) DONATIVE';
    masterBadge = isCollegeEndowment ? 'Public Charity (Part I Ln 5)' : 'Public Charity (§ 509(a)(1))';
    masterTone = 'success';
    masterCitation = isCollegeEndowment
      ? 'IRC § 509(a)(1) & § 170(b)(1)(A)(iv) (Part I, Line 5 + Part II)'
      : 'IRC § 509(a)(1) & § 170(b)(1)(A)(vi)';
    masterSummary = `Satisfies the mechanical 33⅓% public support test (${(p2Line14 * 100).toFixed(2)}% ≥ 33.33%) on Schedule A Part II.`;
  } else if (!isCollegeEndowment && p3Line19aMet) {
    masterStatus = 'PUBLIC_CHARITY_509A2';
    masterTitle = 'PUBLIC CHARITY: § 509(a)(2) BROADLY SUPPORTED';
    masterBadge = 'Public Charity (§ 509(a)(2))';
    masterTone = 'success';
    masterCitation = 'IRC § 509(a)(2)';
    masterSummary = `Satisfies both Part III prongs: Public Support ${(p3Line15 * 100).toFixed(2)}% (> 33.33%) and Investment + Post-1975 UBTI ${(p3Line17 * 100).toFixed(2)}% (≤ 33.33%).`;
  } else if (p2Line16bMet || (!isCollegeEndowment && p3Line19bMet)) {
    masterStatus = 'PUBLIC_CHARITY_PRIOR_YEAR_SAFE_HARBOR';
    masterTitle = 'PUBLIC CHARITY: PRIOR-YEAR SAFE HARBOR (1-YEAR GRACE PERIOD)';
    masterBadge = 'Grace Period Active';
    masterTone = 'warning';
    masterCitation = p2Line16bMet
      ? 'Schedule A Part II, Line 16b (Treas. Reg. § 1.170A-9(f)(4))'
      : 'Schedule A Part III, Line 19b (Treas. Reg. § 1.509(a)-3(c))';
    masterSummary =
      'Failed the current 5-year support test, but maintains Public Charity status for this tax year because the organization passed in the immediately preceding tax year. Failing again next year will cause tipping into Private Foundation status.';
    alerts.unshift({
      severity: 'danger',
      code: 'TIPPING_GRACE_PERIOD_WARNING',
      title: 'Urgent Tipping Warning: 1-Year Prior-Year Grace Period Active',
      detail:
        'You failed the current-year test and are relying solely on the prior-year safe harbor. If the public support ratio does not recover above 33⅓% (or qualify under 10% Facts & Circumstances) next tax year, the organization will reclassify as a Private Foundation.',
    });
  } else if (fcMet) {
    masterStatus = 'PUBLIC_CHARITY_10_PERCENT_FC';
    masterTitle = 'PUBLIC CHARITY: 10% FACTS & CIRCUMSTANCES TEST';
    masterBadge = 'Public Charity (10% F&C)';
    masterTone = 'success';
    masterCitation = 'Treas. Reg. § 1.170A-9(f)(3) (Part II, Line 17a)';
    masterSummary = `Public support is ${(p2Line14 * 100).toFixed(2)}% (≥ 10% floor), and both the mandatory public solicitation program and qualitative sliding-scale factors are documented.`;
  } else if (p2Line17bMet) {
    masterStatus = 'PUBLIC_CHARITY_PRIOR_YEAR_SAFE_HARBOR';
    masterTitle = 'PUBLIC CHARITY: PRIOR-YEAR 10% F&C SAFE HARBOR (1-YEAR GRACE PERIOD)';
    masterBadge = 'Grace Period (Ln 17b)';
    masterTone = 'warning';
    masterCitation = 'Schedule A Part II, Line 17b (Treas. Reg. § 1.170A-9(f)(3)/(4))';
    masterSummary =
      'Did not satisfy the current-year 33⅓% or 10% Facts & Circumstances test, but maintains Public Charity status for this tax year via Schedule A Part II Line 17b (qualified under 10% F&C in the prior year).';
    alerts.unshift({
      severity: 'danger',
      code: 'TIPPING_GRACE_PERIOD_WARNING',
      title: 'Urgent Tipping Warning: Prior-Year 10% F&C Grace Period (Line 17b) Active',
      detail:
        'Relying on the prior-year 10% Facts & Circumstances safe harbor (Part II Line 17b). Public support must recover to ≥ 10% with documented F&C (or ≥ 33⅓%) next tax year to avoid tipping into Private Foundation status.',
    });
  } else if (fcEligible) {
    masterStatus = 'CONDITIONAL_10_PERCENT_FC';
    masterTitle = 'CONDITIONAL: 10% FACTS & CIRCUMSTANCES (CHECKLIST INCOMPLETE)';
    masterBadge = 'Conditional (10% F&C)';
    masterTone = 'warning';
    masterCitation = 'Treas. Reg. § 1.170A-9(f)(3)';
    masterSummary = `Public support is ${(p2Line14 * 100).toFixed(2)}% (between 10% and 33.33%). Complete and document the 10% Facts & Circumstances Worksheet to establish public charity qualification; otherwise, the organization defaults to Private Foundation status.`;
    alerts.unshift({
      severity: 'warning',
      code: 'FC_CHECKLIST_INCOMPLETE',
      title: '10% Facts & Circumstances Checklist Incomplete',
      detail:
        'Passing the 10% mathematical floor is necessary but not sufficient. Treas. Reg. § 1.170A-9(f)(3) strictly requires a continuous public solicitation program plus sliding-scale qualitative factors.',
    });
  }

  if (isCollegeEndowment && !p2Line16aMet && !p2Line16bMet && !fcMet && !p2Line17bMet && !org.withinFirst5Years) {
    alerts.push({
      severity: 'warning',
      code: 'COLLEGE_ENDOWMENT_PART_II_REQUIRED',
      title: 'Part I Line 5 (§ 170(b)(1)(A)(iv)) Requires Passing Schedule A Part II',
      detail:
        'State college/university endowment organizations are NOT automatically exempt from public support testing and must pass Schedule A Part II (33⅓% or 10% F&C). If your organization instead qualifies under § 509(a)(2) (Part III), switch Part I Category to "None — Public Support Test Required".',
    });
  }

  // Helpful advisory if Part II and Part III are both empty
  if (p2Line11 === 0 && p3Line13 === 0 && !partICatObj.automatic && !org.withinFirst5Years) {
    alerts.push({
      severity: 'info',
      code: 'NO_REVENUE_ENTERED',
      title: 'No Support Data Entered',
      detail: 'Add contributor/payor rows in the Donor & Payor Ledger or load a preset scenario to run the Schedule A compliance tests.',
    });
  }

  // Advisory if Part III passes solely on non-DQ contributions with 0 gross receipts
  if (masterStatus === 'PUBLIC_CHARITY_509A2' && p3Line2 + p3Line3 === 0) {
    alerts.push({
      severity: 'info',
      code: 'PART_III_NO_FEES',
      title: 'Qualified Under § 509(a)(2) via Non-DQ Contributions',
      detail:
        'All revenue consists of donations from non-Disqualified Persons (none individually exceeding $5,000 and 2% lifetime). Verify that none of these donors are officers, directors, trustees, or family/35%-controlled entities under IRC § 4946.',
    });
  }

  // Check if any Capital Gains exist (informational confirmation of § 509(d) exclusion)
  const totalCapitalGains = sumArr(adjustments.capitalGains);
  const totalUnusualGrants = sumArr(annualUnusualGrants);

  return {
    org,
    master: {
      status: masterStatus,
      title: masterTitle,
      badge: masterBadge,
      tone: masterTone,
      citation: masterCitation,
      summary: masterSummary,
    },
    lifetime: {
      priorHistoricalContributions,
      windowAndListedLifetimeContrib,
      totalContributions: lifetimeTotalContributions,
      twoPercentBenchmark: lifetimeTwoPercentBenchmark,
    },
    partII: {
      annualLine1Contrib,
      annualLine2: adjustments.taxRevenues,
      annualLine3: adjustments.freeGovServices,
      annualLine4: p2AnnualLine4,
      annualLine8: adjustments.investmentIncome,
      annualLine9: adjustments.ubtiPartII,
      annualLine10: adjustments.otherIncome,
      annualLine11: p2AnnualLine11,
      annualLine12: p2AnnualLine12,
      line1: p2Line1,
      line2: p2Line2,
      line3: p2Line3,
      line4: p2Line4,
      line5: p2Line5,
      line6: p2Line6,
      line8: p2Line8,
      line9: p2Line9,
      line10: p2Line10,
      line11: p2Line11,
      line12: p2Line12,
      twoPercentCap: p2TwoPercentCap,
      line14: p2Line14,
      line16aMet: p2Line16aMet,
      line16bMet: p2Line16bMet,
      line17bMet: p2Line17bMet,
      antiAbuseBarred,
      receiptsShareOfCombined,
      publicContribShareOfCombined,
      fcEligible,
      fcMet,
      fcOptionalCount,
      classification: partIIClassification,
      capSchedule: partIICapSchedule,
    },
    partIII: {
      annualLine1: annualLine1Contrib,
      annualLine2: annualReceiptsLine2,
      annualLine3: annualReceiptsLine3,
      annualLine4: adjustments.taxRevenues,
      annualLine5: adjustments.freeGovServices,
      annualLine6: p3AnnualLine6,
      annualLine10a: adjustments.investmentIncome,
      annualLine10b: adjustments.ubtiPartIII,
      annualLine11: p3AnnualLine11,
      annualLine12: adjustments.otherIncome,
      annualLine13: p3AnnualLine13,
      annualCap: p3AnnualCap,
      line1: p3Line1,
      line2: p3Line2,
      line3: p3Line3,
      line4: p3Line4,
      line5: p3Line5,
      line6: p3Line6,
      line7a: p3Line7a,
      line7b: p3Line7b,
      line7c: p3Line7c,
      line8: p3Line8,
      line10a: p3Line10a,
      line10b: p3Line10b,
      line11: p3Line11,
      line12: p3Line12,
      line13: p3Line13,
      line15: p3Line15,
      line17: p3Line17,
      line19aMet: p3Line19aMet,
      line19bMet: p3Line19bMet,
      classification: partIIIClassification,
      majorPayorsSchedule,
    },
    exclusions: {
      capitalGains: totalCapitalGains,
      unusualGrants: totalUnusualGrants,
      annualCapitalGains: adjustments.capitalGains,
      annualUnusualGrants,
    },
    rows: rowAuditResults,
    alerts,
  };
}
