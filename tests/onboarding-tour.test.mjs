import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const tourPath = resolve(process.cwd(), "src/components/OnboardingTour.tsx");
const dashboardPath = resolve(process.cwd(), "src/pages/DashboardPage.tsx");
const dropdownPath = resolve(
  process.cwd(),
  "src/components/DashboardMenuDropdown.tsx"
);
const guidePath = resolve(process.cwd(), "src/components/QuickGuideModal.tsx");
const pandaAssetPath = resolve(process.cwd(), "public/images/panda-tour.webp");

test("OnboardingTour provides coach marks spotlight, panda mascot, clean step badge without stars, keyboard nav, and persistence", () => {
  const src = readFileSync(tourPath, "utf8");

  assert.ok(
    existsSync(pandaAssetPath),
    "Expected public/images/panda-tour.webp mascot asset to exist"
  );
  assert.match(src, /DASHBOARD_TOUR_STEPS/, "Expected DASHBOARD_TOUR_STEPS");
  assert.match(
    src,
    /siamu_onboarding_tour_v1:/,
    "Expected per-account localStorage prefix for onboarding tour persistence"
  );
  assert.match(
    src,
    /\/images\/panda-tour\.webp/,
    "Expected panda illustration rendered in OnboardingTour tooltip"
  );
  assert.doesNotMatch(
    src,
    /\bSparkle\b/,
    "Step badge must not include star/Sparkle icons"
  );
  assert.match(
    src,
    /0 0 0 9999px rgba\(0, 0, 0,/,
    "Expected lightweight box-shadow coach mark spotlight overlay"
  );
  assert.match(src, /role="dialog"/, "Expected accessible dialog semantics");
  assert.match(src, /e\.key === "Escape"/, "Expected Escape to dismiss tour");
  assert.match(
    src,
    /e\.key === "ArrowRight"/,
    "Expected ArrowRight to advance tour"
  );
  assert.match(
    src,
    /e\.key === "ArrowLeft"/,
    "Expected ArrowLeft to go back in tour"
  );
  assert.match(
    src,
    /motion-reduce:transition-none/,
    "Expected reduced-motion safeguard on spotlight & tooltip transitions"
  );
  assert.match(
    src,
    /window\.visualViewport/,
    "Expected visualViewport support for crisp mobile browser positioning"
  );
  assert.match(
    src,
    /isTallOnMobile/,
    "Expected tall-card mobile bottom docking logic so tooltip stays readable on phones"
  );
});

test("DashboardPage exposes replay button, all 6 data-tour targets, and waits for skeleton before auto-triggering", () => {
  const dashSrc = readFileSync(dashboardPath, "utf8");
  const dropdownSrc = readFileSync(dropdownPath, "utf8");
  const guideSrc = readFileSync(guidePath, "utf8");

  const expectedTargets = [
    "scan-nota",
    "stok-search",
    "kalkulator-hpp",
    "agen-ai",
    "approval-gates",
  ];
  for (const target of expectedTargets) {
    assert.match(
      dashSrc,
      new RegExp(`data-tour="${target}"`),
      `Expected data-tour="${target}" in DashboardPage`
    );
  }

  assert.match(
    dropdownSrc,
    /data-tour="menu-dropdown"/,
    'Expected data-tour="menu-dropdown" in DashboardMenuDropdown'
  );
  assert.match(
    dashSrc,
    /Ulang Tur/,
    "DashboardPage header should include a 1-click Ulang Tur replay button for testing"
  );
  assert.match(
    dashSrc,
    /if \(showLiveSkeleton\) return;[\s\S]*?hasCompletedOnboardingTour\(user\.id\)/,
    "DashboardPage should wait until skeleton finishes before auto-starting tour for first-time login"
  );
  assert.match(
    guideSrc,
    /Mulai Tur Interaktif/,
    "QuickGuideModal should include a button to replay the interactive tour"
  );
});
