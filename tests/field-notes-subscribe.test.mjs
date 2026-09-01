import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { onRequestGet, onRequestPost } from '../functions/api/field-notes-subscribe.js';

const request = (body, headers = {}) => new Request('https://example.com/api/field-notes-subscribe', {
  method: 'POST',
  headers: { Origin: 'https://example.com', 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});
const good = (overrides = {}) => ({
  email: 'reader@example.com', consent: 'field-notes', company: '',
  startedAt: Date.now() - 5000, 'cf-turnstile-response': 'test-token', ...overrides,
});

test('signup configuration uses official test site key locally', async () => {
  const response = await onRequestGet({ env: { CONTACT_TEST_MODE: 'true' } });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).turnstileSiteKey, '1x00000000000000000000AA');
});

test('test mode validates and completes without calling Resend', async () => {
  const previous = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ success: true }), { status: 200 });
  try {
    const response = await onRequestPost({ request: request(good()), env: { CONTACT_TEST_MODE: 'true' } });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, testMode: true });
  } finally { globalThis.fetch = previous; }
});

test('signup rejects foreign origins, invalid consent, and fast submissions', async () => {
  const foreign = request(good(), { Origin: 'https://other.example' });
  assert.equal((await onRequestPost({ request: foreign, env: {} })).status, 403);
  assert.equal((await onRequestPost({ request: request(good({ consent: 'marketing' })), env: {} })).status, 400);
  assert.equal((await onRequestPost({ request: request(good({ startedAt: Date.now() })), env: {} })).status, 400);
});

test('honeypot succeeds silently before provider activity', async () => {
  const response = await onRequestPost({ request: request(good({ company: 'bot.example' })), env: {} });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
});

test('production creates a Resend contact with topic opt-in', async () => {
  const previous = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).includes('turnstile')) return new Response(JSON.stringify({ success: true }), { status: 200 });
    if (options.method === 'GET') return new Response('', { status: 404 });
    return new Response(JSON.stringify({ id: 'contact-id' }), { status: 200 });
  };
  try {
    const env = {
      TURNSTILE_SECRET_KEY: 'secret',
      RESEND_API_KEY: 'send-only-key',
      RESEND_AUDIENCE_API_KEY: 'audience-key',
      RESEND_FIELD_NOTES_TOPIC_ID: 'topic-id',
    };
    const response = await onRequestPost({ request: request(good()), env });
    assert.equal(response.status, 200);
    const create = calls.find((call) => call.url.endsWith('/contacts') && call.options.method === 'POST');
    const body = JSON.parse(create.options.body);
    assert.deepEqual(body.topics, [{ id: 'topic-id', subscription: 'opt_in' }]);
    assert.equal(body.email, 'reader@example.com');
    assert.equal(create.options.headers.Authorization, 'Bearer audience-key');
  } finally { globalThis.fetch = previous; }
});

test('subscriber runtime does not reference the send-only credential', async () => {
  const source = await readFile(new URL('../functions/api/field-notes-subscribe.js', import.meta.url), 'utf8');
  assert.match(source, /env\.RESEND_AUDIENCE_API_KEY/);
  assert.doesNotMatch(source, /env\.RESEND_API_KEY/);
});
