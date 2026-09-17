# ColivingBlueprint.com

Production website for Robert J. Rhodes's body of work on professionally operated shared housing. The static, progressively enhanced site presents the book, operating approach, The Coliving Deal Underwriting Engine, The Coliving Calculator™ Investor Edition, secure contact form, and Operator Insights publication.

## Public architecture

- `index.html` — Home, book, About, and recent Operator Insights
- `approach.html` — evergreen operating philosophy
- `field-notes.html` — Operator Insights index (legacy route retained)
- `field-notes/*.html` — permanent article pages
- `calculator.html` — The Coliving Deal Underwriting Engine (`/calculator` is the canonical route)
- `contact.html` — secure contact form
- `privacy.html`, `terms.html`, `404.html` — support pages

## Field Notes publishing workflow

Approved prose is stored as Markdown under `content/field-notes/` and is not linked or indexed as public content. `corpus-v1.0.md` is the locked editorial source; generated published and hopper files carry `Editorial-Lock: true` metadata.

```text
content/field-notes/
├── corpus-v1.0.md
├── published/   # FN12, FN09, FN03, FN10
├── hopper/      # FN01, FN02, FN04, FN05, FN07, FN08, FN11
└── retired/     # FN06 status record; no article copy or public page
```

After an editor approves a status or metadata change in the canonical corpus and generator map, run:

```powershell
pnpm run build:field-notes
pnpm test
```

The generator validates expected IDs, produces human-readable source files and reusable article HTML, and fails if FN06 appears as active content. Do not rewrite locked prose in generated HTML; edit only an approved canonical source.

## Local preview

Copy `.dev.vars.example` to `.dev.vars`, install dependencies, and start the Cloudflare Pages-compatible preview:

```powershell
copy .dev.vars.example .dev.vars
pnpm install
pnpm run build
pnpm run dev
```

Open [http://localhost:8788](http://localhost:8788). `CONTACT_TEST_MODE=true` uses Cloudflare's official Turnstile test credentials and simulates form success without sending email or changing Resend contacts. Without `RENTCAST_API_KEY`, property lookup intentionally enters manual-entry mode.

## Server-side forms

- `functions/api/contact.js` validates and delivers contact messages through Resend.
- `functions/api/field-notes-subscribe.js` validates explicit Field Notes consent and adds or updates a Resend contact with an opt-in topic.
- `functions/api/property.js` calls RentCast server-side, normalizes only approved property fields, caches successful normalized responses for 24 hours under a hashed address key, and returns a manual-entry fallback on provider failure.
- Both preserve same-origin checks, strict request-size limits, email validation, a hidden honeypot, timing checks, server-side Turnstile validation, and privacy-safe errors.
- `_routes.json` limits Pages Functions to the three API paths.

Production variables and secrets:

- `RESEND_API_KEY` — encrypted send-only secret used exclusively by the Contact Form
- `RESEND_AUDIENCE_API_KEY` — encrypted Full-access secret used exclusively by the Field Notes subscriber function for Audience, Contacts, and Topic operations
- `TURNSTILE_SECRET_KEY` — encrypted secret
- `TURNSTILE_SITE_KEY`
- `CONTACT_TO` = `info@colivingblueprint.com`
- `CONTACT_FROM` = `website@colivingblueprint.com`
- `RESEND_FIELD_NOTES_TOPIC_ID` — the ID of the public opt-out Resend topic described below
- `RENTCAST_API_KEY` — encrypted server-side secret used exclusively by the property lookup function

Do not configure `CONTACT_TEST_MODE` outside local testing.

## Resend subscriber setup

1. In Resend, create a public opt-out Topic named `Field Notes`.
2. Copy its topic ID into the Cloudflare Pages Production and Preview variable `RESEND_FIELD_NOTES_TOPIC_ID`.
3. Create future publication notices with Resend Broadcasts or Automations and associate them only with the Field Notes topic.
4. Include Resend's unsubscribe or preferences variable in every publication-notice email and test the preference page before sending.
5. Never use Field Notes consent for unrelated marketing categories; add separate topics and separate explicit consent if a new category is approved later.

No Resend audience, topic, Broadcast, Cloudflare variable, or other infrastructure is created by this repository.

## Search and machine discoverability

The site uses semantic, server-rendered article text; canonical URLs; page-specific titles and descriptions; Open Graph metadata; Article, CollectionPage, Book, Person, WebSite, and truthful publisher relationships; an updated sitemap; `robots.txt`; `llms.txt`; descriptive headings; and contextual internal links. Hopper and source files are absent from the sitemap, excluded from hosted static assets by `.assetsignore` where supported, and redirected to the branded not-found page by `_redirects` as a deployment-layer safeguard.

## QA and deployment

Run `pnpm test` before review. Deployment is intentionally external to this implementation. A feature branch must be reviewed before any merge to `main`; do not alter DNS, custom domains, Amazon, Gumroad, Resend, or Cloudflare infrastructure as part of the publishing workflow.

The legal pages remain `noindex` review drafts and require legal approval before publication. Educational content does not guarantee returns or replace professional advice.
