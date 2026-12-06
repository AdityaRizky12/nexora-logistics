import { NextResponse, connection } from "next/server";
import { getMobileCourierSession } from "@/lib/mobile-auth";

export async function GET(request: Request) {
  await connection();
  try {
    const authResult = await getMobileCourierSession(request);
    if (!authResult.ok) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status }
      );
    }

    const { courier } = authResult;

    return NextResponse.json(
      {
        courier: {
          id: courier.id,
          name: courier.name,
          email: courier.email,
          phone: courier.phone,
          role: courier.role,
          status: courier.status,
          tenantId: courier.tenantId,
          vehicleInfo: courier.vehicleInfo,
          licenseNumber: courier.licenseNumber,
          isAvailable: courier.isAvailable,
          createdAt: courier.createdAt,
          tenant: courier.tenant,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Mobile me API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memuat profil kurir." },
      { status: 500 }
    );
  }
}
