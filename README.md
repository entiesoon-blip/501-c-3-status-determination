# 501(c)(3) Public Charity vs. Private Foundation Compliance Engine

A **100% client-side, zero-build static web application** built from an audited IRS Form 990 Schedule A Google Sheet to determine whether a § 501(c)(3) nonprofit organization qualifies as a **Public Charity** or defaults to **Private Foundation** status under **IRC § 508(b)** and **§ 509(a)**.

> **Privacy First:** Runs entirely in your browser (`localStorage`). Zero backend servers and zero tracking. When using the optional **AI Worksheet Importer**, uploaded worksheets are sent directly from your browser to Google's Gemini API (`generativelanguage.googleapis.com`) using your own Google AI Studio API key with `store: false`.

---

## Optional AI Worksheet Importer (BYOK)

Under the **AI Worksheet Importer** tab, you can paste a **Google AI Studio API key** (stored only in your browser—never in this repository) and upload any **CSV, TSV, Excel (`.xlsx`), PDF, Word (`.docx`), screenshot (`.png`/`.jpg`/`.webp`), or pasted QuickBooks/CRM table**.

- Uses the Gemini `v1` Interactions API (`gemini-4-hydrogen` default, with `store: false` and strict JSON Schema output) to aggregate transactions by donor/payor across the 5-year window and suggest Schedule A classifications.
- Presents a mandatory **Review & Approve** screen before applying rows into the deterministic IRS calculator.
- **Recommended Security Setup:** In Google AI Studio, restrict your key via HTTP referrer to `https://entiesoon-blip.github.io/*`. Per Google AI Studio terms, paid-tier API keys are not used for model training, whereas free-tier keys may be; consider coding donor names when using a free-tier key.

---

## Statutory Rules & Audit Fixes Implemented

1. **Schedule A Part I Automatic & Supporting Organization Pathways**
   - Screens per se § 509(a)(1) organizations (churches, schools, hospitals/medical research, state college endowments, governmental units under **IRC § 170(b)(1)(A)(i)–(v)**), **§ 509(a)(3)** Supporting Organizations, and **§ 509(a)(4)** public safety testing organizations.
2. **"Normally" Publicly Supported Safe Harbors (`Treas. Reg. §§ 1.170A-9(f)(4)` & `1.509(a)-3(c)`)**
   - **First 5 Tax Years:** Automatically preserves public charity status during an organization's initial 5 tax years.
   - **2-Year Consecutive Failure Rule:** Passing in either the current tax year or the immediately prior tax year maintains public charity status (with an urgent 1-year grace period tipping warning).
3. **Part II (§ 170(b)(1)(A)(vi) / § 509(a)(1)) Donative Test**
   - Mechanical `≥ 33⅓%` threshold and **10% Facts & Circumstances Test** (`Treas. Reg. § 1.170A-9(f)(3)`) with mandatory continuous public solicitation gate + sliding-scale worksheet.
   - **Gross Receipts Anti-Abuse Bar (`Treas. Reg. § 1.170A-9(f)(7)(iii)`):** Automatically bars Part II if `≥ 90%` of inflows come from related-activity gross receipts and qualifying public gifts are `< 10%`.
   - **2% Donor Cap & Attribution Grouping (`Treas. Reg. § 1.170A-9(f)(6)`):** Aggregates spouses, family members, and >35% controlled entities into a single 2% cap; exempts governmental units and `§ 170(b)(1)(A)(vi)` public charities (unless earmarked), while capping `§ 509(a)(2)/(3)` grants and private foundations.
4. **Part III (§ 509(a)(2)) Dual Test**
   - Strictly `> 33⅓%` Public Support AND `≤ 33⅓%` Investment + Post-June 30, 1975 Net UBTI.
   - **Zero Double-Counting:** Excludes 100% of Disqualified Person gifts and service fees on **Line 7a**, and applies the per-year `max($5,000, 1%)` Major Payor cap on **Line 7b** strictly to non-Disqualified Person payors across all 5 years (plus separate support for aggregate general public admissions `< $5k / 1%`).
5. **IRC § 4946 & § 507(d)(2) Disqualified Persons & Substantial Contributors**
   - Evaluates lifetime inception giving (`> $5,000` AND `> 2%`), pre-window historical contributions, "Once a Substantial Contributor, Always a Substantial Contributor" lock-in, **§ 507(d)(2)(C)** 10-year termination relief, and exclusion of `§ 509(a)(1)–(3)` public charities under **Treas. Reg. § 1.507-6(a)(2)**.
6. **Separate UBTI & Unusual Grant 4-Factor Validation**
   - Separates **Part II Line 9** (all unrelated business net income) from **Part III Line 10b** (post-June 30, 1975 UBTI under § 512 less § 511 tax).
   - Screens Unusual Grants against all 4 regulatory criteria (`Treas. Reg. §§ 1.170A-9(f)(6)(ii)` & `1.509(a)-3(c)(3)`).

---

## Running Locally

Because the app uses native ES Modules (`<script type="module">`), serve it over any local HTTP server:

```bash
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

## Running Automated Engine Tests

Using Node.js (also executed automatically in GitHub Actions CI before deploying):

```bash
node tests/run_tests.js
```

Or on macOS using JavaScriptCore:

```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/run_tests.js
```

## Deploying to GitHub & GitHub Pages

1. Create a new empty repository on GitHub (e.g. `501c3-schedule-a-app`).
2. Push this `main` branch to GitHub:
   ```bash
   git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
   git push -u origin main
   ```
3. In your GitHub repository, open **Settings → Pages**, set **Source** to **GitHub Actions**, and the included workflow (`.github/workflows/pages.yml`) will publish the app automatically on every push to `main`.

---

*Disclaimer: This tool is designed for educational and internal compliance modeling only and does not constitute legal or tax advice.*
