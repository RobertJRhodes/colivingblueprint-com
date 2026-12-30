import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { calculateDeal, displayRate, inputValue, formatPercent, formatPropertyValue, monthlyPrincipalInterest, returnBand, scenarioMetrics } from '../calculator.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFile(path.join(root, file), 'utf8');
const base = {
  legalBedrooms: 7, targetBedrooms: 7, monthlyRent: 1100, occupancy: 92, ancillaryIncome: 100,
  propertyTaxes: 8200, insurance: 3600, utilities: 12000, internet: 1200, cleaning: 4800,
  houseServices: 2400, management: 8, maintenance: 5, capex: 3, marketingMode: 'annual',
  marketingAnnual: 1800, marketingPercent: 0, purchaseMethod: 'cash', purchasePrice: 425000,
  closingCosts: 12000, renovationBudget: 65000, furnitureBudget: 18000,
  otherAcquisitionCosts: 3500, renovationContingency: 10, renovationMonths: 3,
  leaseUpMonths: 4, stabilizationMonth: 7,
};

test('rounding reserve fields for blur and print leaves the seven-room example unchanged', () => {
  const values = { ...base, monthlyRent: 700, occupancy: 65, ancillaryIncome: 0,
    propertyTaxes: 2700, utilities: 6300, cleaning: 5400, houseServices: 1200,
    management: 17, marketingAnnual: 0, purchasePrice: 20000, closingCosts: 0,
    renovationBudget: 0, furnitureBudget: 10000, otherAcquisitionCosts: 2000,
    maintenance: 10000 / 3185, capex: 15000 / 3185 };
  const before = calculateDeal(values);
  for (const [name, expected] of [['maintenance', '3.14'], ['capex', '4.71']]) {
    const input = { value: String(values[name]), matches: s => s === 'input[data-rate]' };
    displayRate(input);
    displayRate(input);
    assert.equal(input.value, expected);
    values[name] = Number(inputValue(input));
  }
  assert.deepEqual(calculateDeal(values), before);
  assert.equal(before.annualCashFlowBeforeDebt.toFixed(2), '8322.60');
  assert.equal(formatPercent(before.returnBeforeDebt), '26.01%');
  assert.equal(calculateDeal({ ...values, occupancy: 60 }).annualCashFlowBeforeDebt.toFixed(2), '6113.17');
});

const single = { legalBedrooms: 1, targetBedrooms: 1, monthlyRent: 1000, occupancy: 100 };

test('renovation consumes all Year 1 revenue even with early stabilization', () => {
  assert.equal(calculateDeal({ ...single, renovationMonths: 12, stabilizationMonth: 12 }).year1CashFlow, 0);
  for (const [renovationMonths, stabilizationMonth, expected] of [
    [0, 1, 12000], [3, 7, 7500], [3, 1, 9000], [11, 2, 1000],
    [11, 15, 500], [12, 16, 0], [15, 19, 0], [2, 14, 5000],
  ]) {
    const r = calculateDeal({ ...single, renovationMonths, stabilizationMonth, leaseUpMonths: 4 });
    assert.equal(r.year1CashFlow, expected);
    assert.equal(r.stabilizationMonth, Math.max(renovationMonths + 1, stabilizationMonth));
  }
  const financed = { ...single, propertyTaxes: 1200, purchaseMethod: 'financed', piOverrideEnabled: 'yes', monthlyPIOverride: 200 };
  assert.equal(calculateDeal({ ...financed, renovationMonths: 12 }).year1CashFlow, -2400);
  assert.equal(calculateDeal({ ...financed, renovationMonths: 3, leaseUpMonths: 4 }).year1CashFlow, 7500 - 900 - 2400);
});

test('operating break-even exceeds capacity when full occupancy still loses money', () => {
  const loss = calculateDeal({ ...single, propertyTaxes: 15000 });
  assert.equal(loss.annualCashFlowBeforeDebt, -3000);
  assert.equal(loss.breakEvenOccupancy, 125);
  assert.equal(loss.breakEvenStatus, 'Infeasible');
  for (const [cost, expected] of [[0, 0], [6000, 50], [12000, 100]]) {
    const r = calculateDeal({ ...single, propertyTaxes: cost, purchaseMethod: 'financed', piOverrideEnabled: 'yes', monthlyPIOverride: 500 });
    assert.equal(r.breakEvenOccupancy, expected);
    assert.equal(r.breakEvenStatus, 'Feasible');
  }
  const variable = { ...single, management: 10, marketingMode: 'percent', marketingPercent: 10, ancillaryIncome: 100 };
  assert.equal(calculateDeal({ ...variable, insurance: 5760 }).breakEvenOccupancy, 50);
  assert.equal(calculateDeal({ ...variable, insurance: 960 }).breakEvenOccupancy, 0);
  assert.equal(calculateDeal({ ...single, management: 99.5, insurance: 60 }).breakEvenStatus, 'Feasible');
});

