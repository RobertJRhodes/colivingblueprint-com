// Run from the repository root with Playwright on NODE_PATH and Edge installed.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function verify(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // Serve only local assets. Exercise manual entry without a RentCast request.
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname.slice(1);
    return ['calculator.html', 'calculator.js', 'styles.css', 'script.js', 'favicon.svg'].includes(path)
      ? route.fulfill({ path })
      : route.fulfill({ status: 404, json: { ok: false, message: 'Manual entry' } });
  });
  await page.goto('http://localhost/calculator.html');
  const input = key => page.locator(`[name="${key}"]`);
  const set = (key, value) => input(key).fill(String(value));
  const check = async (selector, pattern) => assert.match(await page.locator(selector).innerText(), pattern);
  const scheduled = '#revenue-outputs article:first-child strong';
  const yearOne = '#timeline-outputs article:first-child strong';
  const threshold = '#summary-grid article:last-child strong';
  await set('address', 'Test');
  await page.click('#address-form button');
  await page.waitForSelector(scheduled);
  await check('#property-lookup-status', /Manual entry is available/i);
  await check('#return-callout', /return unavailable/i);
  await check('#return-callout', /purchase price/i);
  await check('#capital-outputs', /Incomplete/i);
  await check('#summary-grid', /Incomplete/i);
  await check('#scenario-body', /Incomplete/i);
  assert.equal(await page.locator('#return-callout.return-green').count(), 0);
  await set('purchasePrice', 20000);
  await check('#return-callout', /return band/i);
  await set('purchasePrice', '');
  await check('#return-callout', /return unavailable/i);
  await set('maintenance', '3.1397174254317113');
  await set('capex', '4.7095761381475665');
  await input('capex').blur();
  assert.equal(await input('maintenance').inputValue(), '3.14');
  assert.equal(await input('capex').inputValue(), '4.71');
  await set('scenario-2-occupancy', '65.125');
  await input('scenario-2-occupancy').blur();
  assert.equal(await input('scenario-2-occupancy').inputValue(), '65.13');
  await check('#revenue-outputs', /hypothetical/i);
  for (const key of ['ancillaryIncome', 'propertyTaxes', 'insurance', 'utilities', 'internet',
    'cleaning', 'houseServices', 'management', 'maintenance', 'capex', 'marketingAnnual']) await set(key, 0);
  await set('legalBedrooms', 1);
  await set('targetBedrooms', 1);
  await set('monthlyRent', 1000);
  await set('occupancy', 100);
  await set('renovationMonths', 12);
  assert.equal(await input('stabilizationMonth').inputValue(), '16');
  await set('stabilizationMonth', 12);
  await check(yearOne, /^\$0$/);
  await check('#timeline-outputs', /Month 13/);
  await set('renovationMonths', 11);
  await set('stabilizationMonth', 16);
  await check(yearOne, /^\$500$/);
  await set('stabilizationMonth', '');
  await input('stabilizationMonth').blur();
  assert.equal(await input('stabilizationMonth').inputValue(), '15');

  await set('propertyTaxes', 15000);
  await set('renovationMonths', 0);
  await set('stabilizationMonth', 1);
  await input('scenario-1-rent').focus();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('1000');
  assert.equal(await input('scenario-1-rent').inputValue(), '1000');
  for (const selector of ['#summary-grid', '#pressure-grid', '#scenario-body']) {
    await check(selector, /125%.*Infeasible/i);
  }
  await check('#cost-outputs', /-\$3,000/);
  const margin = page.locator('#pressure-grid article').filter({ hasText: 'Margin of Safety' });
  assert.match(await margin.innerText(), /Weak[\s\S]*125%.*Infeasible.*even at full occupancy/i);
  await set('targetBedrooms', 7);
  await set('propertyTaxes', 0);
  await set('legalBedrooms', 0);
  await check(scheduled, /^\$0$/);
  await check('#revenue-outputs', /\b0 modeled rooms/i);
  await set('propertyTaxes', 15000);
  await input('rentEntryMode').selectOption('individual');
  await check(threshold, /Unattainable/);
  await check('#scenario-body', /Unattainable/);
  assert.equal(await page.locator('[data-room-rent]').count(), 0);
  await set('legalBedrooms', 2);
  await set('roomRent-0', 950);
  await set('roomRent-1', 1050);
  await check(scheduled, /^\$2,000$/);
  await set('legalBedrooms', 0);
  await check(scheduled, /^\$0$/);
  await set('legalBedrooms', '');
  await check('#scenario-col-1', /hypothetical/i);
  await input('rentEntryMode').selectOption('average');
  await set('legalBedrooms', 1);
  await set('propertyTaxes', 12000);
  await check(threshold, /^100%$/);
  await set('propertyTaxes', 12001);
  await check(threshold, /^100\.01%.*Infeasible/);
  await set('propertyTaxes', 12000.01);
  await check(threshold, />100%.*Infeasible/);
  await set('monthlyRent', 0);
  await set('propertyTaxes', 0);
  await check(threshold, /Undefined/);
  assert.deepEqual(errors, []);
  await page.close();
  console.log(width, 'PASS');
}

(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    for (const width of [1440, 390]) await verify(browser, width);
  } finally {
    await browser.close();
  }
})();
