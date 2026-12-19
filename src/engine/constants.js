/**
 * Statutory constants, classification metadata, revenue types, and regulatory
 * checklists for IRS Form 990 Schedule A (Public Charity vs. Private Foundation).
 *
 * Governing Authorities:
 * - IRC §§ 508(b), 509(a)(1)-(4), 170(b)(1)(A)(i)-(vi), 507(d)(2), 4946, 511-514
 * - Treas. Reg. §§ 1.170A-9(f), 1.509(a)-3, 1.507-6
 */

export const THRESHOLDS = {
  ONE_THIRD: 1 / 3,
  TEN_PERCENT: 0.10,
  TWO_PERCENT: 0.02,
  ONE_PERCENT: 0.01,
  FIVE_THOUSAND: 5000,
  ANTI_ABUSE_RECEIPTS_RATIO: 0.90,
  ANTI_ABUSE_PUBLIC_GIFT_RATIO: 0.10,
};

export const PART_I_CATEGORIES = [
  {
    id: 'none',
    label: 'None — Public Support Test Required (Part I, Ln 7 or 10)',
    citation: 'IRC § 509(a)(1) / § 170(b)(1)(A)(vi) or § 509(a)(2)',
    scheduleALine: 'Part I, Line 7 or Line 10',
    automatic: false,
  },
  {
    id: 'church',
    label: 'Church or Convention/Association of Churches',
    citation: 'IRC § 509(a)(1) & § 170(b)(1)(A)(i)',
    scheduleALine: 'Part I, Line 1',
    automatic: true,
  },
  {
    id: 'school',
    label: 'School (Regular Faculty, Curriculum & Enrolled Student Body)',
    citation: 'IRC § 509(a)(1) & § 170(b)(1)(A)(ii)',
    scheduleALine: 'Part I, Line 2',
    automatic: true,
  },
  {
    id: 'hospital',
    label: 'Hospital or Cooperative Hospital / Medical Research Org',
    citation: 'IRC § 509(a)(1) & § 170(b)(1)(A)(iii)',
    scheduleALine: 'Part I, Line 3 / Line 4',
    automatic: true,
  },
  {
    id: 'college_endowment',
    label: 'State College or University Endowment Organization',
    citation: 'IRC § 509(a)(1) & § 170(b)(1)(A)(iv)',
    scheduleALine: 'Part I, Line 5 (Complete Part II)',
    automatic: false,
    requiresPartII: true,
    note: 'Organizations under § 170(b)(1)(A)(iv) are NOT exempt from public support testing and must complete Schedule A, Part II.',
  },
  {
    id: 'gov_unit',
    label: 'Federal, State, or Local Governmental Unit',
    citation: 'IRC § 509(a)(1) & § 170(b)(1)(A)(v)',
    scheduleALine: 'Part I, Line 6',
    automatic: true,
  },
  {
    id: 'supporting_509a3',
    label: 'Supporting Organization (Type I, Type II, or Type III)',
    citation: 'IRC § 509(a)(3)',
    scheduleALine: 'Part I, Line 12 (complete Part IV/V)',
    automatic: true,
    note: 'Must not be controlled directly or indirectly by IRC § 4946 Disqualified Persons (§ 509(a)(3)(C)).',
  },
  {
    id: 'public_safety_509a4',
    label: 'Testing for Public Safety Organization',
    citation: 'IRC § 509(a)(4)',
    scheduleALine: 'Part I, Line 11',
    automatic: true,
  },
];

