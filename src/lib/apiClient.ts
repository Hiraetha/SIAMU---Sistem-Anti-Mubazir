const DEFAULT_API_BASE = "https://siamu-api.yushaanet.web.id/api/v1";

const rawEnvUrl = (
  import.meta as ImportMeta & { env?: { VITE_API_URL?: string } }
).env?.VITE_API_URL?.trim();

export const API_BASE = (rawEnvUrl || DEFAULT_API_BASE).replace(/\/+$/, "");

export const API_ORIGIN = API_BASE.replace(/\/api\/v1$/i, "");

export const AUTH_STORAGE_KEYS = {
  accessToken: "accessToken",
  refreshToken: "refreshToken",
  user: "siamuUser",
} as const;

export type UserRole = "pemilik" | "staf" | "agen";

export interface AuthUser {
  id: string;
  nama: string;
  email: string;
  peran: UserRole;
  kontak?: string | null;
  aktif?: boolean;
  createdAt?: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn?: string | number;
}

export interface AuthSessionResponse {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
    request_id?: string;
  };
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: unknown;
  public readonly requestId?: string;

  constructor(
    status: number,
    code: string,
    message: string,
    details: unknown = null,
    requestId?: string
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export function getAccessToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_STORAGE_KEYS.accessToken);
  } catch {
    return null;
  }
}

export function getRefreshToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_STORAGE_KEYS.refreshToken);
  } catch {
    return null;
  }
}

export function normalizeUserRole(raw?: unknown): UserRole {
  const value = String(raw ?? "").trim().toLowerCase();
  if (value === "pemilik" || value === "owner") return "pemilik";
  if (value === "agen" || value === "agent") return "agen";
  return "staf";
}

export function getStoredUser(): AuthUser | null {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEYS.user);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser> & { role?: string };
    if (!parsed || typeof parsed.email !== "string") return null;
    return {
      id: parsed.id ?? "",
      nama: parsed.nama ?? parsed.email,
      email: parsed.email,
      peran: normalizeUserRole(parsed.peran ?? parsed.role),
      kontak: parsed.kontak ?? null,
      aktif: parsed.aktif,
    };
  } catch {
    return null;
  }
}

export function saveAuthSession(session: {
  user?: AuthUser | null;
  tokens?: Partial<AuthTokens> | null;
}): void {
  try {
    if (session.tokens?.accessToken) {
      window.localStorage.setItem(
        AUTH_STORAGE_KEYS.accessToken,
        session.tokens.accessToken
      );
    }
    if (session.tokens?.refreshToken) {
      window.localStorage.setItem(
        AUTH_STORAGE_KEYS.refreshToken,
        session.tokens.refreshToken
      );
    }
    if (session.user) {
      window.localStorage.setItem(
        AUTH_STORAGE_KEYS.user,
        JSON.stringify(session.user)
      );
    }
  } catch {
    // Ignore storage quota errors in restricted browser modes
  }
}

export function clearAuthSession(): void {
  try {
    window.localStorage.removeItem(AUTH_STORAGE_KEYS.accessToken);
    window.localStorage.removeItem(AUTH_STORAGE_KEYS.refreshToken);
    window.localStorage.removeItem(AUTH_STORAGE_KEYS.user);
  } catch {
    // Ignore storage cleanup errors
  }
}

type AuthExpiredListener = () => void;
const authExpiredListeners = new Set<AuthExpiredListener>();

export function subscribeAuthExpired(listener: AuthExpiredListener): () => void {
  authExpiredListeners.add(listener);
  return () => {
    authExpiredListeners.delete(listener);
  };
}

function notifyAuthExpired(): void {
  authExpiredListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore listener failure
    }
  });
}

let refreshPromise: Promise<string | null> | null = null;

export async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });

    if (!res.ok) {
      clearAuthSession();
      notifyAuthExpired();
      return null;
    }

    const data = (await res.json()) as Partial<AuthSessionResponse>;
    if (!data.tokens?.accessToken) {
      clearAuthSession();
      notifyAuthExpired();
      return null;
    }

    saveAuthSession({
      user: data.user,
      tokens: data.tokens,
    });
    return data.tokens.accessToken;
  } catch {
    return null;
  }
}

export interface ApiFetchOptions extends RequestInit {
  /** Version integer for optimistic concurrency (sets If-Match header) */
  ifMatchVersion?: number | string;
  /** Explicit idempotency key; auto-generated UUID v4 on POST when idempotent is true */
  idempotencyKey?: string;
  /** Attach Idempotency-Key header automatically on POST (default: true) */
  idempotent?: boolean;
  /** Optional agent run correlation header (x-agent-run-id) */
  agentRunId?: string;
  /** Skip Authorization header (used for public auth endpoints) */
  skipAuth?: boolean;
  /** Query string parameters appended to path */
  query?: Record<string, string | number | boolean | undefined | null>;
}

