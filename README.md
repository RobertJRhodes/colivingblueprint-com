# The Coliving Investment Blueprint

Production-ready static website for [ColivingBlueprint.com](https://colivingblueprint.com). The site presents the book, the Coliving Calculator™, Robert J. Rhodes's operating philosophy, the broader educational ecosystem, and a future newsletter enrollment path.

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
├── styles.css                        Design system and responsive layouts
├── script.js                         Accessible mobile navigation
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

From the repository root:

```powershell
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000). Stop the server with `Ctrl+C`.

The homepage can also be opened directly as `index.html`, although a local server more closely matches hosted behavior.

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

## Cloudflare Pages staging deployment

When a staging deployment is authorized:

1. In Cloudflare Pages, create a project connected to this GitHub repository.
2. Select the production branch, normally `main`.
3. Choose a static HTML/no-framework configuration.
4. Leave the build command empty.
5. Set the build output directory to `/` or the repository root, as supported by the current Pages interface.
6. Deploy to the generated `pages.dev` staging URL first.
7. Verify the homepage, legal pages, 404 handling, purchase links, security headers, and mobile navigation.
8. Connect the production domain only after staging approval.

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