export const REVENUE_TYPES = {
  donation: {
    id: 'donation',
    group: 'Contributions & Grants (Part II Ln 1 / Part III Ln 1)',
    label: 'Individual / Corporate Donation — 2% Capped in Part II',
    shortLabel: 'Donation',
    sheetLabel: 'Donation',
    kind: 'contribution',
    subjectToPartIICap: true,
    eligibleForSC: true,
    help: 'Gifts, bequests, and non-exempt grants from individuals, corporations, or trusts. Capped at 2% of 5-year support in Part II and can trigger Substantial Contributor status in Part III.',
  },
  small_dollar_public: {
    id: 'small_dollar_public',
    group: 'Contributions & Grants (Part II Ln 1 / Part III Ln 1)',
    label: 'Small-Dollar Public Donations (Aggregate <2%) — 100% Uncapped',
    shortLabel: 'Small-Dollar (<2%)',
    sheetLabel: 'Small-Dollar Public Donations (Aggregate <2%)',
    kind: 'contribution',
    subjectToPartIICap: false,
    eligibleForSC: false,
    help: 'Aggregated small gifts where every individual donor gave less than both 2% of 5-year support and $5,000 lifetime. Counts 100% in both Part II and Part III.',
  },
  gov_grant: {
    id: 'gov_grant',
    group: 'Contributions & Grants (Part II Ln 1 / Part III Ln 1)',
    label: 'Governmental Grant (§ 170(c)(1)) — Exempt from 2% Cap (Unless Earmarked)',
    shortLabel: 'Gov Grant',
    sheetLabel: 'Governmental Grant',
    kind: 'contribution',
    subjectToPartIICap: false, // unless earmarked!
    eligibleForSC: false,
    help: 'Grants from federal, state, or local government for public benefit. 100% exempt from the Part II 2% cap unless earmarked by an outside donor to pass funds through to this org (§ 1.170A-9(f)(6)(v)).',
  },
  pc_170_grant: {
    id: 'pc_170_grant',
    group: 'Contributions & Grants (Part II Ln 1 / Part III Ln 1)',
    label: 'Public Charity Grant — § 170(b)(1)(A)(vi) (Part I Box 7 • Community Fdn / DAF / Donative — Exempt from 2% Cap)',
    shortLabel: '170(b)(1)(A)(vi) Grant',
    sheetLabel: 'Public Charity Grant (170(b)(1)(A)(vi))',
    kind: 'contribution',
    subjectToPartIICap: false, // unless earmarked!
    eligibleForSC: false,
    help: 'Use when the granting charity checks Box 7 on its Form 990 Schedule A Part I (or its IRS determination letter cites § 170(b)(1)(A)(vi) — e.g., Community Foundations, United Way, Fidelity/Schwab DAFs). 100% exempt from Part II 2% cap unless legally earmarked as a pass-through.',
  },
  pc_509a2_or_a3_grant: {
    id: 'pc_509a2_or_a3_grant',
    group: 'Contributions & Grants (Part II Ln 1 / Part III Ln 1)',
    label: 'Public Charity Grant — § 509(a)(2)/(3) (Part I Box 10 or 12 • Fee-for-Service / Supporting Org — 2% Capped)',
    shortLabel: '509(a)(2)/(3) Grant',
    sheetLabel: 'Public Charity Grant (509(a)(2)/(3))',
    kind: 'contribution',
    subjectToPartIICap: true,
    eligibleForSC: false, // Treas. Reg. § 1.507-6(a)(2) excludes 509(a)(1),(2),(3) from Substantial Contributor!
    help: 'Use when the grantor checks Box 10 (§ 509(a)(2) fee-for-service charity) or Box 12 (§ 509(a)(3) supporting org) on its Form 990 Schedule A Part I — or as the conservative default until you verify Box 7. Exempt from Substantial Contributor status (§ 1.507-6(a)(2)), but capped at 2% in Part II.',
  },
  private_foundation_grant: {
    id: 'private_foundation_grant',
    group: 'Contributions & Grants (Part II Ln 1 / Part III Ln 1)',
    label: 'Private Foundation Grant — 2% Capped in Part II & Can Trigger DQ Status',
    shortLabel: 'Private Foundation',
    sheetLabel: 'Private Foundation Grant',
    kind: 'contribution',
    subjectToPartIICap: true,
    eligibleForSC: true,
    help: 'Subject to the 2% cap in Part II AND can trigger § 507(d)(2) Substantial Contributor (Disqualified Person) status in Part III if >$5,000 and >2% of lifetime contributions.',
  },
  small_dollar_program_fee: {
    id: 'small_dollar_program_fee',
    group: 'Exempt-Function Gross Receipts (Part III Ln 2–3)',
    label: 'General Public Admissions / Fees (Aggregate <$5k/1%) — 100% Part III',
    shortLabel: 'Public Fees (<$5k/1%)',
    sheetLabel: 'General Public Admissions (<$5k/1%)',
    kind: 'gross_receipt',
    partIIILine: 2,
    subjectToPartIICap: false,
    subjectToPartIIIPayorCap: false,
    eligibleForSC: false,
    help: 'Aggregated ticket sales, tuition, or service fees where no single payor exceeded the greater of $5,000 or 1% of annual support in any year. Counts 100% in Part III Line 2.',
  },
  program_fee: {
    id: 'program_fee',
    group: 'Exempt-Function Gross Receipts (Part III Ln 2–3)',
    label: 'Major Payor Program / Service Fee — Capped at $5k or 1% in Part III',
    shortLabel: 'Major Payor Fee',
    sheetLabel: 'Program / Service Fee',
    kind: 'gross_receipt',
    partIIILine: 2,
    subjectToPartIICap: false,
    subjectToPartIIIPayorCap: true,
    eligibleForSC: false,
    help: 'Admissions, tuition, or service contracts from a single payor. Excluded from Part II; subject to the greater-of-$5,000-or-1% annual cap in Part III Line 7b.',
  },
  gov_service_contract: {
    id: 'gov_service_contract',
    group: 'Exempt-Function Gross Receipts (Part III Ln 2–3)',
    label: 'Government Fee-for-Service Contract (§ 1.509(a)-3(g)) — Capped at $5k or 1%',
    shortLabel: 'Gov Service Contract',
    sheetLabel: 'Gov Fee-for-Service Contract',
    kind: 'gross_receipt',
    partIIILine: 2,
    subjectToPartIICap: false,
    subjectToPartIIIPayorCap: true,
    eligibleForSC: false,
    help: 'Payments by a government agency primarily to obtain direct services/facilities for itself rather than public benefit. Treated as Part III Line 2 gross receipts (subject to $5k/1% cap) and excluded from Part II.',
  },
  non_ubti_receipts: {
    id: 'non_ubti_receipts',
    group: 'Exempt-Function Gross Receipts (Part III Ln 2–3)',
    label: 'Non-UBTI Receipts (§ 513 Volunteer / Donated Goods) — Part III Ln 3',
    shortLabel: 'Non-UBTI (§ 513)',
    sheetLabel: 'Non-UBTI Receipts (513)',
    kind: 'gross_receipt',
    partIIILine: 3,
    subjectToPartIICap: false,
    subjectToPartIIIPayorCap: true,
    eligibleForSC: false,
    help: 'Gross receipts from activities excluded from unrelated business under § 513(a)(1)-(3) (volunteer labor, convenience of members, donated merchandise). Counts in Part III Line 3.',
  },
  unusual_grant: {
    id: 'unusual_grant',
    group: 'Statutory Exclusions',
    label: 'Qualified Unusual Grant (§ 1.170A-9(f)(6)(ii)) — Excluded from Num & Den',
    shortLabel: 'Unusual Grant',
    sheetLabel: 'Unusual Grant',
    kind: 'unusual_grant',
    subjectToPartIICap: false,
    eligibleForSC: false, // Qualified unusual grants do not trigger SC; if disqualified, calculator reclassifies to 'donation' (eligibleForSC: true).
    help: 'Excluded from both numerator and denominator in Parts II & III ONLY if all 4 regulatory criteria are met; otherwise treated as a standard donation.',
  },
};

