export type Role = "SUPER_ADMIN" | "ADMIN" | "COURIER" | "CUSTOMER";

export type AccountStatus = "PENDING_APPROVAL" | "ACTIVE" | "REJECTED";

export type ShipmentStatus =
  | "PENDING"
  | "VERIFIED"
  | "PICKED_UP"
  | "IN_TRANSIT"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "ISSUE";

export type TransportMode = "LAND" | "SEA" | "AIR";

export type MobileScanAction =
  | "PICKUP"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "ISSUE";

export interface MobileTenantOption {
  id: string;
  name: string;
  codePrefix: string;
  slug?: string;
}

export interface MobileCourierUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  status: AccountStatus;
  tenantId: string | null;
  tenant: MobileTenantOption | null;
  vehicleInfo: string | null;
  licenseNumber: string | null;
  isAvailable: boolean;
  createdAt?: string;
}

export type MobileShipmentsTab = "available" | "active" | "history";

export interface MobileShipmentItem {
  id: string;
  trackingNumber: string;
  originCity: string;
  destCity: string;
  senderName: string;
  senderPhone: string;
  senderAddress: string;
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  packageDesc: string;
  weightKg: number;
  shippingCost: number;
  transportMode: TransportMode;
  status: ShipmentStatus;
  currentStep: number;
  courierId?: string | null;
  estimatedAt: string | null;
  deliveredAt: string | null;
  podImageUrl?: string | null;
  proofPhotoUrl?: string | null;
  receiverNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MobileShipmentsResponse {
  tab: MobileShipmentsTab;
  availableCount: number;
  activeCount: number;
  completedCount: number;
  shipments: MobileShipmentItem[];
}

export interface MobileTrackingLogItem {
  id: string;
  status: ShipmentStatus;
  location: string;
  description: string;
  createdAt: string;
}

export interface MobileScanShipmentDetail extends MobileShipmentItem {
  tenantId: string;
  courierId: string | null;
  tenant: MobileTenantOption;
  trackingLogs: MobileTrackingLogItem[];
  readyForCourier?: boolean;
  adminStagesCompleted?: number;
  adminStagesTotal?: number;
  nextAdminStageLabel?: string | null;
  blockedReason?: string | null;
}

export interface MobileScanActionOption {
  action: MobileScanAction;
  label: string;
  description: string;
}

export interface MobileLoginResponse {
  token: string;
  user: MobileCourierUser;
}

export interface MobileRegisterPayload {
  name: string;
  email: string;
  password: string;
  phone: string;
  tenantId: string;
  vehicleInfo: string;
  licenseNumber: string;
}

export interface MobileRegisterResponse {
  message: string;
  user: MobileCourierUser;
}

export interface MobileScanLookupResponse {
  shipment: MobileScanShipmentDetail;
  isClaimable?: boolean;
  readyForCourier?: boolean;
  adminStagesCompleted?: number;
  adminStagesTotal?: number;
  nextAdminStageLabel?: string | null;
  blockedReason?: string | null;
  availableActions: MobileScanActionOption[];
  allowedActions?: MobileScanActionOption[];
}

export interface MobileScanSubmitPayload {
  awb: string;
  action: MobileScanAction;
  location?: string;
  notes?: string;
  proofPhoto?: string;
}

export interface MobileScanSubmitResponse {
  message: string;
  shipment: {
    id: string;
    trackingNumber: string;
    status: ShipmentStatus;
    currentStep: number;
    courierId: string | null;
    deliveredAt: string | null;
    proofPhotoUrl?: string | null;
    receiverNotes: string | null;
    updatedAt: string;
  };
  trackingLog: MobileTrackingLogItem;
  availableActions: MobileScanActionOption[];
}
