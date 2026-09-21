import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFile(path.join(root, file), 'utf8');
const primaryPages = ['index.html', 'approach.html', 'field-notes.html', 'calculator.html', 'contact.html'];
const articles = [
  'field-notes/coliving-isnt-just-roommates-with-better-branding.html',
  'field-notes/the-best-amenity-may-be-certainty.html',
  'field-notes/house-rules-are-infrastructure.html',
  'field-notes/the-room-for-people-without-cars.html',
];
const allPages = [...primaryPages, ...articles, 'privacy.html', 'terms.html', '404.html'];
const primaryLabels = ['Home', 'Approach', 'Operator Insights', 'Calculator', 'Contact'];
const hrefsIn = (html) => [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => ({ href: m[1], label: m[2].replace(/<[^>]+>/g, '').trim() }));

test('five public destinations expose consistent desktop and mobile navigation', async () => {
  for (const file of [...primaryPages, ...articles]) {
    const html = await read(file);
    const prefix = file.startsWith('field-notes/') ? '../' : '';
    for (const navClass of ['nav', 'mobile-menu']) {
      const nav = html.match(new RegExp(`<nav class="${navClass}"[\\s\\S]*?<\\/nav>`))?.[0] || '';
      assert.deepEqual(hrefsIn(nav).slice(0, 5).map(({ label }) => label), primaryLabels, `${file} ${navClass}`);
      assert.deepEqual(hrefsIn(nav).slice(0, 5).map(({ href }) => href), ['index.html','approach.html','field-notes.html','calculator.html','contact.html'].map((x) => prefix + x));
    }
  }
});

test('all local links, assets, and fragments resolve', async () => {
  for (const file of allPages) {
    const html = await read(file);
    const refs = [...html.matchAll(/<(?:a|link|script|img|source)\b[^>]*(?:href|src|srcset)="([^"]+)"[^>]*>/gi)].map((m) => m[1]);
    for (const ref of refs) {
      if (/^(?:https?:|mailto:|tel:|data:)/i.test(ref)) continue;
      const [clean] = ref.split('?');
      const [filePart, fragment] = clean.split('#');
      const base = path.dirname(file);
      const target = path.normalize(path.join(base, filePart || path.basename(file)));
      assert.equal(existsSync(path.join(root, target)), true, `${file} -> ${ref}`);
      if (fragment) assert.match(await read(target), new RegExp(`id=["']${fragment}["']`), `${file} -> ${ref}`);
    }
  }
});

test('canonical metadata, sitemap, and machine-readable discovery cover public pages', async () => {
  const sitemap = await read('sitemap.xml');
  for (const file of [...primaryPages, ...articles]) {
    const html = await read(file);
    assert.match(html, /<link rel="canonical" href="https:\/\/www\.colivingblueprint\.com\//, file);
    const sitemapPath = file === 'index.html' ? 'https://www\\.colivingblueprint\\.com/' : file === 'calculator.html' ? 'https://www\\.colivingblueprint\\.com/calculator' : file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(sitemap, new RegExp(sitemapPath));
  }
  const llms = await read('llms.txt');
  assert.match(llms, /Robert J\. Rhodes/);
  assert.match(llms, /Operator Insights/);
});

test('Home contains real offerings and no future-product promises or portrait placeholder', async () => {
  const html = await read('index.html');
  assert.match(html, /id="robert-j-rhodes"/);
  assert.match(html, /biggerpockets\.com\/users\/robertj542/);
  assert.match(html, /View All Operator Insights/);
  assert.match(html, /Observations from the field\./);
  assert.match(html, /The engine is the pressure test\./);
  assert.match(html, /conventional 3-bedroom, 2-bath single-family home as a 7-bedroom shared-housing property/);
  assert.match(html, /Coliving means renting individual rooms inside a shared home, supported by clear rules, shared spaces, and professional operations\./);
  assert.match(html, /My work in healthcare operations and shared housing is connected by the same discipline: building systems that perform after the plan meets reality\./);
  assert.doesNotMatch(html, /Why coliving works|Frequently asked questions|The ecosystem|Use the system together/);
  assert.doesNotMatch(html, /portrait-placeholder|Future resource|Courses|Software|Operator resources|Join the Newsletter/i);
});

test('Approach defines coliving before deeper operating guidance', async () => {
  const html = await read('approach.html');
  const definition = html.indexOf('What is coliving?');
  const operations = html.indexOf('Buying the property is only the beginning.');
  assert.ok(definition > -1 && definition < operations);
  assert.match(html, /Coliving is a rental model where residents lease individual bedrooms inside a shared home, often with utilities or amenities included, and access to common spaces governed by clear house-level operating systems\./);
});

test('purchase and contact destinations remain intact', async () => {
  for (const file of primaryPages) {
    const html = await read(file);
    assert.match(html, /https:\/\/www\.amazon\.com\/dp\/B0GW1BYMWP/);
    assert.match(html, /https:\/\/blueprint127\.gumroad\.com\/l\/uuamc/);
  }
  assert.match(await read('contact.html'), /class="contact-form"[^>]*action="\/api\/contact"/);
});

test('public legal pages contain current production disclosures without draft language', async () => {
  const privacy = await read('privacy.html');
  const terms = await read('terms.html');
  for (const html of [privacy, terms]) {
    assert.match(html, /Last updated: September 21, 2026/);
    assert.doesNotMatch(html, /draft|review required|local candidate|placeholder|local-only|must be approved before publication/i);
  }
  for (const disclosure of ['contact form', 'Operator Insights', 'Cloudflare', 'Resend', 'RentCast', 'up to 24 hours', 'one-way hash', 'incomplete, stale, or inaccurate', 'security or diagnostic logs']) {
    assert.match(privacy, new RegExp(disclosure, 'i'));
  }
  assert.match(privacy, /does not currently use advertising pixels or behavioral analytics tools/i);
});
