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

test("NotaImportModal CSV tab and staging support downloadable CSV file output", () => {
  const src = readModal();
  assert.match(
    src,
    /text\/csv/,
    "CSV feature should create a text/csv Blob for file download"
  );
  assert.match(
    src,
    /\.download\s*=/,
    "CSV download helper should trigger a real file download"
  );
  assert.match(
    src,
    /Unduh .*CSV/i,
    "Should render a clear 'Unduh ... CSV' download button"
  );
  assert.match(
    src,
    /accept="\.csv,text\/csv"/,
    "CSV tab should also allow uploading a .csv file"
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