export const UNUSUAL_GRANT_CRITERIA = [
  {
    key: 'disinterestedParty',
    label: 'Made by a disinterested party (not a creator, insider, or prior Disqualified Person)',
  },
  {
    key: 'attractedByPublicNature',
    label: 'Attracted by the publicly supported nature of the organization',
  },
  {
    key: 'unusualAndUnexpected',
    label: 'Unusual or unexpected in amount given the organization’s normal funding history',
  },
  {
    key: 'adverseImpactIfIncluded',
    label: 'Would adversely jeopardize public charity status if included in the support calculation',
  },
];

export const FACTS_CIRCUMSTANCES_FACTORS = [
  {
    key: 'continuousPublicProgram',
    mandatory: true,
    label: 'Mandatory: Continuous & bona fide program to solicit funds from the general public, community, or governmental units (Treas. Reg. § 1.170A-9(f)(3)(ii))',
  },
  {
    key: 'percentageSlidingScale',
    mandatory: false,
    label: 'Factor 1: Public support % is substantially above the 10% floor (sliding scale — closer to 33⅓% lowers burden on other factors)',
  },
  {
    key: 'sourcesOfSupport',
    mandatory: false,
    label: 'Factor 2: Support comes from a representative number of persons rather than members of a single family or narrow group',
  },
  {
    key: 'representativeGoverningBody',
    mandatory: false,
    label: 'Factor 3: Governing body represents the broad interests of the public rather than personal/private interests of major donors',
  },
  {
    key: 'publicFacilitiesServices',
    mandatory: false,
    label: 'Factor 4: Facilities or services are provided directly for the benefit of the general public on a continuing basis',
  },
  {
    key: 'membershipBroadlyAvailable',
    mandatory: false,
    label: 'Factor 5 (if membership org): Dues/solicitations are designed to enroll a substantial number of community members',
  },
];
