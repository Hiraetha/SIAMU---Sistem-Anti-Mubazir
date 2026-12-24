import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const dropdownPath = resolve(
  process.cwd(),
  "src/components/DashboardMenuDropdown.tsx"
);
const dashboardPath = resolve(process.cwd(), "src/pages/DashboardPage.tsx");

test("DashboardMenuDropdown exists with accessible menu semantics, Escape/outside-click close, and all secondary links", () => {
  assert.ok(
    existsSync(dropdownPath),
    "Expected src/components/DashboardMenuDropdown.tsx to exist"
  );
  const src = readFileSync(dropdownPath, "utf8");

  assert.match(src, /export function DashboardMenuDropdown\b/);
  assert.match(src, /aria-haspopup="menu"/);
  assert.match(src, /aria-expanded=\{open\}/);
  assert.match(src, /role="menu"/);
  assert.match(src, /Escape/);
  assert.match(src, /mousedown/);
  assert.doesNotMatch(src, /—/, "UI copy must not contain em dash (—)");

  // Contains all secondary navigation & utility destinations
  assert.match(src, /\/operasional/);
  assert.match(src, /\/evaluasi/);
  assert.match(src, /\/menu-hari-ini/);
  assert.match(src, /to="\/"/);
  assert.match(src, /\/login/);
  assert.match(src, /pendingEvalCount/);
});

test("DashboardPage header uses DashboardMenuDropdown alongside compact ? button, Agen AI, and Scan & Impor Nota", () => {
  const src = readFileSync(dashboardPath, "utf8");

  assert.match(
    src,
    /import \{ DashboardMenuDropdown \} from "\.\.\/components\/DashboardMenuDropdown"/
  );
  assert.match(src, /<DashboardMenuDropdown\b/);
  assert.match(src, /Agen AI/);
  assert.match(src, /Scan &amp; Impor Nota/);
  assert.match(src, /Cara Pakai/);
});
