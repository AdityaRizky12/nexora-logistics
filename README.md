# Nexora Logistics

**Multi-Tenant Logistics, Automated Multi-Modal Pricing & Fleet Management Platform**

![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square&logo=prisma)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-336791?style=flat-square&logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-Styled-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Expo](https://img.shields.io/badge/Mobile-Courier_App-000020?style=flat-square&logo=expo&logoColor=white)

>> **Live Demo:** [nexora-logistics-ten.vercel.app](https://nexora-logistics-ten.vercel.app/)  
> **Repository:** [github.com/AdityaRizky12/nexora-logistics](https://github.com/AdityaRizky12/nexora-logistics)

---

## Overview

**Nexora Logistics** is a full-stack **multi-tenant logistics and fleet operations platform** designed to support multiple independent shipping companies (tenants) within a single unified system—complete with strict data isolation, automated national shipping rate generation, real-time tracking, executive reporting, and a dedicated **Mobile Courier App**.

Built as a monorepo combining a **Next.js App Router** web console/API (`nexora-web`) and a field **Mobile Courier App** (`nexora-mobile`), the platform handles the complete shipment lifecycle from customer order creation to QR *Scan-to-Claim* and **Proof of Delivery (POD)** photo verification.

---

## Key Features

### 1. Multi-Tenant Architecture & Strict Data Isolation
- Supports multiple independent logistics companies (e.g., **PT Nexora Express `NXR`**, **PT Nusantara Cargo `NSC`**, **PT Lintas Express `LTX`**) under one platform.
- Each tenant has its own tracking number prefix, operational admin console, active courier fleet, shipment history, and pricing tier.
- Tenant onboarding, status toggles (Active/Inactive), admin account provisioning, and courier verification are managed centrally from the **Super Admin Console**.

### 2. Automated National Multi-Modal Pricing Engine
- Automatically generates and maintains **1,786 inter-city and inter-island shipping routes** across **Land (`LAND`)**, **Sea (`SEA`)**, and **Air (`AIR`)** transport modes per tenant.
- Supports configurable **pricing tier multipliers** (`priceMultiplier`) per company (e.g., Standard `0%`, Economical/Cargo `-10%`, Express/Premium) without altering the database schema.

### 3. End-to-End Fulfillment & Mobile Courier App
- **Public Shipment Creation & Tracking:** Customers can check rates across active carriers, create shipments, and track package progress in real time with GPS-tagged timeline logs.
- **QR Scan-to-Claim:** Couriers use the mobile app to scan shipment QR codes to claim packages and update delivery milestones (`PENDING` → `PICKED_UP` → `IN_TRANSIT` → `DELIVERED`).
- **Serverless-Ready Proof of Delivery (POD):** Mobile photo uploads (JPEG/PNG up to 2 MB) are validated and stored as Base64 Data URIs in PostgreSQL and streamed via dedicated binary image API endpoints—requiring zero local disk writes and making it natively compatible with Vercel serverless deployments.

### 4. Executive Reporting (`.xlsx`)
- Multi-sheet **Excel (`.xlsx`)** export with **WIB timezone date-range filtering** for both global platform audits (Super Admin) and tenant-specific operational reports (Tenant Admin).

---

## Role-Based Access Control (RBAC)

| Role | Scope | Core Capabilities |
| :--- | :--- | :--- |
| **Super Admin** | Platform Global | Manage shipping companies (tenants), configure tenant pricing multipliers, provision tenant admins, verify/approve couriers, monitor all shipments, export global Excel reports. |
| **Tenant Admin** | Single Company (`NXR` / `NSC` / `LTX`) | Manage company-specific shipments, process dispatch statuses, view assigned couriers, verify POD photos, export tenant Excel reports. |
| **Courier** | Assigned Company | Log in via Mobile App, scan QR codes (*Scan-to-Claim*), update live shipment statuses, capture and upload Proof of Delivery (POD) photos. |
| **Customer** | Public / Sender | Compare shipping rates across active tenants, create delivery orders, and track real-time shipment timelines via AWB/tracking number. |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Web Frontend & API** | Next.js 16 (App Router, Turbopack), React, TypeScript, Tailwind CSS |
| **Mobile App** | React Native / Expo (Mobile Courier App with QR Scanner & Camera POD) |
| **ORM & Database** | Prisma 7 (`@prisma/adapter-pg`, `prisma7.config.ts`), PostgreSQL (Supabase) |
| **Authentication & Security** | Role-based session auth (`AUTH_SECRET`), `bcryptjs` password hashing, tenant-scoped API authorization |
| **Reporting & Utilities** | Multi-sheet Excel (`.xlsx`) generation, QR code generation & scanning |
| **Deployment** | Vercel (Web & Serverless API) + Supabase (Managed PostgreSQL) |

---

## Monorepo Structure

```text
nexora-logistics/
├── nexora-web/                 # Next.js web application & REST API
│   ├── prisma/
│   │   ├── schema.prisma       # Multi-tenant database schema
│   │   └── seed.ts             # Idempotent seeder (tenants, users, 1,786 routes, demo shipment)
│   ├── prisma7.config.ts       # Prisma 7 CLI & adapter configuration
│   ├── src/
│   │   ├── app/                # Next.js App Router pages (Public, Admin, Super Admin) & API routes
│   │   └── lib/                # Auth helpers, Prisma client, island-aware default shipping rates
│   ├── .env.example            # Environment variable template
│   └── package.json
├── nexora-mobile/              # Mobile application for field couriers
├── .gitignore
└── README.md
```

---

## Demo Accounts

Use the credentials below to explore each role and test multi-tenant data isolation:

### Platform & Tenant Admins

| Role | Company / Scope | Prefix | Email | Password |
| :--- | :--- | :---: | :--- | :--- |
| **Super Admin** | Platform Global | `GLOBAL` | `superadmin@nexora.id` | `superadmin123` |
| **Tenant Admin** | PT Nexora Express | `NXR` | `admin@nexora.id` | `admin123` |
| **Tenant Admin** | PT Nusantara Cargo | `NSC` | `nusantaracargo@gmail.com` | `nusantara123` |
| **Tenant Admin** | PT Lintas Express | `LTX` | `admin@lintasexpress.id` | `Lintas123` |

### Customer & Field Couriers

| Role | Name | Company | Email | Password |
| :--- | :--- | :--- | :--- | :--- |
| **Customer** | Aditya Rizky | Public / Sender | `customer@nexora.id` | `password123` |
| **Courier** | Budi Santoso | PT Nexora Express (`NXR`) | `kurir@nexora.id` | `password123` |
| **Courier** | Dimas Pratama | PT Nexora Express (`NXR`) | `dimas.kurir@nexora.id` | `password123` |
| **Courier** | Andi | PT Nusantara Cargo (`NSC`) | `andi@gmail.com` | `Andi123` |
| **Courier** | Fajar Nugroho | PT Lintas Express (`LTX`) | `fajar@gmail.com` | `Fajar123` |

---

## Getting Started (Local Development)

### Prerequisites
- **Node.js** `v20+`
- **PostgreSQL** database (local or cloud such as [Supabase](https://supabase.com))

### 1. Clone the Repository

```bash
git clone [https://github.com/AdityaRizky12/nexora-logistics.git](https://github.com/AdityaRizky12/nexora-logistics.git)
cd nexora-logistics
```

### 2. Configure & Run `nexora-web`

```bash
cd nexora-web
cp .env.example .env
```

Update `.env` with your PostgreSQL and auth credentials:

```env
DATABASE_URL="postgresql://user:password@host:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://user:password@host:5432/postgres"
AUTH_SECRET="your-secure-random-secret"
```

Install dependencies, generate the Prisma 7 client, sync the database schema, seed demo data, and start the dev server:

```bash
npm install
npx prisma generate --config prisma7.config.ts
npx prisma db push --config prisma7.config.ts
npx tsx prisma/seed.ts
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 3. Run `nexora-mobile`

```bash
cd ../nexora-mobile
npm install
npx expo start
```

> Point the mobile app's API base URL to your local machine IP (for LAN testing) or your live Vercel deployment URL.

---

## Deployment Notes (Vercel + Supabase)

When deploying `nexora-web` from this monorepo to **Vercel**:
1. Set the **Root Directory** to `nexora-web`.
2. Configure `DATABASE_URL` (use Supabase **Transaction Pooler**, port `6543`), `DIRECT_URL`, and `AUTH_SECRET` in Vercel Environment Variables.
3. Build command automatically runs `prisma generate --config prisma7.config.ts && next build` via `package.json`.

---

## Author

**Aditya Rizky Ramadhan**  
Full-Stack Web Developer  
- GitHub: [@AdityaRizky12](https://github.com/AdityaRizky12)