test('undefined and unattainable thresholds stay distinct from zero', () => {
  for (const inputs of [{ monthlyRent: 0 }, { management: 100 }, { management: 105 }]) {
    const r = calculateDeal({ ...single, ...inputs, insurance: 100 });
    assert.equal(r.breakEvenOccupancy, null);
    assert.equal(r.breakEvenStatus, 'Unattainable');
    assert.equal(calculateDeal({ ...single, ...inputs }).breakEvenStatus, 'Undefined');
  }
  assert.equal(calculateDeal({ ...single, management: 100, insurance: 100 }).breakEvenRent, null);
  assert.equal(calculateDeal({ ...single, monthlyRent: 0, insurance: 1200 }).breakEvenRent, 100);
});

for (const roomRents of [null, Array(7).fill(1000)]) {
  test(`legal cap and unknown count in ${roomRents ? 'individual' : 'average'} mode`, () => {
    for (const legalBedrooms of [0, '0', 3, 7, 9, '', null, undefined, 'unknown']) {
      const r = calculateDeal({ ...single, targetBedrooms: 7, legalBedrooms, roomRents });
      const unknown = ['', null, undefined, 'unknown'].includes(legalBedrooms);
      const rooms = unknown ? 7 : Math.min(7, Number(legalBedrooms));
      assert.equal(r.rooms, rooms);
      assert.equal(r.scheduledMonthlyRoomRent, rooms * 1000);
      assert.equal(r.effectiveRevenue, rooms * 12000);
      assert.equal(r.legalUnknown, unknown);
    }
  });
}

test('coliving alternatives respect both limits and calculate their own before-debt threshold', () => {
  const model = { ...single, targetBedrooms: 7, insurance: 15000 };
  const alternative = scenarioMetrics(model, 5, 1000, 100);
  assert.equal(alternative.breakEvenOccupancy, 125);
  assert.equal(alternative.annualCashFlowBeforeDebt, -3000);
  assert.equal(scenarioMetrics({ ...model, legalBedrooms: 0 }, 5, 1000, 100).scheduledMonthlyRoomRent, 0);
  assert.equal(scenarioMetrics({ ...model, legalBedrooms: '' }, 5, 1000, 100).legalUnknown, true);
  assert.equal(scenarioMetrics({ ...model, legalBedrooms: 10 }, 9, 1000, 100).rooms, 7);
  assert.equal(scenarioMetrics({ ...model, legalBedrooms: 0 }, 1, 2900, 95, true).rooms, 1);
});

