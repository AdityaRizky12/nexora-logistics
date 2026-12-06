import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Clock,
  ExternalLink,
  MapPin,
  Package,
  Truck,
  UserCheck,
} from "lucide-react";
import { Suspense } from "react";
import { UpdateStatusForm } from "@/components/admin/update-status-form";
import { ProofPhotoCard } from "@/components/shared/proof-photo-card";
import { getAdminSession } from "@/lib/admin-auth";
import { getDashboardPathByRole } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";
import { getAdminStageProgress } from "@/lib/shipment-stages";
import {
  SHIPMENT_STATUS_META,
  TRANSPORT_MODE_META,
  formatDateOnlyID,
  formatDateTimeID,
  formatRupiah,
} from "@/lib/shipment-status";

function AdminShipmentDetailSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 animate-pulse">
      <div className="h-10 w-64 rounded bg-slate-200/70" />
      <div className="h-48 rounded-lg border border-slate-200 bg-white" />
      <div className="h-64 rounded-lg border border-slate-200 bg-white" />
    </div>
  );
}

async function AdminShipmentDetailLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const authResult = await getAdminSession();
  if (!authResult.ok) {
    if (authResult.reason === "UNAUTHENTICATED") {
      redirect("/login");
    }
    if (authResult.reason === "FORBIDDEN") {
      redirect(getDashboardPathByRole(authResult.role));
    }
    redirect("/admin");
  }

  const { admin } = authResult;
  const { id } = await params;

  const shipment = await prisma.shipment.findFirst({
    where: {
      id,
      tenantId: admin.tenantId,
    },
    select: {
      id: true,
      trackingNumber: true,
      senderName: true,
      senderPhone: true,
      originCity: true,
      senderAddress: true,
      receiverName: true,
      receiverPhone: true,
      destCity: true,
      receiverAddress: true,
      packageDesc: true,
      weightKg: true,
      shippingCost: true,
      transportMode: true,
      status: true,
      currentStep: true,
      estimatedAt: true,
      deliveredAt: true,
      podImageUrl: true,
      proofPhotoUrl: true,
      receiverNotes: true,
      createdAt: true,
      updatedAt: true,
      courierId: true,
      tenant: {
        select: {
          name: true,
          codePrefix: true,
        },
      },
      courier: {
        select: {
          id: true,
          name: true,
          phone: true,
          vehicleInfo: true,
          licenseNumber: true,
        },
      },
      trackingLogs: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          location: true,
          description: true,
          createdAt: true,
        },
      },
    },
  });

  if (!shipment) {
    return (
      <div className="mx-auto max-w-lg rounded-lg border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-lg font-semibold text-[#0F172A]">
          Pengiriman tidak ditemukan
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Data pengiriman tidak tersedia atau bukan milik ekspedisi{" "}
          {admin.tenant.name}.
        </p>
        <Link
          href="/admin"
          className="mt-5 inline-flex h-9 items-center rounded-md bg-[#0F172A] px-4 text-xs font-medium text-white hover:bg-slate-800 transition"
        >
          Kembali ke Dashboard Admin
        </Link>
      </div>
    );
  }

  const statusMeta = SHIPMENT_STATUS_META[shipment.status];
  const modeMeta = TRANSPORT_MODE_META[shipment.transportMode];
  const stageProgress = getAdminStageProgress(shipment);
  const totalHubSteps = stageProgress.totalSteps;
  const isHubCompleted = stageProgress.isAdminStagesComplete;
  const proofPhoto = shipment.proofPhotoUrl ?? shipment.podImageUrl;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#0F172A] transition"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Kembali ke Daftar Pengiriman</span>
        </Link>

        <Link
          href={`/track/${encodeURIComponent(shipment.trackingNumber)}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-[#0F172A] hover:bg-slate-50 transition self-start sm:self-auto"
        >
          <span>Lihat Halaman Lacak Publik</span>
          <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
        </Link>
      </div>

      {/* Ringkasan Pengiriman */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Detail Pengiriman Ekspedisi
            </p>
            <h1 className="mt-1 font-mono text-xl sm:text-2xl font-semibold text-[#0F172A]">
              {shipment.trackingNumber}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start">
            <span
              className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-medium ${modeMeta.badgeClass}`}
            >
              Moda: {modeMeta.label}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-medium ${statusMeta.badgeClass}`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
              />
              {statusMeta.label}
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-sm">
          <div>
            <span className="flex items-center gap-1.5 text-xs text-slate-500">
              <Building2 className="h-3.5 w-3.5" />
              Ekspedisi
            </span>
            <p className="mt-1 font-medium text-[#0F172A]">
              {shipment.tenant.name}
            </p>
          </div>

          <div>
            <span className="flex items-center gap-1.5 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5" />
              Rute
            </span>
            <p className="mt-1 font-medium text-[#0F172A] inline-flex items-center gap-1.5">
              <span>{shipment.originCity}</span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              <span>{shipment.destCity}</span>
            </p>
          </div>

          <div>
            <span className="flex items-center gap-1.5 text-xs text-slate-500">
              <Clock className="h-3.5 w-3.5" />
              Estimasi Tiba
            </span>
            <p className="mt-1 font-medium text-[#0F172A]">
              {shipment.deliveredAt
                ? `Terkirim (${formatDateOnlyID(shipment.deliveredAt)})`
                : formatDateOnlyID(shipment.estimatedAt)}
            </p>
          </div>

          <div>
            <span className="flex items-center gap-1.5 text-xs text-slate-500">
              <Package className="h-3.5 w-3.5" />
              Berat &amp; Biaya
            </span>
            <p className="mt-1 font-mono font-medium text-[#0F172A] tabular-nums">
              {Number(shipment.weightKg)} kg •{" "}
              {formatRupiah(Number(shipment.shippingCost))}
            </p>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-200 text-xs text-slate-600">
          <span className="font-medium text-[#0F172A]">Deskripsi Paket:</span>{" "}
          {shipment.packageDesc}
        </div>
      </section>

      {/* Grid: Pengirim/Penerima + Penugasan Kurir */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Data Pengirim & Penerima */}
        <section className="lg:col-span-7 rounded-lg border border-slate-200 bg-white divide-y divide-slate-200">
          <div className="p-6 space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pengirim (Penjemputan)
            </span>
            <p className="text-sm font-semibold text-[#0F172A] pt-1">
              {shipment.senderName}
            </p>
            <p className="font-mono text-xs text-slate-600">
              {shipment.senderPhone}
            </p>
            <p className="text-xs text-slate-600 leading-relaxed pt-1">
              {shipment.senderAddress}
            </p>
            <p className="text-xs font-medium text-[#0F172A]">
              {shipment.originCity}
            </p>
          </div>

          <div className="p-6 space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Penerima (Tujuan)
            </span>
            <p className="text-sm font-semibold text-[#0F172A] pt-1">
              {shipment.receiverName}
            </p>
            <p className="font-mono text-xs text-slate-600">
              {shipment.receiverPhone}
            </p>
            <p className="text-xs text-slate-600 leading-relaxed pt-1">
              {shipment.receiverAddress}
            </p>
            <p className="text-xs font-medium text-[#0F172A]">
              {shipment.destCity}
            </p>
          </div>
        </section>

        {/* Panel Info Kurir Pengantar (Read-Only, Scan-to-Claim) */}
        <section className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Kurir Pengantar
              </h2>
              <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                Pool Hub (Scan QR)
              </span>
            </div>

            <div className="mt-3 rounded-md border border-slate-200 bg-[#F8FAFC] p-4">
              {shipment.courier ? (
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-[#0F172A]">
                    <Truck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">Kurir Bertugas</p>
                    <p className="text-sm font-semibold text-[#0F172A]">
                      {shipment.courier.name}
                    </p>
                    <p className="text-xs text-slate-600">
                      {shipment.courier.vehicleInfo ?? "Armada Kurir Aktif"}
                    </p>
                    {shipment.courier.phone && (
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {shipment.courier.phone}
                      </p>
                    )}
                    <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-emerald-200/80 bg-emerald-50/70 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                      <UserCheck className="h-3 w-3 text-emerald-600" />
                      Sudah diklaim kurir
                    </span>
                  </div>
                </div>
              ) : isHubCompleted ? (
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-amber-200 bg-amber-50 text-amber-700">
                    <Truck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-900">
                      Siap diambil kurir
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Siap diambil kurir — otomatis terisi saat kurir memindai
                      QR label.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500">
                    <Clock className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-900">
                      Tahapan Hub belum selesai ({shipment.currentStep}/
                      {totalHubSteps})
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      Menunggu tahapan operasional Hub selesai sebelum diambil
                      kurir.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <p className="pt-4 border-t border-slate-200 text-[11px] leading-relaxed text-slate-500">
            Penugasan kurir berjalan otomatis melalui pemindaian QR label di
            aplikasi Nexora Courier untuk mencegah klaim ganda di lapangan.
          </p>
        </section>
      </div>

      {/* Foto Bukti Pengiriman (POD) */}
      {proofPhoto && (
        <ProofPhotoCard
          photoUrl={proofPhoto}
          trackingNumber={shipment.trackingNumber}
          deliveredAt={shipment.deliveredAt}
          receiverNotes={shipment.receiverNotes}
        />
      )}

      {/* Panel Update Status & Riwayat Perjalanan */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-6">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Update Status &amp; Riwayat Perjalanan
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Catat pergerakan paket per tahapan moda{" "}
            <span className="font-medium text-[#0F172A]">{modeMeta.label}</span>{" "}
            agar langsung terlihat pada pelacakan publik.
          </p>
        </div>

        <UpdateStatusForm
          shipmentId={shipment.id}
          transportMode={shipment.transportMode}
          originCity={shipment.originCity}
          destCity={shipment.destCity}
          currentStatus={shipment.status}
          currentStep={shipment.currentStep}
        />

        <div className="pt-6 border-t border-slate-200">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-5">
            Riwayat Perjalanan ({shipment.trackingLogs.length})
          </h3>

          {shipment.trackingLogs.length === 0 ? (
            <p className="text-sm text-slate-500">
              Belum ada catatan aktivitas untuk pengiriman ini.
            </p>
          ) : (
            <ol className="relative border-l border-slate-200 ml-2.5 space-y-5">
              {shipment.trackingLogs.map((log, index) => {
                const logMeta = SHIPMENT_STATUS_META[log.status];
                return (
                  <li key={log.id} className="pl-6 relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
                        index === 0 ? logMeta.dotClass : "bg-slate-300"
                      }`}
                    />
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#0F172A]">
                          {log.location}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${logMeta.badgeClass}`}
                        >
                          {logMeta.label}
                        </span>
                      </div>
                      <time className="font-mono text-xs text-slate-500 tabular-nums">
                        {formatDateTimeID(log.createdAt)}
                      </time>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">
                      {log.description}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </section>
    </div>
  );
}

export default function AdminShipmentDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AdminShipmentDetailSkeleton />}>
      <AdminShipmentDetailLoader params={props.params} />
    </Suspense>
  );
}
