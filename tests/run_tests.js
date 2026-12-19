import { evaluateCompliance, createDefaultState, normalizeState } from '../src/engine/calculator.js';
import { PRESETS } from '../src/engine/presets.js';
import {
  buildGeminiRequest,
  extractTextFromInteractionResponse,
  mergeExtractedAdjustments,
  normalizeAiExtraction,
  parseDocxXmlToText,
  parseXlsxSharedStrings,
  parseXlsxSheetXmlToTsv,
} from '../src/io/aiImporter.js';
import { exportLedgerCsv, parseSheetCsvIntoRows } from '../src/io/storage.js';

const log = typeof print === 'function' ? print : console.log;

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) {
    passed++;
    log(`  ✓ ${msg}`);
  } else {
    failed++;
    log(`  ✗ FAIL: ${msg}`);
  }
}

function assertClose(actual, expected, msg, eps = 1e-6) {
  assert(Math.abs(actual - expected) <= eps, `${msg} (actual=${actual}, expected=${expected})`);
}

function testGroup(title, fn) {
  log(`\n[${title}]`);
  fn();
}

// 1. Baseline Google Sheet Preset
testGroup('1. Google Sheet Sample (A & b)', () => {
  const s = PRESETS.find((p) => p.id === 'sheet_baseline').build();
  const res = evaluateCompliance(s);
  assertClose(res.partII.line11, 1000, 'Part II denominator = $1,000');
  assertClose(res.partII.line5, 960, 'Part II 2% cap excess = $960');
  assertClose(res.partII.line14, 0.04, 'Part II public support % = 4%');
  assertClose(res.partIII.line15, 1.0, 'Part III public support % = 100%');
  assert(res.master.status === 'PUBLIC_CHARITY_509A2', 'Master status = PUBLIC_CHARITY_509A2');
});

// 2. Exact 33 1/3% Boundary Tests (Part II >= 1/3 vs Part III > 1/3 and <= 1/3)
testGroup('2. Exact 33 1/3% Statutory Boundary Rules', () => {
  // Part II at exact 1/3: e.g., $100,000 small-dollar + $200,000 investment => 100k/300k = 1/3
  const s2 = createDefaultState();
  s2.rows = [{ id: '1', name: 'Small', type: 'small_dollar_public', years: [20000, 20000, 20000, 20000, 20000], lifetimeGiving: 100000 }];
  s2.adjustments.investmentIncome = [40000, 40000, 40000, 40000, 40000];
  const r2 = evaluateCompliance(s2);
  assert(r2.partII.line16aMet === true, 'Part II passes at exact 1/3 (>= 33.333...%)');
  assert(r2.partIII.line19aMet === false, 'Part III FAILS at exact 1/3 (must be strictly > 33.333...%)');
  assert(r2.master.status === 'PUBLIC_CHARITY_509A1', 'Master status resolves to 509(a)(1)');

  // Part III investment test passes at exact 1/3 (<= 1/3) when public support > 1/3
  const s3 = createDefaultState();
  s3.rows = [
    { id: '1', name: 'Public Admissions (<$5k/1%)', type: 'small_dollar_program_fee', years: [40000, 40000, 40000, 40000, 40000], lifetimeGiving: 0 },
  ];
  s3.adjustments.investmentIncome = [20000, 20000, 20000, 20000, 20000];
  const r3 = evaluateCompliance(s3);
  assertClose(r3.partIII.line15, 2 / 3, 'Part III public support = 66.67%');
  assertClose(r3.partIII.line17, 1 / 3, 'Part III investment ratio = exact 1/3');
  assert(r3.partIII.line19aMet === true, 'Part III passes investment ceiling at exact 1/3 (<= 33.333...%)');
  assert(r3.master.status === 'PUBLIC_CHARITY_509A2', 'Master status resolves to 509(a)(2)');
});

// 3. Regression: No Double-Counting of Disqualified Person Service Fees (Part III Ln 7a vs 7b)
testGroup('3. Bug Regression: No Double-Counting DQ Service Fees', () => {
  const s = createDefaultState();
  s.rows = [
    { id: 'dq', name: 'Founder Corp', type: 'program_fee', isInsider: true, years: [20000, 0, 0, 0, 0], lifetimeGiving: 0 },
    { id: 'pub', name: 'Public Small', type: 'small_dollar_public', years: [20000, 0, 0, 0, 0], lifetimeGiving: 20000 },
  ];
  const res = evaluateCompliance(s);
  assertClose(res.partIII.line7a, 20000, 'Line 7a excludes 100% of DQ service fee ($20,000)');
  assertClose(res.partIII.line7b, 0, 'Line 7b is $0 (does NOT double-count DQ service fee!)');
  assertClose(res.partIII.line8, 20000, 'Numerator = $20,000 (not $5,000 or negative)');
  assertClose(res.partIII.line15, 0.5, 'Part III public support = 50%');
});

