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
const primaryLabels = ['Home', 'Approach', 'Field Notes', 'Calculator', 'Contact'];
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
    assert.match(sitemap, new RegExp(file === 'index.html' ? 'https://www\\.colivingblueprint\\.com/' : file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  const llms = await read('llms.txt');
  assert.match(llms, /Robert J\. Rhodes/);
  assert.match(llms, /Field Notes/);
});

test('Home contains real offerings and no future-product promises or portrait placeholder', async () => {
  const html = await read('index.html');
  assert.match(html, /id="robert-j-rhodes"/);
  assert.match(html, /biggerpockets\.com\/users\/robertj542/);
  assert.match(html, /View All Field Notes/);
  assert.match(html, /Observations from the field\./);
  assert.match(html, /The calculator is the pressure test\./);
  assert.match(html, /conventional 3-bedroom, 2-bath single-family home as a 7-bedroom shared-housing property/);
  assert.doesNotMatch(html, /Why coliving works|Frequently asked questions|The ecosystem|Use the system together/);
  assert.doesNotMatch(html, /portrait-placeholder|Future resource|Courses|Software|Operator resources|Join the Newsletter/i);
});

test('purchase and contact destinations remain intact', async () => {
  for (const file of primaryPages) {
    const html = await read(file);
    assert.match(html, /https:\/\/www\.amazon\.com\/dp\/B0GW1BYMWP/);
    assert.match(html, /https:\/\/blueprint127\.gumroad\.com\/l\/uuamc/);
  }
  assert.match(await read('contact.html'), /class="contact-form"[^>]*action="\/api\/contact"/);
});
