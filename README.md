# The Coliving Investment Blueprint

Production-ready static website for [ColivingBlueprint.com](https://www.colivingblueprint.com). The four-page site presents the book, the Coliving Calculator™, Robert J. Rhodes's operating philosophy, the secure contact experience, the broader educational ecosystem, and a future newsletter enrollment path.

## Status

This repository contains the approved local production candidate. It is not automatically deployed by the repository itself.

Current external destinations:

- Book: [Amazon](https://www.amazon.com/dp/B0GW1BYMWP)
- Coliving Calculator™: [Gumroad](https://blueprint127.gumroad.com/l/uuamc)

The newsletter form remains intentionally disabled until an email provider, form endpoint, consent language, and privacy terms are approved. The privacy and terms pages are review drafts and include `noindex` directives.

## Project structure

```text
.
├── index.html                         Homepage and structured metadata
├── approach.html                      Operating philosophy and framework
├── calculator.html                    Calculator product destination
├── contact.html                       Secure contact destination
├── styles.css                        Design system and responsive layouts
├── script.js                         Mobile navigation and contact-form client
├── functions/api/contact.js          Secure contact-form endpoint
├── _routes.json                      Limits Functions to the contact API
├── privacy.html                      Privacy Policy review draft
├── terms.html                        Terms of Use review draft
├── 404.html                          Branded not-found page
├── favicon.svg                       Browser icon
├── site.webmanifest                  Web-app metadata
├── robots.txt                        Crawler policy
├── sitemap.xml                       Public URL inventory
├── _headers                          Cloudflare Pages headers and caching
├── assets/
│   ├── book-paperback-transparent.png
│   ├── book-hardcover-editorial.webp
│   ├── book-hardcover-editorial-fallback.jpg
│   └── book-hardcover-editorial.jpg  Original approved source render
└── assets-needed.md                  Remaining content and asset checklist
```

## Local preview

For a static content preview:

```powershell
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000). Stop the server with `Ctrl+C`.

The homepage can also be opened directly as `index.html`, although a local server more closely matches hosted behavior.

To test the contact form and Pages Function locally:

```powershell
copy .dev.vars.example .dev.vars
pnpm install
pnpm run dev
```

Then open [http://localhost:8788](http://localhost:8788). The included test configuration uses Cloudflare's official Turnstile test keys and simulates successful delivery without sending email. `.dev.vars` is ignored by Git.

## Implementation details

- Semantic HTML with header, navigation, main, section, article, and footer landmarks
- Mobile-first responsive CSS with no framework dependency
- Accessible mobile navigation with Escape-key handling
- Skip navigation, visible focus states, labeled controls, and reduced-motion support
- System font stacks; no third-party font requests
- No analytics, advertising pixels, trackers, or embedded third-party scripts
- Optimized WebP editorial image with an optimized JPEG fallback
- Open Graph, Twitter card, canonical, and Book/WebSite structured metadata
- Cloudflare Pages-compatible security and caching configuration
- Verified Amazon and Gumroad conversion links
- Dedicated contact form with server-side validation, Turnstile verification, a honeypot field, timing checks, and accessible success/error states

## Contact form configuration

The browser sends contact submissions to `/api/contact`. The Cloudflare Pages Function validates the request and Turnstile token before sending through the Resend API. Secrets are read only from the server-side Pages environment and are never included in frontend code.

Before enabling production delivery:

1. Verify `colivingblueprint.com` as a sending domain in Resend and complete its required authentication records.
2. Create a Resend API key limited to sending email from the verified domain.
3. In the Cloudflare Pages project, open **Settings → Variables and Secrets** and add encrypted secrets:
   - `RESEND_API_KEY`
   - `TURNSTILE_SECRET_KEY`
4. Add non-secret environment variables:
   - `TURNSTILE_SITE_KEY`
   - `CONTACT_TO` = `info@colivingblueprint.com`
   - `CONTACT_FROM` = `website@colivingblueprint.com`
5. Do **not** set `CONTACT_TEST_MODE` in preview or production.
6. Redeploy after adding variables, submit a staging test, and confirm delivery to `CONTACT_TO` and Reply-To behavior before production approval.

`CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_EMAIL_API_TOKEN` are not used by the contact form and may be removed from the Pages environment after confirming no other service relies on them.

Create the Turnstile widget for the staging and production hostnames. Cloudflare requires server-side Siteverify validation; this repository implements that validation in the Pages Function.

## Cloudflare Pages staging deployment

When a staging deployment is authorized:

1. In Cloudflare Pages, create a project connected to this GitHub repository.
2. Select the production branch, normally `main`.
3. Choose a static HTML/no-framework configuration.
4. Leave the build command empty.
5. Set the build output directory to `/` or the repository root, as supported by the current Pages interface.
6. Pages will detect the root `functions/` directory and expose only `/api/contact`, as defined by `_routes.json`.
7. Deploy to the generated `pages.dev` staging URL first.
8. Configure the contact-form variables and secrets listed above.
9. Verify the homepage, contact delivery, legal pages, 404 handling, purchase links, security headers, and mobile navigation.
10. Connect the production domain only after staging approval.

The `_headers` file is intended for Cloudflare Pages. Confirm the effective headers after staging deployment before connecting the production domain.

## Pre-launch checklist

- Select and connect the newsletter provider.
- Add confirmed consent, success, error, and unsubscribe language.
- Obtain legal review of `privacy.html` and `terms.html`.
- Remove legal-page `noindex` directives only if those pages should be indexed.
- Supply the remaining approved assets listed in `assets-needed.md`.
- Confirm the legal copyright owner and any trademark notices.
- Validate structured data and social-sharing previews on the staging URL.
- Test keyboard navigation, screen readers, forms, responsive layouts, redirects, and the custom 404 page.
- Run performance and accessibility audits against the staging deployment.
- Confirm that no property photograph exposes an address, map, GPS metadata, resident information, or identifying exterior details.

## Content safeguards

The site does not invent testimonials, statistics, credentials, awards, partnerships, endorsements, or investment results. Educational and calculator content does not guarantee returns or replace professional legal, tax, financial, insurance, zoning, or housing advice.
