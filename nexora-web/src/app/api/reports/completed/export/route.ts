import { NextResponse, connection, type NextRequest } from "next/server";
import ExcelJS from "exceljs";
import { AccountStatus, Role } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import {
  REPORT_MODE_LABEL,
  getCompletedShipmentsReport,
  normalizeDateParam,
} from "@/lib/completed-reports";
import {
  type CorporateColumnConfig,
  applyCorporateDataRow,
  applyCorporateHeaderBlock,
  applyCorporateTableHeader,
  applyCorporateTotalRow,
  applyPodHyperlinkCell,
  createCorporateWorksheet,
  formatWeightID,
  getJakartaDateSlugCompact,
  getRequestOrigin,
  sanitizeSlug,
} from "@/lib/excel-corporate";
import { prisma } from "@/lib/prisma";
import { formatDateTimeID, formatRupiah } from "@/lib/shipment-status";

function formatDateID(value: string): string {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

function buildColumns(isSuperAdmin: boolean): CorporateColumnConfig[] {
  const cols: CorporateColumnConfig[] = [
    { header: "No", key: "no", width: 11, align: "center" },
    { header: "Nomor Resi", key: "trackingNumber", width: 26, align: "left" },
  ];

  if (isSuperAdmin) {
    cols.push({
      header: "Ekspedisi",
      key: "tenantName",
      width: 28,
      align: "left",
    });
  }

  cols.push(
    {
      header: "Tanggal & Jam Selesai",
      key: "completedAt",
      width: 28,
      align: "left",
    },
    { header: "Pengirim", key: "senderName", width: 28, align: "left" },
    { header: "Penerima", key: "receiverName", width: 28, align: "left" },
    { header: "Kota Asal", key: "originCity", width: 22, align: "left" },
    { header: "Kota Tujuan", key: "destCity", width: 22, align: "left" },
    { header: "Moda", key: "modeLabel", width: 15, align: "center" },
    {
      header: "Berat (kg)",
      key: "weightKg",
      width: 19,
      align: "right",
      numFmt: "#,##0.0",
    },
    {
      header: "Ongkir (Rp)",
      key: "shippingCost",
      width: 24,
      align: "right",
      numFmt: '"Rp "#,##0',
    },
    { header: "Nama Kurir", key: "courierName", width: 26, align: "left" },
    { header: "Info Armada", key: "courierVehicle", width: 26, align: "left" },
    { header: "Bukti POD", key: "podProof", width: 20, align: "center" }
  );

  return cols;
}

export async function GET(request: NextRequest) {
  await connection();
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        role: true,
        status: true,
        tenantId: true,
        tenant: { select: { name: true, codePrefix: true } },
      },
    });

    if (
      !dbUser ||
      dbUser.status !== AccountStatus.ACTIVE ||
      (dbUser.role !== Role.ADMIN && dbUser.role !== Role.SUPER_ADMIN)
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const startDate = normalizeDateParam(searchParams.get("startDate"));
    const endDate = normalizeDateParam(searchParams.get("endDate"));
    const courierId = searchParams.get("courierId")?.trim() || undefined;
    const requestedTenantId = searchParams.get("tenantId")?.trim() || undefined;

    const effectiveTenantId =
      dbUser.role === Role.ADMIN ? dbUser.tenantId || "__NONE__" : requestedTenantId;

    const [{ rows, summary }, tenantRecord, courierRecord] = await Promise.all([
      getCompletedShipmentsReport({
        tenantId: effectiveTenantId,
        startDate,
        endDate,
        courierId,
      }),
      effectiveTenantId && effectiveTenantId !== "__NONE__"
        ? prisma.tenant.findUnique({
            where: { id: effectiveTenantId },
            select: { name: true, codePrefix: true },
          })
        : Promise.resolve(null),
      courierId
        ? prisma.user.findUnique({
            where: { id: courierId },
            select: { name: true },
          })
        : Promise.resolve(null),
    ]);

    const isSuperAdmin = dbUser.role === Role.SUPER_ADMIN;
    const baseUrl = getRequestOrigin(request);
    const columns = buildColumns(isSuperAdmin);

    const tenantLabel = isSuperAdmin
      ? tenantRecord?.name ?? "Semua Ekspedisi"
      : dbUser.tenant?.name ?? tenantRecord?.name ?? "Ekspedisi";

    const tenantCodePrefix =
      dbUser.tenant?.codePrefix ?? tenantRecord?.codePrefix ?? "";

    const periodLabel =
      startDate && endDate
        ? `${formatDateID(startDate)} – ${formatDateID(endDate)}`
        : startDate
          ? `Mulai ${formatDateID(startDate)}`
          : endDate
            ? `Sampai ${formatDateID(endDate)}`
            : "Semua Periode";

    const courierLabel = courierRecord?.name ? courierRecord.name : "Semua Kurir";
    const printedAtLabel = formatDateTimeID(new Date());

    const bannerTitle = !isSuperAdmin
      ? `${tenantLabel.toUpperCase()} — LAPORAN OPERASIONAL PAKET SELESAI`
      : tenantRecord
        ? `${tenantRecord.name.toUpperCase()} — LAPORAN PENGIRIMAN SELESAI`
        : "NEXORA LOGISTICS — LAPORAN PENGIRIMAN SELESAI";

    const workbook = new ExcelJS.Workbook();
    workbook.creator = isSuperAdmin ? "Nexora Platform" : tenantLabel;
    workbook.created = new Date();
    workbook.title = bannerTitle;

    const sheet = createCorporateWorksheet(
      workbook,
      "Laporan Paket Selesai",
      columns
    );

    applyCorporateHeaderBlock(sheet, columns.length, {
      title: bannerTitle,
      subtitle: `Ekspedisi: ${tenantLabel}  ·  Periode: ${periodLabel}  ·  Kurir: ${courierLabel}`,
      metadata: `Dicetak: ${printedAtLabel}  ·  Total: ${summary.totalCount.toLocaleString("id-ID")} paket  ·  ${formatWeightID(summary.totalWeightKg)} kg  ·  ${formatRupiah(summary.totalRevenue)}`,
    });

    const headerRowNumber = 5;
    applyCorporateTableHeader(sheet, columns, rows.length, headerRowNumber);

    const dataStartRow = 6;
    const podColNumber = columns.findIndex((c) => c.key === "podProof") + 1;

    rows.forEach((item, index) => {
      const rowNumber = dataStartRow + index;
      const rowData: Record<string, string | number> = {
        no: index + 1,
        trackingNumber: item.trackingNumber,
        completedAt: formatDateTimeID(item.completedAt),
        senderName: item.senderName,
        receiverName: item.receiverName,
        originCity: item.originCity,
        destCity: item.destCity,
        modeLabel: REPORT_MODE_LABEL[item.transportMode] ?? item.transportMode,
        weightKg: Number(item.weightKg.toFixed(1)),
        shippingCost: item.shippingCost,
        courierName: item.courierName || "Belum Ditugaskan",
        courierVehicle: item.courierVehicleInfo?.trim() || "-",
        podProof: "-",
      };

      if (isSuperAdmin) {
        rowData.tenantName = item.tenantName;
      }

      const excelRow = applyCorporateDataRow(
        sheet,
        rowNumber,
        index,
        columns,
        rowData,
        { boldKeys: ["trackingNumber"] }
      );

      applyPodHyperlinkCell(
        excelRow.getCell(podColNumber),
        item.hasProofPhoto,
        baseUrl,
        item.trackingNumber
      );
    });

    applyCorporateTotalRow(sheet, columns, {
      dataStartRow,
      dataRowCount: rows.length,
      labelColNumber: 2,
      labelText: `TOTAL (${summary.totalCount.toLocaleString("id-ID")} Paket)`,
      subtotalResultsByKey: {
        weightKg: Number(summary.totalWeightKg.toFixed(1)),
        shippingCost: summary.totalRevenue,
      },
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const compactDate = getJakartaDateSlugCompact();
    const filename = !isSuperAdmin
      ? `laporan-operasional-${sanitizeSlug(tenantCodePrefix, "tenant")}-${compactDate}.xlsx`
      : tenantRecord?.codePrefix
        ? `laporan-paket-selesai-${sanitizeSlug(tenantRecord.codePrefix, "tenant")}-${compactDate}.xlsx`
        : `laporan-paket-selesai-${compactDate}.xlsx`;

    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/reports/completed/export error:", error);
    return NextResponse.json(
      { error: "Gagal mengekspor laporan ke Excel" },
      { status: 500 }
    );
  }
}
