import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFile(path.join(root, file), 'utf8');
const launched = ['FN12', 'FN09', 'FN03', 'FN10'];
const hopper = ['FN01', 'FN02', 'FN04', 'FN05', 'FN07', 'FN08', 'FN11'];

test('canonical publishing states are exact and FN06 is retired', async () => {
  const publishedFiles = await readdir(path.join(root, 'content/field-notes/published'));
  const hopperFiles = await readdir(path.join(root, 'content/field-notes/hopper'));
  assert.deepEqual(publishedFiles.map((x) => x.slice(0, 4)).sort(), launched.sort());
  assert.deepEqual(hopperFiles.map((x) => x.slice(0, 4)).sort(), hopper.sort());
  assert.deepEqual(await readdir(path.join(root, 'content/field-notes/retired')), ['FN06-retired.md']);
  assert.doesNotMatch(await read('field-notes.html'), /FN06/);
  assert.doesNotMatch(await read('sitemap.xml'), /FN06|missing-peanut-butter|occupancy-isnt/);
});

test('launch articles carry locked source, exact body, and valid Article JSON-LD', async () => {
  const sources = await readdir(path.join(root, 'content/field-notes/published'));
  for (const source of sources) {
    const markdown = (await read(`content/field-notes/published/${source}`)).replace(/\r\n?/g, '\n');
    assert.match(markdown, /Editorial-Lock: true/);
    const url = markdown.match(/Canonical-URL: \/field-notes\/([^\n]+)/)?.[1].trim();
    const html = await read(`field-notes/${url}`);
    assert.match(html, /By <a[^>]+>Robert J\. Rhodes<\/a>/);
    assert.match(html, /<time datetime="2026-08-31">/);
    assert.match(html, /Get the next Operator Insight/i);
    const schema = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
    assert.equal(JSON.parse(schema)['@type'], 'Article');
    const sourceBody = markdown.split('\n---\n\n# ')[1].split(/\n{2,}/).slice(1).join(' ');
    const articleBody = html.match(/<div class="article-body">([\s\S]*?)<\/div><footer/)?.[1] || '';
    const normalize = (text) => text.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\*+/g, '').replace(/\s+/g, ' ').trim();
    assert.equal(normalize(articleBody), normalize(sourceBody), `${source}: locked body retained exactly`);
  }
});

test('subscriber UI exposes explicit narrow consent and hidden honeypot', async () => {
  for (const file of ['field-notes.html', ...await readdir(path.join(root, 'field-notes')).then((xs) => xs.map((x) => `field-notes/${x}`))]) {
    const html = await read(file);
    assert.match(html, /value="field-notes" required/);
    assert.match(html, /class="contact-trap"[^>]*hidden/);
    assert.match(html, /unsubscribe or preference link/);
  }
});

test('public editorial labels use Operator Insights while legacy routes remain stable', async () => {
  const landing = await read('field-notes.html');
  assert.match(landing, /<title>Operator Insights on Coliving and Shared-Housing Operations<\/title>/);
  assert.match(landing, /<p class="eyebrow">Operator Insights<\/p>/);
  assert.match(landing, /href="field-notes\//);
  assert.doesNotMatch(landing, />Field Notes<\/a>/);
});

test('internal Field Note IDs never appear in public HTML', async () => {
  const publicFiles = ['index.html', 'field-notes.html', ...await readdir(path.join(root, 'field-notes')).then((xs) => xs.map((x) => `field-notes/${x}`))];
  for (const file of publicFiles) assert.doesNotMatch(await read(file), /\bFN\d{2}\b/, file);
});

test('canonical and hopper source paths are excluded from public discovery', async () => {
  const redirects = await read('_redirects');
  const assetsIgnore = await read('.assetsignore');
  assert.match(redirects, /^\/content\/\* \/404\.html 302/m);
  assert.match(assetsIgnore, /^content\/$/m);
  assert.doesNotMatch(await read('sitemap.xml'), /\/content\/|\/scripts\/|\/tests\//);
});
