# Coliving Deal Underwriting Engine — Prototype Revision 2

This document records the local prototype model. It is not production guidance or an investment recommendation.

## Product distinction

- **The Coliving Deal Underwriting Engine** is the interactive web prototype.
- **The Coliving Calculator™ Investor Edition** is the existing downloadable Excel companion.

## Financial formulas

- Scheduled monthly room rent = target-room rents summed individually, or legal bedrooms × average monthly rent.
- Gross annual revenue = (scheduled monthly room rent + monthly ancillary income) × 12.
- Effective revenue = scheduled monthly room rent × 12 × occupancy + monthly ancillary income × 12.
- Fixed operating expenses = property tax + insurance + utilities + internet + cleaning + house services.
- Percentage operating expenses = effective revenue × (management % + maintenance reserve % + CapEx reserve %).
- Marketing / placement expense = annual input, or effective revenue × selected marketing percentage.
- Annual operating expenses = fixed expenses + percentage operating expenses + marketing / placement expense.
- Cash flow before debt service = effective revenue − annual operating expenses.
- Renovation contingency = renovation budget × renovation contingency percentage. It does not apply to furniture or acquisition costs.
- Monthly principal and interest = standard fully amortizing payment using loan amount, annual interest rate, and amortization period, unless the direct P&I override is selected.
- Annual debt service = monthly principal and interest × 12. Taxes and insurance remain operating expenses and are not included in debt service.
- Cash flow after debt service = cash flow before debt service − annual debt service.
- Cash deployed for cash purchase = purchase price + closing costs + renovation + renovation contingency + furniture + other acquisition costs.
- Cash invested for financed purchase = down payment + closing costs + renovation + renovation contingency + furniture + other acquisition costs.
- Return before debt service = cash flow before debt service ÷ cash deployed.
- Return after debt service = cash flow after debt service ÷ cash invested.
- Break-even rent uses modeled fixed expenses, reserve/percentage costs, occupancy, ancillary income, and legal room count.
- Break-even occupancy uses modeled fixed expenses, reserve/percentage costs, ancillary income, and scheduled full-occupancy room revenue.
- Year 1 revenue excludes renovation months, applies a 50% revenue factor to modeled lease-up operating months, and applies stabilized revenue after the selected stabilization month. Year 1 debt service is annual; operating expenses are prorated across operating months.
- Stabilized annual cash flow equals modeled annual cash flow after debt service when financed and before debt service when purchased with cash.

Average vacancy gap and average stay are operational diagnostics only. Occupancy is the sole vacancy adjustment; vacancy is not deducted twice.

## Pressure Test rules

No aggregate score is created. Each factor remains independently explainable.

- **Anchor Fit:** reflects the operator-selected City interpretation from the Anchor Framework.
- **Layout Fit:** Strong when likely legal rooms do not exceed the target-bedroom plan; otherwise Needs Review.
- **Parking Fit:** Strong at one modeled space per room, Needs Review at least one space per two rooms, otherwise Weak.
- **Bath Capacity:** Strong at no more than 2.5 residents per modeled bathroom, Needs Review through 3.5, otherwise Weak.
- **Conversion Complexity:** Minimal Shared Space Impact is Strong, Moderate is Needs Review, and Significant is Weak. This qualitative factor does not reduce revenue.
- **Operating Burden:** fewer than 7 rooms is Strong, 7–8 is Needs Review, and 9 or more is Weak.
- **Margin of Safety:** Strong at break-even occupancy of 70% or less, Needs Review through 85%, otherwise Weak.

## Anchor evidence architecture

Each City, Locality, Neighborhood, and Home card exposes:

1. Fact
2. Source
3. Freshness
4. Why it matters
5. Operator-confirmable or overridable interpretation

All current evidence is explicitly mocked. No scraping, paid API, or live external data source is connected. Production integration still requires decisions about property records, demographic data, maps/proximity, market rent and room-supply data, restrictions, and source freshness/attribution.

## Responsive and functional QA

The prototype is checked at 1440px, 820px, and 390px. Automated coverage includes cash purchase, financed purchase, direct P&I override, average and individual rent modes, occupancy, renovation contingency, marketing modes, timeline effects, duplicate-cost protection, route/link integrity, and existing site regression tests.
