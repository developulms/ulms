import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const device = await readFile(new URL("./DeviceWorkspace.tsx", import.meta.url), "utf8");

test("the app shell owns the native PWA install prompt and shares state with Devices", () => {
  assert.match(app, /beforeinstallprompt/);
  assert.match(app, /appinstalled/);
  assert.match(app, /promptEvent\.prompt\(\)/);
  assert.match(app, /installAvailable=\{Boolean\(installPrompt\)\}/);\n  assert.match(app, /view!=="devices"&&installPrompt/);
  assert.match(device, /onInstall/);
  assert.doesNotMatch(device, /beforeinstallprompt/);
  assert.doesNotMatch(device, /appinstalled/);
});