// 4. Family Attribution & >35% Entity Propagation
testGroup('4. Family & >35% Entity Attribution Grouping', () => {
  const s = PRESETS.find((p) => p.id === 'family_attribution_trap').build();
  const res = evaluateCompliance(s);
  // Total Part II denominator: 100k (Marcus) + 75k (Claire) + 80k (Small Dollar) = 255k -> 2% cap = $5,100
  assertClose(res.partII.line11, 255000, 'Part II denominator = $255,000');
  assertClose(res.partII.twoPercentCap, 5100, 'Part II 2% cap = $5,100');
  // Marcus (100k) + Claire (75k) = 175k combined -> ONE $5,100 cap -> excess = 169,900
  assertClose(res.partII.line5, 169900, 'Combined family group gets ONE 2% cap ($169,900 excess)');
  // Vance Advisory LLC is in same attribution group -> inherits DQ status!
  const llcRow = res.rows.find((r) => r.id === 'r3');
  assert(llcRow.isDisqualifiedPerson === true, 'Vance Advisory LLC inherits Disqualified Person status');
  assertClose(res.partIII.line7a, 100000 + 75000 + 125000, 'Line 7a excludes all 3 Vance Family/LLC rows ($300,000)');
  // Independent Corporate Partner: $18k/yr; annual Line 13 = 20k+15k+25k+12k+18k=90k in Y1... so 1% < $5k -> $5k/yr cap -> $13k*5 = $65k excess
  assertClose(res.partIII.line7b, 65000, 'Line 7b excludes only non-DQ Independent Partner excess ($65,000)');
});

// 5. Historical Substantial Contributor Lock-In & § 507(d)(2)(C) 10-Year Termination
testGroup('5. Historical SC Lock-In & § 507(d)(2)(C) Termination', () => {
  const s = createDefaultState();
  s.org.priorHistoricalContributions = 1000000;
  s.rows = [
    { id: 'old_sc', name: 'Early Angel', type: 'donation', priorSubstantialContributor: true, years: [0, 0, 0, 0, 0], lifetimeGiving: 6000 },
    { id: 'relieved', name: 'Exited Angel', type: 'donation', priorSubstantialContributor: true, terminated507d2C: true, years: [100, 0, 0, 0, 0], lifetimeGiving: 6000 },
    { id: 'small', name: 'Public', type: 'small_dollar_public', years: [10000, 10000, 10000, 10000, 10000], lifetimeGiving: 50000 },
  ];
  const res = evaluateCompliance(s);
  const oldSc = res.rows.find((r) => r.id === 'old_sc');
  const relieved = res.rows.find((r) => r.id === 'relieved');
  assert(oldSc.isSubstantialContributor === true, 'Prior SC remains SC despite dilution below 2%');
  assert(oldSc.isDisqualifiedPerson === true, 'Prior SC remains Disqualified Person');
  assert(relieved.isSubstantialContributor === false, '§ 507(d)(2)(C) terminates SC status after 10-yr relief');
  assert(relieved.isDisqualifiedPerson === false, 'Terminated SC is no longer a Disqualified Person');
});

// 6. Part II Line 9 vs Part III Line 10b UBTI Divergence
testGroup('6. Part II Ln 9 vs Part III Ln 10b UBTI Divergence', () => {
  const s = createDefaultState();
  s.rows = [
    { id: '1', name: 'Admissions', type: 'program_fee', years: [20000, 20000, 20000, 20000, 20000], lifetimeGiving: 0 },
  ];
  // Pre-1975 unrelated business (counts in Part II Ln 9, excluded from Part III Ln 10b)
  s.adjustments.ubtiPartII = [40000, 40000, 40000, 40000, 40000];
  s.adjustments.ubtiPartIII = [0, 0, 0, 0, 0];
  const res = evaluateCompliance(s);
  assertClose(res.partII.line9, 200000, 'Part II Ln 9 includes sporadic/pre-1975 UBTI');
  assertClose(res.partIII.line10b, 0, 'Part III Ln 10b excludes pre-July 1, 1975 UBTI');
  assertClose(res.partIII.line17, 0, 'Part III Test 2 investment+UBTI = 0%');
});

