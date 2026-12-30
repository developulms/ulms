# ULMS frontend hosting and deployment

ULMS uses one provider-neutral frontend build. Provider-specific configuration must not fork the application or duplicate its build logic.

## Canonical build

Run from the repository root with Node.js 22 and pnpm 10.17.1:

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm --filter @ulms/web build
```

The deployable static site is `apps/web/dist`. The build includes the Vite production assets, web app manifest, service worker and install icons. Run the package build command because it also runs the PWA output verifier.

For local development use `pnpm dev:web`. For a production-build smoke preview use `pnpm --filter @ulms/web preview -- --host 0.0.0.0` (Vite preview listens on port 4173 by default; development uses port 5173).

## Provider adapters

| Provider / runtime | Configuration | Deployment model |
| --- | --- | --- |
| Vercel | Root `vercel.json` | Root directory; pnpm install; web workspace build; output `apps/web/dist` |
| Netlify | Root `netlify.toml` | Base directory `.`; publish `apps/web/dist` |
| Namecheap shared hosting | `apps/web/public/.htaccess` | Upload the *contents* of `apps/web/dist` to the domain document root; enable Apache `mod_rewrite` and `mod_headers` |
| Bluehost shared hosting | `apps/web/public/.htaccess` | Same Apache static deployment procedure; confirm the hosting plan permits the required Apache modules |
| Docker-compatible hosts | Root `Dockerfile` and `docker/nginx-spa.conf` | Build with `docker build -t ulms-web .`; run with `docker run --rm -p 8080:8080 ulms-web` |
| Cloudflare Pages | `apps/web/public/_redirects` | Root directory; build command `pnpm --filter @ulms/web build`; output `apps/web/dist` |
| Railway / Render / other Docker hosts | Root `railway.json`, `Dockerfile` and `docker/nginx-spa.conf` | Deploy the Dockerfile; health check is `/healthz`; the frontend listens on port `8080` |
| Other static hosts | Canonical build output | Publish the contents of `apps/web/dist`; configure SPA fallback to `/index.html`, preserve asset files and disable long caching for `index.html` |

Provider products and hosting plans differ. Confirm that the selected plan supports the required runtime, rewrite rules, TLS and deployment method before switching production traffic.

## Runtime configuration and security

- `VITE_*` values are compiled into browser-visible assets. Use them only for public configuration such as a public API base URL.
- Never put database credentials, signing keys, OAuth client secrets, private API keys or other secrets in frontend environment variables.
- Deploy the ULMS API as a separate service/container, preferably on a dedicated API origin, and configure the frontend's public API base URL through the application's supported runtime/build configuration. If same-origin `/api/*` routing is required, configure an explicit reverse-proxy rule ahead of the SPA fallback. Static frontend adapters do not provide the API.
- Configure production CORS, cookies, trusted origins, TLS, tenant-aware authentication and API rate limits on the API service.
- Keep `index.html` revalidated/no-cache and allow immutable caching only for content-hashed assets.
- Keep the service worker's API/data caching boundary intact; do not cache authenticated API responses as static assets.

## Release verification checklist

1. Install from the committed lockfile with frozen-lockfile mode.
2. Run frontend typecheck and production build.
3. Confirm the PWA manifest, service worker and icons exist in `apps/web/dist`.
4. Start the selected adapter and verify `/healthz` where supported, the root page, a deep-linked React route, and a missing static asset.
5. Verify `/api/*` reaches the separately deployed API (or returns an explicit API error), never the SPA HTML.
6. Verify HTTPS, security headers, cache headers, installability and offline behavior.
7. Test login, tenant isolation and role-gated navigation against a non-production tenant before promoting a release.

## Preview versus production

Use provider-generated preview deployments or an isolated preview environment for pull requests. Do not point preview builds at production databases or production secrets. Production promotion remains a separate release action after CI and acceptance checks pass.
