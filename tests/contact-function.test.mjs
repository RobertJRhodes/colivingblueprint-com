import assert from 'node:assert/strict';
import test from 'node:test';

import { onRequestPost } from '../functions/api/contact.js';

const originalFetch = globalThis.fetch;

const submission = (overrides = {}) => ({
  name: 'Test Visitor',
  email: 'visitor@example.com',
  subject: 'Contact form test',
  message: 'Testing the contact form delivery path.',
  company: '',
  startedAt: Date.now() - 4000,
  'cf-turnstile-response': 'test-token',
  ...overrides,
});

const requestFor = (body, origin = 'https://www.colivingblueprint.com') => new Request(`${origin}/api/contact`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Origin: origin,
  },
  body: JSON.stringify(body),
});

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('rejects requests from another origin before calling providers', async () => {
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return new Response('{}');
  };

  const request = requestFor(submission());
  request.headers.set('Origin', 'https://example.com');
  const response = await onRequestPost({ request, env: {} });

  assert.equal(response.status, 403);
  assert.equal(called, false);
});

test('honeypot submissions return success without calling providers', async () => {
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return new Response('{}');
  };

  const response = await onRequestPost({ request: requestFor(submission({ company: 'spam' })), env: {} });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(called, false);
});

test('rejects oversized request bodies without calling providers', async () => {
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return new Response('{}');
  };

  const response = await onRequestPost({
    request: requestFor(submission({ message: 'x'.repeat(12001) })),
    env: {},
  });

  assert.equal(response.status, 413);
  assert.equal(called, false);
});

test('sends validated submissions through Resend with Reply-To', async () => {
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).includes('siteverify')) {
      return Response.json({ success: true });
    }
    return Response.json({ id: 'email_test_123' });
  };

  const env = {
    TURNSTILE_SECRET_KEY: 'turnstile-test-secret',
    RESEND_API_KEY: 'resend-test-secret',
    CONTACT_FROM: 'website@colivingblueprint.com',
    CONTACT_TO: 'info@colivingblueprint.com',
  };
  const response = await onRequestPost({ request: requestFor(submission()), env });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'https://api.resend.com/emails');
  assert.equal(calls[1].options.headers.Authorization, 'Bearer resend-test-secret');

  const email = JSON.parse(calls[1].options.body);
  assert.equal(email.from, 'Coliving Blueprint Website <website@colivingblueprint.com>');
  assert.deepEqual(email.to, ['info@colivingblueprint.com']);
  assert.equal(email.reply_to, 'visitor@example.com');
  assert.match(email.subject, /^\[Website Contact\]/);
});

test('requires a Resend credential in production', async () => {
  globalThis.fetch = async () => Response.json({ success: true });

  const response = await onRequestPost({
    request: requestFor(submission()),
    env: { TURNSTILE_SECRET_KEY: 'turnstile-test-secret' },
  });

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    ok: false,
    message: 'Message delivery is not configured.',
  });
});
