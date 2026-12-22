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
