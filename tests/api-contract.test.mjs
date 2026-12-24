import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const apiClientSource = readFileSync(
  resolve(process.cwd(), "src/lib/apiClient.ts"),
  "utf8"
);
const siamuApiSource = readFileSync(
  resolve(process.cwd(), "src/lib/siamuApi.ts"),
  "utf8"
);

test("apiClient supports Bearer JWT, auto-refresh 401, Idempotency-Key, If-Match, and x-agent-run-id", () => {
  assert.match(apiClientSource, /Authorization/);
  assert.match(apiClientSource, /Bearer /);
  assert.match(apiClientSource, /Idempotency-Key/);
  assert.match(apiClientSource, /If-Match/);
  assert.match(apiClientSource, /x-agent-run-id/);
  assert.match(apiClientSource, /\/auth\/refresh/);
  assert.match(apiClientSource, /res\.status === 401/);
  assert.match(apiClientSource, /https:\/\/siamu-api\.yushaanet\.web\.id\/api\/v1/);
});

test("siamuApi covers all 15 backend API modules and key endpoints from live OpenAPI spec", () => {
  const requiredPaths = [
    "/auth/register",
    "/auth/login",
    "/auth/refresh",
    "/auth/logout",
    "/auth/me",
    "/auth/users",
    "/status",
    "/dashboard",
    "/pengaturan",
    "/audit",
    "/audit/verify",
    "/approval",
    "/putusan",
    "/bahan",
    "/alias",
    "/konversi",
    "/menu",
    "/resep",
    "/supplier",
    "/harga",
    "/impor-stok",
    "/baris/",
    "/konfirmasi",
    "/tolak",
    "/stok",
    "/stok/batch",
    "/stok/mutasi",
    "/stok/kedaluwarsa/buang",
    "/hpp/hitung",
    "/hpp/snapshot",
    "/menu-harian/saran",
    "/menu-harian",
    "/item",
    "/realisasi",
    "/restock/hitung",
    "/opsi",
    "/pesanan/draft",
    "/ajukan-approval",
    "/kirim",
    "/penerimaan",
    "/batal",
    "/permintaan-ubah-harga",
    "/terapkan",
    "/konten-menu",
    "/publikasi",
    "/tandai-terbit",
    "/agent/run",
    "/agent/nota/ekstrak",
    "/agent/nota/upload",
    "/eksekusi",
  ];

  for (const fragment of requiredPaths) {
    assert.ok(
      siamuApiSource.includes(fragment),
      `Expected siamuApi.ts to cover endpoint fragment: ${fragment}`
    );
  }
});

test("Evaluasi Harian Adaptif (SRS-02) contract, SSE stream, and 7-type Component Registry are wired safely", () => {
  const kontrakEvalSource = readFileSync(
    resolve(process.cwd(), "src/lib/contracts/kontrak-evaluasi.ts"),
    "utf8"
  );
  const registrySource = readFileSync(
    resolve(process.cwd(), "src/components/evaluasi/QuestionRegistry.tsx"),
    "utf8"
  );
  const evalPageSource = readFileSync(
    resolve(process.cwd(), "src/pages/EvaluasiPage.tsx"),
    "utf8"
  );
  const saranCardsSource = readFileSync(
    resolve(process.cwd(), "src/components/evaluasi/SaranCards.tsx"),
    "utf8"
  );

  // SSE stream with fetch + Bearer + Last-Event-ID + SRS-02 error codes
  assert.match(apiClientSource, /openSseStream/);
  assert.match(apiClientSource, /Last-Event-ID/);
  assert.match(apiClientSource, /text\/event-stream/);
  assert.match(apiClientSource, /SESI_KEDALUWARSA/);
  assert.match(apiClientSource, /KONFLIK_VERSI/);

  // All EVALUASI_ENDPOINTS fragments present
  for (const ep of [
    "/api/v1/evaluasi",
    "/api/v1/evaluasi/aktif",
    "/api/v1/agen/run/",
    "/draf",
    "/jawab",
    "/terapkan",
    "/abaikan",
    "/api/v1/warung/pengaturan-evaluasi",
  ]) {
    assert.ok(
      kontrakEvalSource.includes(ep),
      `Expected kontrak-evaluasi.ts to include endpoint: ${ep}`
    );
  }

  // All 7 question types registered without dangerouslySetInnerHTML
  for (const tipe of [
    "PILIHAN_TUNGGAL",
    "PILIHAN_GANDA",
    "ANGKA",
    "YA_TIDAK",
    "WAKTU",
    "SKALA",
    "TEKS_PENDEK",
  ]) {
    assert.ok(
      registrySource.includes(`${tipe}:`),
      `Expected QUESTION_REGISTRY to register type: ${tipe}`
    );
  }
  assert.doesNotMatch(registrySource, /dangerouslySetInnerHTML/);
  assert.match(registrySource, /inputMode="numeric"/);
  assert.match(registrySource, /TIDAK_TAHU/);
  assert.match(registrySource, /LEWATI/);

  // Saran HARGA links to Approval Center while KUANTITAS applies directly
  assert.match(saranCardsSource, /Approval Center/);
  assert.match(saranCardsSource, /Terapkan ke Target Besok/);

  // Antislop copy check: no em dash in new Evaluasi UI files
  assert.doesNotMatch(registrySource, /—/);
  assert.doesNotMatch(evalPageSource, /—/);
  assert.doesNotMatch(saranCardsSource, /—/);
});
