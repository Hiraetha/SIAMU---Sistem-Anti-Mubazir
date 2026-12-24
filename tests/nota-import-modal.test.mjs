import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const modalPath = path.join(root, "src", "components", "NotaImportModal.tsx");

function readModal() {
  return fs.readFileSync(modalPath, "utf8");
}

test("NotaImportModal removes developer jargon on fallback text label", () => {
  const src = readModal();
  assert.doesNotMatch(
    src,
    /Teks Fallback Opsional/i,
    "Should not show developer jargon 'Teks Fallback Opsional'"
  );
  assert.doesNotMatch(
    src,
    /tanpa API key/i,
    "Should not mention 'tanpa API key' in user-facing UI"
  );
  assert.match(
    src,
    /Catatan Tambahan Nota \(Opsional\)/i,
    "Should show friendly label 'Catatan Tambahan Nota (Opsional)'"
  );
});

test("NotaImportModal uses custom drag-and-drop upload area instead of raw native file input", () => {
  const src = readModal();
  assert.match(
    src,
    /<input[^>]*id="nota-file"[\s\S]{0,400}className="sr-only"/,
    "Native file input should be visually hidden (sr-only) inside a custom dropzone"
  );
  assert.match(
    src,
    /onDrop=/,
    "Foto Nota upload area should support drag-and-drop (onDrop)"
  );
  assert.match(
    src,
    /tarik foto nota|Pilih Foto Nota/i,
    "Upload dropzone should clearly instruct users where to drop or pick the file"
  );
});

test("NotaImportModal CSV follows FR-CSV-01..04 (user input, blank template download, 2 MB limit, no staging CSV output)", () => {
  const src = readModal();
  assert.match(
    src,
    /text\/csv/,
    "CSV template download should create a text/csv Blob"
  );
  assert.match(
    src,
    /\.download\s*=/,
    "CSV template download should trigger a real file download"
  );
  assert.match(
    src,
    /Unduh Templat CSV/i,
    "Should label the download button as 'Unduh Templat CSV'"
  );
  assert.doesNotMatch(
    src,
    /Unduh Output CSV|handleDownloadStagedCsv/i,
    "Staging/agent view must NOT export CSV output (only Audit Log exports CSV)"
  );
  assert.match(
    src,
    /MAX_CSV_BYTES\s*=\s*2\s*\*\s*1024\s*\*\s*1024/,
    "CSV upload should enforce a 2 MB maximum file size limit"
  );
  assert.match(
    src,
    /UTF-8/i,
    "CSV dropzone should state UTF-8 format requirement"
  );
  assert.match(
    src,
    /accept="\.xlsx,\.csv,text\/csv/,
    "CSV tab should accept both .xlsx and .csv files"
  );
  assert.match(
    src,
    /Unduh Templat Excel \(\.xlsx\)/i,
    "Should offer styled Excel (.xlsx) template download button"
  );
  assert.match(
    src,
    /parseStokExcelToCsv/,
    "Should convert uploaded .xlsx files into clean CSV via exceljs helper"
  );
  assert.match(
    src,
    /sep=;/,
    "CSV template should include Excel 'sep=;' directive so columns split cleanly in Excel on any locale"
  );
  assert.match(
    src,
    /namaBahan;qty;satuan;hargaTotal;tglKedaluwarsa/,
    "CSV template header should use semicolon delimiter matching sep=;"
  );
  assert.match(
    src,
    /stripCsvExcelDirective/,
    "CSV reader should strip Excel 'sep=;' directive before sending to backend"
  );
  assert.match(
    src,
    /tidak dibuat otomatis/i,
    "Staging should clarify that unmatched ingredients are not auto-created in Master Bahan"
  );
});

test("NotaImportModal clears stale status/error banners cleanly and distinguishes error styling", () => {
  const src = readModal();
  assert.match(
    src,
    /bg-red-50|text-red-700/,
    "Error alert banner should have distinct red error styling"
  );
  // Switching tabs should clear errorMsg and statusMsg
  assert.match(
    src,
    /setTab\(id\);[\s\S]{0,120}setErrorMsg\(""\);[\s\S]{0,120}setStatusMsg\(""\);/,
    "Switching tabs should clear stale errorMsg and statusMsg"
  );
});

test("stokTemplateExcel builds styled Spring-Mint Excel workbook and parses .xlsx back to CSV", () => {
  const excelHelperPath = path.join(root, "src", "lib", "stokTemplateExcel.ts");
  assert.ok(fs.existsSync(excelHelperPath), "stokTemplateExcel.ts should exist");
  const helperSrc = fs.readFileSync(excelHelperPath, "utf8");
  assert.match(helperSrc, /import\("exceljs"\)/, "Should lazy-load exceljs");
  assert.match(helperSrc, /FF00F0A0/, "Header row should use Spring-Mint fill FF00F0A0");
  assert.match(helperSrc, /FFECFFE0/, "Input rows should use subtle Mint Canvas zebra fill FFECFFE0");
  assert.match(helperSrc, /Panduan Pengisian/, "Workbook should include Panduan Pengisian guide sheet");
  assert.match(helperSrc, /parseStokExcelToCsv/, "Should export parseStokExcelToCsv helper");
});