test('page preserves route, visual shell, and clear product distinction', async () => {
  const html = await read('calculator.html');
  assert.match(html, /The Coliving Deal Underwriting Engine/);
  assert.match(html, /The Coliving Calculator™ Investor Edition/);
  assert.match(html, /id="address-form"/);
  assert.match(html, /src="calculator\.js\?v=/);
  assert.match(html, /href="https:\/\/www\.colivingblueprint\.com\/calculator"/);
  assert.match(html, /https:\/\/blueprint127\.gumroad\.com\/l\/uuamc/);
});

test('all Revision 2 sections and production evidence states are present', async () => {
  const html = await read('calculator.html');
  const script = await read('calculator.js');
  for (const heading of ['Property Snapshot', 'Coliving Conversion', 'Revenue Model', 'Operating Costs', 'Financing / Capital', 'Project Timeline', 'Coliving Pressure Test', 'Anchor Framework', 'Scenario Comparison', 'Deal Summary', 'Comparable Data']) assert.match(html, new RegExp(heading));
  assert.match(script, /Lot Size/);
  assert.match(script, /Stories/);
  assert.match(html, /Operator review required/);
  assert.match(script, /Operator Review Required/);
  assert.doesNotMatch(script, /MOCK_PROPERTY|Mock public demographic source/);
});

test('cash purchase calculates revenue, renovation-only contingency, expenses, and return', () => {
  const result = calculateDeal(base);
  assert.equal(result.scheduledMonthlyRoomRent, 7700);
  assert.equal(result.grossMonthlyRevenue, 7800);
  assert.equal(result.contingencyAmount, 6500);
  assert.equal(result.annualDebtService, 0);
  assert.equal(result.annualCashFlowAfterDebt, result.annualCashFlowBeforeDebt);
  assert.equal(result.totalCashDeployed, 530000);
  assert.ok(result.returnBeforeDebt > 7);
});

test('financing uses amortized P&I without double-counting taxes or insurance', () => {
  const result = calculateDeal({ ...base, purchaseMethod: 'financed', downPayment: 85000, loanAmount: 340000, interestRate: 7, amortizationYears: 30, piOverrideEnabled: 'no' });
  assert.ok(result.monthlyPI > 2200 && result.monthlyPI < 2300);
  assert.equal(result.fixedExpenses, 32200);
  assert.equal(result.annualCashFlowAfterDebt, result.annualCashFlowBeforeDebt - result.annualDebtService);
  assert.equal(result.totalCashDeployed, 190000);
  assert.equal(monthlyPrincipalInterest(0, 7, 30), 0);
});

test('known P&I override replaces calculated debt service exactly once', () => {
  const result = calculateDeal({ ...base, purchaseMethod: 'financed', downPayment: 85000, loanAmount: 340000, interestRate: 7, amortizationYears: 30, piOverrideEnabled: 'yes', monthlyPIOverride: 2500 });
  assert.equal(result.monthlyPI, 2500);
  assert.equal(result.annualDebtService, 30000);
  assert.equal(result.annualCashFlowAfterDebt, result.annualCashFlowBeforeDebt - 30000);
});

test('individual room rents replace average rent and occupancy is the only vacancy adjustment', () => {
  const result = calculateDeal({ ...base, roomRents: [900, 950, 1000, 1050, 1100, 1150, 1200], vacancyGap: 90, averageStay: 2 });
  assert.equal(result.scheduledMonthlyRoomRent, 7350);
  assert.equal(result.averageMonthlyRent, 1050);
  assert.equal(result.effectiveRevenue, 7350 * 12 * .92 + 1200);
  const diagnosticsChanged = calculateDeal({ ...base, roomRents: [900, 950, 1000, 1050, 1100, 1150, 1200], vacancyGap: 1, averageStay: 24 });
  assert.equal(result.effectiveRevenue, diagnosticsChanged.effectiveRevenue);
});

test('occupancy, marketing mode, and timeline flow through calculations', () => {
  const lowerOccupancy = calculateDeal({ ...base, occupancy: 80 });
  const percentMarketing = calculateDeal({ ...base, marketingMode: 'percent', marketingPercent: 3 });
  const delayed = calculateDeal({ ...base, renovationMonths: 5, leaseUpMonths: 4, stabilizationMonth: 9 });
  assert.ok(lowerOccupancy.effectiveRevenue < calculateDeal(base).effectiveRevenue);
  assert.equal(percentMarketing.marketingExpense, percentMarketing.effectiveRevenue * .03);
  assert.ok(delayed.year1CashFlow < delayed.stabilizedAnnualCashFlow);
});

test('transparent rules, dynamic scenarios, tooltips, and editable evidence exist', async () => {
  const script = await read('calculator.js');
  for (const phrase of ['Shared Space Impact', 'does not reduce revenue mathematically', 'residents per bathroom', 'Break-even occupancy is', 'data-anchor-rating', 'Why it matters', 'User Confirmed', 'Enter Rooms Individually']) assert.match(script, new RegExp(phrase));
  assert.match(script, /`\$\{comparison\.rooms\}-Bedroom Coliving/);
  for (const key of ['renovationContingency', 'sharedSpaceImpact', 'occupancy', 'vacancyGap', 'averageStay', 'effectiveRevenue', 'management', 'maintenance', 'capex', 'breakEvenRent', 'breakEvenOccupancy', 'beforeDebt', 'afterDebt', 'stabilization']) assert.match(script, new RegExp(`${key}:`));
});

test('return stoplight thresholds and responsive layouts remain intact', async () => {
  const css = await read('styles.css');
  assert.equal(returnBand(20).label, 'Green');
  assert.equal(returnBand(19.99).label, 'Yellow');
  assert.equal(returnBand(5).label, 'Yellow');
  assert.equal(returnBand(4.99).label, 'Red');
  assert.match(css, /@media \(max-width: 980px\)/);
  assert.match(css, /@media \(max-width: 640px\)/);
  assert.match(css, /\.anchor-evidence/);
});

test('property display formatting is field-aware without changing numeric values', () => {
  assert.equal(formatPropertyValue('yearBuilt', 2002), '2002');
  assert.notEqual(formatPropertyValue('yearBuilt', 2002), '2,002');
  assert.equal(formatPropertyValue('listPrice', 425000), '$425,000');
  assert.equal(formatPropertyValue('squareFeet', 2184), '2,184 sq ft');
  assert.equal(formatPropertyValue('lotSize', 12400), '12,400 sq ft');
  assert.equal(formatPropertyValue('existingBathrooms', 2.5), '2.5');
  assert.equal(formatPropertyValue('daysOnMarket', 145), '145');
  assert.equal(formatPropertyValue('latitude', 38.897104), '38.897104');
  assert.equal(formatPropertyValue('address', '1847 Westhaven Drive, Houston, TX 77084'), '1847 Westhaven Drive, Houston, TX 77084');
  assert.equal(formatPercent(92), '92%');
  assert.equal(formatPercent(7.6), '7.6%');
  assert.equal(formatPercent(-12.125), '-12.13%');
  assert.equal(formatPercent(26.008125), '26.01%');
  assert.equal(calculateDeal(base).grossAnnualRevenue, 93600);
});
