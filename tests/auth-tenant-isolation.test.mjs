import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const authCtxPath = resolve(process.cwd(), "src/context/AuthContext.tsx");
const warungCtxPath = resolve(process.cwd(), "src/context/WarungContext.tsx");
const dashboardPath = resolve(process.cwd(), "src/pages/DashboardPage.tsx");
const opsPath = resolve(process.cwd(), "src/pages/OperationsPage.tsx");
const publicMenuPath = resolve(process.cwd(), "src/pages/PublicMenuPage.tsx");

test("WarungContext does not leak demo seed data during initial login sync and pages render lightweight skeletons", () => {
  const warungSrc = readFileSync(warungCtxPath, "utf8");
  const dashSrc = readFileSync(dashboardPath, "utf8");
  const opsSrc = readFileSync(opsPath, "utf8");
  const pubSrc = readFileSync(publicMenuPath, "utf8");

  assert.match(
    warungSrc,
    /const isInitialLiveLoading = isAuthenticated && syncedUserId !== userId;/,
    "WarungContext must compute isInitialLiveLoading synchronously so frame 0 never flashes dummy data"
  );
  assert.match(
    warungSrc,
    /const useLiveCollections = dataSource === "live" \|\| isInitialLiveLoading;/,
    "WarungContext must withhold demo collections while initial live sync is pending"
  );
  assert.match(
    dashSrc,
    /showLiveSkeleton[\s\S]*?aria-label="Memuat daftar stok"[\s\S]*?animate-pulse/,
    "DashboardPage should render a lightweight animate-pulse skeleton instead of dummy data on login"
  );
  assert.match(
    opsSrc,
    /isInitialLiveLoading[\s\S]*?aria-label="Memuat data operasional warung"[\s\S]*?animate-pulse/,
    "OperationsPage should render a lightweight animate-pulse skeleton while initial live sync runs"
  );
  assert.match(
    pubSrc,
    /isInitialLiveLoading[\s\S]*?aria-label="Memuat menu publik"[\s\S]*?animate-pulse/,
    "PublicMenuPage should render a lightweight animate-pulse skeleton while initial live sync runs"
  );
});

test("WarungContext does not leak demo seed data when live mode returns empty lists and resets on user switch", () => {
  const src = readFileSync(warungCtxPath, "utf8");

  assert.doesNotMatch(
    src,
    /dataSource === "live" && liveIngredientsAdapted\.length > 0/,
    "Live ingredients must not fall back to demo seed when empty"
  );
  assert.doesNotMatch(
    src,
    /dataSource === "live" && liveRecipesAdapted\.length > 0/,
    "Live recipes must not fall back to demo seed when empty"
  );
  assert.doesNotMatch(
    src,
    /dataSource === "live" && liveSuppliersAdapted\.length > 0/,
    "Live suppliers must not fall back to demo seed when empty"
  );
  assert.match(
    src,
    /prevUserIdRef/,
    "WarungContext should track user?.id changes to reset state and resync when switching accounts"
  );
  assert.match(
    src,
    /setPublishedKonten\(null\)/,
    "WarungContext should clear cached publishedKonten when account changes"
  );
});

test("AuthContext clears React Query cache on login, register, logout, and session expiry", () => {
  const src = readFileSync(authCtxPath, "utf8");
  const clearCalls = src.match(/queryClient\.clear\(\)/g) ?? [];
  assert.ok(
    clearCalls.length >= 4,
    `Expected queryClient.clear() in login, register, logout, and authExpired (found ${clearCalls.length})`
  );
});

test("DashboardPage and OperationsPage avoid demo seed fallback in live mode and hardcoded WARUNG_PROFILE in live UI", () => {
  const dashSrc = readFileSync(dashboardPath, "utf8");
  const opsSrc = readFileSync(opsPath, "utf8");

  assert.doesNotMatch(
    dashSrc,
    /Siap santap hari ini di \{WARUNG_PROFILE\.nama\}/,
    "DashboardPage promo preview should use dynamic warungProfile.nama"
  );
  assert.match(
    dashSrc,
    /Siap santap hari ini di \{warungProfile\.nama\}/,
    "Expected warungProfile.nama in DashboardPage Gate 3 preview"
  );
  assert.doesNotMatch(
    opsSrc,
    /!isDemoMode && liveBatches\.length > 0/,
    "OperationsPage batchOptions must not fall back to demo seed when live mode is empty"
  );
  assert.doesNotMatch(
    opsSrc,
    /!isDemoMode && liveMenus\.length > 0/,
    "OperationsPage menuOptions must not fall back to demo seed when live mode is empty"
  );
  assert.doesNotMatch(
    opsSrc,
    /useState\(WARUNG_PROFILE\.nama\)/,
    "OperationsPage Tab 5 should not hardcode WARUNG_PROFILE.nama as live default"
  );
});

test("Zero-quantity stock items (0 gram / 0 pcs) are hidden from Stok & Anti-Limbah and active batch list", () => {
  const adapterSrc = readFileSync(
    resolve(process.cwd(), "src/lib/siamuAdapters.ts"),
    "utf8"
  );
  const dashSrc = readFileSync(dashboardPath, "utf8");
  const opsSrc = readFileSync(opsPath, "utf8");

  const adapterFilters = adapterSrc.match(/\.filter\(\(item\) => item\.stok > 0\)/g) ?? [];
  assert.ok(
    adapterFilters.length >= 2,
    "adaptLiveIngredients should filter out zero-stock items in both stokItems and bahanList branches"
  );
  assert.match(
    dashSrc,
    /ingredients\.filter\(\(i\) => i\.stok > 0\)/,
    "DashboardPage Stok & Anti-Limbah should exclude zero-stock items"
  );
  assert.match(
    opsSrc,
    /liveBatches\s*\.filter\(\(b\) => \(b\.qtyTersisa \?\? b\.qtySisa \?\? 0\) > 0\)/,
    "OperationsPage active batches should exclude zero-quantity batches"
  );
});

test("AuthPage formats register phone input in 4-digit hyphenated groups (e.g. 0897-8928-9329)", () => {
  const authPageSrc = readFileSync(
    resolve(process.cwd(), "src/pages/AuthPage.tsx"),
    "utf8"
  );

  assert.match(
    authPageSrc,
    /function formatPhoneByFourDigits[\s\S]*?replace\(\/\\D\/g, ""\)[\s\S]*?match\(\/\.\{1,4\}\/g\)\?\.join\("-"\)/,
    "AuthPage should format phone digits into 4-digit hyphen-separated groups"
  );
  assert.match(
    authPageSrc,
    /id="reg-kontak"[\s\S]*?setRegKontak\(formatPhoneByFourDigits\(e\.target\.value\)\)/,
    "Register kontak input should auto-format on change"
  );
});