// 7. 509(a)(2)/(3) Grant vs Private Foundation Grant vs Earmarked Gov Grant
testGroup('7. Public Charity Grants, PF Grants & Earmarking', () => {
  const s = createDefaultState();
  s.rows = [
    { id: 'pc2', name: '509(a)(2) Org', type: 'pc_509a2_or_a3_grant', years: [20000, 20000, 20000, 20000, 20000], lifetimeGiving: 100000 },
    { id: 'pf', name: 'Private Fdn', type: 'private_foundation_grant', years: [20000, 20000, 20000, 20000, 20000], lifetimeGiving: 100000 },
    { id: 'ear', name: 'Earmarked Gov', type: 'gov_grant', isEarmarked: true, years: [20000, 20000, 20000, 20000, 20000], lifetimeGiving: 100000 },
    { id: 'pub', name: 'Public Small', type: 'small_dollar_public', years: [20000, 20000, 20000, 20000, 20000], lifetimeGiving: 100000 },
  ];
  const res = evaluateCompliance(s);
  const pc2Row = res.rows.find((r) => r.id === 'pc2');
  const pfRow = res.rows.find((r) => r.id === 'pf');
  assert(pc2Row.isSubstantialContributor === false, '509(a)(2)/(3) org is NOT a Substantial Contributor (§ 1.507-6(a)(2))');
  assert(pfRow.isSubstantialContributor === true, 'Private Foundation IS a Substantial Contributor (> $5k & > 2%)');
  // Denominator = 400k -> 2% cap = 8k. pc2 (100k), pf (100k), ear (100k) all capped -> excess = 3 * 92k = 276k
  assertClose(res.partII.line5, 276000, '509(a)(2)/(3), PF, and earmarked Gov grants all capped at 2% in Part II');
  assert(res.alerts.some((a) => a.code === 'EARMARKED_GRANT_CAPPED'), 'Emits earmarked grant alert');
});

// 8. Unusual Grant 4-Factor Test (Qualified vs Disqualified)
testGroup('8. Unusual Grant 4-Factor Test', () => {
  const s = createDefaultState();
  s.rows = [
    {
      id: 'ug_ok',
      name: 'Estate of Jane Doe',
      type: 'unusual_grant',
      years: [0, 0, 500000, 0, 0],
      lifetimeGiving: 500000,
      unusualGrantCriteria: { disinterestedParty: true, attractedByPublicNature: true, unusualAndUnexpected: true, adverseImpactIfIncluded: true },
    },
    { id: 'pub', name: 'Public Small', type: 'small_dollar_public', years: [10000, 10000, 10000, 10000, 10000], lifetimeGiving: 50000 },
  ];
  const ok = evaluateCompliance(s);
  assertClose(ok.exclusions.unusualGrants, 500000, 'Qualified Unusual Grant excluded ($500,000)');
  assertClose(ok.partII.line11, 50000, 'Part II denominator excludes qualified unusual grant ($50,000)');
  assertClose(ok.partII.line14, 1.0, 'Part II public support remains 100%');
  assert(ok.rows[0].isSubstantialContributor === false, 'Qualified Unusual Grant does NOT trigger Substantial Contributor');
  assert(ok.rows[0].isDisqualifiedPerson === false, 'Qualified Unusual Grant does NOT trigger Disqualified Person');

  // Now fail 1 factor -> reclassified as Donation!
  s.rows[0].unusualGrantCriteria.unusualAndUnexpected = false;
  const bad = evaluateCompliance(s);
  assertClose(bad.exclusions.unusualGrants, 0, 'Disqualified unusual grant no longer excluded');
  assertClose(bad.partII.line11, 550000, 'Disqualified unusual grant enters denominator ($550,000)');
  assert(bad.rows[0].isSubstantialContributor === true, 'Disqualified unusual grant falls back to Donation & triggers SC');
  assert(bad.rows[0].isDisqualifiedPerson === true, 'Disqualified unusual grant triggers Disqualified Person');
  assert(bad.alerts.some((a) => a.code === 'UNUSUAL_GRANT_DISQUALIFIED'), 'Emits unusual grant disqualification warning');
});

