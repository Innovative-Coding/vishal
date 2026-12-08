/**
 * =========================================================
 * AUTH API SERVICE
 * Handles Register, Login, Forgot Password
 * =========================================================
 */

import axiosClient, { fetchDashboardCacheRevision } from "./axiosClient";
import type { UserProfile } from "@/auth/AuthContext";
import { getAccessToken as getInMemoryAccessToken, setAccessToken } from "@/auth/accessToken";
import {
  DASHBOARD_CACHE_TTL_MS,
  fetchWithCache,
  invalidateCacheByPrefix,
} from "@/utils/browserCache";
import { getCachedOrFetch } from "@/cache/localCache";

/* =========================================================
   TYPES
   ========================================================= */

export interface RegisterData {
  name: string;
  email: string;
  phone: string;
  password: string;
}

export interface RegistrationOtpResponse {
  message: string;
  challenge_id: string;
  expires_in: number;
}

export type ContactOtpRequest = Pick<UserProfile, "email" | "phone">;

export type ContactOtpChallenge = {
  challenge_id: string;
  expires_in: number;
};

export type ContactOtpVerification = ContactOtpRequest & {
  challenge_id: string;
  name?: string;
  registered_email_otp: string;
};

export interface LoginData {
  email_or_phone: string;
  password: string;
}

export interface ForgotPasswordData {
  email: string;
}

type KycFiles = {
  aadhaar_file?: File;
  pan_file?: File;
  selfie_file?: File;
};

