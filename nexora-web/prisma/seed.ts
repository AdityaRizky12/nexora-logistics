import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  AccountStatus,
  PrismaClient,
  Role,
  ShipmentStatus,
  TransportMode,
} from "../src/generated/prisma/client";

import { ensureDefaultRatesForTenant } from "../src/lib/default-shipping-rates";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const superAdminPasswordHash = await bcrypt.hash("superadmin123", 10);
  const adminPasswordHash = await bcrypt.hash("admin123", 10);
  const passwordHash = await bcrypt.hash("password123", 10);

  // 1. Seed Tenants
  const nexoraTenant = await prisma.tenant.upsert({
    where: { slug: "nexora-express" },
    update: {
      name: "PT Nexora Express",
      codePrefix: "NXR",
      isActive: true,
    },
    create: {
      name: "PT Nexora Express",
      slug: "nexora-express",
      codePrefix: "NXR",
      isActive: true,
    },
  });

  const nusantaraTenant = await prisma.tenant.upsert({
    where: { slug: "nusantara-cargo" },
    update: {
      name: "PT Nusantara Cargo",
      codePrefix: "NSC",
      isActive: true,
    },
    create: {
      name: "PT Nusantara Cargo",
      slug: "nusantara-cargo",
      codePrefix: "NSC",
      isActive: true,
    },
  });

  // 2. Seed Demo Users
  await prisma.user.upsert({
    where: { email: "superadmin@nexora.id" },
    update: {
      name: "Super Admin Nexora",
      passwordHash: superAdminPasswordHash,
      role: Role.SUPER_ADMIN,
      status: AccountStatus.ACTIVE,
      tenantId: null,
    },
    create: {
      name: "Super Admin Nexora",
      email: "superadmin@nexora.id",
      passwordHash: superAdminPasswordHash,
      phone: "081100000001",
      role: Role.SUPER_ADMIN,
      status: AccountStatus.ACTIVE,
      tenantId: null,
    },
  });

  await prisma.user.upsert({
    where: { email: "admin@nexora.id" },
    update: {
      name: "Admin Nexora Express",
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
      status: AccountStatus.ACTIVE,
      tenantId: nexoraTenant.id,
    },
    create: {
      name: "Admin Nexora Express",
      email: "admin@nexora.id",
      passwordHash: adminPasswordHash,
      phone: "081100000002",
      role: Role.ADMIN,
      status: AccountStatus.ACTIVE,
      tenantId: nexoraTenant.id,
    },
  });

  const budiCourier = await prisma.user.upsert({
    where: { email: "kurir@nexora.id" },
    update: {
      name: "Budi Santoso",
      passwordHash,
      role: Role.COURIER,
      status: AccountStatus.ACTIVE,
      vehicleInfo: "Motor - B 4123 XYZ",
      licenseNumber: "SIM-C-998123",
      isAvailable: true,
      tenantId: nexoraTenant.id,
    },
    create: {
      name: "Budi Santoso",
      email: "kurir@nexora.id",
      passwordHash,
      phone: "081200000003",
      role: Role.COURIER,
      status: AccountStatus.ACTIVE,
      vehicleInfo: "Motor - B 4123 XYZ",
      licenseNumber: "SIM-C-998123",
      isAvailable: true,
      tenantId: nexoraTenant.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "dimas.kurir@nexora.id" },
    update: {
      name: "Dimas Pratama",
      passwordHash,
      role: Role.COURIER,
      status: AccountStatus.PENDING_APPROVAL,
      vehicleInfo: "Motor - B 6789 KLM",
      licenseNumber: "SIM-C-445210",
      isAvailable: false,
      tenantId: nexoraTenant.id,
    },
    create: {
      name: "Dimas Pratama",
      email: "dimas.kurir@nexora.id",
      passwordHash,
      phone: "081200000004",
      role: Role.COURIER,
      status: AccountStatus.PENDING_APPROVAL,
      vehicleInfo: "Motor - B 6789 KLM",
      licenseNumber: "SIM-C-445210",
      isAvailable: false,
      tenantId: nexoraTenant.id,
    },
  });

  const adityaCustomer = await prisma.user.upsert({
    where: { email: "customer@nexora.id" },
    update: {
      name: "Aditya Rizky",
      passwordHash,
      role: Role.CUSTOMER,
      status: AccountStatus.ACTIVE,
      tenantId: nexoraTenant.id,
    },
    create: {
      name: "Aditya Rizky",
      email: "customer@nexora.id",
      passwordHash,
      phone: "081300000005",
      role: Role.CUSTOMER,
      status: AccountStatus.ACTIVE,
      tenantId: nexoraTenant.id,
    },
  });

  // 3. Ensure National Island-Aware Pricing Rules for Tenants (idempotent)
  const [nxrRates, nscRates] = await Promise.all([
    ensureDefaultRatesForTenant(prisma, nexoraTenant.id, {
      priceMultiplier: 1,
    }),
    ensureDefaultRatesForTenant(prisma, nusantaraTenant.id, {
      priceMultiplier: 0.9,
    }),
  ]);

  // 4. Seed Active Demo Shipment & 3 Tracking Logs
  const estimatedAt = new Date("2026-12-01T17:00:00.000Z");

  const shipment = await prisma.shipment.upsert({
    where: { trackingNumber: "NXR-20261130-001" },
    update: {
      tenantId: nexoraTenant.id,
      customerId: adityaCustomer.id,
      courierId: budiCourier.id,
      senderName: "Aditya Rizky",
      senderPhone: "081300000005",
      originCity: "Jakarta",
      senderAddress: "Jl. Jend. Sudirman No. 45, Jakarta Selatan",
      receiverName: "Rina Wulandari",
      receiverPhone: "081500000099",
      destCity: "Bandung",
      receiverAddress: "Jl. Dago No. 112, Coblong, Bandung",
      packageDesc: "Dokumen Kontrak & Perangkat Elektronik",
      weightKg: "2.50",
      shippingCost: "35000.00",
      transportMode: TransportMode.LAND,
      status: ShipmentStatus.IN_TRANSIT,
      estimatedAt,
    },
    create: {
      trackingNumber: "NXR-20261130-001",
      tenantId: nexoraTenant.id,
      customerId: adityaCustomer.id,
      courierId: budiCourier.id,
      senderName: "Aditya Rizky",
      senderPhone: "081300000005",
      originCity: "Jakarta",
      senderAddress: "Jl. Jend. Sudirman No. 45, Jakarta Selatan",
      receiverName: "Rina Wulandari",
      receiverPhone: "081500000099",
      destCity: "Bandung",
      receiverAddress: "Jl. Dago No. 112, Coblong, Bandung",
      packageDesc: "Dokumen Kontrak & Perangkat Elektronik",
      weightKg: "2.50",
      shippingCost: "35000.00",
      transportMode: TransportMode.LAND,
      status: ShipmentStatus.IN_TRANSIT,
      estimatedAt,
    },
  });

  await prisma.trackingLog.deleteMany({
    where: { shipmentId: shipment.id },
  });

  await prisma.trackingLog.createMany({
    data: [
      {
        shipmentId: shipment.id,
        status: ShipmentStatus.PENDING,
        location: "Jakarta Selatan",
        description: "Order pengiriman dibuat dan menunggu verifikasi.",
        lat: -6.2297,
        lng: 106.8095,
        createdAt: new Date("2026-11-30T02:00:00.000Z"),
      },
      {
        shipmentId: shipment.id,
        status: ShipmentStatus.PICKED_UP,
        location: "Hub Jakarta Timur",
        description:
          "Paket telah di-pickup oleh kurir Budi Santoso dari alamat pengirim.",
        lat: -6.225,
        lng: 106.9004,
        createdAt: new Date("2026-11-30T05:30:00.000Z"),
      },
      {
        shipmentId: shipment.id,
        status: ShipmentStatus.IN_TRANSIT,
        location: "Tol Cipularang KM 88",
        description:
          "Paket sedang dalam perjalanan menuju hub tujuan Bandung.",
        lat: -6.5971,
        lng: 107.405,
        createdAt: new Date("2026-11-30T09:15:00.000Z"),
      },
    ],
  });

  console.log(
    `Seed completed successfully for Nexora Logistics (NXR: +${nxrRates.insertedCount}/${nxrRates.totalCatalogCount}, NSC: +${nscRates.insertedCount}/${nscRates.totalCatalogCount}).`
  );
}

main()
  .catch((error) => {
    console.error("Error seeding database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
