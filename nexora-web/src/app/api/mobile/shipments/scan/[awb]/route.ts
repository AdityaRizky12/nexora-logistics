import { NextResponse, type NextRequest } from "next/server";
import { getMobileCourierSession } from "@/lib/mobile-auth";
import { getAvailableMobileScanActions } from "@/lib/mobile-scan";
import { prisma } from "@/lib/prisma";
import { getAdminStageProgress } from "@/lib/shipment-stages";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ awb: string }> }
) {
  try {
    const authResult = await getMobileCourierSession(request);
    if (!authResult.ok) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status }
      );
    }

    const { courier } = authResult;
    const { awb } = await context.params;
    const normalizedAwb = decodeURIComponent(awb).trim();

    if (!normalizedAwb) {
      return NextResponse.json(
        { error: "Nomor resi tidak valid." },
        { status: 400 }
      );
    }

    const shipment = await prisma.shipment.findFirst({
      where: {
        trackingNumber: {
          equals: normalizedAwb,
          mode: "insensitive",
        },
      },
      select: {
        id: true,
        trackingNumber: true,
        tenantId: true,
        courierId: true,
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
        tenant: {
          select: {
            id: true,
            name: true,
            codePrefix: true,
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
      return NextResponse.json(
        { error: "Nomor resi tidak ditemukan di sistem." },
        { status: 404 }
      );
    }

    if (shipment.tenantId !== courier.tenantId) {
      return NextResponse.json(
        { error: "Paket ini bukan milik perusahaan ekspedisi Anda." },
        { status: 403 }
      );
    }

    if (shipment.courierId !== null && shipment.courierId !== courier.id) {
      return NextResponse.json(
        { error: "Paket ini sudah diklaim oleh kurir lain." },
        { status: 403 }
      );
    }

    const stageProgress = getAdminStageProgress(shipment);
    const availableActions = getAvailableMobileScanActions(
      shipment.status,
      shipment.currentStep,
      stageProgress.readyForCourier
    );

    return NextResponse.json(
      {
        shipment: {
          ...shipment,
          weightKg: Number(shipment.weightKg),
          shippingCost: Number(shipment.shippingCost),
          readyForCourier: stageProgress.readyForCourier,
          adminStagesCompleted: stageProgress.completedSteps,
          adminStagesTotal: stageProgress.totalSteps,
          nextAdminStageLabel: stageProgress.nextAdminStageLabel,
          blockedReason: stageProgress.blockedReason,
        },
        readyForCourier: stageProgress.readyForCourier,
        adminStagesCompleted: stageProgress.completedSteps,
        adminStagesTotal: stageProgress.totalSteps,
        nextAdminStageLabel: stageProgress.nextAdminStageLabel,
        blockedReason: stageProgress.blockedReason,
        isClaimable:
          stageProgress.readyForCourier &&
          shipment.courierId === null &&
          shipment.status !== "DELIVERED",
        availableActions,
        allowedActions: availableActions,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Mobile scan lookup API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memeriksa resi hasil scan." },
      { status: 500 }
    );
  }
}