const uploadKycFiles = async (files: KycFiles, kycType: "owner" | "user") => {
  const uploaded: Record<string, string> = {};
  for (const [field, file] of Object.entries(files)) {
    if (!file) continue;
    const response = await axiosClient.post<{ upload_url: string; fields: Record<string, string>; file_path: string }>("kyc/upload-url/", {
      filename: file.name,
      content_type: file.type,
      field,
      kyc_type: kycType,
    });
    const uploadForm = new FormData();
    Object.entries(response.data.fields).forEach(([name, value]) => uploadForm.append(name, value));
    uploadForm.append("file", file, file.name);
    let uploadResponse: Response;
    try {
      uploadResponse = await fetch(response.data.upload_url, { method: "POST", body: uploadForm });
    } catch {
      const proxyForm = new FormData();
      proxyForm.append("field", field);
      proxyForm.append("kyc_type", kycType);
      proxyForm.append("file", file, file.name);
      const proxyResponse = await axiosClient.post<{ file_path: string; content_type: string }>("kyc/upload/", proxyForm, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      uploaded[field] = proxyResponse.data.file_path;
      uploaded[`${field}_content_type`] = proxyResponse.data.content_type;
      continue;
    }
    if (!uploadResponse.ok) {
      const responseBody = await uploadResponse.text();
      const proxyForm = new FormData();
      proxyForm.append("field", field);
      proxyForm.append("kyc_type", kycType);
      proxyForm.append("file", file, file.name);
      try {
        const proxyResponse = await axiosClient.post<{ file_path: string; content_type: string }>("kyc/upload/", proxyForm, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        uploaded[field] = proxyResponse.data.file_path;
        uploaded[`${field}_content_type`] = proxyResponse.data.content_type;
        continue;
      } catch {
        throw new Error(`Cloud storage upload failed for ${field} (${uploadResponse.status}): ${responseBody || "R2 rejected the upload policy"}`);
      }
    }
    uploaded[field] = response.data.file_path;
    uploaded[`${field}_content_type`] = file.type;
  }
  return uploaded;
};

export const submitKYC = async (data: {
  aadhaar_file?: File;
  pan_file?: File;
  selfie_file?: File;
}): Promise<UserProfile> => {
  const response = await axiosClient.post<UserProfile>("kyc/", await uploadKycFiles(data, "owner"));
  invalidateCacheByPrefix("owner-dashboard:");
  invalidateCacheByPrefix("user-dashboard:");
  return response.data;
};

export const submitUserKYC = async (data: {
  aadhaar_file?: File;
  pan_file?: File;
  selfie_file?: File;
}): Promise<UserProfile> => {
  const response = await axiosClient.post<UserProfile>("kyc/user/", await uploadKycFiles(data, "user"));
  invalidateCacheByPrefix("owner-dashboard:");
  invalidateCacheByPrefix("user-dashboard:");
  return response.data;
};

export type OwnerImagePlan = {
  code: string;
  name: string;
  max_images: number;
  daily_commission: string;
  monthly_fixed: string;
};

export type OwnerOnboardingStatus = {
  kyc_type: "owner";
  kyc_status: "not_submitted" | "pending" | "verified" | "failed";
  is_owner: boolean;
  can_create_properties: boolean;
  can_add_rooms: boolean;
  next_action: "submit_kyc" | "await_review" | "create_property";
  image_plans: OwnerImagePlan[];
};

export const getOwnerOnboardingStatus = async (): Promise<OwnerOnboardingStatus> => {
  const response = await axiosClient.get<OwnerOnboardingStatus>("owner/onboarding/status/");
  return response.data;
};

export interface AuthResponse {
  access?: string;
  message?: string;
  user?: UserProfile;
}

/* =========================================================
   REGISTER USER
   ========================================================= */

export const registerUser = async (
  data: RegisterData
): Promise<RegistrationOtpResponse> => {

  const response = await axiosClient.post<RegistrationOtpResponse>(
    "/register/",
    data,
    {
      suppressGlobalErrorToast: true,
      suppressGlobalSuccessToast: true,
    },
  );

  return response.data;
};

export const verifyRegistrationOtp = async (
  data: RegisterData & { challenge_id: string; otp: string },
): Promise<AuthResponse> => {
  const response = await axiosClient.post<AuthResponse>("/register/verify/", data, {
    suppressGlobalErrorToast: true,
    suppressGlobalSuccessToast: true,
  });
  return response.data;
};

/* =========================================================
   LOGIN USER
   ========================================================= */

export const loginUser = async (
  data: LoginData
): Promise<AuthResponse> => {

  const response = await axiosClient.post<AuthResponse>(
    "/login/",
    data
  );
  return response.data;
};

/* =========================================================
   FORGOT PASSWORD
   ========================================================= */

export const forgotPasswordApi = async (
  data: ForgotPasswordData
): Promise<AuthResponse> => {

  const response = await axiosClient.post<AuthResponse>(
    "/forgot-password/",
    data
  );

  return response.data;
};

/* =========================================================
   LOGOUT USER
   ========================================================= */

export const logoutUser = async () => {
  try {
    await axiosClient.post("token/logout/", {});
  } finally {
    setAccessToken(null);
  }
};

/* =========================================================
   GET ACCESS TOKEN
   ========================================================= */

export const getAccessToken = (): string | null => {
  return getInMemoryAccessToken();
};

export const getProfile = async (): Promise<UserProfile> => {
  const response = await axiosClient.get<UserProfile>("me/");
  return response.data;
};

export const updateProfile = async (data: Partial<UserProfile>): Promise<UserProfile> => {
  const response = await axiosClient.patch<UserProfile>("me/", data, {
    suppressGlobalErrorToast: true,
    suppressGlobalSuccessToast: true,
  });
  invalidateCacheByPrefix("owner-dashboard:");
  invalidateCacheByPrefix("user-dashboard:");
  return response.data;
};

export const requestContactOtp = async (
  data: ContactOtpRequest,
): Promise<ContactOtpChallenge> => {
  const response = await axiosClient.post<ContactOtpChallenge>("me/contact/otp/", data, {
    suppressGlobalErrorToast: true,
    suppressGlobalSuccessToast: true,
  });
  return response.data;
};

export const verifyContactOtp = async (
  data: ContactOtpVerification,
): Promise<UserProfile> => {
  const response = await axiosClient.post<UserProfile>("me/contact/verify/", data, {
    suppressGlobalErrorToast: true,
    suppressGlobalSuccessToast: true,
  });
  invalidateCacheByPrefix("owner-dashboard:");
  invalidateCacheByPrefix("user-dashboard:");
  return response.data;
};

export type AdminDashboardStats = {
  total_users: number;
  total_owners: number;
  total_admins: number;
  total_properties: number;
  total_bookings: number;
  pending_kyc: number;
  pending_owner_kyc: number;
  pending_user_kyc: number;
};

export const getAdminDashboardStats = async (adminId: number): Promise<AdminDashboardStats> => {
  let responseRevision: string | null = null;
  return getCachedOrFetch<AdminDashboardStats>(
    "admin-dashboard-stats",
    { role: "admin", accountId: adminId },
    null,
    async () => {
      const response = await axiosClient.get<AdminDashboardStats>("admin-dashboard/");
      const revision = response.headers["x-dashboard-cache-revision"];
      responseRevision = typeof revision === "string" ? revision : null;
      return response.data;
    },
    {
      getRevision: fetchDashboardCacheRevision,
      getFetchedRevision: () => responseRevision,
    },
  );
};

export type AdminKycRecord = {
  id: number;
  user_id?: number;
  status: "pending" | "verified" | "failed";
  rejection_reason?: string;
};

export type AdminKycResponse = {
  owner_kyc: AdminKycRecord[];
  user_kyc: AdminKycRecord[];
};

export const getAdminKyc = async (adminId: number): Promise<AdminKycResponse> => {
  return fetchWithCache<AdminKycResponse>(`admin-kyc:${adminId}`, async () => {
    const response = await axiosClient.get<AdminKycResponse>("admin/kyc/");
    return response.data;
  }, DASHBOARD_CACHE_TTL_MS);
};

export const updateAdminKycStatus = async (
  userId: number,
  status: AdminKycRecord["status"],
  kycType: "owner" | "user" = "owner",
  rejectionReason?: string,
) => {
  const response = await axiosClient.patch(`admin/kyc/${userId}/`, {
    status,
    kyc_type: kycType,
    rejection_reason: rejectionReason,
  });
  return response.data;
};

export const getAdminKycDocumentUrl = async (
  kycType: "owner" | "user",
  userId: number,
  field: "aadhaar_file" | "pan_file" | "selfie_file",
) => {
  const response = await axiosClient.get<{ download_url: string }>(
    `admin/kyc/${kycType}/${userId}/${field}/`,
  );
  return response.data.download_url;
};

export const deleteAdminKycDocument = async (
  kycType: "owner" | "user",
  userId: number,
  field: "aadhaar_file" | "pan_file" | "selfie_file",
) => {
  await axiosClient.delete(`admin/kyc/${kycType}/${userId}/${field}/delete/`);
};

export type AdminImagePlan = {
  id: number;
  code: string;
  name: string;
  max_images: number;
  daily_commission: string;
  monthly_fixed: string;
  is_active: boolean;
};

export const getAdminImagePlans = async (): Promise<AdminImagePlan[]> => {
  const response = await axiosClient.get<AdminImagePlan[]>("admin/image-plans/");
  return response.data;
};

export const updateAdminImagePlan = async (
  id: number,
  data: Partial<Pick<AdminImagePlan, "name" | "max_images" | "daily_commission" | "monthly_fixed" | "is_active">>,
): Promise<AdminImagePlan[]> => {
  const response = await axiosClient.patch<AdminImagePlan[]>(`admin/image-plans/${id}/`, data);
  return response.data;
};

export type AdminUserRecord = {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: "user" | "owner" | "admin";
  is_active: boolean;
  owner_kyc_status: string | null;
  user_kyc_status: string | null;
  created_at: string;
};

export type AdminUserUpdate = Partial<Pick<AdminUserRecord, "role" | "is_active">>;

export const getAdminUsers = async (query = ""): Promise<AdminUserRecord[]> => {
  const response = await axiosClient.get<AdminUserRecord[]>("admin/users/", { params: { q: query } });
  return response.data;
};

export const updateAdminUser = async (
  userId: number,
  update: AdminUserUpdate,
): Promise<AdminUserRecord> => {
  const response = await axiosClient.patch<AdminUserRecord>(
    `admin/users/${userId}/`,
    update,
  );
  return response.data;
};

export type AdminPage<T> = {
  results: T[];
  pagination: { page: number; pages: number; total: number; page_size: number };
};

export type AdminPropertyRecord = {
  id: number;
  house_name: string;
  house_number: string;
  property_type: string;
  moderation_status: "approved" | "suspended";
  moderation_note: string;
  owner: { id: number; name: string; email: string; role: string; is_active: boolean };
  city: string | null;
  room_count: number;
  created_at: string;
};

export type AdminRoomRecord = {
  id: number;
  property_id: number;
  property_name: string;
  property_status: "approved" | "suspended";
  owner: { id: number; name: string; email: string };
  room_number: string;
  room_name: string;
  room_type: string;
  capacity: number;
  current_tenants: number;
  status: string;
  is_active: boolean;
  monthly_rent: string;
  active_bookings: number;
};

export type AdminBookingRecord = {
  id: number;
  status: "pending" | "confirmed" | "cancelled";
  created_at: string;
  user: { id: number; name: string; email: string; phone: string; role: string };
  owner: { id: number; name: string; email: string; phone: string };
  room_id: number;
  room_number: string;
  property_id: number;
  property_name: string;
  start_date: string;
  end_date: string;
  rent_collection_method: "online" | "offline";
  payment_orders: Array<{
    id: number;
    order_id: string;
    amount: string | number;
    status: "created" | "paid" | "failed" | "cancelled";
    created_at: string;
    paid_at: string | null;
  }>;
  total_amount?: string | number;
};

export type AdminAuditRecord = {
  id: number;
  actor: { id: number; name: string };
  action: string;
  target_type: string;
  target_id: number;
  changes: Record<string, unknown>;
  created_at: string;
};

export type AdminOwnerOnboarding = {
  owner: {
    id: number;
    name: string;
    email: string;
    phone: string;
    is_active: boolean;
    suspension_reason: string;
    created_at: string;
  };
  kyc: { id: number; status: string; rejection_reason: string } | null;
  properties: Array<{
    id: number;
    house_name: string;
    house_number: string;
    moderation_status: string;
    moderation_note: string;
    room_count: number;
    active_room_count: number;
    payment_details_verified: boolean;
  }>;
  readiness: {
    account_active: boolean;
    kyc_verified: boolean;
    has_property: boolean;
    has_approved_property: boolean;
    has_active_room: boolean;
    ready_for_renters: boolean;
  };
};

export const getAdminProperties = async (params: { q?: string; page?: number } = {}) => {
  const response = await axiosClient.get<AdminPage<AdminPropertyRecord>>("admin/properties/", { params });
  return response.data;
};

export const updateAdminPropertyStatus = async (
  propertyId: number,
  status: AdminPropertyRecord["moderation_status"],
  moderation_note = "",
) => {
  const response = await axiosClient.patch(`admin/properties/${propertyId}/status/`, { status, moderation_note });
  return response.data;
};

export const getAdminRooms = async (params: { q?: string; page?: number } = {}) => {
  const response = await axiosClient.get<AdminPage<AdminRoomRecord>>("admin/rooms/", { params });
  return response.data;
};

export const updateAdminRoomStatus = async (roomId: number, is_active: boolean) => {
  const response = await axiosClient.patch(`admin/rooms/${roomId}/status/`, { is_active });
  return response.data;
};

export const getAdminBookings = async (params: { q?: string; page?: number; page_size?: number } = {}) => {
  const response = await axiosClient.get<AdminPage<AdminBookingRecord>>("admin/bookings/", { params });
  return response.data;
};

export const updateAdminBookingStatus = async (
  bookingId: number,
  status: AdminBookingRecord["status"],
) => {
  const response = await axiosClient.patch(`admin/bookings/${bookingId}/status/`, { status });
  return response.data;
};

export const getAdminOwnerOnboarding = async (ownerId: number) => {
  const response = await axiosClient.get<AdminOwnerOnboarding>(`admin/owners/${ownerId}/onboarding/`);
  return response.data;
};

export const getAdminAuditLog = async (params: {
  page?: number;
  action?: string;
  target_type?: string;
} = {}) => {
  const response = await axiosClient.get<AdminPage<AdminAuditRecord>>("admin/audit-log/", { params });
  return response.data;
};
