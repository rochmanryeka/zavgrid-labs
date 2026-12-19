# Deploying Astro 5 Sites on Cloudflare Pages

## Static Build & Immutable Asset Caching
Zavgrid web properties (`studio.zavgrid.com` and `labs.zavgrid.com`) build to static HTML via Astro 5 (`output: 'static'`) and deploy on Cloudflare Pages. Configure `public/_headers` so hashed Vite bundles under `/_astro/*` are served with `Cache-Control: public, max-age=31536000, immutable`, while HTML routes use `Cache-Control: public, max-age=0, must-revalidate` so new benchmark artifacts appear immediately after deployment.

## Sitemap, Bilingual Routes & Security Headers
Use `@astrojs/sitemap` with `i18n` locale definitions (`en-US`, `id-ID`) and filter `/404` out of `sitemap-index.xml`. Enforce `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `X-Frame-Options: DENY` at the edge without incurring Worker invocation costs.