// 9. Part II Gross-Receipts Anti-Abuse Bar (§ 1.170A-9(f)(7)(iii))
testGroup('9. Part II Gross-Receipts Anti-Abuse Bar', () => {
  const s = PRESETS.find((p) => p.id === 'part_ii_anti_abuse').build();
  const res = evaluateCompliance(s);
  assertClose(res.partII.line14, 1.0, 'Raw Part II math equals 100%');
  assert(res.partII.antiAbuseBarred === true, '§ 1.170A-9(f)(7)(iii) bars Part II qualification');
  assert(res.partII.classification === 'BARRED_GROSS_RECEIPTS', 'Part II classification = BARRED_GROSS_RECEIPTS');
  assert(res.master.status === 'PUBLIC_CHARITY_509A2', 'Falls through cleanly to § 509(a)(2) (Part III)');
});

// 10. Safe Harbors: First 5 Years, Prior-Year Grace Period, 10% F&C, and Part I Per Se
testGroup('10. Safe Harbors, 10% F&C, Part I & Private Foundation', () => {
  // Prior-year grace period
  const tipping = PRESETS.find((p) => p.id === 'tipping_grace_period').build();
  const rTip = evaluateCompliance(tipping);
  assert(rTip.master.status === 'PUBLIC_CHARITY_PRIOR_YEAR_SAFE_HARBOR', 'Prior-year safe harbor preserves public charity status for 1 year');
  assert(rTip.alerts.some((a) => a.code === 'TIPPING_GRACE_PERIOD_WARNING'), 'Emits urgent tipping warning');

  // 2 consecutive failures -> Conditional 10% F&C (since 26.28% >= 10%)
  tipping.org.priorYearPartIIPct = 0.25;
  const rCondTip = evaluateCompliance(tipping);
  assert(rCondTip.master.status === 'CONDITIONAL_10_PERCENT_FC', '26.28% after failing prior-year drops to Conditional 10% F&C');

  // Drop below 10% floor -> Statutory Private Foundation
  tipping.rows[0].years = [2000, 2000, 2000, 2000, 2000];
  tipping.rows[0].lifetimeGiving = 10000;
  const rFail = evaluateCompliance(tipping);
  assert(rFail.master.status === 'PRIVATE_FOUNDATION', 'Two consecutive failures below 10% -> Private Foundation');

  // 10% Facts & Circumstances
  const fcState = createDefaultState();
  fcState.rows = [
    { id: 'p', name: 'Public', type: 'small_dollar_public', years: [20000, 0, 0, 0, 0], lifetimeGiving: 20000 },
    { id: 'd', name: 'Mega Donor', type: 'donation', years: [80000, 0, 0, 0, 0], lifetimeGiving: 80000 },
  ];
  // 20k + 2k = 22k / 100k = 22%
  const rCond = evaluateCompliance(fcState);
  assert(rCond.master.status === 'CONDITIONAL_10_PERCENT_FC', '22% without checklist = CONDITIONAL_10_PERCENT_FC');
  fcState.factsAndCircumstances.continuousPublicProgram = true;
  fcState.factsAndCircumstances.representativeGoverningBody = true;
  const rFcPass = evaluateCompliance(fcState);
  assert(rFcPass.master.status === 'PUBLIC_CHARITY_10_PERCENT_FC', '22% with mandatory gate + factor = PUBLIC_CHARITY_10_PERCENT_FC');

  // First 5 Years
  rFail.org.withinFirst5Years = true;
  assert(evaluateCompliance(rFail).master.status === 'PUBLIC_CHARITY_FIRST_5_YEARS', 'First 5 years overrides support test failure');

  // Part I Per Se
  rFail.org.withinFirst5Years = false;
  rFail.org.partICategory = 'school';
  assert(evaluateCompliance(rFail).master.status === 'PUBLIC_CHARITY_PART_I', 'Part I School short-circuits to PUBLIC_CHARITY_PART_I');
});

