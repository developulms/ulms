import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const styles = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const vite = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");

test("the ULMS web ecosystem loads the shared Inter family from Google Fonts", () => {
  assert.match(html, /fonts\\.googleapis\\.com\/css2\\?family=Inter:wght@400;500;600;700;800/);
  assert.match(html, /rel="preconnect" href="https:\/\/fonts\\.googleapis\\.com"/);
  assert.match(html, /rel="preconnect" href="https:\/\/fonts\\.gstatic\\.com" crossorigin/);
  assert.match(styles, /font-family:"Inter",ui-sans-serif,system-ui/);
});

test("PWA runtime caches Google Fonts stylesheets and font files with offline-safe fallback", () => {
  assert.match(vite, /fonts\\.googleapis\\.com/);
  assert.match(vite, /fonts\\.gstatic\\.com/);
  assert.match(vite, /ulms-google-font-stylesheets/);
  assert.match(vite, /ulms-google-font-files/);
  assert.match(styles, /system-ui/);
});
