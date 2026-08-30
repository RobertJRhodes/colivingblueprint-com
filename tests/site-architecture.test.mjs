import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFile(path.join(root, file), 'utf8');
const primaryPages = ['index.html', 'approach.html', 'calculator.html', 'contact.html'];
const allPages = [...primaryPages, 'privacy.html', 'terms.html', '404.html'];
const expectedPrimaryHrefs = ['approach.html', 'index.html#book', 'calculator.html', 'index.html#about', 'contact.html'];

const hrefsIn = (html) => [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/gi)].map((match) => match[1]);

test('four primary destinations expose consistent desktop and mobile navigation', async () => {
  for (const file of primaryPages) {
    const html = await read(file);
    const primary = html.match(/<nav class="nav"[\s\S]*?<\/nav>/)?.[0] || '';
    const mobile = html.match(/<nav class="mobile-menu"[\s\S]*?<\/nav>/)?.[0] || '';
    const expected = file === 'index.html'
      ? ['approach.html', '#book', 'calculator.html', '#about', 'contact.html']
      : expectedPrimaryHrefs;

    assert.deepEqual(hrefsIn(primary), expected, `${file} desktop navigation`);
    assert.deepEqual(hrefsIn(mobile).slice(0, 5), expected, `${file} mobile navigation`);
    assert.match(html, /class="wordmark" href="index\.html"[^>]*aria-label="Coliving Blueprint home"/);
  }
});

test('moved content exists only on its intended destination', async () => {
  const home = await read('index.html');
  const approach = await read('approach.html');
  const calculator = await read('calculator.html');
  const contact = await read('contact.html');

  assert.doesNotMatch(home, /The operating gap/);
  assert.doesNotMatch(home, /What you'll learn/);
  assert.match(approach, /The operating gap/);
  assert.match(approach, /What you'll learn/);
  assert.doesNotMatch(home, /class="contact-form"/);
  assert.match(contact, /class="contact-form"[^>]*action="\/api\/contact"/);
  assert.doesNotMatch(home, /id="calculator-preview"/);
  assert.match(calculator, /id="calculator-preview"/);
});

test('calculator navigation is internal and purchase actions retain Gumroad', async () => {
  for (const file of primaryPages) {
    const html = await read(file);
    const anchors = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)];
    for (const [, attributes, label] of anchors) {
      const href = attributes.match(/href="([^"]+)"/)?.[1] || '';
      const text = label.replace(/<[^>]+>/g, '').trim();
      if (/explore the calculator/i.test(text)) assert.equal(href, 'calculator.html', `${file}: ${text}`);
      if (href.includes('blueprint127.gumroad.com')) assert.match(text, /Get the Calculator|Coliving Calculator™/);
    }
  }
});

test('primary metadata and crawler files consistently use the www canonical domain', async () => {
  for (const file of [...primaryPages, 'privacy.html', 'terms.html']) {
    const html = await read(file);
    assert.match(html, /<link rel="canonical" href="https:\/\/www\.colivingblueprint\.com\//, file);
    assert.doesNotMatch(html, /https:\/\/colivingblueprint\.com/);
  }

  const sitemap = await read('sitemap.xml');
  const robots = await read('robots.txt');
  assert.doesNotMatch(sitemap, /https:\/\/colivingblueprint\.com/);
  assert.match(robots, /https:\/\/www\.colivingblueprint\.com\/sitemap\.xml/);
  for (const file of primaryPages) assert.match(sitemap, new RegExp(file === 'index.html' ? 'https://www\\.colivingblueprint\\.com/' : file));
});

test('all local links and referenced assets resolve, including fragment targets', async () => {
  for (const file of allPages) {
    const html = await read(file);
    const refs = [
      ...[...html.matchAll(/<(?:a|link)\b[^>]*href="([^"]+)"[^>]*>/gi)].map((match) => match[1]),
      ...[...html.matchAll(/<(?:script|img|source)\b[^>]*(?:src|srcset)="([^"]+)"[^>]*>/gi)].map((match) => match[1]),
    ];

    for (const ref of refs) {
      if (/^(?:https?:|mailto:|tel:|data:)/i.test(ref)) continue;
      const [withoutQuery] = ref.split('?');
      const [filePart, fragment] = withoutQuery.split('#');
      const targetFile = filePart || file;
      const targetPath = path.join(root, targetFile);
      assert.equal(existsSync(targetPath), true, `${file} -> ${ref}`);
      if (fragment) {
        const targetHtml = await read(targetFile);
        assert.match(targetHtml, new RegExp(`id=["']${fragment}["']`), `${file} -> ${ref}`);
      }
    }
  }
});

test('obsolete calculator and contact anchors are not used as navigation', async () => {
  for (const file of allPages) {
    const html = await read(file);
    assert.doesNotMatch(html, /href="#calculator"/);
    assert.doesNotMatch(html, /href="#contact"/);
  }
});