function buildUrl(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>
): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const base = `${API_BASE}${normalizedPath}`;
  if (!query) return base;

  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== "") {
      params.set(key, String(val));
    }
  });
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `siamu-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
  retryOn401 = true
): Promise<T> {
  const {
    ifMatchVersion,
    idempotencyKey,
    idempotent = true,
    agentRunId,
    skipAuth = false,
    query,
    headers: customHeaders,
    ...fetchInit
  } = options;

  const headers = new Headers(customHeaders);
  const method = (fetchInit.method ?? "GET").toUpperCase();

  if (!skipAuth) {
    const token = getAccessToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const isFormData =
    typeof FormData !== "undefined" && fetchInit.body instanceof FormData;
  if (!isFormData && fetchInit.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (method === "POST" && idempotent && !headers.has("Idempotency-Key")) {
    headers.set("Idempotency-Key", idempotencyKey ?? generateIdempotencyKey());
  }

  if (ifMatchVersion !== undefined && ifMatchVersion !== "") {
    headers.set("If-Match", String(ifMatchVersion));
  }

  if (agentRunId) {
    headers.set("x-agent-run-id", agentRunId);
  }

  const url = buildUrl(path, query);
  let res: Response;
  try {
    res = await fetch(url, { ...fetchInit, method, headers });
  } catch (networkErr) {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      `Tidak dapat terhubung ke server API (${API_BASE}). Periksa koneksi internet atau status server.`,
      networkErr
    );
  }

  const isAuthEndpoint =
    path.startsWith("/auth/login") ||
    path.startsWith("/auth/register") ||
    path.startsWith("/auth/refresh");

  if (res.status === 401 && retryOn401 && !skipAuth && !isAuthEndpoint) {
    refreshPromise ??= refreshAccessToken().finally(() => {
      refreshPromise = null;
    });
    const nextToken = await refreshPromise;
    if (nextToken) {
      return apiFetch<T>(path, options, false);
    }
  }

  const contentType = res.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");

  if (!res.ok) {
    let payload: ApiErrorPayload | null = null;
    if (isJson) {
      payload = (await res.json().catch(() => null)) as ApiErrorPayload | null;
    } else {
      const text = await res.text().catch(() => "");
      if (text) {
        payload = { error: { message: text } };
      }
    }
    const err = payload?.error;
    throw new ApiError(
      res.status,
      err?.code ?? `HTTP_${res.status}`,
      err?.message ?? res.statusText ?? "Terjadi kesalahan pada server.",
      err?.details ?? null,
      err?.request_id
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }

  if (isJson) {
    return (await res.json()) as T;
  }

  return (await res.text()) as unknown as T;
}

export async function checkApiHealth(): Promise<{ ok: boolean; text: string }> {
  try {
    const res = await fetch(`${API_ORIGIN}/`, { method: "GET" });
    const text = await res.text();
    return { ok: res.ok, text };
  } catch {
    return { ok: false, text: "Offline" };
  }
}

export function getFriendlyErrorMessage(err: unknown): string {
  if (!(err instanceof ApiError)) {
    if (err instanceof Error && err.message) return err.message;
    return "Terjadi kesalahan yang tidak terduga.";
  }

  switch (err.code) {
    case "UNAUTHORIZED":
      return err.message && err.message.toLowerCase() !== "unauthorized"
        ? err.message
        : "Sesi Anda telah berakhir. Silakan masuk kembali.";
    case "FORBIDDEN_ROLE":
      return err.message || "Aksi ini khusus untuk akun Pemilik warung.";
    case "APPROVAL_REQUIRED":
      return (
        err.message ||
        "Tindakan ini memerlukan persetujuan Pemilik (HITL) terlebih dahulu."
      );
    case "DUPLICATE_SUSPECTED":
      return "Nota ini terdeteksi mirip dengan impor sebelumnya. Konfirmasi ulang untuk melanjutkan.";
    case "INSUFFICIENT_STOCK":
      return err.message || "Stok bahan tidak mencukupi untuk jumlah porsi tersebut.";
    case "MENU_DATE_EXISTS":
      return "Menu harian untuk tanggal tersebut sudah ada. Muat ulang atau ubah itemnya.";
    case "APPROVAL_EXPIRED":
    case "APPROVAL_HASH_MISMATCH":
      return "Persetujuan sudah kedaluwarsa atau draf berubah. Data dikembalikan ke draf.";
    case "VERSION_CONFLICT":
      return "Data sudah diperbarui di sesi lain (412). Muat ulang data terbaru lalu simpan lagi.";
    case "STATE_CONFLICT":
    case "IDEMPOTENCY_CONFLICT":
      return err.message || "Status data berubah. Muat ulang halaman untuk sinkronisasi.";
    case "MIN_ORDER_NOT_MET":
      return err.message || "Nilai pesanan di bawah minimum order supplier.";
    case "COST_INCOMPLETE":
      return err.message || "Harga bahan belum lengkap untuk menghitung HPP.";
    default:
      return err.message || `Permintaan gagal (${err.code}).`;
  }
}
