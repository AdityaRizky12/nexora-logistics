import type { NextRequest } from "next/server";
import type ExcelJS from "exceljs";

export type ExcelColumnAlign = "left" | "center" | "right";

export interface CorporateColumnConfig {
  header: string;
  key: string;
  width: number;
  align: ExcelColumnAlign;
  numFmt?: string;
}

export const EXCEL_FONT_NAME = "Calibri";

export const EXCEL_PALETTE = {
  white: "FFFFFFFF",
  zebra: "FFF8FAFC",
  headerFill: "FF1E293B",
  totalFill: "FFF1F5F9",
  brandOrange: "FFF25C05",
  inkPrimary: "FF0F172A",
  inkSecondary: "FF475569",
  inkMuted: "FF64748B",
  inkDisabled: "FF94A3B8",
  linkBlue: "FF2563EB",
  borderLight: "FFE2E8F0",
  borderStrong: "FF334155",
} as const;

export function columnNumberToLetter(colNumber: number): string {
  let n = colNumber;
  let result = "";
  while (n > 0) {
    const remainder = (n - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

export function getRequestOrigin(request: NextRequest): string {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedProto && forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  const host = request.headers.get("host");
  if (host) {
    const proto =
      host.includes("localhost") || host.startsWith("127.0.0.1") ? "http" : "https";
    return `${proto}://${host}`;
  }
  return request.nextUrl.origin;
}

export function getJakartaDateSlugCompact(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(date)
    .replace(/-/g, "");
}

export function sanitizeSlug(value?: string | null, fallback = "tenant"): string {
  const cleaned = (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || fallback;
}

export function formatWeightID(weightKg: number): string {
  return weightKg.toLocaleString("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  });
}

export function createCorporateWorksheet(
  workbook: ExcelJS.Workbook,
  sheetName: string,
  columns: CorporateColumnConfig[]
): ExcelJS.Worksheet {
  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ state: "frozen", ySplit: 5, showGridLines: false }],
    pageSetup: {
      orientation: "landscape",
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.4,
        right: 0.4,
        top: 0.5,
        bottom: 0.5,
        header: 0.2,
        footer: 0.2,
      },
    },
  });

  sheet.columns = columns.map((col) => ({
    key: col.key,
    width: col.width,
  }));

  return sheet;
}

export function applyWhiteBannerRow(
  sheet: ExcelJS.Worksheet,
  rowNumber: number,
  colCount: number,
  text: string,
  options: {
    height: number;
    size: number;
    bold?: boolean;
    italic?: boolean;
    color: string;
    bottomBorderColor?: string;
  }
): void {
  const lastColLetter = columnNumberToLetter(colCount);
  sheet.mergeCells(`A${rowNumber}:${lastColLetter}${rowNumber}`);
  const row = sheet.getRow(rowNumber);
  row.height = options.height;

  const cell = sheet.getCell(`A${rowNumber}`);
  cell.value = text;
  cell.font = {
    name: EXCEL_FONT_NAME,
    size: options.size,
    bold: Boolean(options.bold),
    italic: Boolean(options.italic),
    color: { argb: options.color },
  };
  cell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: EXCEL_PALETTE.white },
  };
  cell.alignment = {
    vertical: "middle",
    horizontal: "left",
    wrapText: false,
  };

  if (options.bottomBorderColor) {
    for (let c = 1; c <= colCount; c += 1) {
      row.getCell(c).border = {
        bottom: { style: "thin", color: { argb: options.bottomBorderColor } },
      };
    }
  }
}

export function applyCorporateHeaderBlock(
  sheet: ExcelJS.Worksheet,
  colCount: number,
  banner: {
    title: string;
    subtitle: string;
    metadata: string;
  }
): void {
  applyWhiteBannerRow(sheet, 1, colCount, banner.title, {
    height: 26,
    size: 14,
    bold: true,
    color: EXCEL_PALETTE.inkPrimary,
  });

  applyWhiteBannerRow(sheet, 2, colCount, banner.subtitle, {
    height: 18,
    size: 10,
    color: EXCEL_PALETTE.inkSecondary,
  });

  applyWhiteBannerRow(sheet, 3, colCount, banner.metadata, {
    height: 20,
    size: 9.5,
    italic: true,
    color: EXCEL_PALETTE.inkMuted,
    bottomBorderColor: EXCEL_PALETTE.brandOrange,
  });

  sheet.getRow(4).height = 10;
}

