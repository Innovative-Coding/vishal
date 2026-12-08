import axiosClient from "./axiosClient";

export type AchievementEventType =
  | "booking_success"
  | "room_published"
  | "police_verification"
  | "booking_cancellation";

export type AchievementActivity = {
  id: number;
  event_type: AchievementEventType;
  description: string;
  points: number;
  created_at: string;
  booking_id: number | null;
  room_id: number | null;
};

export type AchievementBooking = {
  id: number;
  room: string;
  property: string;
  owner: string;
  start_date: string;
  end_date: string;
};

export type ScratchCard = {
  id: number;
  booking_id: number;
  room_id: number | null;
  plan_code: string;
  points: number;
  status: "available" | "revealed";
  created_at: string;
};

export type AchievementSummary = {
  role: "owner" | "user";
  total_points: number;
  cashback_balance: string;
  scratch_card_count: number;
  scratch_cards: ScratchCard[];
  event_totals: Partial<Record<AchievementEventType, number>>;
  recent_activity: AchievementActivity[];
  history_page: number;
  history_pages: number;
  history_total: number;
  eligible_bookings: AchievementBooking[];
  police_verification_fee: string | null;
};

export type AchievementLeaderboardEntry = {
  rank: number;
  name: string;
  points: number;
  is_current_user: boolean;
};

export type LeaderboardControl = {
  user_leaderboard_enabled: boolean;
  owner_leaderboard_enabled: boolean;
};

export type PoliceVerificationAddress = Record<string, string>;
export type PoliceVerificationFormData = Record<
  string,
  string | boolean | PoliceVerificationAddress | undefined
>;
export type PoliceVerificationForm = {
  booking: {
    id: number;
    status: string;
    property_id: number;
    property_name: string;
    room_name: string;
    owner_name: string;
    owner_email: string;
    owner_phone: string;
  } | null;
  tenant_data: PoliceVerificationFormData;
  owner_data: PoliceVerificationFormData;
  address_document: {
    name: string;
    content_type: string;
    size: number;
  } | null;
  owner_data_exists: boolean;
  owner_data_editable: boolean;
  amount: string;
  payment_status: "pending" | "paid" | null;
  paid_at: string | null;
  verification_id: number | null;
  standalone: boolean;
  created_at?: string;
};
export type PoliceVerificationBooking = NonNullable<PoliceVerificationForm["booking"]>;
export type PoliceVerificationStandaloneForm = PoliceVerificationForm & {
  booking: null;
  verification_id: number;
};
export type OwnerPoliceVerificationProperty = {
  property_id: number;
  property_name: string;
  house_number: string;
  city: string;
  form_data: PoliceVerificationFormData;
  exists: boolean;
  profile_id: number | null;
  connected: boolean;
  phone_number: string;
};
export type OwnerPoliceVerificationProfile = {
  id: number;
  property_id: number | null;
  property_name: string | null;
  phone_number: string;
  form_data: PoliceVerificationFormData;
  connected: boolean;
};
export type AdminPoliceVerification = {
  id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  booking_id: number | null;
  property_id: number | null;
  property_name: string | null;
  room_name: string | null;
  owner_name: string;
  status: "pending" | "paid";
  amount: string;
  paid_at: string | null;
  tenant_data: PoliceVerificationFormData;
  owner_data: PoliceVerificationFormData;
};

export const getAchievementSummary = async (historyPage = 1) => {
  const response = await axiosClient.get<AchievementSummary>("/achievements/", {
    params: { history_page: historyPage },
  });
  return response.data;
};

export const getAchievementLeaderboard = async () => {
  const response = await axiosClient.get<AchievementLeaderboardEntry[]>(
    "/achievements/leaderboard/",
  );
  return response.data;
};

export const getLeaderboardControl = async () => {
  const response = await axiosClient.get<LeaderboardControl>(
    "/achievements/leaderboard-control/",
  );
  return response.data;
};

export const updateUserLeaderboardControl = async (
  enabled: boolean,
) => {
  const response = await axiosClient.patch<LeaderboardControl>(
    "/achievements/admin/leaderboard-control/",
    { user_leaderboard_enabled: enabled },
  );
  return response.data;
};

export const recalculateAchievementPoints = async (
  role: "user" | "owner",
) => {
  const response = await axiosClient.post<{
    role: "user" | "owner";
    points_created: number;
  }>("/achievements/admin/recalculate-points/", { role });
  return response.data;
};

export const revealBookingReward = async (rewardId: number) => {
  const response = await axiosClient.post<{
    status: "revealed";
    cashback_amount: string;
    cashback_balance: string;
  }>(`/achievements/rewards/${rewardId}/reveal/`);
  return response.data;
};

export const applyForPoliceVerification = async (
  bookingId?: number,
  verificationId?: number,
) => {
  const response = await axiosClient.post<{
    id: number;
    booking_id: number | null;
    standalone: boolean;
    status: "pending" | "paid";
    amount: string;
  }>("/achievements/police-verifications/", {
    ...(bookingId ? { booking_id: bookingId } : {}),
    ...(verificationId ? { verification_id: verificationId } : {}),
  });
  return response.data;
};

