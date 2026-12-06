import { NextResponse, connection, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ awb: string }> }
) {
  await connection();
  try {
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
        proofPhotoUrl: true,
        podImageUrl: true,
      },
    });

    const rawPhoto = shipment?.proofPhotoUrl ?? shipment?.podImageUrl ?? null;

    if (!shipment || !rawPhoto) {
      return NextResponse.json(
        { error: "Foto bukti pengiriman tidak ditemukan." },
        { status: 404 }
      );
    }

    if (/^https?:\/\//i.test(rawPhoto)) {
      return NextResponse.redirect(rawPhoto, { status: 302 });
    }

    const match = rawPhoto.match(
      /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i
    );
    if (!match) {
      return NextResponse.json(
        { error: "Format foto bukti pengiriman tidak valid." },
        { status: 404 }
      );
    }

    const rawSubtype = match[1].toLowerCase();
    const mimeSubtype = rawSubtype === "jpg" ? "jpeg" : rawSubtype;
    const cleanBase64 = match[2].replace(/\s+/g, "");
    const binaryBuffer = Buffer.from(cleanBase64, "base64");

    if (binaryBuffer.byteLength === 0) {
      return NextResponse.json(
        { error: "Data foto bukti pengiriman kosong." },
        { status: 404 }
      );
    }

    const fileExt = mimeSubtype === "jpeg" ? "jpg" : mimeSubtype;

    return new NextResponse(new Uint8Array(binaryBuffer), {
      status: 200,
      headers: {
        "Content-Type": `image/${mimeSubtype}`,
        "Content-Disposition": `inline; filename="${shipment.trackingNumber}-pod.${fileExt}"`,
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (error) {
    console.error("POD photo API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memuat foto bukti pengiriman." },
      { status: 500 }
    );
  }
}