// 11. Multi-Year Part III Major Payor Check (Years 1-4 not ignored!)
testGroup('11. Part III Line 7b Checks All 5 Years (Not Only Year 5)', () => {
  const s = createDefaultState();
  s.rows = [
    { id: 'c', name: 'Client Y1 Spike', type: 'program_fee', years: [15000, 0, 0, 0, 0], lifetimeGiving: 0 },
    { id: 'pub', name: 'General Public', type: 'program_fee', years: [10000, 10000, 10000, 10000, 10000], lifetimeGiving: 0 },
  ];
  const res = evaluateCompliance(s);
  // Year 1 total support = $25k -> 1% = $250 -> ceiling = $5,000 -> Year 1 excess = $15k - $5k = $10k
  // General public Year 1..5 = $10k/yr -> excess = $5k/yr * 5 = $25k
  assertClose(res.partIII.line7b, 10000 + 25000, 'Part III Line 7b catches Year 1 excess ($10,000) plus General Public excess ($25,000)');
});

// 12. AI Worksheet Importer Payload, Response Parser & Normalizer
testGroup('12. AI Worksheet Importer (Interactions API v1 & Normalizer)', () => {
  const reqDoc = buildGeminiRequest({
    model: 'gemini-4-hydrogen',
    taxYear: 2026,
    userNotes: 'Alice is board chair',
    pastedText: 'Donor A, 2026, 5000',
    filePayload: {
      kind: 'document',
      name: 'ledger.pdf',
      mimeType: 'application/pdf',
      base64: 'JVBERi0xLjQ=',
    },
  });
  assert(reqDoc.model === 'gemini-4-hydrogen', 'Uses gemini-4-hydrogen');
  assert(reqDoc.store === false, 'Sets store: false for privacy');
  assert(reqDoc.response_format.type === 'text' && reqDoc.response_format.mime_type === 'application/json', 'Uses response_format JSON schema');
  assert(reqDoc.input.some((p) => p.type === 'document' && p.mime_type === 'application/pdf' && p.data === 'JVBERi0xLjQ='), 'Encodes PDF inline document block');

  const reqImg = buildGeminiRequest({
    model: 'invalid-model',
    taxYear: 2026,
    filePayload: { kind: 'image', name: 'table.png', mimeType: 'image/png', base64: 'iVBORw0=' },
  });
  assert(reqImg.model === 'gemini-4-hydrogen', 'Falls back invalid model to gemini-4-hydrogen');
  assert(reqImg.input.some((p) => p.type === 'image' && p.mime_type === 'image/png'), 'Encodes image block');

  const extracted = extractTextFromInteractionResponse({
    id: 'int_1',
    status: 'completed',
    steps: [
      { type: 'thought', content: [] },
      { type: 'model_output', content: [{ type: 'text', text: '{"ok":true}' }] },
    ],
  });
  assert(extracted === '{"ok":true}', 'Extracts text from trailing model_output step');

  let errCaught = false;
  try {
    extractTextFromInteractionResponse({ error: { message: 'Invalid key' } });
  } catch (e) {
    errCaught = e.message.includes('Invalid key');
  }
  assert(errCaught, 'Throws descriptive error when API error object is returned');

  const norm = normalizeAiExtraction(
    {
      orgName: 'Test Org',
      taxYear: 2026,
      priorHistoricalContributions: -50,
      rows: [
        {
          name: 'Donor X',
          type: 'unknown_type',
          isInsider: true,
          attributionGroup: 'Smith Family',
          years: [-10, 100, 200, 300],
          lifetimeGiving: 50,
          confidence: 'high',
          rationale: 'Grouped by donor',
        },
        {
          name: 'Client Y',
          type: 'program_fee',
          isInsider: false,
          years: [0, 0, 0, 0, 12000],
          lifetimeGiving: 0,
          confidence: 'high',
          rationale: 'Service contract',
        },
      ],
      adjustments: { investmentIncome: [10, 20, 30, 40, 50] },
      warnings: ['Verify Box 7 status'],
    },
    2026
  );
  assert(norm.priorHistoricalContributions === 0, 'Clamps negative prior contributions to 0');
  assert(norm.rows[0].type === 'donation', 'Sanitizes unrecognized revenue type to donation');
  assertClose(norm.rows[0].fiveYearTotal, 600, 'Pads years to 5 entries and clamps negative to 0');
  assertClose(norm.rows[0].lifetimeGiving, 600, 'Enforces lifetimeGiving >= 5-yr sum for contributions');
  assertClose(norm.rows[1].lifetimeGiving, 0, 'Keeps lifetimeGiving at 0 for gross receipts');
  assert(norm.warnings.length === 2, 'Appends fallback type warning while preserving model warnings');
});

