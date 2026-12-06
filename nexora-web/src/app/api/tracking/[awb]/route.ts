import { NextResponse, type NextRequest } from "next/server";
import { getShipmentByAwb } from "@/lib/tracking";

export async function GET(
  _request: NextRequest,
  context: RouteContext<"/api/tracking/[awb]">
) {
  try {
    const { awb } = await context.params;
    const shipment = await getShipmentByAwb(awb);

    if (!shipment) {
      return NextResponse.json(
        { error: "Nomor resi tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ shipment }, { status: 200 });
  } catch (error) {
    console.error("Public tracking API error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil data pelacakan pengiriman." },
      { status: 500 }
    );
  }
}
