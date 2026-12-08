import axios, {
  AxiosHeaders,
  type InternalAxiosRequestConfig,
} from "axios";
import toast from "react-hot-toast";
import { getAccessToken, hasSessionHint, setAccessToken, setSessionHint } from "@/auth/accessToken";
import { invalidateCacheByPrefix } from "@/utils/browserCache";
import { createInFlightGetAdapter } from "./inFlightGetAdapter";
import { invalidateLocalCacheResources } from "@/cache/localCache";

declare module "axios" {
  // Axios requires this generic to match its declaration; the augmentation adds only optional config fields.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars, @typescript-eslint/no-explicit-any
  interface AxiosRequestConfig<D = any> {
    suppressGlobalErrorToast?: boolean;
    suppressGlobalSuccessToast?: boolean;
    rooistaSuppressActivity?: boolean;
    rooistaActivityId?: string;
    rooistaActivityIsMutation?: boolean;
  }
}

type ApiErrorBody = {
  code?: string;
  detail?: string;
  error?: string;
  message?: string;
  [key: string]: unknown;
};

export const isAccountSuspendedError = (error: unknown) =>
  axios.isAxiosError<ApiErrorBody>(error)
  && error.response?.data?.code === "account_suspended";

export const getApiErrorMessage = (error: unknown, fallback = "Something went wrong. Please try again.") => {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const data: unknown = (error.response as { data?: unknown } | undefined)?.data;
    const status = error.response?.status;
    if (typeof data === "string" && data.trim()) {
      if (data.includes("CSRF verification failed") || data.includes("Origin checking failed")) {
        return "We couldn't verify this request. Please refresh the page and try again. If the problem continues, contact support.";
      }
      if (/<(?:!doctype html|html\b)/i.test(data)) {
        return status === 403
          ? "We couldn't verify this request. Please refresh the page and try again. If the problem continues, contact support."
          : "The server couldn't complete your request. Please try again.";
      }
      return data;
    }
    if (data && typeof data === "object") {
      const body = data as ApiErrorBody;
      const directMessage = body.detail || body.error || body.message;
      if (typeof directMessage === "string" && directMessage.trim()) {
        if (directMessage.toLowerCase().includes("invalid credentials")) {
          return "The email or phone number and password don't match.";
        }
        if (directMessage === "Forbidden") return "You don't have permission to do that.";
        return directMessage;
      }

      const fieldMessage = Object.entries(data)
        .filter(([key]) => !["code", "status"].includes(key))
        .flatMap(([, value]) => Array.isArray(value) ? value : [value])
        .map((value) => typeof value === "string" ? value : "")
        .filter(Boolean)
        .join("; ");
      if (fieldMessage.toLowerCase().includes("invalid credentials")) {
        return "The email or phone number and password don't match.";
      }
      if (fieldMessage) return fieldMessage;
    }
    const statusMessages: Record<number, string> = {
      400: "Please check the information you entered and try again.",
      401: "Your session has expired. Please sign in again.",
      403: "We couldn't verify this request. Please refresh the page and try again. If the problem continues, contact support.",
      404: "The requested item could not be found.",
      409: "This action conflicts with the current state. Please refresh and try again.",
      500: "The server could not complete your request.",
      502: "The external service is temporarily unavailable.",
      503: "The service is temporarily unavailable.",
    };
    return statusMessages[error.response?.status || 0] || error.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
};

const apiBaseUrl = (() => {
  const configured = (import.meta.env.VITE_API_BASE_URL ?? "").trim();
  if (configured) {
    return configured.endsWith("/") ? configured : `${configured}/`;
  }

  if (import.meta.env.PROD) {
    throw new Error("VITE_API_BASE_URL must be configured for production.");
  }

  const fallback = "/api/";
  console.warn("VITE_API_BASE_URL is missing; using the same-origin API proxy:", fallback);
  return fallback;
})();

const axiosClient = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

