# Routing And SEO

The frontend remains a React + Vite SPA. No backend endpoints, styling rules, paid services, or Gemini settings were changed.

## Routes

| URL | Content |
| --- | --- |
| `/` | Existing default Tamil Nadu feed; canonical points to `/tamil-nadu` to consolidate duplicate content |
| `/tamil-nadu` | English-language Tamil Nadu feed |
| `/world` | Existing `international` feed; API stays `/news/international` |
| `/tamil` | Tamil-language news, using the existing list layout |
| `/tamil-nadu/:category`, `/world/:category` | Topic-filtered feed |
| `/tamil-nadu/briefing`, `/world/briefing` | Existing editorial briefing, requested only when opened |

Supported category slugs: `politics`, `business`, `technology`, `sports`, `crime`, `entertainment`, `health`, `climate`, `world`, `conflict`, `news`.

Feed, topic, language and briefing links use browser history. Reloads and Back/Forward derive the displayed page from the URL rather than independent navigation state. Tamil topic selection uses `/tamil?category=politics` (and equivalent supported slugs); these temporary filtered views are noindex and canonicalize to `/tamil`. Search and source filters remain local UI state, do not create public URLs, and reset on feed changes. Grid/list preference and the open filter panel survive client navigation. Dark mode remains in localStorage.

## Metadata And Indexing

- `SEO` updates the existing head tags, rather than creating duplicates, on client navigation.
- Titles, descriptions, canonical URLs, Open Graph and Twitter tags reflect the selected feed/category/briefing.
- The build creates 28 route-specific HTML metadata shells so direct requests and social preview crawlers receive the right head without running JavaScript. News content still renders client-side; this is not full content prerendering or SSR.
- The existing WebSite JSON-LD in `index.html` is preserved, including its homepage URL and alternate name.
- Unknown routes/categories show a not-found view with `noindex, follow`. The Vercel fallback additionally serves `404.html` with HTTP 404 and `X-Robots-Tag: noindex, follow`.
- Known categories with no current articles, failed feeds, empty/failed briefings and query variants become noindex once their state is known. Data-dependent emptiness is checked client-side; builds never call the news API.
- The sitemap intentionally lists only the three stable feed pages and two briefing pages. It excludes the duplicate homepage alias, category pages whose daily content can disappear, queries and source filters. Nonempty categories remain discoverable through actual links in the feed.
- A category present in the frontend allowlist must also be included in the Vercel route pattern. Tests check this correspondence.

## Request Safety And Free Usage

`useNewsResource` shares in-flight requests and keeps an in-memory browser-session cache. News cache TTL is five minutes; briefing TTL is one hour, also expiring when the local calendar date changes. Backend caching is unchanged. There is no prefetching of briefings, retry loop, persistence of private data, or AI call during build/test. Switching categories on the same feed does not refetch it.

Late results may fill their own cache entry but cannot update a different selected feed or briefing. Each hook subscription ignores responses after cleanup, and results are keyed by endpoint to prevent even a one-render flash of the previous feed.

## Modified Files

| File | Change |
| --- | --- |
| `src/main.jsx` | BrowserRouter wrapping the existing App and Vercel Analytics |
| `src/App.jsx` | URL-derived selection, noindex decisions, not-found view and route links; existing layout retained |
| `src/components/index.jsx` | Feed/category/language/briefing links with original styles, safe briefing loading, accessible grid/list button names |
| `src/utils/routes.js` | Route allowlist, feed-to-path mapping, category URLs and page metadata |
| `src/components/SEO.jsx` | Reusable head manager for navigation |
| `src/utils/seo.js` | Shared metadata entries used by browser and build |
| `src/utils/useNewsResource.js` | Request deduplication, cache and stale-response protection |
| `scripts/build-seo.js` | HTML-parser-based generation of metadata shells and noindex 404 HTML; no API calls |
| `index.html` | Default homepage canonical aligned with its Tamil Nadu content; JSON-LD untouched |
| `public/sitemap.xml` | Five stable canonical pages; `robots.txt` remains unchanged |
| `vercel.json` | Filesystem-first routing, valid SPA routes, trailing-slash normalization and noindex 404 fallback |
| `vite.config.js` | Preview-only routing to the generated metadata files for local production testing |
| `package.json`, `package-lock.json` | React Router, free Playwright and parse5 tooling, build/test scripts |
| `playwright.config.js`, `tests/navigation.spec.js` | Desktop/mobile production-build route and regression tests with mocked APIs |
| `eslint.config.js` | Node globals for tooling and exclusions for generated test output |
| `../.gitignore` | Ignore Playwright reports and results |
| `../README.md` | Test instructions, supported frontend Node version and link to this guide |
| `ROUTING_SEO.md` | This implementation guide and checklist |

## Local Checks

```sh
cd frontend
npm ci
npx playwright install chromium
npm run lint
npm run build
npm test
```

Tests start a strict-port Vite preview server on `127.0.0.1:4178` and stop it when finished. All news/briefing requests are mocked and external analytics/fonts are blocked. No Render or Gemini requests are made. Screenshots and failure traces are saved under the ignored `test-results/` directory.

Verified locally on 12 December 2026: production build and lint passed; all 84 Playwright tests passed across desktop and mobile Chromium. Light/dark screenshots were inspected. All 28 public path pages were tested. Production dependency audit reported zero vulnerabilities; the existing development toolchain still reports 12 advisories (including one critical), left unchanged to keep this work scoped. No live deployment or Analytics ingestion was verified.

Checklist covered by the browser suite:

- [x] Direct access and refresh on all 28 supported path pages, desktop and mobile.
- [x] Raw response titles/social URLs plus rendered descriptions, canonical tags, robots and preserved JSON-LD.
- [x] Crawlable feed/category/Tamil/briefing anchors and Back/Forward restoration.
- [x] Tamil category query, search, source filtering, grid/list views and persisted dark mode.
- [x] Noindex for unknown paths/categories, empty categories, feed errors and empty briefings.
- [x] Out-of-order news and briefing responses never replace the current feed.
- [x] Revisiting briefings within cache TTL makes no extra briefing request.
- [x] Static robots and sitemap files remain accessible and valid.
- [x] No page errors or horizontal overflow in the tested mobile layout.

## Deployment Checklist

Keep Vercel's project root set to `frontend`, build command `npm run build`, and output directory `dist`. A custom build command of only `vite build` would omit the static metadata generation. Keep the existing `VITE_API_BASE_URL` pointing at Render.

- [ ] Deploy a preview and open `/world/politics`, `/tamil-nadu/briefing` and `/tamil` directly; refresh each.
- [ ] Inspect raw page HTML for the route-specific title, canonical and social tags.
- [ ] Confirm `/does-not-exist` and `/world/not-a-category` return HTTP 404 and the noindex header.
- [ ] Confirm `/robots.txt`, `/sitemap.xml` and `/assets/...` are served as files, not SPA HTML.
- [ ] Test against live feeds, including cold-start/loading and Gemini fallback states, without clearing backend caches.
- [ ] Confirm Vercel Analytics still records page navigation after deployment.

Vite preview tests validate the compiled app and configuration patterns, not Vercel's actual edge routing or live Analytics ingestion. Those require the deployment checks above.

References: [React Router declarative mode](https://reactrouter.com/start/modes), [Vercel routes configuration](https://vercel.com/docs/project-configuration/vercel-json#routes).