// 13. Gross Receipts Keep lifetimeGiving = 0 (Not Coerced to 5-Yr Total)
testGroup('13. Gross Receipts Preserve lifetimeGiving = 0', () => {
  const s = PRESETS.find((p) => p.id === 'fee_service_509a2').build();
  const res = evaluateCompliance(s);
  const admRow = res.rows.find((r) => r.id === 'r1');
  const contractRow = res.rows.find((r) => r.id === 'r2');
  assertClose(admRow.lifetimeGiving, 0, 'General Public Admissions lifetimeGiving stays 0');
  assertClose(contractRow.lifetimeGiving, 0, 'Gov Service Contract lifetimeGiving stays 0');
  const normS = normalizeState(s);
  assertClose(normS.rows[0].lifetimeGiving, 0, 'normalizeState preserves lifetimeGiving = 0 on gross receipts');
});

// 14. Group-Aware Part II Preview & Duplicate-Payor Part III Line 7b Preview
testGroup('14. Group-Aware Ledger Row Diagnostics', () => {
  const s = createDefaultState();
  // Total Part II denom = 100,000 -> 2% cap = 2,000
  // Spouse A gives $1,500, Spouse B gives $1,500 (combined $3,000 -> group excess = $1,000)
  s.rows = [
    { id: 'a', name: 'Donor A', type: 'donation', attributionGroup: 'Pair X', years: [1500, 0, 0, 0, 0], lifetimeGiving: 1500 },
    { id: 'b', name: 'Donor B', type: 'donation', attributionGroup: 'Pair X', years: [1500, 0, 0, 0, 0], lifetimeGiving: 1500 },
    { id: 'p', name: 'Small Public', type: 'small_dollar_public', years: [97000, 0, 0, 0, 0], lifetimeGiving: 97000 },
    { id: 'f1', name: 'Acme Corp', type: 'program_fee', years: [4000, 0, 0, 0, 0], lifetimeGiving: 0 },
    { id: 'f2', name: 'Acme Corp', type: 'program_fee', years: [4000, 0, 0, 0, 0], lifetimeGiving: 0 },
  ];
  const res = evaluateCompliance(s);
  const rowA = res.rows.find((r) => r.id === 'a');
  const rowB = res.rows.find((r) => r.id === 'b');
  assertClose(res.partII.line5, 1000, 'Part II Line 5 strips $1,000 group excess');
  assertClose(rowA.partIIGroupExcess, 1000, 'Row A reports $1,000 group excess (not $0)');
  assertClose(rowB.partIIGroupExcess, 1000, 'Row B reports $1,000 group excess (not $0)');
  assert(rowA.partIIGroupMemberCount === 2, 'Row A reports 2 group members');

  // Acme Corp paid $4,000 + $4,000 = $8,000 in Year 1; cap = $5,000 -> excess = $3,000
  const fee1 = res.rows.find((r) => r.id === 'f1');
  assertClose(res.partIII.line7b, 3000, 'Part III Line 7b strips $3,000 aggregated payor excess');
  assertClose(fee1.partIIIPayorTotalExcess, 3000, 'Duplicate payor row reports $3,000 payor excess');
  assert(fee1.partIIIPayorRowCount === 2, 'Duplicate payor row reports 2 payor rows');
});

// 15. State College Endowment (§ 170(b)(1)(A)(iv)) Requires Part II
testGroup('15. State College Endowment (§ 170(b)(1)(A)(iv)) Requires Part II', () => {
  const s = createDefaultState();
  s.org.partICategory = 'college_endowment';
  s.rows = [
    { id: 'd1', name: 'Mega Donor', type: 'donation', years: [95000, 0, 0, 0, 0], lifetimeGiving: 95000 },
    { id: 'p1', name: 'Public', type: 'small_dollar_public', years: [5000, 0, 0, 0, 0], lifetimeGiving: 5000 },
  ];
  const failRes = evaluateCompliance(s);
  assert(failRes.master.status === 'PRIVATE_FOUNDATION', 'Failing Part II endowment does NOT auto-qualify under Part I');
  assert(failRes.alerts.some((a) => a.code === 'COLLEGE_ENDOWMENT_PART_II_REQUIRED'), 'Emits Part I Line 5 Part II requirement warning');

  s.rows[1].years = [95000, 0, 0, 0, 0];
  s.rows[1].lifetimeGiving = 95000;
  const passRes = evaluateCompliance(s);
  assert(passRes.master.status === 'PUBLIC_CHARITY_509A1', 'Passing Part II endowment qualifies under § 509(a)(1)');
  assert(passRes.master.citation.includes('170(b)(1)(A)(iv)'), 'Master citation references § 170(b)(1)(A)(iv)');
});

