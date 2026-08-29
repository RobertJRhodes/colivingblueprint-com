const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

const json = (body, status = 200, extraHeaders = {}) => new Response(JSON.stringify(body), {
  status,
  headers: { ...JSON_HEADERS, ...extraHeaders },
});

const cleanSingleLine = (value, max) => String(value || '')
  .replace(/[\u0000-\u001F\u007F]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

const cleanMessage = (value, max) => String(value || '')
  .replace(/\r\n?/g, '\n')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
  .trim()
  .slice(0, max);

const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;

const escapeHtml = (value) => value.replace(/[&<>'"]/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
}[character]));

const allowedOrigin = (request) => {
  const origin = request.headers.get('Origin');
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
};

const validateTurnstile = async (token, request, secret) => {
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret,
        response: token,
        remoteip: request.headers.get('CF-Connecting-IP') || undefined,
        idempotency_key: crypto.randomUUID(),
      }),
    });
    if (!response.ok) return { success: false };
    return response.json();
  } catch {
    return { success: false };
  }
};

export const onRequestGet = async ({ env }) => {
  const siteKey = env.CONTACT_TEST_MODE === 'true'
    ? '1x00000000000000000000AA'
    : env.TURNSTILE_SITE_KEY;

  if (!siteKey) return json({ ok: false, message: 'Contact form configuration is incomplete.' }, 503);
  return json({ ok: true, turnstileSiteKey: siteKey });
};

export const onRequestPost = async ({ request, env }) => {
  if (!allowedOrigin(request)) return json({ ok: false, message: 'Request origin was not accepted.' }, 403);

  const contentType = request.headers.get('Content-Type') || '';
  if (!contentType.includes('application/json')) return json({ ok: false, message: 'Unsupported request format.' }, 415);

  const contentLength = Number(request.headers.get('Content-Length') || 0);
  if (contentLength > 12000) return json({ ok: false, message: 'Message is too large.' }, 413);

  let body;
  try {
    const rawBody = await request.text();
    if (rawBody.length > 12000) return json({ ok: false, message: 'Message is too large.' }, 413);
    body = JSON.parse(rawBody);
  } catch {
    return json({ ok: false, message: 'The form data could not be read.' }, 400);
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ ok: false, message: 'The form data could not be read.' }, 400);
  }

  if (body.company) return json({ ok: true });

  const name = cleanSingleLine(body.name, 100);
  const email = cleanSingleLine(body.email, 254).toLowerCase();
  const subject = cleanSingleLine(body.subject, 160);
  const message = cleanMessage(body.message, 5000);
  const startedAt = Number(body.startedAt);
  const elapsed = Date.now() - startedAt;

  if (!name || !validEmail(email) || !subject || !message) {
    return json({ ok: false, message: 'Please complete each required field.' }, 400);
  }
  if (!Number.isFinite(startedAt) || elapsed < 3000 || elapsed > 7200000) {
    return json({ ok: false, message: 'Please refresh the page and try again.' }, 400);
  }

  const turnstileSecret = env.CONTACT_TEST_MODE === 'true'
    ? '1x0000000000000000000000000000000AA'
    : env.TURNSTILE_SECRET_KEY;
  if (!turnstileSecret) return json({ ok: false, message: 'Message verification is unavailable.' }, 503);

  const verification = await validateTurnstile(body['cf-turnstile-response'], request, turnstileSecret);
  if (!verification.success) return json({ ok: false, message: 'Message verification failed. Please try again.' }, 400);

  if (env.CONTACT_TEST_MODE === 'true') return json({ ok: true, testMode: true });

  const apiKey = env.RESEND_API_KEY;
  const to = cleanSingleLine(env.CONTACT_TO || 'info@colivingblueprint.com', 254).toLowerCase();
  const from = cleanSingleLine(env.CONTACT_FROM || 'website@colivingblueprint.com', 254).toLowerCase();
  if (!apiKey || !validEmail(to) || !validEmail(from)) {
    return json({ ok: false, message: 'Message delivery is not configured.' }, 503);
  }

  const text = [
    'New website contact message',
    '',
    `Name: ${name}`,
    `Email: ${email}`,
    `Subject: ${subject}`,
    '',
    message,
  ].join('\n');

  let emailResponse;
  try {
    emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `Coliving Blueprint Website <${from}>`,
        to: [to],
        reply_to: email,
        subject: `[Website Contact] ${subject}`,
        text,
        html: `<h1>New website contact message</h1><p><strong>Name:</strong> ${escapeHtml(name)}<br><strong>Email:</strong> ${escapeHtml(email)}<br><strong>Subject:</strong> ${escapeHtml(subject)}</p><p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>`,
      }),
    });
  } catch (error) {
    console.error('Contact email delivery request failed', error?.name || 'NetworkError');
    return json({ ok: false, message: 'Message delivery failed.' }, 502);
  }

  const emailResult = await emailResponse.json().catch(() => null);
  if (!emailResponse.ok || typeof emailResult?.id !== 'string') {
    console.error('Contact email delivery failed', emailResponse.status, emailResult?.name || 'ProviderError');
    return json({ ok: false, message: 'Message delivery failed.' }, 502);
  }

  return json({ ok: true });
};
