import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const corpusPath = path.join(root, 'content', 'field-notes', 'corpus-v1.0.md');
const corpus = (await readFile(corpusPath, 'utf8')).replace(/\r\n?/g, '\n');
const publicationDate = '2026-08-31';

const launch = new Map([
  ['FN12', 'coliving-isnt-just-roommates-with-better-branding'],
  ['FN09', 'the-best-amenity-may-be-certainty'],
  ['FN03', 'house-rules-are-infrastructure'],
  ['FN10', 'the-room-for-people-without-cars'],
]);
const hopper = new Map([
  ['FN01', 'all-money-aint-good-money'],
  ['FN02', 'occupancy-isnt-the-same-as-stability'],
  ['FN04', 'youre-not-just-a-landlord-anymore'],
  ['FN05', 'the-case-of-the-missing-peanut-butter'],
  ['FN07', 'before-you-automate-it-understand-it'],
  ['FN08', 'seven-strangers-under-one-roof-changes-the-job'],
  ['FN11', 'systems-are-the-employees-you-dont-have-to-hire'],
]);

const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character]));

const inline = (value) => escapeHtml(value)
  .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

const sections = [...corpus.matchAll(/^# (FN\d{2})\n\n## ([^\n]+)\n\nStatus: ([^\n]+)\n(?:Featured: true\n)?Editorial-Lock: true\n\n([\s\S]*?)(?=\n---\n\n# (?:FN\d{2}|RETIRED))/gm)];
const notes = new Map(sections.map((match) => {
  const [, id, title, status, body] = match;
  return [id, { id, title, status, body: body.trim() }];
}));

for (const id of [...launch.keys(), ...hopper.keys()]) {
  if (!notes.has(id)) throw new Error(`Canonical corpus is missing ${id}.`);
}
if (/^# FN06$/m.test(corpus)) throw new Error('FN06 must remain retired and absent from the active corpus.');

const renderBody = (body) => body.split(/\n{2,}/).map((paragraph) => `<p>${inline(paragraph.replace(/\n/g, ' '))}</p>`).join('\n          ');

const header = (prefix, current = '') => `
  <header class="site-header">
    <div class="container header-inner">
      <a class="wordmark" href="${prefix}index.html" aria-label="Coliving Blueprint home"><span class="wordmark-mark" aria-hidden="true">CB</span><span>Coliving Blueprint</span></a>
      <nav class="nav" aria-label="Primary navigation"><a href="${prefix}index.html">Home</a><a href="${prefix}approach.html">Approach</a><a href="${prefix}field-notes.html"${current === 'field-notes' ? ' aria-current="page"' : ''}>Operator Insights</a><a href="${prefix}calculator.html">Calculator</a><a href="${prefix}contact.html">Contact</a></nav>
      <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="mobile-menu"><span>Menu</span><i aria-hidden="true"></i></button>
      <a class="button button-small button-outline" href="https://www.amazon.com/dp/B0GW1BYMWP" target="_blank" rel="noopener">Get the Book</a>
    </div>
    <nav class="mobile-menu" id="mobile-menu" aria-label="Mobile navigation" hidden><div class="container mobile-menu-inner"><a href="${prefix}index.html">Home</a><a href="${prefix}approach.html">Approach</a><a href="${prefix}field-notes.html"${current === 'field-notes' ? ' aria-current="page"' : ''}>Operator Insights</a><a href="${prefix}calculator.html">Calculator</a><a href="${prefix}contact.html">Contact</a><a class="mobile-menu-cta" href="https://www.amazon.com/dp/B0GW1BYMWP" target="_blank" rel="noopener">Get the Book</a></div></nav>
  </header>`;

const signup = (prefix) => `<section class="field-note-signup-section dark-section" aria-labelledby="next-field-note-title">
      <div class="container field-note-signup-layout"><div><p class="eyebrow">Occasional publication notice</p><h2 id="next-field-note-title">Get the next <span class="keep-together">Operator Insight.</span></h2><p>Receive an email when Robert J. Rhodes publishes a new Field Note. This consent is limited to Field Note notifications, and every notice will include an unsubscribe or preference link.</p></div>
      <form class="field-note-signup" action="${prefix}api/field-notes-subscribe" method="post" novalidate>
        <div class="field-group"><label for="field-note-email">Email address</label><input id="field-note-email" name="email" type="email" autocomplete="email" inputmode="email" maxlength="254" required></div>
        <label class="consent-field"><input name="consent" type="checkbox" value="field-notes" required><span>I agree to receive notifications when a new Field Note is published.</span></label>
        <div class="contact-trap" aria-hidden="true" hidden><label for="field-note-company">Company website</label><input id="field-note-company" name="company" type="text" tabindex="-1" autocomplete="off"></div>
        <input name="startedAt" type="hidden" value=""><div class="turnstile-slot" data-turnstile-slot><p>Preparing secure signup verification…</p></div>
        <button class="button button-gold" type="submit" disabled>Get the Next Operator Insight</button>
        <div class="form-status" role="status" aria-live="polite" tabindex="-1" hidden></div>
      </form></div>
    </section>`;

const footer = (prefix) => `<footer class="site-footer"><div class="container footer-grid"><div><a class="wordmark footer-wordmark" href="${prefix}index.html"><span class="wordmark-mark" aria-hidden="true">CB</span><span>Coliving Blueprint</span></a><p>Practical education for professionally operated shared housing.</p></div><nav aria-label="Footer navigation"><h2>Explore</h2><a href="${prefix}approach.html">Approach</a><a href="${prefix}field-notes.html">Operator Insights</a><a href="${prefix}index.html#book">Book</a><a href="${prefix}calculator.html">Calculator</a></nav><nav aria-label="Information navigation"><h2>Information</h2><a href="${prefix}index.html#about">About Robert</a><a href="${prefix}contact.html">Contact</a><a href="${prefix}privacy.html">Privacy Policy</a><a href="${prefix}terms.html">Terms of Use</a></nav><nav aria-label="Purchase links"><h2>Products</h2><a href="https://www.amazon.com/dp/B0GW1BYMWP" target="_blank" rel="noopener">Book on Amazon</a><a href="https://blueprint127.gumroad.com/l/uuamc" target="_blank" rel="noopener">Coliving Calculator™</a></nav></div><div class="container footer-bottom"><p>© 2026 Coliving Blueprint. All rights reserved.</p><p>Educational information only. No investment results are guaranteed.</p></div></footer>`;

const descriptions = {
  FN12: 'A deliberately operated form of shared housing asks more of the operator than filling bedrooms.',
  FN09: 'Why housing value can come from removing uncertainty, not merely lowering rent.',
  FN03: 'Clear expectations can function as infrastructure for safety, access, and predictable shared living.',
  FN10: 'A real operating constraint becomes a lesson in positioning, pricing, and customer fit.',
};

const fieldNotesDir = path.join(root, 'field-notes');
const publishedDir = path.join(root, 'content', 'field-notes', 'published');
const hopperDir = path.join(root, 'content', 'field-notes', 'hopper');
const retiredDir = path.join(root, 'content', 'field-notes', 'retired');
await rm(fieldNotesDir, { recursive: true, force: true });
await rm(publishedDir, { recursive: true, force: true });
await rm(hopperDir, { recursive: true, force: true });
await mkdir(fieldNotesDir, { recursive: true });
await mkdir(publishedDir, { recursive: true });
await mkdir(hopperDir, { recursive: true });
await mkdir(retiredDir, { recursive: true });

const sourceFile = (note, state, slug) => `---\nID: ${note.id}\nTitle: "${note.title.replace(/"/g, '\\"')}"\nStatus: ${state}\nAuthor: Robert J. Rhodes\nPublication-Date: ${state === 'Published' ? publicationDate : ''}\nCanonical-URL: ${state === 'Published' ? `/field-notes/${slug}.html` : ''}\nEditorial-Lock: true\nSource-Corpus: ../corpus-v1.0.md\n---\n\n# ${note.title}\n\n${note.body}\n`;

for (const [id, slug] of launch) {
  const note = notes.get(id);
  await writeFile(path.join(publishedDir, `${id}-${slug}.md`), sourceFile(note, 'Published', slug));
  const canonical = `https://www.colivingblueprint.com/field-notes/${slug}.html`;
  const articleHtml = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(note.title)} | Operator Insights</title><meta name="description" content="${escapeHtml(descriptions[id])}"><link rel="canonical" href="${canonical}"><meta property="og:type" content="article"><meta property="og:site_name" content="Coliving Blueprint"><meta property="og:title" content="${escapeHtml(note.title)}"><meta property="og:description" content="${escapeHtml(descriptions[id])}"><meta property="og:url" content="${canonical}"><meta name="twitter:card" content="summary"><link rel="icon" href="../favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="../styles.css?v=20260831-1"><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article', headline: note.title, description: descriptions[id], datePublished: publicationDate, dateModified: publicationDate, author: { '@type': 'Person', name: 'Robert J. Rhodes', url: 'https://www.colivingblueprint.com/#robert-j-rhodes' }, publisher: { '@type': 'Organization', name: 'Coliving Blueprint', url: 'https://www.colivingblueprint.com/' }, isPartOf: { '@type': 'WebSite', name: 'Coliving Blueprint', url: 'https://www.colivingblueprint.com/' }, mainEntityOfPage: canonical, about: ['coliving', 'shared housing', 'shared-housing operations', 'real estate investing'] })}</script></head>
<body><a class="skip-link" href="#main">Skip to content</a>${header('../', 'field-notes')}<main id="main"><article class="field-note-article"><header class="article-header"><a class="back-link" href="../field-notes.html">← All Operator Insights</a><p class="eyebrow">Operator Insights</p><h1>${escapeHtml(note.title)}</h1><p class="article-byline">By <a href="../index.html#about" rel="author">Robert J. Rhodes</a> · <time datetime="${publicationDate}">August 31, 2026</time></p></header><div class="article-body">${renderBody(note.body)}</div><footer class="article-footer"><p>Part of Robert J. Rhodes's body of work on professionally operated shared housing.</p><div class="button-row"><a class="button button-dark" href="https://www.amazon.com/dp/B0GW1BYMWP" target="_blank" rel="noopener">Explore the Book</a><a class="button button-dark" href="../calculator.html">Explore the Calculator</a></div></footer></article>${signup('../')}</main>${footer('../')}<script src="../script.js?v=20260831-1"></script></body></html>`;
  await writeFile(path.join(fieldNotesDir, `${slug}.html`), articleHtml);
}

for (const [id, slug] of hopper) {
  await writeFile(path.join(hopperDir, `${id}-${slug}.md`), sourceFile(notes.get(id), 'Hopper', slug));
}
await writeFile(path.join(retiredDir, 'FN06-retired.md'), '---\nID: FN06\nTitle: Why I Don\'t Chase Maximum Occupancy at Any Cost\nStatus: Retired\nEditorial-Lock: true\n---\n\nDo not publish. Do not place in the active hopper. Do not reconstruct or reuse its prose during this build.\n');

const cards = [...launch].filter(([id]) => id !== 'FN12').map(([id, slug]) => { const note = notes.get(id); return `<article class="field-note-card"><h2><a href="field-notes/${slug}.html">${escapeHtml(note.title)}</a></h2><p>${escapeHtml(descriptions[id])}</p><a class="text-link" href="field-notes/${slug}.html">Read Operator Insight →</a></article>`; }).join('');
const featured = notes.get('FN12');
const landing = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Operator Insights on Coliving and Shared-Housing Operations</title><meta name="description" content="Operator Insights by Robert J. Rhodes: observations from operating, studying, and investing in coliving and shared housing."><link rel="canonical" href="https://www.colivingblueprint.com/field-notes.html"><meta property="og:type" content="website"><meta property="og:site_name" content="Coliving Blueprint"><meta property="og:title" content="Operator Insights | Coliving Blueprint"><meta property="og:description" content="Observations from operating, studying, and investing in shared housing."><meta property="og:url" content="https://www.colivingblueprint.com/field-notes.html"><meta name="twitter:card" content="summary"><link rel="icon" href="favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="styles.css?v=20260831-1"><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Operator Insights', description: 'Observations from operating, studying, and investing in shared housing.', url: 'https://www.colivingblueprint.com/field-notes.html', author: { '@type': 'Person', name: 'Robert J. Rhodes', url: 'https://www.colivingblueprint.com/#robert-j-rhodes' }, isPartOf: { '@type': 'WebSite', name: 'Coliving Blueprint', url: 'https://www.colivingblueprint.com/' }, hasPart: [...launch].map(([id, slug]) => ({ '@type': 'Article', headline: notes.get(id).title, url: `https://www.colivingblueprint.com/field-notes/${slug}.html` })) })}</script></head><body><a class="skip-link" href="#main">Skip to content</a>${header('', 'field-notes')}<main id="main"><section class="page-hero dark-section field-notes-hero"><div class="blueprint-grid" aria-hidden="true"></div><div class="container page-hero-inner"><p class="eyebrow">Operator Insights</p><h1>Observations from the operation.</h1><p>Operator Insights are observations from Robert J. Rhodes's experience operating, studying, and investing in shared housing—published as discrete pieces for readers who want to understand the work more deeply.</p></div></section><section class="section featured-note"><div class="container featured-note-grid"><div><p class="eyebrow">Featured Operator Insight</p><h2>${escapeHtml(featured.title)}</h2></div><div><p>${escapeHtml(descriptions.FN12)}</p><a class="button button-gold" href="field-notes/${launch.get('FN12')}.html">Read the Foundational Insight</a></div></div></section><section class="section field-notes-index" aria-labelledby="field-notes-index-title"><div class="container"><div class="section-intro narrow"><p class="eyebrow">Published Operator Insights</p><h2 id="field-notes-index-title">Three more places to begin.</h2></div><div class="field-notes-grid">${cards}</div></div></section>${signup('')}</main>${footer('')}<script src="script.js?v=20260831-1"></script></body></html>`;
await writeFile(path.join(root, 'field-notes.html'), landing);

console.log(`Generated ${launch.size} published article pages and ${hopper.size} hopper sources from canonical corpus v1.0.`);