// 16. Spousal vs. Non-Spousal Substantial Contributor Pooling (§ 507(d)(2)(B)(ii))
testGroup('16. Spousal vs. Non-Spousal SC Aggregation (§ 507(d)(2)(B)(ii))', () => {
  const s = createDefaultState();
  s.rows = [
    { id: 'm1', name: 'Parent', type: 'donation', attributionGroup: 'Lin Family', isSpouse: false, years: [4000, 0, 0, 0, 0], lifetimeGiving: 4000 },
    { id: 'm2', name: 'Adult Child', type: 'donation', attributionGroup: 'Lin Family', isSpouse: false, years: [4000, 0, 0, 0, 0], lifetimeGiving: 4000 },
    { id: 'pub', name: 'Public', type: 'small_dollar_public', years: [92000, 0, 0, 0, 0], lifetimeGiving: 92000 },
  ];
  const nonSpouseRes = evaluateCompliance(s);
  assert(nonSpouseRes.rows[0].isSubstantialContributor === false, 'Non-spouse parent ($4k) does NOT pool with child ($4k) to become SC');
  assert(nonSpouseRes.rows[0].isDisqualifiedPerson === false, 'Non-spouse family group stays Non-DQ when no member crossed $5k');
  assert(nonSpouseRes.alerts.some((a) => a.code === 'GROUP_SPOUSE_SC_ADVISORY'), 'Emits spousal aggregation advisory when combined group exceeds $5k & 2%');

  // Now mark both as Spouse Pair + add controlled LLC in same attribution group
  s.rows[0].isSpouse = true;
  s.rows[1].isSpouse = true;
  s.rows.push({ id: 'llc', name: 'Lin LLC', type: 'program_fee', attributionGroup: 'Lin Family', years: [10000, 0, 0, 0, 0], lifetimeGiving: 0 });
  const spouseRes = evaluateCompliance(s);
  assert(spouseRes.rows[0].isSubstantialContributor === true, 'Spouse pair ($4k + $4k = $8k > $5k & > 2%) triggers SC');
  assert(spouseRes.rows[1].isSubstantialContributor === true, 'Second spouse triggers SC via § 507(d)(2)(B)(ii)');
  assert(spouseRes.rows[3].isDisqualifiedPerson === true, 'Controlled LLC in same group inherits DQ status');
});

// 17. Schedule A Part II Line 17b (Prior-Year 10% F&C Safe Harbor)
testGroup('17. Schedule A Part II Line 17b (Prior-Year 10% F&C Safe Harbor)', () => {
  const s = createDefaultState();
  s.org.priorYearPartIIPct = 0.15;
  s.org.priorYearPartIIFcMet = true;
  s.rows = [
    { id: 'd', name: 'Major Donor', type: 'donation', years: [95000, 0, 0, 0, 0], lifetimeGiving: 95000 },
    { id: 'p', name: 'Public', type: 'small_dollar_public', years: [5000, 0, 0, 0, 0], lifetimeGiving: 5000 },
  ];
  const res = evaluateCompliance(s);
  assert(res.partII.line17bMet === true, 'Part II Line 17b safe harbor triggered');
  assert(res.master.status === 'PUBLIC_CHARITY_PRIOR_YEAR_SAFE_HARBOR', 'Line 17b preserves Public Charity for 1 grace year');
  assert(res.master.citation.includes('Line 17b'), 'Master citation cites Part II Line 17b');
  assert(res.alerts.some((a) => a.code === 'TIPPING_GRACE_PERIOD_WARNING'), 'Emits tipping warning for Line 17b grace year');
});

