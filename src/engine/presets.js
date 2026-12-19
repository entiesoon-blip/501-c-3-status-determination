import { createDefaultState } from './calculator.js';

export const PRESETS = [
  {
    id: 'sheet_baseline',
    name: 'Google Sheet Sample (A & b)',
    badge: 'Baseline',
    description:
      'Exact baseline data from your original 501(c)(3) Google Sheet: Donor A ($100/yr × 5) and Donor b ($100/yr × 5).',
    build() {
      const s = createDefaultState();
      s.org.name = '501(c)(3) Sample Organization (Google Sheet Baseline)';
      s.rows = [
        {
          id: 'row_a',
          name: 'A',
          type: 'donation',
          isInsider: false,
          years: [100, 100, 100, 100, 100],
          lifetimeGiving: 500,
        },
        {
          id: 'row_b',
          name: 'b',
          type: 'donation',
          isInsider: false,
          years: [100, 100, 100, 100, 100],
          lifetimeGiving: 500,
        },
      ];
      return s;
    },
  },
  {
    id: 'donative_509a1',
    name: 'Donative Public Charity (§ 509(a)(1))',
    badge: '§ 509(a)(1)',
    description:
      'Broad community fundraising + county government grant + major philanthropist capped at 2% of 5-year support.',
    build() {
      const s = createDefaultState();
      s.org.name = 'Bay Community Literacy Alliance';
      s.org.priorHistoricalContributions = 150000;
      s.rows = [
        {
          id: 'r1',
          name: 'Small-Dollar Annual Appeal (<2%)',
          type: 'small_dollar_public',
          isInsider: false,
          years: [42000, 48000, 51000, 55000, 62000],
          lifetimeGiving: 258000,
        },
        {
          id: 'r2',
          name: 'County Education Department',
          type: 'gov_grant',
          isInsider: false,
          years: [30000, 30000, 35000, 35000, 40000],
          lifetimeGiving: 170000,
        },
        {
          id: 'r3',
          name: 'Metropolitan Community Foundation',
          type: 'pc_170_grant',
          isInsider: false,
          years: [15000, 20000, 20000, 25000, 25000],
          lifetimeGiving: 105000,
        },
        {
          id: 'r4',
          name: 'Evelyn Mercer (Founder & Chair)',
          type: 'donation',
          isInsider: true,
          years: [80000, 60000, 50000, 40000, 40000],
          lifetimeGiving: 350000,
        },
      ];
      s.adjustments.investmentIncome = [3000, 3500, 4000, 4200, 4500];
      return s;
    },
  },
  {
    id: 'fee_service_509a2',
    name: 'Fee-for-Service Museum / Clinic (§ 509(a)(2))',
    badge: '§ 509(a)(2)',
    description:
      'Relies on ticket admissions, municipal service contracts, and small-dollar donors; major corporate contract capped at $5k/1%.',
    build() {
      const s = createDefaultState();
      s.org.name = 'Pacific Maritime Discovery Center';
      s.rows = [
        {
          id: 'r1',
          name: 'General Public Admissions (<$5k/1% each)',
          type: 'small_dollar_program_fee',
          isInsider: false,
          years: [140000, 155000, 170000, 185000, 200000],
          lifetimeGiving: 0,
        },
        {
          id: 'r2',
          name: 'City School District Field Trip Contract',
          type: 'gov_service_contract',
          isInsider: false,
          years: [25000, 25000, 30000, 30000, 35000],
          lifetimeGiving: 0,
        },
        {
          id: 'r3',
          name: 'Volunteer Museum Gift Shop (§ 513)',
          type: 'non_ubti_receipts',
          isInsider: false,
          years: [12000, 14000, 15000, 16000, 18000],
          lifetimeGiving: 0,
        },
        {
          id: 'r4',
          name: 'Annual Membership Donations (<2%)',
          type: 'small_dollar_public',
          isInsider: false,
          years: [18000, 20000, 22000, 24000, 26000],
          lifetimeGiving: 110000,
        },
      ];
      s.adjustments.investmentIncome = [8000, 9000, 10000, 11000, 12000];
      return s;
    },
  },
  {
    id: 'family_attribution_trap',
    name: 'Family Attribution & DQ Service-Fee Trap',
    badge: 'Audit Trap',
    description:
      'Spouse + >35% controlled LLC share one Part II 2% cap, and the LLC’s service contract is 100% barred under Line 7a without double-counting in Line 7b.',
    build() {
      const s = createDefaultState();
      s.org.name = 'Horizon Policy Institute';
      s.rows = [
        {
          id: 'r1',
          name: 'Marcus Vance (Board President)',
          type: 'donation',
          isInsider: true,
          isSpouse: true,
          attributionGroup: 'Vance Family & Holdings',
          years: [20000, 20000, 20000, 20000, 20000],
          lifetimeGiving: 150000,
        },
        {
          id: 'r2',
          name: 'Claire Vance (Spouse)',
          type: 'donation',
          isInsider: false,
          isSpouse: true,
          attributionGroup: 'Vance Family & Holdings',
          years: [15000, 15000, 15000, 15000, 15000],
          lifetimeGiving: 75000,
        },
        {
          id: 'r3',
          name: 'Vance Advisory LLC (>35% Family Owned)',
          type: 'program_fee',
          isInsider: false,
          attributionGroup: 'Vance Family & Holdings',
          years: [25000, 25000, 25000, 25000, 25000],
          lifetimeGiving: 0,
        },
        {
          id: 'r4',
          name: 'Small-Dollar Public Donors (<2%)',
          type: 'small_dollar_public',
          isInsider: false,
          years: [12000, 14000, 16000, 18000, 20000],
          lifetimeGiving: 80000,
        },
        {
          id: 'r5',
          name: 'Independent Corporate Partner',
          type: 'program_fee',
          isInsider: false,
          years: [18000, 18000, 18000, 18000, 18000],
          lifetimeGiving: 0,
        },
      ];
      return s;
    },
  },
  {
    id: 'part_ii_anti_abuse',
    name: 'Part II Gross-Receipts Bar (§ 1.170A-9(f)(7)(iii))',
    badge: 'Anti-Abuse',
    description:
      'High program fees ($1M) + tiny public donations ($2k) makes Part II math equal 100%, but Treas. Reg. § 1.170A-9(f)(7)(iii) bars Part II.',
    build() {
      const s = createDefaultState();
      s.org.name = 'Metro Civic Training Clinic';
      s.rows = [
        {
          id: 'r1',
          name: 'Tuition & Workshop Admissions (Public <$5k/1%)',
          type: 'small_dollar_program_fee',
          isInsider: false,
          years: [200000, 200000, 200000, 200000, 200000],
          lifetimeGiving: 0,
        },
        {
          id: 'r2',
          name: 'Small-Dollar Walk-in Gifts (<2%)',
          type: 'small_dollar_public',
          isInsider: false,
          years: [400, 400, 400, 400, 400],
          lifetimeGiving: 2000,
        },
      ];
      return s;
    },
  },
  {
    id: 'tipping_grace_period',
    name: 'Tipping Warning (Prior-Year Safe Harbor)',
    badge: 'Tipping Alert',
    description:
      'Current 5-year support fell to ~26.7% (below 33⅓%), but prior-year Schedule A was 35.2% — triggering a 1-year grace period warning.',
    build() {
      const s = createDefaultState();
      s.org.name = 'Riverbend Wildlife Sanctuary';
      s.org.priorYearPartIIPct = 0.352;
      s.rows = [
        {
          id: 'r1',
          name: 'Small-Dollar Public Donors (<2%)',
          type: 'small_dollar_public',
          isInsider: false,
          years: [25000, 24000, 22000, 20000, 18000],
          lifetimeGiving: 109000,
        },
        {
          id: 'r2',
          name: 'Oakridge Family Foundation',
          type: 'private_foundation_grant',
          isInsider: false,
          years: [40000, 55000, 70000, 80000, 95000],
          lifetimeGiving: 340000,
        },
      ];
      return s;
    },
  },
];
