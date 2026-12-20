import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Devices & Offline workspace reports live browser capabilities", async () => {
  const component = await readFile(new URL("./DeviceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(component, /navigator\.onLine/);
  assert.match(component, /addEventListener\("online"/);
  assert.match(component, /addEventListener\("offline"/);
  assert.match(component, /navigator\.serviceWorker\.getRegistration\(\)/);
  assert.match(component, /navigator\.storage\.estimate\(\)/);
  assert.match(component, /navigator\.storage\.persisted/);
  assert.match(component, /role="progressbar"/);
  assert.match(component, /Origin-wide browser estimate/);
});

test("device workspace does not claim to implement trusted enrollment or synchronization", async () => {
  const component = await readFile(new URL("./DeviceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(component, /Backend integration pending/);
  assert.match(component, /Device enrollment, encrypted academic-data caching and durable synchronization are not enabled/);
  assert.doesNotMatch(component, /fetch\s*\(/);
  assert.doesNotMatch(component, /localStorage/);
});


test("device workspace can explicitly request browser persistent storage and reports the decision", async () => {
  const component = await readFile(new URL("./DeviceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(component, /async function requestPersistentStorage\(\)/);
  assert.match(component, /navigator\.storage\.persist\(\)/);
  assert.match(component, /navigator\.storage\.persisted\(\)/);
  assert.match(component, /Request persistent storage/);
  assert.match(component, /The browser declined persistent storage/);
  assert.match(component, /does not authorize offline academic-data caching/);
  assert.match(component, /disabled=\{state\.persistent === true \|\| persistenceRequest === "requesting" \|\| typeof navigator === "undefined" \|\| !navigator\.storage\?\.persist\}/);
});


test("device workspace guards browser-only capability checks during server rendering", async () => {
  const component = await readFile(new URL("./DeviceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(component, /typeof navigator === "undefined" \|\| !navigator\.storage\?\.persist/);
  assert.match(component, /typeof navigator === "undefined" \? false : navigator\.onLine/);
});

test("device workspace does not claim persistent storage without a confirmed persisted state", async () => {
  const component = await readFile(new URL("./DeviceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(component, /await navigator\.storage\.persist\(\)/);
  assert.match(component, /typeof navigator\.storage\.persisted === "function"/);
  assert.match(component, /navigator\.storage\.persisted\(\)\.catch\(\(\) => null\)/);
  assert.match(component, /setState\(current => \(\{ \.\.\.current, persistent: persisted \}\)\)/);
  assert.match(component, /persisted === true \? "granted" : persisted === false \? "denied" : "unavailable"/);
  assert.match(component, /will not report storage as persistent without confirmation/);
});

test("device workspace consumes the app-owned install prompt without overstating offline data support", async () => {
  const component = await readFile(new URL("./DeviceWorkspace.tsx", import.meta.url), "utf8");
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.match(app, /beforeinstallprompt/);
  assert.match(app, /appinstalled/);
  assert.match(app, /promptEvent/);
  assert.match(component, /onInstall/);
  assert.match(component, /Installation was dismissed/);
  assert.match(component, /browser confirmed that ULMS was installed/);
  assert.match(component, /does not enable offline access to protected academic records or synchronize data/);
});

test("device install readiness reconciles browser standalone detection with the app install event", async () => {
  const component = await readFile(new URL("./DeviceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(component, /const isInstalled = installed \|\| state\.installed/);
  assert.match(component, /<strong>\{isInstalled \? "Installed" : "Browser mode"\}<\/strong>/);
  assert.match(component, /<small>\{isInstalled \? "ULMS is running as an installed application\." : "Use the browser\x27s install action when available\."\}<\/small>/);
  assert.match(component, /disabled=\{!installAvailable \|\| isInstalled \|\| installing\}/);
  assert.match(component, /installStatus === "accepted" && isInstalled/);
});

test("device workspace reports IndexedDB capability without claiming records are cached", async () => {
  const source = await readFile(new URL("./DeviceWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /indexedDb: "available" \| "unsupported"/);
  assert.match(source, /INDEXEDDB API/);
  assert.match(source, /no records are cached automatically/);
});
