import type { CellValue } from "exceljs";

export const STOK_CSV_HEADERS = [
  "namaBahan",
  "qty",
  "satuan",
  "hargaTotal",
  "tglKedaluwarsa",
] as const;

export const STOK_TEMPLATE_FILENAME = "templat-impor-stok-siamu.xlsx";

const TEMPLATE_INPUT_ROWS = 15;

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function formatDateIso(date: Date): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function normalizeCellValue(value: CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return formatDateIso(value);
  if (typeof value === "object") {
    if ("result" in value && value.result !== undefined && value.result !== null) {
      return normalizeCellValue(value.result as CellValue);
    }
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text ?? "").join("").trim();
    }
    if ("text" in value && typeof value.text === "string") {
      return value.text.trim();
    }
    return "";
  }
  return String(value).trim();
}

async function loadExcelJs() {
  const mod = await import("exceljs");
  return mod.default ?? mod;
}

export async function buildStokTemplateXlsxBuffer(): Promise<ArrayBuffer> {
  const ExcelJS = await loadExcelJs();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SIAMU";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Impor Stok", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = [
    { header: "namaBahan", key: "namaBahan", width: 28 },
    { header: "qty", key: "qty", width: 14 },
    { header: "satuan", key: "satuan", width: 16 },
    { header: "hargaTotal", key: "hargaTotal", width: 20 },
    { header: "tglKedaluwarsa", key: "tglKedaluwarsa", width: 22 },
  ];

  // Styled Spring-Mint header row
  const headerRow = sheet.getRow(1);
  headerRow.height = 30;
  headerRow.eachCell((cell, colNumber) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF00F0A0" },
    };
    cell.font = {
      name: "Calibri",
      size: 11,
      bold: true,
      color: { argb: "FF000000" },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: colNumber === 1 ? "left" : "center",
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF111827" } },
      left: { style: "thin", color: { argb: "FF111827" } },
      right: { style: "thin", color: { argb: "FF111827" } },
      bottom: { style: "medium", color: { argb: "FF111827" } },
    };
  });

  sheet.autoFilter = "A1:E1";

  // 15 blank styled input rows with soft zebra striping
  for (let rowIdx = 2; rowIdx <= TEMPLATE_INPUT_ROWS + 1; rowIdx += 1) {
    const row = sheet.getRow(rowIdx);
    row.height = 24;
    const isEvenStripe = rowIdx % 2 === 0;
    const fillArgb = isEvenStripe ? "FFECFFE0" : "FFFFFFFF";

    for (let colIdx = 1; colIdx <= STOK_CSV_HEADERS.length; colIdx += 1) {
      const cell = row.getCell(colIdx);
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: fillArgb },
      };
      cell.font = {
        name: "Calibri",
        size: 11,
        color: { argb: "FF111827" },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFD1D5DB" } },
        left: { style: "thin", color: { argb: "FFD1D5DB" } },
        right: { style: "thin", color: { argb: "FFD1D5DB" } },
        bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
      };
      if (colIdx === 1) {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      } else if (colIdx === 2) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "0.##";
      } else if (colIdx === 3) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
      } else if (colIdx === 4) {
        cell.alignment = { vertical: "middle", horizontal: "right" };
        cell.numFmt = "#,##0";
      } else if (colIdx === 5) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.numFmt = "yyyy-mm-dd";
      }
    }
  }

  // Sheet 2: Quick filling guide (ignored during import)
  const guide = workbook.addWorksheet("Panduan Pengisian");
  guide.columns = [
    { header: "Kolom", key: "kolom", width: 20 },
    { header: "Keterangan", key: "ket", width: 42 },
    { header: "Contoh Isi", key: "contoh", width: 22 },
  ];
  const guideHeader = guide.getRow(1);
  guideHeader.height = 28;
  guideHeader.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF111827" },
    };
    cell.font = {
      name: "Calibri",
      size: 11,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    cell.alignment = { vertical: "middle", horizontal: "left" };
  });

  const guideRows = [
    ["namaBahan", "Nama bahan sesuai Master Bahan", "Dada Ayam Fillet"],
    ["qty", "Jumlah pembelian (angka)", "2"],
    ["satuan", "Satuan kemasan/beli (kg, gram, liter, pcs, ikat)", "kg"],
    ["hargaTotal", "Total harga beli dalam Rupiah (tanpa titik/Rp)", "92000"],
    ["tglKedaluwarsa", "Tanggal kedaluwarsa format YYYY-MM-DD", "2026-12-25"],
  ];

  guideRows.forEach((values, index) => {
    const row = guide.addRow(values);
    row.height = 22;
    const fillArgb = index % 2 === 0 ? "FFECFFE0" : "FFFFFFFF";
    row.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: fillArgb },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFD1D5DB" } },
        left: { style: "thin", color: { argb: "FFD1D5DB" } },
        right: { style: "thin", color: { argb: "FFD1D5DB" } },
        bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
      };
      cell.alignment = { vertical: "middle", horizontal: "left" };
    });
  });

  const raw = await workbook.xlsx.writeBuffer();
  if (raw instanceof ArrayBuffer) return raw;
  const u8 = new Uint8Array(raw as ArrayLike<number>);
  return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
}

export async function downloadStokTemplateXlsx(): Promise<void> {
  const buffer = await buildStokTemplateXlsxBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = STOK_TEMPLATE_FILENAME;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function parseStokExcelToCsv(buffer: ArrayBuffer): Promise<string> {
  const ExcelJS = await loadExcelJs();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const sheet =
    workbook.getWorksheet("Impor Stok") ?? workbook.worksheets[0];
  if (!sheet) {
    throw new Error("File Excel tidak memiliki lembar kerja (worksheet).");
  }

  const lines: string[] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const cells: string[] = [];
    for (let colIdx = 1; colIdx <= STOK_CSV_HEADERS.length; colIdx += 1) {
      cells.push(normalizeCellValue(row.getCell(colIdx).value));
    }
    const hasAnyValue = cells.some((c) => c.length > 0);
    if (hasAnyValue) {
      lines.push(cells.map(escapeCsvCell).join(","));
    }
  });

  return lines.join("\n");
}
