import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  await connection();
  try {
    const tenants = await prisma.tenant.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        codePrefix: true,
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json(
      { tenants },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Mobile tenants API error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar perusahaan ekspedisi." },
      { status: 500 }
    );
  }
}
