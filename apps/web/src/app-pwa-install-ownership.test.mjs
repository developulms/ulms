import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const device = await readFile(new URL("./DeviceWorkspace.tsx", import.meta.url), "utf8");

test("the Devices workspace is the single owner of the native PWA install prompt", () => {
  assert.match(device, /beforeinstallprompt/);
  assert.match(device, /appinstalled/);
  assert.match(device, /promptEvent\.prompt\(\)/);
  assert.doesNotMatch(app, /beforeinstallprompt/);
  assert.doesNotMatch(app, /InstallPromptEvent/);
  assert.doesNotMatch(app, /installApp\(/);
  assert.doesNotMatch(app, /installPrompt/);
});
