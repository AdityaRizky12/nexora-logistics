import { NextResponse, connection, type NextRequest } from "next/server";
import ExcelJS from "exceljs";
import { AccountStatus, Role, ShipmentStatus } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import { REPORT_MODE_LABEL, normalizeDateParam } from "@/lib/completed-reports";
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
import {
  SHIPMENT_STATUS_META,
  formatDateTimeID,
  formatRupiah,
} from "@/lib/shipment-status";

const ACTIVE_SHIPMENT_STATUSES = new Set<ShipmentStatus>([
  ShipmentStatus.PENDING,
  ShipmentStatus.VERIFIED,
  ShipmentStatus.PICKED_UP,
  ShipmentStatus.IN_TRANSIT,
  ShipmentStatus.OUT_FOR_DELIVERY,
]);

const ACCOUNT_STATUS_LABEL: Record<AccountStatus, string> = {
  ACTIVE: "Aktif",
  PENDING_APPROVAL: "Menunggu Verifikasi",
  REJECTED: "Nonaktif",
};

const SHEET1_COLUMNS: CorporateColumnConfig[] = [
  { header: "No", key: "no", width: 10, align: "center" },
  { header: "Perusahaan Ekspedisi", key: "name", width: 28, align: "left" },
  { header: "Kode", key: "codePrefix", width: 12, align: "center" },
  { header: "Status", key: "statusLabel", width: 14, align: "center" },
  {
    header: "Jumlah Admin",
    key: "adminCount",
    width: 17,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Kurir Aktif",
    key: "activeCourierCount",
    width: 15,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Kurir Pending",
    key: "pendingCourierCount",
    width: 18,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Total Resi",
    key: "totalShipments",
    width: 15,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Dalam Proses",
    key: "inProgressShipments",
    width: 17,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Terkirim",
    key: "deliveredShipments",
    width: 14,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Kendala",
    key: "issueShipments",
    width: 14,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Total Berat (kg)",
    key: "totalWeightKg",
    width: 20,
    align: "right",
    numFmt: "#,##0.0",
  },
  {
    header: "Total Ongkir (Rp)",
    key: "totalRevenue",
    width: 24,
    align: "right",
    numFmt: '"Rp "#,##0',
  },
];

const SHEET2_COLUMNS: CorporateColumnConfig[] = [
  { header: "No", key: "no", width: 10, align: "center" },
  { header: "Nomor Resi", key: "trackingNumber", width: 25, align: "left" },
  { header: "Ekspedisi", key: "tenantName", width: 26, align: "left" },
  { header: "Status", key: "statusLabel", width: 20, align: "left" },
  { header: "Tanggal Dibuat", key: "createdAt", width: 26, align: "left" },
  { header: "Tanggal Selesai", key: "completedAt", width: 26, align: "left" },
  { header: "Pengirim", key: "senderName", width: 24, align: "left" },
  { header: "Penerima", key: "receiverName", width: 24, align: "left" },
  { header: "Kota Asal", key: "originCity", width: 20, align: "left" },
  { header: "Kota Tujuan", key: "destCity", width: 20, align: "left" },
  { header: "Moda", key: "modeLabel", width: 16, align: "center" },
  {
    header: "Berat (kg)",
    key: "weightKg",
    width: 17,
    align: "right",
    numFmt: "#,##0.0",
  },
  {
    header: "Ongkir (Rp)",
    key: "shippingCost",
    width: 23,
    align: "right",
    numFmt: '"Rp "#,##0',
  },
  { header: "Nama Kurir", key: "courierName", width: 24, align: "left" },
  { header: "Bukti POD", key: "podProof", width: 18, align: "center" },
];

const SHEET3_COLUMNS: CorporateColumnConfig[] = [
  { header: "No", key: "no", width: 10, align: "center" },
  { header: "Nama Kurir", key: "name", width: 26, align: "left" },
  { header: "Email", key: "email", width: 30, align: "left" },
  { header: "No. HP", key: "phone", width: 19, align: "left" },
  { header: "Ekspedisi", key: "tenantName", width: 26, align: "left" },
  { header: "Armada & Plat", key: "vehicleInfo", width: 26, align: "left" },
  { header: "Nomor SIM", key: "licenseNumber", width: 21, align: "left" },
  {
    header: "Status Akun",
    key: "accountStatusLabel",
    width: 23,
    align: "center",
  },
  {
    header: "Paket Aktif",
    key: "activePackages",
    width: 16,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Paket Selesai",
    key: "completedPackages",
    width: 17,
    align: "right",
    numFmt: "#,##0",
  },
];

