import { cleanAddress, normalizeRentCastProperty, rentCastUrls, validAddress } from '../lib/rentcast.js';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT = 8;
const lookupWindows = new Map();

const json = (body, status = 200, extraHeaders = {}) => new Response(JSON.stringify(body), {
  status,
  headers: { ...JSON_HEADERS, ...extraHeaders },
});

const sameSiteRequest = (request) => {
  const fetchSite = request.headers.get('Sec-Fetch-Site');
  if (fetchSite === 'cross-site') return false;
  const origin = request.headers.get('Origin');
  if (!origin) return true;
  try { return new URL(origin).host === new URL(request.url).host; } catch { return false; }
};

const rateAllowed = (request) => {
  const now = Date.now();
  const key = request.headers.get('CF-Connecting-IP') || 'unknown';
  const current = lookupWindows.get(key);
  if (!current || current.resetAt <= now) {
    lookupWindows.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  current.count += 1;
  return current.count <= RATE_LIMIT;
};

const addressHash = async (address) => {
  const bytes = new TextEncoder().encode(address.toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, '0')).join('');
};

const cacheFor = () => typeof caches !== 'undefined' ? caches.default : null;

const providerRequest = async (url, apiKey, signal) => {
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'X-Api-Key': apiKey },
    signal,
  });
  const data = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, data };
};

const failure = (code, message, status) => json({ ok: false, code, message, manualEntryAvailable: true }, status);

export const onRequestGet = async ({ request, env, waitUntil }) => {
  if (!sameSiteRequest(request)) return failure('origin_rejected', 'Request origin was not accepted.', 403);
  if (!rateAllowed(request)) return failure('rate_limited', 'Too many property lookups. Please wait a few minutes and try again.', 429);

  const address = cleanAddress(new URL(request.url).searchParams.get('address'));
  if (!validAddress(address)) return failure('invalid_address', 'Enter a complete street address, city, state, and ZIP code.', 400);
  if (!env.RENTCAST_API_KEY) return failure('not_configured', 'Live property lookup is not configured yet. You can still enter the property facts manually and continue the analysis.', 503);

  const cache = cacheFor();
  const key = await addressHash(address);
  const cacheRequest = new Request(`https://property-cache.colivingblueprint.internal/${key}`);
  if (cache) {
    const cached = await cache.match(cacheRequest);
    if (cached) {
      const body = await cached.json();
      return json({ ...body, cached: true }, 200);
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  const urls = rentCastUrls(address);
  let results;
  try {
    results = await Promise.all([
      providerRequest(urls.property, env.RENTCAST_API_KEY, controller.signal),
      providerRequest(urls.listing, env.RENTCAST_API_KEY, controller.signal),
    ]);
  } catch (error) {
    clearTimeout(timeout);
    if (error?.name === 'AbortError') return failure('timeout', 'Property lookup timed out. You can still enter the property facts manually and continue the analysis.', 504);
    return failure('provider_unavailable', 'Property data is temporarily unavailable. You can still enter the property facts manually and continue the analysis.', 502);
  }
  clearTimeout(timeout);

  const [propertyResult, listingResult] = results;
  if ([propertyResult.status, listingResult.status].includes(429)) return failure('quota_exhausted', 'The property-data lookup limit has been reached. You can still enter the property facts manually and continue the analysis.', 429);
  if ([propertyResult.status, listingResult.status].includes(401) || [propertyResult.status, listingResult.status].includes(403)) return failure('provider_auth', 'Property lookup is temporarily unavailable. You can still enter the property facts manually and continue the analysis.', 503);
  if (!propertyResult.ok && !listingResult.ok) return failure('provider_unavailable', 'Property data is temporarily unavailable. You can still enter the property facts manually and continue the analysis.', 502);

  const propertyRecord = Array.isArray(propertyResult.data) ? propertyResult.data[0] : null;
  const saleListing = Array.isArray(listingResult.data) ? listingResult.data[0] : null;
  if (!propertyRecord && !saleListing) return failure('not_found', 'We couldn’t retrieve property data for this address. You can still enter the property facts manually and continue the analysis.', 404);

  const normalized = normalizeRentCastProperty(propertyRecord, saleListing, address);
  const responseBody = { ok: true, ...normalized, cached: false };
  if (cache) {
    const cacheResponse = new Response(JSON.stringify(responseBody), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=86400' },
    });
    const write = cache.put(cacheRequest, cacheResponse);
    if (typeof waitUntil === 'function') waitUntil(write); else await write;
  }
  return json(responseBody);
};
