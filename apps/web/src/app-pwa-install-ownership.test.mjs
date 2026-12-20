import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const device = await readFile(new URL("./DeviceWorkspace.tsx", import.meta.url), "utf8");

test("the app shell owns the native PWA install prompt and shares state with Devices", () => {
  assert.match(app, /beforeinstallprompt/);
  assert.match(app, /appinstalled/);
  assert.match(app, /promptEvent\.prompt\(\)/);
  assert.match(app, /installAvailable=\{Boolean\(installPrompt\)\}/);
  assert.match(app, /view!=="devices"&&installPrompt/);
  assert.match(device, /onInstall/);
  assert.doesNotMatch(device, /beforeinstallprompt/);
  assert.doesNotMatch(device, /appinstalled/);
});

test("the PWA shell is installable and caches only the application shell, never API data", async () => {
  const vite = await readFile(new URL("../vite.config.ts", import.meta.url), "utf8");
  const verifier = await readFile(new URL("../scripts/verify-pwa-build.mjs", import.meta.url), "utf8");
  const prompt = await readFile(new URL("./PwaUpdatePrompt.tsx", import.meta.url), "utf8");
  assert.match(vite, /VitePWA\(/);
  assert.match(vite, /registerType:\s*"prompt"/);
  assert.match(vite, /navigateFallbackDenylist:\s*\[\/\^\\\/api/);
  assert.match(vite, /manifest:\s*\{/);
  assert.match(vite, /display:\s*"standalone"/);
  assert.match(vite, /cleanupOutdatedCaches:\s*true/);
  assert.match(verifier, /manifest\.webmanifest/);
  assert.match(verifier, /doesNotMatch\([\s\S]*runtime API\/data caching strategies/);
  assert.match(verifier, /API endpoints must not be embedded in the precache manifest/);
  assert.match(prompt, /useRegisterSW\(\{ immediate: true \}\)/);
  assert.match(prompt, /updateServiceWorker\(true\)/);
});
