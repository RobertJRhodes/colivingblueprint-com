import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { calculateDeal, returnBand } from '../calculator.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFile(path.join(root, file), 'utf8');

test('calculator page loads the prototype without changing its route', async () => {
  const html = await read('calculator.html');
  assert.match(html, /Deal Underwriting Engine/);
  assert.match(html, /id="address-form"/);
  assert.match(html, /src="calculator\.js\?v=/);
  assert.match(html, /href="https:\/\/www\.colivingblueprint\.com\/calculator\.html"/);
});

test('mocked address analysis and every key underwriting section are present', async () => {
  const html = await read('calculator.html');
  const script = await read('calculator.js');
  for (const heading of ['Property Snapshot','Coliving Conversion','Revenue Model','Operating Costs','Financing / Capital','Coliving Pressure Test','Anchor Framework','Scenario Comparison','Deal Summary','Comparable Data']) {
    assert.match(html, new RegExp(heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  assert.match(script, /1847 Westhaven Drive, Houston, TX 77084/);
  assert.match(script, /initializeWorkspace/);
  assert.match(html, /Prototype analysis · mocked data/);
});

test('base deal calculations update revenue, expenses, cash flow, and return', () => {
  const result = calculateDeal({
    legalBedrooms: 7, monthlyRent: 1100, occupancy: 92, ancillaryIncome: 100,
    propertyTaxes: 8200, insurance: 3600, utilities: 12000, internet: 1200,
    cleaning: 4800, houseServices: 2400, management: 8, maintenance: 5, capex: 3,
    purchasePrice: 425000, closingCosts: 12000, capitalRenovationBudget: 65000,
    capitalFurnitureBudget: 18000, otherAcquisitionCosts: 3500, contingency: 10,
  });
  assert.equal(result.grossMonthlyRevenue, 7800);
  assert.equal(result.grossAnnualRevenue, 93600);
  assert.ok(result.effectiveRevenue > 85000 && result.effectiveRevenue < 87000);
  assert.ok(result.annualOperatingExpenses > 45000);
  assert.ok(result.annualCashFlow > 39000);
  assert.ok(result.returnOnCashDeployed > 7);
});

test('return stoplight follows the preserved thresholds', () => {
  assert.equal(returnBand(20).label, 'Green');
  assert.equal(returnBand(19.99).label, 'Yellow');
  assert.equal(returnBand(5).label, 'Yellow');
  assert.equal(returnBand(4.99).label, 'Red');
});

test('scenario controls and responsive layouts are represented', async () => {
  const script = await read('calculator.js');
  const css = await read('styles.css');
  assert.match(script, /Traditional LTR/);
  assert.match(script, /5-Bedroom Coliving/);
  assert.match(script, /7-Bedroom Coliving/);
  assert.match(script, /scenario-\$\{i\}-\$\{key\}/);
  assert.match(css, /@media \(max-width: 980px\)/);
  assert.match(css, /@media \(max-width: 640px\)/);
});

test('existing Excel product and current site navigation remain intact', async () => {
  const html = await read('calculator.html');
  assert.match(html, /Get the Excel Calculator/);
  assert.match(html, /https:\/\/blueprint127\.gumroad\.com\/l\/uuamc/);
  for (const label of ['Home','Approach','Operator Insights','Calculator','Contact','Get the Book']) assert.match(html, new RegExp(label));
});