// 18. State Normalization, CSV Round-Trip/Formula Neutralization & AI Office Parsers
testGroup('18. State Normalization, CSV Safety & AI Helpers', () => {
  // Partial legacy JSON missing adjustments and factsAndCircumstances
  const norm = normalizeState({ org: { name: 'Legacy Org', taxYear: 2025 }, rows: [], _dqChecker: { role: 'officer_director' } });
  assert(Array.isArray(norm.adjustments.investmentIncome) && norm.adjustments.investmentIncome.length === 5, 'normalizeState fills missing adjustments');
  assert(norm.factsAndCircumstances.continuousPublicProgram === false, 'normalizeState fills missing F&C defaults');
  assert(!Object.prototype.hasOwnProperty.call(norm, '_dqChecker'), 'normalizeState strips transient _dqChecker UI state');

  // CSV export formula injection neutralization + full round-trip
  const s = createDefaultState();
  s.rows = [
    {
      id: 'c1',
      name: '=HYPERLINK("http://evil")',
      type: 'unusual_grant',
      isInsider: false,
      priorSubstantialContributor: false,
      terminated507d2C: true,
      isSpouse: true,
      attributionGroup: 'Test Group',
      years: [0, 0, 50000, 0, 0],
      lifetimeGiving: 50000,
      unusualGrantCriteria: { disinterestedParty: true, attractedByPublicNature: true, unusualAndUnexpected: false, adverseImpactIfIncluded: true },
    },
    {
      id: 'c2',
      name: 'Ticket Buyers',
      type: 'small_dollar_program_fee',
      years: [1000, 2000, 3000, 4000, 5000],
      lifetimeGiving: 0,
    },
  ];
  const audit = evaluateCompliance(s);
  const csv = exportLedgerCsv(audit);
  assert(csv.includes(`"'=HYPERLINK(""http://evil"")"`), 'CSV export neutralizes leading "=" formula injection');
  const reimported = parseSheetCsvIntoRows(csv);
  assert(reimported.length === 2, 'CSV re-imports both rows');
  assert(reimported[0].terminated507d2C === true, 'CSV round-trips 10-Yr Relief flag');
  assert(reimported[0].isSpouse === true, 'CSV round-trips Spouse Pair flag');
  assert(reimported[0].unusualGrantCriteria?.unusualAndUnexpected === false, 'CSV round-trips Unusual Grant 4-factor criteria');
  assertClose(reimported[1].lifetimeGiving, 0, 'CSV import keeps gross receipt lifetimeGiving at 0');

  // mergeExtractedAdjustments preserves existing non-zero adjustments when extraction has zeros
  const existingAdj = { investmentIncome: [100, 200, 300, 400, 500], ubtiPartII: [0, 0, 0, 0, 0] };
  const extractedAdj = { investmentIncome: [0, 0, 0, 0, 0], ubtiPartII: [50, 0, 0, 0, 0] };
  const merged = mergeExtractedAdjustments(existingAdj, extractedAdj, false);
  assertClose(merged.investmentIncome[0], 100, 'mergeExtractedAdjustments preserves existing investmentIncome when extracted is all zeros');
  assertClose(merged.ubtiPartII[0], 50, 'mergeExtractedAdjustments applies non-zero extracted ubtiPartII');
  const overwritten = mergeExtractedAdjustments(existingAdj, extractedAdj, true);
  assertClose(overwritten.investmentIncome[0], 0, 'mergeExtractedAdjustments overwrites with zeros when explicitly requested');

  // Office XML text parsers
  const docxText = parseDocxXmlToText('<w:document><w:body><w:p><w:r><w:t>Donor A &amp; Co</w:t></w:r></w:p><w:tr><w:tc><w:t>2026</w:t></w:tc><w:tc><w:t>5000</w:t></w:tc></w:tr></w:body></w:document>');
  assert(docxText.includes('Donor A & Co') && docxText.includes('2026\t5000'), 'parseDocxXmlToText decodes entities and preserves table cells');
  const shared = parseXlsxSharedStrings('<sst><si><t>Donor</t></si><si><t>Alice</t></si></sst>');
  const tsv = parseXlsxSheetXmlToTsv('<worksheet><sheetData><row><c r="A1" t="s"><v>0</v></c><c r="C1"><v>2026</v></c></row><row><c r="A2" t="s"><v>1</v></c><c r="C2"><v>7500</v></c></row></sheetData></worksheet>', shared);
  assert(tsv === 'Donor\t\t2026\nAlice\t\t7500', 'parseXlsxSheetXmlToTsv resolves shared strings and preserves sparse column alignment');
});

log(`\n========================================`);
log(`Total Passed: ${passed} | Failed: ${failed}`);
log(`========================================`);
if (failed > 0) {
  throw new Error(`${failed} unit test(s) failed`);
}
