import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const output = resolve(packageRoot, "dist");
const readOutput = async (path) => readFile(resolve(output, path), "utf8");
const exists = async (path) => access(resolve(output, path)).then(() => true, () => false);

for (const asset of [
  "index.html",
  "manifest.webmanifest",
  "sw.js",
  "ulms-icon.svg",
  "ulms-icon-192.svg",
  "ulms-icon-maskable-512.svg"
]) {
  assert.equal(await exists(asset), true, `PWA build output is missing ${asset}`);
}

const manifest = JSON.parse(await readOutput("manifest.webmanifest"));
assert.match(manifest.name, /University Learning Management System/);
assert.equal(manifest.short_name, "ULMS");
assert.equal(manifest.display, "standalone");
assert.equal(manifest.start_url, "/");
assert.ok(
  manifest.icons?.some((icon) => icon.src === "/ulms-icon-192.svg" && icon.sizes === "192x192" && icon.type === "image/svg+xml"),
  "PWA manifest must declare the 192px ULMS application icon",
);
assert.ok(
  manifest.icons?.some((icon) => icon.src === "/ulms-icon.svg" && icon.sizes === "512x512" && icon.purpose === "any"),
  "PWA manifest must declare the 512px ULMS application icon",
);
assert.ok(
  manifest.icons?.some((icon) => icon.src === "/ulms-icon-maskable-512.svg" && icon.sizes === "512x512" && icon.purpose === "maskable"),
  "PWA manifest must declare a dedicated maskable application icon",
);

const serviceWorker = await readOutput("sw.js");
assert.match(serviceWorker, /api/i, "service worker must retain the API navigation-fallback exclusion");
assert.doesNotMatch(
  serviceWorker,
  /new (?:NetworkFirst|CacheFirst|StaleWhileRevalidate|NetworkOnly|BackgroundSyncPlugin)\\b/,
  "service worker must not introduce runtime API/data caching strategies",
);
assert.doesNotMatch(
  serviceWorker,
  /\\/api(?:\\/|["'])/,
  "API endpoints must not be embedded in the precache manifest",
);

process.stdout.write("PWA build verification passed: install icons, manifest, service worker, and API cache boundary are present.\\n");
