import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const styles = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const vite = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");

test("the ULMS web ecosystem loads the shared Inter family from Google Fonts", () => {
  assert.ok(html.includes("fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"));
  assert.ok(html.includes('rel="preconnect" href="https://fonts.googleapis.com"'));
  assert.ok(html.includes('rel="preconnect" href="https://fonts.gstatic.com" crossorigin'));
  assert.ok(styles.includes('font-family:"Inter",ui-sans-serif,system-ui'));
});

test("PWA runtime caches Google Fonts stylesheets and font files with offline-safe fallback", () => {
  assert.ok(vite.includes("fonts\\\\.googleapis\\\\.com"));
  assert.ok(vite.includes("fonts\\\\.gstatic\\\\.com"));
  assert.ok(vite.includes("ulms-google-font-stylesheets"));
  assert.ok(vite.includes("ulms-google-font-files"));
  assert.ok(styles.includes("system-ui"));
});
