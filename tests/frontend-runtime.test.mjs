import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('contact page uses versioned frontend assets and a natively hidden honeypot', async () => {
  const html = await read('contact.html');

  assert.match(html, /href="styles\.css\?v=[^"]+"/);
  assert.match(html, /src="script\.js\?v=[^"]+"/);
  assert.match(html, /class="contact-trap"[^>]*hidden/);
});

test('mutable CSS and JavaScript require revalidation', async () => {
  const headers = await read('_headers');

  assert.match(headers, /\/\*\.css\s+Cache-Control: public, max-age=0, must-revalidate/);
  assert.match(headers, /\/\*\.js\s+Cache-Control: public, max-age=0, must-revalidate/);
});

test('Turnstile initialization has a bounded loading timeout', async () => {
  const script = await read('script.js');

  assert.match(script, /Turnstile loading timed out/);
  assert.match(script, /setTimeout\([\s\S]*12000/);
});
