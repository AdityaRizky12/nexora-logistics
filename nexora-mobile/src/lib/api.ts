import { getStoredToken } from "@/lib/storage";
import type {
  MobileCourierUser,
  MobileLoginResponse,
  MobileRegisterPayload,
  MobileRegisterResponse,
  MobileScanLookupResponse,
  MobileScanSubmitPayload,
  MobileScanSubmitResponse,
  MobileShipmentsResponse,
  MobileShipmentsTab,
  MobileTenantOption,
} from "@/lib/types";

const DEFAULT_API_URL = "https://nexora-logistics-ten.vercel.app";

function resolveApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, "");
  }
  return DEFAULT_API_URL;
}

export const API_BASE_URL = resolveApiBaseUrl();

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type UnauthorizedHandler = () => void | Promise<void>;

let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(
  handler: UnauthorizedHandler | null
): void {
  unauthorizedHandler = handler;
}

interface ApiFetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipAuth?: boolean;
  tokenOverride?: string | null;
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { body, headers, skipAuth = false, tokenOverride, ...rest } = options;

  const requestHeaders: Record<string, string> = {
    Accept: "application/json",
    ...(headers as Record<string, string> | undefined),
  };

  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
  }

  if (!skipAuth) {
    const token = tokenOverride ?? (await getStoredToken());
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      `Tidak dapat terhubung ke server (${API_BASE_URL}). Pastikan koneksi jaringan dan server backend aktif.`,
      0
    );
  }

  const data = (await response.json().catch(() => null)) as {
    error?: string;
    message?: string;
  } | null;

  if (response.status === 401 && !skipAuth) {
    if (unauthorizedHandler) {
      await unauthorizedHandler();
    }
    throw new ApiError(
      data?.error ?? "Sesi login Anda telah berakhir. Silakan masuk kembali.",
      401
    );
  }

  if (!response.ok) {
    throw new ApiError(
      data?.error ??
        data?.message ??
        `Permintaan gagal diproses (${response.status}).`,
      response.status
    );
  }

  return data as T;
}

export async function loginCourier(
  email: string,
  password: string
): Promise<MobileLoginResponse> {
  return apiFetch<MobileLoginResponse>("/api/mobile/login", {
    method: "POST",
    skipAuth: true,
    body: { email, password },
  });
}

export async function fetchActiveTenants(): Promise<MobileTenantOption[]> {
  const data = await apiFetch<{ tenants: MobileTenantOption[] }>(
    "/api/mobile/tenants",
    {
      method: "GET",
      skipAuth: true,
    }
  );
  return data.tenants ?? [];
}

export async function registerCourier(
  payload: MobileRegisterPayload
): Promise<MobileRegisterResponse> {
  return apiFetch<MobileRegisterResponse>("/api/mobile/register", {
    method: "POST",
    skipAuth: true,
    body: payload,
  });
}

export async function fetchCourierProfile(
  tokenOverride?: string
): Promise<MobileCourierUser> {
  const data = await apiFetch<{ courier: MobileCourierUser }>(
    "/api/mobile/me",
    {
      method: "GET",
      tokenOverride,
    }
  );
  return data.courier;
}

export async function fetchCourierShipments(
  tab: MobileShipmentsTab
): Promise<MobileShipmentsResponse> {
  const data = await apiFetch<MobileShipmentsResponse>(
    `/api/mobile/shipments?tab=${tab}`,
    {
      method: "GET",
    }
  );
  return {
    tab: data.tab ?? tab,
    availableCount: data.availableCount ?? 0,
    activeCount: data.activeCount ?? 0,
    completedCount: data.completedCount ?? 0,
    shipments: data.shipments ?? [],
  };
}

export async function lookupScanShipment(
  awb: string
): Promise<MobileScanLookupResponse> {
  const cleanAwb = awb.trim();
  return apiFetch<MobileScanLookupResponse>(
    `/api/mobile/shipments/scan/${encodeURIComponent(cleanAwb)}`,
    {
      method: "GET",
    }
  );
}

export async function submitScanAction(
  payload: MobileScanSubmitPayload
): Promise<MobileScanSubmitResponse> {
  return apiFetch<MobileScanSubmitResponse>("/api/mobile/shipments/scan", {
    method: "POST",
    body: payload,
  });
}
