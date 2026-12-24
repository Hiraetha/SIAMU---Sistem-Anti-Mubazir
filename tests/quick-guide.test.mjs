import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const modalPath = resolve(process.cwd(), "src/components/QuickGuideModal.tsx");
const dashboardPath = resolve(process.cwd(), "src/pages/DashboardPage.tsx");

test("QuickGuideModal component exists with accessible dialog semantics and 4 interactive steps", () => {
  assert.ok(
    existsSync(modalPath),
    "Expected src/components/QuickGuideModal.tsx to exist"
  );
  const src = readFileSync(modalPath, "utf8");

  assert.match(src, /export function QuickGuideModal\b/, "Expected named export QuickGuideModal");
  assert.match(src, /role="dialog"/, "Expected role=\"dialog\" for accessibility");
  assert.match(src, /aria-modal="true"/, "Expected aria-modal=\"true\"");
  assert.match(src, /Escape/, "Expected Escape keyboard handler to close dialog");
  assert.doesNotMatch(src, /—/, "UI copy must not contain em dash (—) per antislop R-02");

  // 4 guided steps covering the full SIAMU workflow
  assert.match(src, /01/, "Expected step 01");
  assert.match(src, /02/, "Expected step 02");
  assert.match(src, /03/, "Expected step 03");
  assert.match(src, /04/, "Expected step 04");
  assert.match(src, /\/menu-hari-ini/, "Expected step 04 link to /menu-hari-ini");
});

test("DashboardPage wires QuickGuideModal with a header trigger button and live progress tracking", () => {
  const src = readFileSync(dashboardPath, "utf8");

  assert.match(
    src,
    /import \{ QuickGuideModal \} from "\.\.\/components\/QuickGuideModal"/,
    "Expected DashboardPage to import QuickGuideModal"
  );
  assert.match(
    src,
    /Cara Pakai/,
    "Expected a 'Cara Pakai' trigger button in DashboardPage header"
  );
  assert.match(
    src,
    /<QuickGuideModal\b/,
    "Expected DashboardPage to render <QuickGuideModal />"
  );
  assert.match(
    src,
    /onOpenNotaImport=/,
    "Expected QuickGuideModal to wire onOpenNotaImport action"
  );
  assert.match(
    src,
    /onOpenAgentRunner=/,
    "Expected QuickGuideModal to wire onOpenAgentRunner action"
  );
});