export function applyCorporateTableHeader(
  sheet: ExcelJS.Worksheet,
  columns: CorporateColumnConfig[],
  dataRowCount: number,
  headerRowNumber = 5
): void {
  const headerRow = sheet.getRow(headerRowNumber);
  headerRow.height = 30;

  columns.forEach((col, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = col.header;
    cell.font = {
      name: EXCEL_FONT_NAME,
      size: 10.5,
      bold: true,
      color: { argb: EXCEL_PALETTE.white },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: EXCEL_PALETTE.headerFill },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: "left",
      indent: 1,
    };
  });

  const lastDataRow =
    dataRowCount > 0 ? headerRowNumber + dataRowCount : headerRowNumber;

  sheet.autoFilter = {
    from: { row: headerRowNumber, column: 1 },
    to: { row: lastDataRow, column: columns.length },
  };
}

export function applyCorporateDataRow(
  sheet: ExcelJS.Worksheet,
  rowNumber: number,
  indexInData: number,
  columns: CorporateColumnConfig[],
  rowData: Record<string, string | number>,
  options?: {
    boldKeys?: string[];
  }
): ExcelJS.Row {
  const excelRow = sheet.getRow(rowNumber);
  excelRow.height = 24;
  const rowFillColor =
    indexInData % 2 === 1 ? EXCEL_PALETTE.zebra : EXCEL_PALETTE.white;
  const boldSet = new Set(options?.boldKeys ?? []);

  columns.forEach((col, colIndex) => {
    const cell = excelRow.getCell(colIndex + 1);
    cell.value = rowData[col.key] ?? "-";
    cell.font = {
      name: EXCEL_FONT_NAME,
      size: 10,
      bold: boldSet.has(col.key),
      color: { argb: EXCEL_PALETTE.inkPrimary },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: rowFillColor },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: col.align,
      indent: col.align === "left" ? 1 : 0,
    };
    if (col.numFmt) {
      cell.numFmt = col.numFmt;
    }
    cell.border = {
      top: { style: "thin", color: { argb: EXCEL_PALETTE.borderLight } },
      bottom: { style: "thin", color: { argb: EXCEL_PALETTE.borderLight } },
    };
  });

  return excelRow;
}

export function applyPodHyperlinkCell(
  cell: ExcelJS.Cell,
  hasProofPhoto: boolean,
  baseUrl: string,
  trackingNumber: string
): void {
  if (hasProofPhoto) {
    const photoUrl = `${baseUrl}/api/shipments/${encodeURIComponent(
      trackingNumber
    )}/pod-photo`;
    cell.value = {
      text: "Lihat Foto",
      hyperlink: photoUrl,
      tooltip: "Klik untuk membuka foto bukti pengiriman",
    };
    cell.font = {
      name: EXCEL_FONT_NAME,
      size: 10,
      underline: true,
      color: { argb: EXCEL_PALETTE.linkBlue },
    };
  } else {
    cell.value = "-";
    cell.font = {
      name: EXCEL_FONT_NAME,
      size: 10,
      color: { argb: EXCEL_PALETTE.inkDisabled },
    };
  }
}

export function applyCorporateTotalRow(
  sheet: ExcelJS.Worksheet,
  columns: CorporateColumnConfig[],
  options: {
    dataStartRow: number;
    dataRowCount: number;
    labelColNumber?: number;
    labelText: string;
    subtotalResultsByKey: Record<string, number>;
  }
): void {
  const {
    dataStartRow,
    dataRowCount,
    labelColNumber = 2,
    labelText,
    subtotalResultsByKey,
  } = options;

  const totalRowNumber = dataStartRow + dataRowCount;
  const dataEndRow = dataStartRow + dataRowCount - 1;
  const totalRow = sheet.getRow(totalRowNumber);
  totalRow.height = 26;

  columns.forEach((col, colIndex) => {
    const cell = totalRow.getCell(colIndex + 1);
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: EXCEL_PALETTE.totalFill },
    };
    cell.font = {
      name: EXCEL_FONT_NAME,
      size: 10.5,
      bold: true,
      color: { argb: EXCEL_PALETTE.inkPrimary },
    };
    cell.border = {
      top: { style: "thin", color: { argb: EXCEL_PALETTE.borderStrong } },
      bottom: { style: "double", color: { argb: EXCEL_PALETTE.borderStrong } },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: col.align,
      indent: col.align === "left" ? 1 : 0,
    };
    if (col.numFmt) {
      cell.numFmt = col.numFmt;
    }

    if (col.key in subtotalResultsByKey) {
      const colLetter = columnNumberToLetter(colIndex + 1);
      cell.value =
        dataRowCount > 0
          ? {
              formula: `SUBTOTAL(9,${colLetter}${dataStartRow}:${colLetter}${dataEndRow})`,
              result: subtotalResultsByKey[col.key],
            }
          : 0;
    }
  });

  totalRow.getCell(labelColNumber).value = labelText;
}
