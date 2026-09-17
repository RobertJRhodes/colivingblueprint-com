import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { normalizeRentCastProperty, rentCastUrls, validAddress } from '../functions/lib/rentcast.js';
import { onRequestGet } from '../functions/api/property.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('normalizes only approved RentCast property and listing fields', () => {
  const result = normalizeRentCastProperty({
    formattedAddress: '123 Main St, Austin, TX 78701', bedrooms: 4, bathrooms: 3,
    squareFootage: 2400, lotSize: 7000, yearBuilt: 2020, propertyType: 'Single Family',
    latitude: 30.1, longitude: -97.7, lastSalePrice: 500000, lastSaleDate: '2024-01-02',
    features: { floorCount: 2, garageSpaces: 2, garageType: 'Attached' },
    propertyTaxes: { 2025: { total: 9100 } }, taxAssessments: { 2025: { value: 510000 } },
    owner: { name: 'Must not escape' },
  }, { price: 550000, status: 'Active', daysOnMarket: 12, hoa: { fee: 85 } }, '123 Main');
  assert.equal(result.provider, 'RentCast');
  assert.equal(result.property.listPrice, 550000);
  assert.equal(result.property.stories, 2);
  assert.equal(result.property.annualPropertyTax, 9100);
  assert.equal(result.property.assessedValue, 510000);
  assert.equal(result.property.parking, '2-space attached');
  assert.equal(JSON.stringify(result).includes('Must not escape'), false);
});

test('missing provider values remain null and URLs use exact documented endpoints', () => {
  const result = normalizeRentCastProperty({}, {}, '123 Main St, Austin, TX 78701');
  assert.equal(result.property.listPrice, null);
  assert.equal(result.property.address, '123 Main St, Austin, TX 78701');
  const urls = rentCastUrls(result.property.address);
  assert.match(urls.property, /^https:\/\/api\.rentcast\.io\/v1\/properties\?/);
  assert.match(urls.listing, /^https:\/\/api\.rentcast\.io\/v1\/listings\/sale\?/);
  assert.equal(validAddress(result.property.address), true);
  assert.equal(validAddress('not an address'), false);
});

test('RentCast secret remains server-side and production UI has manual fallback', async () => {
  const [client, fn, routes] = await Promise.all([
    readFile(path.join(root, 'calculator.js'), 'utf8'),
    readFile(path.join(root, 'functions/api/property.js'), 'utf8'),
    readFile(path.join(root, '_routes.json'), 'utf8'),
  ]);
  assert.doesNotMatch(client, /RENTCAST_API_KEY|X-Api-Key/);
  assert.match(client, /Manual entry is available below/);
  assert.match(fn, /env\.RENTCAST_API_KEY/);
  assert.match(fn, /manualEntryAvailable: true/);
  assert.match(routes, /\/api\/property/);
});

const requestFor = (address, ip) => new Request(`https://www.colivingblueprint.com/api/property?address=${encodeURIComponent(address)}`, { headers: { 'CF-Connecting-IP': ip, Origin: 'https://www.colivingblueprint.com' } });

test('property function handles absent secret and not-found results without exposing credentials', async () => {
  const missing = await onRequestGet({ request: requestFor('123 Main St, Austin, TX 78701', 'test-1'), env: {} });
  assert.equal(missing.status, 503);
  assert.equal((await missing.json()).manualEntryAvailable, true);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
  try {
    const response = await onRequestGet({ request: requestFor('123 Main St, Austin, TX 78701', 'test-2'), env: { RENTCAST_API_KEY: 'secret-value' } });
    assert.equal(response.status, 404);
    assert.equal((await response.text()).includes('secret-value'), false);
  } finally { globalThis.fetch = originalFetch; }
});

test('property function gives quota and timeout failures a manual-entry path', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response('{"message":"quota"}', { status: 429, headers: { 'Content-Type': 'application/json' } });
    const quota = await onRequestGet({ request: requestFor('123 Main St, Austin, TX 78701', 'test-3'), env: { RENTCAST_API_KEY: 'x' } });
    assert.equal(quota.status, 429);
    assert.equal((await quota.json()).manualEntryAvailable, true);
    globalThis.fetch = async (_url, options) => new Promise((_resolve, reject) => options.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
    const timeout = await onRequestGet({ request: requestFor('456 Main St, Austin, TX 78701', 'test-4'), env: { RENTCAST_API_KEY: 'x' } });
    assert.equal(timeout.status, 504);
    assert.equal((await timeout.json()).code, 'timeout');
  } finally { globalThis.fetch = originalFetch; }
});
