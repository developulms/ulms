# ULMS shared typography and Google Fonts standard

## Decision

All ULMS browser workspaces use the Google Fonts **Inter** family as the shared product typeface. This includes student, faculty, registrar, finance, library, communications, reporting, records, tenant administration, Master Admin Console (MAC), and Master Admin Dashboard (MAD) surfaces because they share the web application's root stylesheet.

## Loading contract

- Load Inter from Google Fonts with weights 400, 500, 600, 700 and 800.
- Preconnect to `fonts.googleapis.com` and `fonts.gstatic.com`.
- Set the root font stack to Inter followed by system UI fallbacks. Components should inherit the root stack rather than introducing unrelated font families.
- Keep typography changes in the shared application entry point and stylesheet; do not fork fonts per module or role workspace.

## Progressive Web App and offline behavior

The PWA runtime caches Google Fonts CSS with stale-while-revalidate and font files with cache-first behavior. The cache is bounded and expires after one year. The local system-font stack remains the fallback when the device is offline before the Google font has been cached or when the Google Fonts service is unavailable. The application must remain usable without a successful font request.

## Verification

`apps/web/src/google-fonts.test.mjs` protects the Google Fonts link, shared Inter root stack, preconnect hints, and both PWA runtime cache routes. The web build/PWA verification remains the authoritative generated-service-worker check in CI.

## Governance

Any new ULMS web application or independently deployed workspace should adopt the same Google Fonts family, weight scale, and offline fallback. If a separate frontend is introduced, it should import this standard rather than silently selecting a different typeface.
