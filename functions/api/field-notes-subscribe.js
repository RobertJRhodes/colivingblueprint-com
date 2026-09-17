const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
const cleanEmail = (value) => String(value || '').trim().toLowerCase().slice(0, 254);

const allowedOrigin = (request) => {
  const origin = request.headers.get('Origin');
  if (!origin) return false;
  try { return new URL(origin).host === new URL(request.url).host; } catch { return false; }
};

const validateTurnstile = async (token, request, secret) => {
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token, remoteip: request.headers.get('CF-Connecting-IP') || undefined, idempotency_key: crypto.randomUUID() }),
    });
    return response.ok ? response.json() : { success: false };
  } catch { return { success: false }; }
};

const resendRequest = (apiKey, path, options = {}) => fetch(`https://api.resend.com${path}`, {
  ...options,
  headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', ...(options.headers || {}) },
});

export const onRequestGet = async ({ env }) => {
  const siteKey = env.CONTACT_TEST_MODE === 'true' ? '1x00000000000000000000AA' : env.TURNSTILE_SITE_KEY;
  if (!siteKey) return json({ ok: false, message: 'Signup configuration is incomplete.' }, 503);
  return json({ ok: true, turnstileSiteKey: siteKey });
};

export const onRequestPost = async ({ request, env }) => {
  if (!allowedOrigin(request)) return json({ ok: false, message: 'Request origin was not accepted.' }, 403);
  if (!(request.headers.get('Content-Type') || '').includes('application/json')) return json({ ok: false, message: 'Unsupported request format.' }, 415);
  if (Number(request.headers.get('Content-Length') || 0) > 4000) return json({ ok: false, message: 'Request is too large.' }, 413);

  let body;
  try {
    const raw = await request.text();
    if (raw.length > 4000) return json({ ok: false, message: 'Request is too large.' }, 413);
    body = JSON.parse(raw);
  } catch { return json({ ok: false, message: 'The signup data could not be read.' }, 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ ok: false, message: 'The signup data could not be read.' }, 400);
  if (body.company) return json({ ok: true });

  const email = cleanEmail(body.email);
  const startedAt = Number(body.startedAt);
  const elapsed = Date.now() - startedAt;
  if (!validEmail(email) || body.consent !== 'field-notes') return json({ ok: false, message: 'Enter a valid email and confirm Operator Insights consent.' }, 400);
  if (!Number.isFinite(startedAt) || elapsed < 2000 || elapsed > 7200000) return json({ ok: false, message: 'Please refresh the page and try again.' }, 400);

  const turnstileSecret = env.CONTACT_TEST_MODE === 'true' ? '1x0000000000000000000000000000000AA' : env.TURNSTILE_SECRET_KEY;
  if (!turnstileSecret) return json({ ok: false, message: 'Signup verification is unavailable.' }, 503);
  const verification = await validateTurnstile(body['cf-turnstile-response'], request, turnstileSecret);
  if (!verification.success) return json({ ok: false, message: 'Signup verification failed. Please try again.' }, 400);
  if (env.CONTACT_TEST_MODE === 'true') return json({ ok: true, testMode: true });

  const apiKey = env.RESEND_AUDIENCE_API_KEY;
  const topicId = String(env.RESEND_FIELD_NOTES_TOPIC_ID || '').trim();
  if (!apiKey || !topicId) return json({ ok: false, message: 'Operator Insights signup is not configured.' }, 503);

  try {
    const encodedEmail = encodeURIComponent(email);
    const existing = await resendRequest(apiKey, `/contacts/${encodedEmail}`, { method: 'GET' });
    if (existing.status === 404) {
      const created = await resendRequest(apiKey, '/contacts', {
        method: 'POST',
        body: JSON.stringify({ email, unsubscribed: false, topics: [{ id: topicId, subscription: 'opt_in' }] }),
      });
      if (!created.ok) throw new Error(`CreateContact:${created.status}`);
    } else if (existing.ok) {
      const globalUpdate = await resendRequest(apiKey, `/contacts/${encodedEmail}`, { method: 'PATCH', body: JSON.stringify({ unsubscribed: false }) });
      const topicUpdate = await resendRequest(apiKey, `/contacts/${encodedEmail}/topics`, { method: 'PATCH', body: JSON.stringify({ topics: [{ id: topicId, subscription: 'opt_in' }] }) });
      if (!globalUpdate.ok || !topicUpdate.ok) throw new Error(`UpdateContact:${globalUpdate.status}:${topicUpdate.status}`);
    } else {
      throw new Error(`GetContact:${existing.status}`);
    }
  } catch (error) {
    console.error('Field Notes subscription request failed', String(error?.message || 'ProviderError').split(':')[0]);
    return json({ ok: false, message: 'Signup could not be completed. Please try again later.' }, 502);
  }

  return json({ ok: true });
};