export const getPoliceVerificationForm = async (
  bookingId?: number,
  verificationId?: number,
) => {
  const response = await axiosClient.get<PoliceVerificationForm>(
    "/achievements/police-verifications/forms/",
    {
      params: {
        ...(bookingId ? { booking_id: bookingId } : {}),
        ...(verificationId ? { verification_id: verificationId } : {}),
      },
    },
  );
  return response.data;
};

export const getPoliceVerificationBookings = async () => {
  const response = await axiosClient.get<{
    booked_fee: string;
    standalone_fee: string;
    bookings: PoliceVerificationBooking[];
    standalone_forms: PoliceVerificationStandaloneForm[];
  }>("/achievements/police-verifications/forms/");
  return response.data;
};

export const savePoliceVerificationForm = async (
  bookingId: number,
  tenantData: PoliceVerificationFormData,
  ownerData?: PoliceVerificationFormData,
) => {
  const response = await axiosClient.put<PoliceVerificationForm>(
    "/achievements/police-verifications/forms/",
    {
      booking_id: bookingId,
      tenant_data: tenantData,
      ...(ownerData ? { owner_data: ownerData } : {}),
    },
  );
  return response.data;
};

export const saveStandalonePoliceVerificationForm = async (
  verificationId: number | null,
  tenantData: PoliceVerificationFormData,
  ownerData: PoliceVerificationFormData,
) => {
  const response = await axiosClient.put<PoliceVerificationForm>(
    "/achievements/police-verifications/forms/",
    {
      standalone: true,
      ...(verificationId ? { verification_id: verificationId } : {}),
      tenant_data: tenantData,
      owner_data: ownerData,
    },
  );
  return response.data;
};

export const uploadPoliceVerificationDocument = async (
  verificationId: number,
  file: File,
) => {
  const formData = new FormData();
  formData.append("file", file);
  const response = await axiosClient.post<NonNullable<PoliceVerificationForm["address_document"]>>(
    `/achievements/police-verifications/forms/${verificationId}/document/`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return response.data;
};

export const getPoliceVerificationDocument = async (verificationId: number) => {
  const response = await axiosClient.get<
    NonNullable<PoliceVerificationForm["address_document"]> & { download_url: string }
  >(`/achievements/police-verifications/forms/${verificationId}/document/`);
  return response.data;
};

export const getOwnerPoliceVerificationProperties = async () => {
  const response = await axiosClient.get<OwnerPoliceVerificationProperty[]>(
    "/achievements/police-verifications/owner-properties/",
  );
  return response.data;
};

export const saveOwnerPoliceVerificationProfile = async (
  propertyId: number,
  formData: PoliceVerificationFormData,
) => {
  const response = await axiosClient.put<OwnerPoliceVerificationProperty>(
    `/achievements/police-verifications/owner-properties/${propertyId}/`,
    { form_data: formData },
  );
  return response.data;
};

export const searchOwnerPoliceVerificationProfiles = async (query: string) => {
  const response = await axiosClient.get<OwnerPoliceVerificationProfile[]>(
    "/achievements/police-verifications/owner-profiles/",
    { params: { q: query } },
  );
  return response.data;
};

export const updateOwnerPoliceVerificationProfile = async (
  profileId: number,
  formData: PoliceVerificationFormData,
) => {
  const response = await axiosClient.put<OwnerPoliceVerificationProfile>(
    `/achievements/police-verifications/owner-profiles/${profileId}/`,
    { form_data: formData },
  );
  return response.data;
};

export const linkOwnerPoliceVerificationProfile = async (
  profileId: number,
  propertyId: number,
  formData?: PoliceVerificationFormData,
) => {
  const response = await axiosClient.post<OwnerPoliceVerificationProfile>(
    `/achievements/police-verifications/owner-profiles/${profileId}/link/`,
    { property_id: propertyId, ...(formData ? { form_data: formData } : {}) },
  );
  return response.data;
};

export const getAdminPoliceVerifications = async (query = "") => {
  const response = await axiosClient.get<{
    results: AdminPoliceVerification[];
    has_more: boolean;
  }>("/achievements/admin/police-verifications/", { params: { q: query } });
  return response.data;
};

export const updateAdminPoliceVerification = async (
  verificationId: number,
  tenantData: PoliceVerificationFormData,
  ownerData: PoliceVerificationFormData,
) => {
  const response = await axiosClient.patch<{ id: number; updated: string[] }>(
    `/achievements/admin/police-verifications/${verificationId}/`,
    { tenant_data: tenantData, owner_data: ownerData },
  );
  return response.data;
};

export const downloadAdminPoliceVerificationForms = async () => {
  const response = await axiosClient.get<Blob>(
    "/achievements/admin/police-verifications/export/",
    { responseType: "blob" },
  );
  return response.data;
};

export const createPoliceVerificationCheckout = async (
  verificationId: number,
) => {
  const response = await axiosClient.post<{
    status: string;
    payment_session_id: string;
    order_id: string;
    amount: string;
    currency: string;
  }>("/payments/checkout/", {
    police_verification_id: verificationId,
  });
  return response.data;
};