function formatPeriodDateID(dateStr: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(`${dateStr}T12:00:00+07:00`));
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
      },
    });

    if (
      !dbUser ||
      dbUser.status !== AccountStatus.ACTIVE ||
      dbUser.role !== Role.SUPER_ADMIN
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const requestedTenantId = searchParams.get("tenantId")?.trim() || undefined;
    let startDate = normalizeDateParam(searchParams.get("startDate"));
    let endDate = normalizeDateParam(searchParams.get("endDate"));

    if (startDate && endDate && startDate > endDate) {
      [startDate, endDate] = [endDate, startDate];
    }

    const dateBounds: { gte?: Date; lte?: Date } = {};
    if (startDate) {
      dateBounds.gte = new Date(`${startDate}T00:00:00+07:00`);
    }
    if (endDate) {
      dateBounds.lte = new Date(`${endDate}T23:59:59.999+07:00`);
    }
    const shipmentDateWhere =
      dateBounds.gte || dateBounds.lte ? { createdAt: dateBounds } : undefined;

    const tenantFilterRecord = requestedTenantId
      ? await prisma.tenant.findUnique({
          where: { id: requestedTenantId },
          select: { id: true, name: true, codePrefix: true },
        })
      : null;

    if (requestedTenantId && !tenantFilterRecord) {
      return NextResponse.json(
        { error: "Perusahaan ekspedisi tidak ditemukan." },
        { status: 404 }
      );
    }

    const [tenants, shipments, couriers] = await Promise.all([
      prisma.tenant.findMany({
        where: tenantFilterRecord ? { id: tenantFilterRecord.id } : undefined,
        orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
        select: {
          id: true,
          name: true,
          codePrefix: true,
          isActive: true,
          users: {
            where: { role: { in: [Role.ADMIN, Role.COURIER] } },
            select: { role: true, status: true },
          },
          shipments: {
            where: shipmentDateWhere,
            select: {
              status: true,
              weightKg: true,
              shippingCost: true,
            },
          },
        },
      }),
      prisma.shipment.findMany({
        where: {
          ...(tenantFilterRecord ? { tenantId: tenantFilterRecord.id } : {}),
          ...(shipmentDateWhere ?? {}),
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          trackingNumber: true,
          senderName: true,
          receiverName: true,
          originCity: true,
          destCity: true,
          transportMode: true,
          status: true,
          weightKg: true,
          shippingCost: true,
          createdAt: true,
          deliveredAt: true,
          proofPhotoUrl: true,
          podImageUrl: true,
          tenant: {
            select: {
              name: true,
              codePrefix: true,
            },
          },
          courier: {
            select: {
              name: true,
            },
          },
        },
      }),
      prisma.user.findMany({
        where: {
          role: Role.COURIER,
          ...(tenantFilterRecord ? { tenantId: tenantFilterRecord.id } : {}),
        },
        orderBy: [{ status: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          vehicleInfo: true,
          licenseNumber: true,
          status: true,
          tenant: {
            select: {
              name: true,
              codePrefix: true,
            },
          },
          courierShipments: {
            where: shipmentDateWhere,
            select: {
              status: true,
            },
          },
        },
      }),
    ]);

    const baseUrl = getRequestOrigin(request);
    const printedAtLabel = formatDateTimeID(new Date());
    const scopeLabel = tenantFilterRecord
      ? `${tenantFilterRecord.name} (${tenantFilterRecord.codePrefix})`
      : "Semua Perusahaan Ekspedisi";
    const periodLabel =
      startDate && endDate
        ? `${formatPeriodDateID(startDate)} – ${formatPeriodDateID(endDate)}`
        : startDate
          ? `Mulai ${formatPeriodDateID(startDate)}`
          : endDate
            ? `Sampai ${formatPeriodDateID(endDate)}`
            : "Semua Periode";

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Nexora Platform";
    workbook.created = new Date();
    workbook.title = "Laporan Eksekutif Platform - Nexora Logistics";

    // =========================================================================
    // SHEET 1: Ringkasan Ekspedisi (Komparasi Performa Multi-Tenant)
    // =========================================================================
    const tenantStats = tenants.map((tenant) => {
      let adminCount = 0;
      let activeCourierCount = 0;
      let pendingCourierCount = 0;

      for (const user of tenant.users) {
        if (user.role === Role.ADMIN && user.status === AccountStatus.ACTIVE) {
          adminCount += 1;
        } else if (user.role === Role.COURIER) {
          if (user.status === AccountStatus.ACTIVE) {
            activeCourierCount += 1;
          } else if (user.status === AccountStatus.PENDING_APPROVAL) {
            pendingCourierCount += 1;
          }
        }
      }

      let inProgressShipments = 0;
      let deliveredShipments = 0;
      let issueShipments = 0;
      let totalWeightKg = 0;
      let totalRevenue = 0;

      for (const shipment of tenant.shipments) {
        totalWeightKg += Number(shipment.weightKg);
        totalRevenue += Number(shipment.shippingCost);

        if (ACTIVE_SHIPMENT_STATUSES.has(shipment.status)) {
          inProgressShipments += 1;
        } else if (shipment.status === ShipmentStatus.DELIVERED) {
          deliveredShipments += 1;
        } else if (shipment.status === ShipmentStatus.ISSUE) {
          issueShipments += 1;
        }
      }

      return {
        name: tenant.name,
        codePrefix: tenant.codePrefix,
        statusLabel: tenant.isActive ? "Aktif" : "Nonaktif",
        adminCount,
        activeCourierCount,
        pendingCourierCount,
        totalShipments: tenant.shipments.length,
        inProgressShipments,
        deliveredShipments,
        issueShipments,
        totalWeightKg: Number(totalWeightKg.toFixed(1)),
        totalRevenue,
      };
    });

    const sheet1Totals = tenantStats.reduce(
      (acc, row) => ({
        adminCount: acc.adminCount + row.adminCount,
        activeCourierCount: acc.activeCourierCount + row.activeCourierCount,
        pendingCourierCount: acc.pendingCourierCount + row.pendingCourierCount,
        totalShipments: acc.totalShipments + row.totalShipments,
        inProgressShipments: acc.inProgressShipments + row.inProgressShipments,
        deliveredShipments: acc.deliveredShipments + row.deliveredShipments,
        issueShipments: acc.issueShipments + row.issueShipments,
        totalWeightKg: acc.totalWeightKg + row.totalWeightKg,
        totalRevenue: acc.totalRevenue + row.totalRevenue,
      }),
      {
        adminCount: 0,
        activeCourierCount: 0,
        pendingCourierCount: 0,
        totalShipments: 0,
        inProgressShipments: 0,
        deliveredShipments: 0,
        issueShipments: 0,
        totalWeightKg: 0,
        totalRevenue: 0,
      }
    );

    const sheet1 = createCorporateWorksheet(
      workbook,
      "Ringkasan Ekspedisi",
      SHEET1_COLUMNS
    );

    applyCorporateHeaderBlock(sheet1, SHEET1_COLUMNS.length, {
      title: "NEXORA PLATFORM — LAPORAN EKSEKUTIF MULTI-TENANT",
      subtitle: `Cakupan: ${scopeLabel}  ·  Periode: ${periodLabel}  ·  Jumlah Tenant: ${tenantStats.length.toLocaleString("id-ID")} ekspedisi`,
      metadata: `Dicetak: ${printedAtLabel}  ·  Total Resi: ${sheet1Totals.totalShipments.toLocaleString("id-ID")}  ·  Total Berat: ${formatWeightID(sheet1Totals.totalWeightKg)} kg  ·  Total Ongkir: ${formatRupiah(sheet1Totals.totalRevenue)}`,
    });

    applyCorporateTableHeader(sheet1, SHEET1_COLUMNS, tenantStats.length, 5);

    const dataStartRow = 6;
    tenantStats.forEach((item, index) => {
      applyCorporateDataRow(
        sheet1,
        dataStartRow + index,
        index,
        SHEET1_COLUMNS,
        {
          no: index + 1,
          name: item.name,
          codePrefix: item.codePrefix,
          statusLabel: item.statusLabel,
          adminCount: item.adminCount,
          activeCourierCount: item.activeCourierCount,
          pendingCourierCount: item.pendingCourierCount,
          totalShipments: item.totalShipments,
          inProgressShipments: item.inProgressShipments,
          deliveredShipments: item.deliveredShipments,
          issueShipments: item.issueShipments,
          totalWeightKg: item.totalWeightKg,
          totalRevenue: item.totalRevenue,
        },
        { boldKeys: ["name"] }
      );
    });

    applyCorporateTotalRow(sheet1, SHEET1_COLUMNS, {
      dataStartRow,
      dataRowCount: tenantStats.length,
      labelColNumber: 2,
      labelText: `TOTAL (${tenantStats.length.toLocaleString("id-ID")} Ekspedisi)`,
      subtotalResultsByKey: {
        adminCount: sheet1Totals.adminCount,
        activeCourierCount: sheet1Totals.activeCourierCount,
        pendingCourierCount: sheet1Totals.pendingCourierCount,
        totalShipments: sheet1Totals.totalShipments,
        inProgressShipments: sheet1Totals.inProgressShipments,
        deliveredShipments: sheet1Totals.deliveredShipments,
        issueShipments: sheet1Totals.issueShipments,
        totalWeightKg: Number(sheet1Totals.totalWeightKg.toFixed(1)),
        totalRevenue: sheet1Totals.totalRevenue,
      },
    });

    // =========================================================================
    // SHEET 2: Audit Pengiriman Global (Seluruh Status Lintas Ekspedisi)
    // =========================================================================
    let globalWeightKg = 0;
    let globalRevenue = 0;
    for (const shipment of shipments) {
      globalWeightKg += Number(shipment.weightKg);
      globalRevenue += Number(shipment.shippingCost);
    }

    const sheet2 = createCorporateWorksheet(
      workbook,
      "Audit Pengiriman Global",
      SHEET2_COLUMNS
    );

    applyCorporateHeaderBlock(sheet2, SHEET2_COLUMNS.length, {
      title: "NEXORA PLATFORM — AUDIT PENGIRIMAN LINTAS EKSPEDISI",
      subtitle: `Ekspedisi: ${scopeLabel}  ·  Periode: ${periodLabel}  ·  Cakupan Status: Semua Status Pengiriman`,
      metadata: `Dicetak: ${printedAtLabel}  ·  Total: ${shipments.length.toLocaleString("id-ID")} paket  ·  ${formatWeightID(globalWeightKg)} kg  ·  ${formatRupiah(globalRevenue)}`,
    });

    applyCorporateTableHeader(sheet2, SHEET2_COLUMNS, shipments.length, 5);

    const sheet2PodColNumber =
      SHEET2_COLUMNS.findIndex((c) => c.key === "podProof") + 1;

    shipments.forEach((shipment, index) => {
      const hasProofPhoto = Boolean(
        shipment.proofPhotoUrl || shipment.podImageUrl
      );
      const statusLabel =
        SHIPMENT_STATUS_META[shipment.status]?.label ?? shipment.status;
      const modeLabel =
        REPORT_MODE_LABEL[shipment.transportMode] ?? shipment.transportMode;

      const excelRow = applyCorporateDataRow(
        sheet2,
        dataStartRow + index,
        index,
        SHEET2_COLUMNS,
        {
          no: index + 1,
          trackingNumber: shipment.trackingNumber,
          tenantName: shipment.tenant.name,
          statusLabel,
          createdAt: formatDateTimeID(shipment.createdAt),
          completedAt: shipment.deliveredAt
            ? formatDateTimeID(shipment.deliveredAt)
            : "-",
          senderName: shipment.senderName,
          receiverName: shipment.receiverName,
          originCity: shipment.originCity,
          destCity: shipment.destCity,
          modeLabel,
          weightKg: Number(Number(shipment.weightKg).toFixed(1)),
          shippingCost: Number(shipment.shippingCost),
          courierName: shipment.courier?.name ?? "Belum Ditugaskan",
          podProof: "-",
        },
        { boldKeys: ["trackingNumber"] }
      );

      applyPodHyperlinkCell(
        excelRow.getCell(sheet2PodColNumber),
        hasProofPhoto,
        baseUrl,
        shipment.trackingNumber
      );
    });

    applyCorporateTotalRow(sheet2, SHEET2_COLUMNS, {
      dataStartRow,
      dataRowCount: shipments.length,
      labelColNumber: 2,
      labelText: `TOTAL (${shipments.length.toLocaleString("id-ID")} Paket)`,
      subtotalResultsByKey: {
        weightKg: Number(globalWeightKg.toFixed(1)),
        shippingCost: globalRevenue,
      },
    });

    // =========================================================================
    // SHEET 3: Direktori Mitra Kurir (Monitoring Armada Lintas Tenant)
    // =========================================================================
    let totalCourierActive = 0;
    let totalCourierCompleted = 0;

    const courierRows = couriers.map((courier) => {
      let activePackages = 0;
      let completedPackages = 0;
      for (const s of courier.courierShipments) {
        if (s.status === ShipmentStatus.DELIVERED) {
          completedPackages += 1;
        } else {
          activePackages += 1;
        }
      }
      totalCourierActive += activePackages;
      totalCourierCompleted += completedPackages;

      return {
        name: courier.name,
        email: courier.email,
        phone: courier.phone?.trim() || "-",
        tenantName: courier.tenant?.name ?? "Belum Terikat Tenant",
        vehicleInfo: courier.vehicleInfo?.trim() || "-",
        licenseNumber: courier.licenseNumber?.trim() || "-",
        accountStatusLabel:
          ACCOUNT_STATUS_LABEL[courier.status] ?? "Nonaktif",
        activePackages,
        completedPackages,
      };
    });

    const sheet3 = createCorporateWorksheet(
      workbook,
      "Direktori Mitra Kurir",
      SHEET3_COLUMNS
    );

    applyCorporateHeaderBlock(sheet3, SHEET3_COLUMNS.length, {
      title: "NEXORA PLATFORM — DIREKTORI & PERFORMA MITRA KURIR",
      subtitle: `Ekspedisi: ${scopeLabel}  ·  Periode: ${periodLabel}  ·  Jumlah Mitra Kurir: ${courierRows.length.toLocaleString("id-ID")} kurir`,
      metadata: `Dicetak: ${printedAtLabel}  ·  Total Paket Aktif: ${totalCourierActive.toLocaleString("id-ID")}  ·  Total Paket Selesai: ${totalCourierCompleted.toLocaleString("id-ID")}`,
    });

    applyCorporateTableHeader(sheet3, SHEET3_COLUMNS, courierRows.length, 5);

    courierRows.forEach((courier, index) => {
      applyCorporateDataRow(
        sheet3,
        dataStartRow + index,
        index,
        SHEET3_COLUMNS,
        {
          no: index + 1,
          name: courier.name,
          email: courier.email,
          phone: courier.phone,
          tenantName: courier.tenantName,
          vehicleInfo: courier.vehicleInfo,
          licenseNumber: courier.licenseNumber,
          accountStatusLabel: courier.accountStatusLabel,
          activePackages: courier.activePackages,
          completedPackages: courier.completedPackages,
        },
        { boldKeys: ["name"] }
      );
    });

    applyCorporateTotalRow(sheet3, SHEET3_COLUMNS, {
      dataStartRow,
      dataRowCount: courierRows.length,
      labelColNumber: 2,
      labelText: `TOTAL (${courierRows.length.toLocaleString("id-ID")} Kurir)`,
      subtotalResultsByKey: {
        activePackages: totalCourierActive,
        completedPackages: totalCourierCompleted,
      },
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const compactDate = getJakartaDateSlugCompact();
    const filePrefix = tenantFilterRecord
      ? `laporan-eksekutif-${sanitizeSlug(tenantFilterRecord.codePrefix, "tenant")}`
      : "laporan-eksekutif-platform";
    const periodSlug =
      startDate && endDate
        ? `${startDate.replace(/-/g, "")}-${endDate.replace(/-/g, "")}`
        : startDate
          ? `mulai-${startDate.replace(/-/g, "")}`
          : endDate
            ? `sd-${endDate.replace(/-/g, "")}`
            : compactDate;
    const filename = `${filePrefix}-${periodSlug}.xlsx`;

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
    console.error("GET /api/reports/super-admin/export error:", error);
    return NextResponse.json(
      { error: "Gagal mengekspor laporan eksekutif ke Excel" },
      { status: 500 }
    );
  }
}
