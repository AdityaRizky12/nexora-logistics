"use client";

import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, ArrowRight, ExternalLink, Printer } from "lucide-react";
import type { TransportMode } from "@/generated/prisma/enums";
import {
  TRANSPORT_MODE_META,
  formatDateOnlyID,
  formatRupiah,
} from "@/lib/shipment-status";

export interface ShippingLabelData {
  id: string;
  trackingNumber: string;
  senderName: string;
  senderPhone: string;
  originCity: string;
  senderAddress: string;
  receiverName: string;
  receiverPhone: string;
  destCity: string;
  receiverAddress: string;
  packageDesc: string;
  weightKg: number;
  shippingCost: number;
  transportMode: TransportMode;
  createdAt: string;
  estimatedAt: string | null;
  tenant: {
    name: string;
    codePrefix: string;
  };
}

export function ShippingLabel({
  shipment,
  trackingUrl,
}: {
  shipment: ShippingLabelData;
  trackingUrl: string;
}) {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Action Bar (hidden on print) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:hidden">
        <Link
          href="/customer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#0F172A] transition"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Kembali ke Pengiriman Saya</span>
        </Link>

        <div className="flex items-center gap-2.5">
          <Link
            href={`/track/${encodeURIComponent(shipment.trackingNumber)}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-[#0F172A] hover:bg-slate-50 transition"
          >
            <span>Lihat Live Tracking</span>
            <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
          </Link>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#0F172A] px-4 text-xs font-medium text-white hover:bg-slate-800 transition"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Cetak Label</span>
          </button>
        </div>
      </div>

      {/* Standard Logistics Shipping Label Card */}
      <article className="rounded-md border-2 border-[#0F172A] bg-white text-[#0F172A] overflow-hidden print:border-black">
        {/* Label Header */}
        <div className="flex items-center justify-between border-b-2 border-[#0F172A] bg-[#0F172A] px-5 py-3.5 text-white print:bg-white print:text-black print:border-black">
          <div className="flex items-center gap-3">
            <span className="rounded border border-white/30 bg-white/10 px-2 py-0.5 font-mono text-xs font-bold tracking-wider print:border-black print:bg-transparent">
              {shipment.tenant.codePrefix}
            </span>
            <div>
              <p className="text-sm font-semibold tracking-tight">
                {shipment.tenant.name}
              </p>
              <p className="text-[11px] text-slate-300 print:text-slate-600">
                NEXORA LOGISTICS SHIPPING LABEL
              </p>
            </div>
          </div>

          <div className="text-right text-[11px] font-mono">
            <p className="text-slate-300 print:text-slate-600">TGL ORDER</p>
            <p className="font-medium">{formatDateOnlyID(shipment.createdAt)}</p>
          </div>
        </div>

        {/* Tracking Number & QR Code Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-300">
          <div className="sm:col-span-8 p-5 flex flex-col justify-between border-b sm:border-b-0 sm:border-r border-slate-300">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                Airway Bill / Nomor Resi
              </span>
              <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold tracking-wider text-[#0F172A] break-all">
                {shipment.trackingNumber}
              </p>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-500">
                    Asal
                  </span>
                  <p className="text-base font-bold text-[#0F172A]">
                    {shipment.originCity.toUpperCase()}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-500">
                    Tujuan
                  </span>
                  <p className="text-base font-bold text-[#0F172A]">
                    {shipment.destCity.toUpperCase()}
                  </p>
                </div>
              </div>

              <span className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase text-[#0F172A] print:bg-white">
                {TRANSPORT_MODE_META[shipment.transportMode].label}
              </span>
            </div>
          </div>

          <div className="sm:col-span-4 p-5 flex flex-col items-center justify-center bg-[#F8FAFC] print:bg-white">
            <div className="rounded border border-slate-200 bg-white p-2">
              <QRCodeSVG
                value={trackingUrl}
                size={120}
                level="M"
                bgColor="#FFFFFF"
                fgColor="#0F172A"
              />
            </div>
            <span className="mt-2 font-mono text-[10px] text-slate-500 text-center">
              Scan untuk lacak paket
            </span>
          </div>
        </div>

        {/* Sender & Receiver Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 border-b border-slate-300 divide-y sm:divide-y-0 sm:divide-x divide-slate-300">
          <div className="p-5 space-y-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              Pengirim (Shipper)
            </span>
            <p className="text-sm font-semibold text-[#0F172A]">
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

          <div className="p-5 space-y-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              Penerima (Consignee)
            </span>
            <p className="text-sm font-semibold text-[#0F172A]">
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
        </div>

        {/* Package & Weight Footer */}
        <div className="grid grid-cols-3 divide-x divide-slate-300 bg-[#F8FAFC] print:bg-white text-xs">
          <div className="p-4">
            <span className="block text-[10px] uppercase tracking-wider text-slate-500">
              Berat Paket
            </span>
            <span className="mt-1 block font-mono text-sm font-bold text-[#0F172A] tabular-nums">
              {shipment.weightKg} kg
            </span>
          </div>

          <div className="p-4">
            <span className="block text-[10px] uppercase tracking-wider text-slate-500">
              Biaya Kirim
            </span>
            <span className="mt-1 block font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
              {formatRupiah(shipment.shippingCost)}
            </span>
          </div>

          <div className="p-4">
            <span className="block text-[10px] uppercase tracking-wider text-slate-500">
              Isi Muatan
            </span>
            <span className="mt-1 block text-xs font-medium text-[#0F172A] line-clamp-2">
              {shipment.packageDesc}
            </span>
          </div>
        </div>
      </article>
    </div>
  );
}
