import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const dropdownPath = resolve(
  process.cwd(),
  "src/components/DashboardMenuDropdown.tsx"
);
const opsPath = resolve(process.cwd(), "src/pages/OperationsPage.tsx");

test("DashboardMenuDropdown uses ForkKnife food icon for Menu Publik and red hover for Keluar dari Akun", () => {
  const src = readFileSync(dropdownPath, "utf8");

  assert.match(
    src,
    /\bForkKnife\b/,
    "Expected ForkKnife food icon to be imported and used for Menu Publik"
  );

  const menuPublikBlock = src.match(
    /to="\/menu-hari-ini"[\s\S]*?Menu Publik/
  );
  assert.ok(menuPublikBlock, "Expected Menu Publik link block");
  assert.match(
    menuPublikBlock[0],
    /<ForkKnife\b/,
    "Expected <ForkKnife /> icon inside Menu Publik dropdown item"
  );

  const logoutBlock = src.match(
    /onLogout\(\);[\s\S]*?Keluar dari Akun/
  );
  assert.ok(logoutBlock, "Expected Keluar dari Akun button block");
  assert.match(
    logoutBlock[0],
    /\bhover:text-red-600\b/,
    "Expected red hover text (hover:text-red-600) on Keluar dari Akun button"
  );
  assert.match(
    logoutBlock[0],
    /\bhover:bg-red-50\b/,
    "Expected subtle red hover background (hover:bg-red-50) on Keluar dari Akun button"
  );
});

test("OperationsPage Tab 5 uses friendly form inputs instead of raw JSON textarea and hides raw API endpoint jargon", () => {
  const src = readFileSync(opsPath, "utf8");

  assert.doesNotMatch(
    src,
    /Konfigurasi JSON/,
    "Tab 5 should not show raw 'Konfigurasi JSON' label"
  );
  assert.doesNotMatch(
    src,
    /id="pengaturan-json"/,
    "Tab 5 should not render raw JSON textarea"
  );
  assert.doesNotMatch(
    src,
    /GET\/PATCH \/api\/v1\/pengaturan/,
    "Tab 5 should not expose raw GET/PATCH /api/v1/pengaturan text"
  );
  assert.doesNotMatch(
    src,
    /GET \/api\/v1\/audit/,
    "Tab 5 should not expose raw GET /api/v1/audit endpoint jargon"
  );

  // Friendly form inputs exist
  assert.match(src, /id="cfg-nama-warung"/, "Expected Nama Warung input");
  assert.match(src, /id="cfg-alamat-warung"/, "Expected Alamat Warung input");
  assert.match(src, /id="cfg-jam-buka"/, "Expected Jam Buka input");
  assert.match(src, /id="cfg-ambang-hari"/, "Expected Ambang Bahan Kritis input");
});