const inFlightGetRequests = createInFlightGetAdapter(
  axios.getAdapter(axiosClient.defaults.adapter),
  axiosClient.defaults.validateStatus,
);
axiosClient.defaults.adapter = inFlightGetRequests.adapter;

const publicEndpoints = [
  "csrf/",
  "login/",
  "register/",
  "forgot-password/",
  "reset-password/",
  "properties/maps-config/",
  "rooms/",
  "token/refresh/",
  "token/logout/",
];

let csrfToken: string | null = null;
let csrfRequest: Promise<string> | null = null;
let refreshRequest: Promise<string> | null = null;
let nextActivityId = 0;

export const ensureCsrfToken = async (): Promise<string> => {
  if (csrfToken) return csrfToken;
  if (!csrfRequest) {
    csrfRequest = axios
      .get<{ csrfToken?: string }>(`${apiBaseUrl}csrf/`, { withCredentials: true })
      .then((response) => {
        if (!response.data.csrfToken) throw new Error("CSRF bootstrap response did not include a token.");
        csrfToken = response.data.csrfToken;
        return csrfToken;
      })
      .finally(() => { csrfRequest = null; });
  }
  return csrfRequest;
};

const isPublicEndpoint = (url = "", method = "get") => {
  const path = url.split("?")[0].replace(/^\/+/, "");
  if (publicEndpoints.includes(path)) return true;
  if (method.toUpperCase() !== "GET") return false;
  return /^rooms\/(?:\d+|upcoming(?:\/\d+)?)\/$/.test(path);
};
const isUnsafeMethod = (method = "get") => !["GET", "HEAD", "OPTIONS", "TRACE"].includes(method.toUpperCase());

