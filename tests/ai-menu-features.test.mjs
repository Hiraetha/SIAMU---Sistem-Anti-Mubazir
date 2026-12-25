import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apiClientSrc = fs.readFileSync(
  path.join(root, "src", "lib", "apiClient.ts"),
  "utf8"
);
const siamuApiSrc = fs.readFileSync(
  path.join(root, "src", "lib", "siamuApi.ts"),
  "utf8"
);
const agentModalSrc = fs.readFileSync(
  path.join(root, "src", "components", "AgentRunnerModal.tsx"),
  "utf8"
);
const menuAiPanelSrc = fs.readFileSync(
  path.join(root, "src", "components", "MenuAiDetailPanel.tsx"),
  "utf8"
);
const opsPageSrc = fs.readFileSync(
  path.join(root, "src", "pages", "OperationsPage.tsx"),
  "utf8"
);

test("Feature 1: Generator Resep Baru dari Stok/FEFO endpoint, preview fields, and Master Menu save flow", () => {
  assert.match(siamuApiSrc, /\/agent\/resep\/generate/);
  assert.match(siamuApiSrc, /putResep/);
  assert.match(siamuApiSrc, /estimasiHppPerPorsiRp/);
  assert.match(siamuApiSrc, /saranHargaJualRp/);
  assert.match(agentModalSrc, /Buat Ide Resep dari Stok/);
  assert.match(agentModalSrc, /Simpan ke Master Menu/);
  assert.match(agentModalSrc, /draft\.namaMenu/);
  assert.match(agentModalSrc, /draft\.estimasiHppPerPorsiRp/);
  assert.match(agentModalSrc, /draft\.saranHargaJualRp/);
  assert.match(agentModalSrc, /risetReferensi/);
});

test("Feature 2: Generate Langkah Memasak in menu detail panel", () => {
  assert.match(siamuApiSrc, /\/langkah-masak\/generate/);
  assert.match(menuAiPanelSrc, /Buat Panduan Masak/);
  assert.match(menuAiPanelSrc, /agentApi\.generateLangkahMasak/);
  assert.match(opsPageSrc, /MenuAiDetailPanel/);
});

test("Feature 3: Generate Foto Menu AI with async=true polling and Bearer JWT blob fetch", () => {
  assert.match(apiClientSrc, /export async function apiFetchBlob/);
  assert.match(siamuApiSrc, /\/foto\/generate/);
  assert.match(menuAiPanelSrc, /warung_modern/);
  assert.match(menuAiPanelSrc, /studio_cerah/);
  assert.match(menuAiPanelSrc, /flat_lay/);
  assert.match(menuAiPanelSrc, /async:\s*true/);
  assert.match(menuAiPanelSrc, /fotoStatus === "selesai"/);
  assert.match(menuAiPanelSrc, /apiFetchBlob/);
});

test("Feature 4: Riset Pasar / Tren Resep via Web Browsing endpoint and UI", () => {
  assert.match(siamuApiSrc, /\/agent\/riset-web/);
  assert.match(agentModalSrc, /harga_pasar/);
  assert.match(agentModalSrc, /pesaing/);
  assert.match(agentModalSrc, /resep_tren/);
  assert.match(agentModalSrc, /umum/);
  assert.match(agentModalSrc, /Jalankan Riset Web/);
  assert.match(agentModalSrc, /agentApi\.risetWeb/);
});

test("Structured langkahMasak objects and live toolCalls (namaTool/durasiMs) render cleanly without [object Object]", () => {
  const langkahHelperSrc = fs.readFileSync(
    path.join(root, "src", "lib", "langkahMasak.ts"),
    "utf8"
  );
  assert.match(langkahHelperSrc, /export function normalizeLangkahMasak/);
  assert.match(langkahHelperSrc, /export function toLangkahMasakPayload/);
  assert.match(langkahHelperSrc, /obj\.instruksi/);
  assert.match(langkahHelperSrc, /obj\.judul/);
  assert.match(langkahHelperSrc, /obj\.durasiMenit/);
  assert.match(agentModalSrc, /normalizeLangkahMasak/);
  assert.match(agentModalSrc, /toLangkahMasakPayload/);
  assert.match(agentModalSrc, /tc\.namaTool/);
  assert.match(agentModalSrc, /tc\.durasiMs/);
  assert.match(menuAiPanelSrc, /normalizeLangkahMasak/);
});