const invalidateAfterMutation = (url: string) => {
  const path = url.split("?")[0].replace(/^\/+/, "");
  const isAdminOwnerPayoutMutation = path.startsWith("payments/admin/owner-pay-status/");
  const isAdminOwnerBillingMutation = (
    isAdminOwnerPayoutMutation
    || path.startsWith("payments/admin/owner-charges/")
    || path.startsWith("payments/admin/owner-bonuses/")
  );
  const isBookingOrPayment = path.startsWith("bookings/")
    || (path.startsWith("payments/") && !isAdminOwnerBillingMutation);
  const isAchievement = path.startsWith("achievements/") && !path.startsWith("achievements/admin/");
  const isReview = path.includes("/reviews/");
  const isOwnerPropertyChange = (
    (path.startsWith("properties/") && !isReview)
    || path.startsWith("rooms/create/")
  );
  const isAdminChange = path.startsWith("admin/");
  const isAdminDashboardChange = path.startsWith("admin/users/")
    || path.startsWith("admin/kyc/")
    || path.startsWith("admin/properties/")
    || path.startsWith("admin/rooms/")
    || path.startsWith("admin/bookings/");

  inFlightGetRequests.clear();

  if (isBookingOrPayment || isAchievement) {
    invalidateCacheByPrefix("user-dashboard:");
    invalidateCacheByPrefix("owner-dashboard:");
    void invalidateLocalCacheResources(isBookingOrPayment
      ? ["user-dashboard-page", "owner-dashboard", "admin-dashboard-stats"]
      : ["user-dashboard-page", "owner-dashboard"]);
    if (isBookingOrPayment) {
      invalidateCacheByPrefix("booking-calendar:");
      invalidateCacheByPrefix("rent-payment-access:");
      invalidateCacheByPrefix("public-rooms:");
      invalidateCacheByPrefix("room-detail:");
      invalidateCacheByPrefix("house-previews");
      invalidateCacheByPrefix("house-rooms:");
      void invalidateLocalCacheResources([
        "public-room-list",
        "upcoming-room-list",
        "room-detail",
        "house-previews",
        "house-rooms",
      ]);
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("rooista:dashboard-invalidated"));
      if (isBookingOrPayment) {
        window.dispatchEvent(new Event("rooista:rent-payment-access-invalidated"));
      }
    }
  }

  if (isAdminOwnerPayoutMutation) {
    invalidateCacheByPrefix("owner-dashboard:");
    void invalidateLocalCacheResources(["owner-dashboard"]);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("rooista:owner-dashboard-invalidated"));
    }
  }

  if (isOwnerPropertyChange) {
    invalidateCacheByPrefix("owner-dashboard:");
    invalidateCacheByPrefix("public-rooms:");
    invalidateCacheByPrefix("room-detail:");
    invalidateCacheByPrefix("house-previews");
    invalidateCacheByPrefix("house-rooms:");
    void invalidateLocalCacheResources([
      "owner-dashboard",
      "admin-dashboard-stats",
      "public-room-list",
      "upcoming-room-list",
      "room-detail",
      "house-previews",
      "house-rooms",
    ]);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("rooista:owner-dashboard-invalidated"));
    }
  } else if (isReview) {
    invalidateCacheByPrefix("public-rooms:");
    invalidateCacheByPrefix("room-detail:");
    invalidateCacheByPrefix("house-rooms:");
    void invalidateLocalCacheResources([
      "public-room-list",
      "room-detail",
      "house-rooms",
    ]);
  }

  if (isAdminChange) {
    if (isAdminDashboardChange) {
      invalidateCacheByPrefix("admin-dashboard-stats:");
      void invalidateLocalCacheResources(["admin-dashboard-stats"]);
    }
    if (path.startsWith("admin/kyc/")) {
      invalidateCacheByPrefix("admin-kyc:");
    }
    if (
      path.startsWith("admin/properties/")
      || path.startsWith("admin/rooms/")
      || path.startsWith("admin/bookings/")
    ) {
      invalidateCacheByPrefix("public-rooms:");
      invalidateCacheByPrefix("room-detail:");
      invalidateCacheByPrefix("house-previews");
      invalidateCacheByPrefix("house-rooms:");
      void invalidateLocalCacheResources([
        "public-room-list",
        "upcoming-room-list",
        "room-detail",
        "house-previews",
        "house-rooms",
      ]);
    }
    if (isAdminDashboardChange && typeof window !== "undefined") {
      window.dispatchEvent(new Event("rooista:admin-dashboard-invalidated"));
    }
  }
};

const finishApiActivity = (
  config: InternalAxiosRequestConfig | undefined,
  outcome: "success" | "error" | "dismiss",
  message?: string,
) => {
  const activityId = config?.rooistaActivityId;
  if (!activityId) return;
  window.dispatchEvent(new CustomEvent("rooista:api-activity", {
    detail: { id: activityId, active: false },
  }));
  if (!config.rooistaActivityIsMutation || outcome === "dismiss") {
    toast.dismiss(activityId);
  } else if (outcome === "success") {
    const method = config.method?.toUpperCase();
    const successMessage = method === "POST"
      ? "Completed successfully"
      : method === "DELETE"
        ? "Removed successfully"
        : "Changes saved";
    toast.success(message || successMessage, { id: activityId });
  } else {
    toast.error(message || "Unable to complete this action.", { id: activityId });
  }
};

export const refreshAccessToken = async (): Promise<string> => {
  if (!refreshRequest) {
    refreshRequest = (async () => {
      const csrf = await ensureCsrfToken();
      const response = await axios.post<{ access?: string }>(
        `${apiBaseUrl}token/refresh/`,
        {},
        { withCredentials: true, headers: { "X-CSRFToken": csrf } },
      );
      if (!response.data.access) throw new Error("Refresh response missing access token.");
      setAccessToken(response.data.access);
      return response.data.access;
    })().finally(() => { refreshRequest = null; });
  }
  return refreshRequest;
};

axiosClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const url = config.url ?? "";
  if (isUnsafeMethod(config.method) && !url.endsWith("csrf/") && !csrfToken) {
    await ensureCsrfToken();
  }

  const headers = new AxiosHeaders(config.headers);
  let token = getAccessToken();
  if (!token && hasSessionHint() && !isPublicEndpoint(url, config.method)) {
    token = await refreshAccessToken();
  }
  if (token && !isPublicEndpoint(url, config.method)) headers.set("Authorization", `Bearer ${token}`);
  if (isUnsafeMethod(config.method) && csrfToken) headers.set("X-CSRFToken", csrfToken);
  config.headers = headers;
  if (!config.rooistaSuppressActivity && !config.rooistaActivityId) {
    const activityId = `api-action-${++nextActivityId}`;
    const method = config.method?.toUpperCase();
    const isMutation = isUnsafeMethod(config.method);
    const label = !isMutation
      ? "Loading…"
      : method === "DELETE"
        ? "Removing…"
        : method === "POST"
          ? "Processing…"
          : "Saving changes…";
    config.rooistaActivityId = activityId;
    config.rooistaActivityIsMutation = isMutation;
    window.dispatchEvent(new CustomEvent("rooista:api-activity", {
      detail: { id: activityId, label, active: true },
    }));
    if (isMutation) toast.loading(label, { id: activityId });
  }
  return config;
});

axiosClient.interceptors.response.use(
  (response) => {
    if (isUnsafeMethod(response.config.method)) {
      invalidateAfterMutation(response.config.url ?? "");
    }
    finishApiActivity(
      response.config,
      response.config.suppressGlobalSuccessToast ? "dismiss" : "success",
    );
    return response;
  },
  async (error) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry
      && hasSessionHint() && !isPublicEndpoint(originalRequest.url, originalRequest.method)) {
      try {
        originalRequest._retry = true;
        const nextAccessToken = await refreshAccessToken();

        const headers = new AxiosHeaders(originalRequest.headers);
        headers.set("Authorization", `Bearer ${nextAccessToken}`);
        originalRequest.headers = headers;

        return axiosClient(originalRequest);
      } catch (refreshError) {
        finishApiActivity(
          originalRequest,
          isAccountSuspendedError(refreshError) ? "error" : "dismiss",
          isAccountSuspendedError(refreshError)
            ? getApiErrorMessage(refreshError)
            : undefined,
        );
        setSessionHint(false);
        setAccessToken(null);
        if (isAccountSuspendedError(refreshError)) {
          window.dispatchEvent(new Event("auth:account-suspended"));
          return Promise.reject(refreshError);
        }
        window.dispatchEvent(new Event("auth:session-expired"));
        toast.error("Your session has expired. Please sign in again.");
        return Promise.reject(refreshError);
      }
    }

    if (isAccountSuspendedError(error)) {
      finishApiActivity(originalRequest, "error", getApiErrorMessage(error));
      setSessionHint(false);
      setAccessToken(null);
      window.dispatchEvent(new Event("auth:account-suspended"));
      return Promise.reject(error);
    }

    if (!originalRequest?.suppressGlobalErrorToast) {
      const message = getApiErrorMessage(error);
      if (originalRequest?.rooistaActivityIsMutation) {
        finishApiActivity(originalRequest, "error", message);
      } else {
        finishApiActivity(originalRequest, "dismiss");
        toast.error(message, { id: `api-error:${message}` });
      }
    } else {
      finishApiActivity(originalRequest, "dismiss");
    }

    return Promise.reject(error);
  }
);

export const fetchDashboardCacheRevision = async (): Promise<string> => {
  const response = await axiosClient.get<{ revision: string }>("cache-revision/", {
    suppressGlobalErrorToast: true,
    rooistaSuppressActivity: true,
  });
  if (typeof response.data.revision !== "string" || !response.data.revision) {
    throw new Error("The server returned an invalid dashboard cache revision.");
  }
  return response.data.revision;
};

export default axiosClient;