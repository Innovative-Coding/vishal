import axiosClient, { fetchDashboardCacheRevision } from "./axiosClient";
import { AxiosError } from "axios";
import {
  DASHBOARD_CACHE_TTL_MS,
  fetchWithCache,
  invalidateCache,
  invalidateCacheByPrefix,
} from "@/utils/browserCache";
import { getCachedOrFetch, invalidateLocalCacheResources } from "@/cache/localCache";

/* =======================
   TYPES
======================= */

export type PropertyBasicsPayload = {
  house_name: string;
  house_number?: string | null;
  property_type?: "apartment" | "independent_house" | "hostel" | "pg" | "building";
  total_floors: number;
  total_rooms?: number | null;
  preferred_payment_method: "bank_transfer";
  location: {
    address: string;
    landmark?: string;
    area: string;
    city: PropertyCity;
    state: "Uttarakhand";
    pincode: string;
    latitude?: number | null;
    longitude?: number | null;
  };
  contact: {
    owner_name?: string;
    phone?: string;
    email?: string;
    alternate_phone?: string;
  };
  payment: {
    bank_name: string;
    branch_name: string;
    account_holder: string;
    account_number: string;
    ifsc_code: string;
    upi_id?: string;
  };
};

export type PropertyCity = "Srinagar Garhwal" | "Tehri Garhwal / Kirtinagar side" | "Pauri";
export const PROPERTY_CITY_OPTIONS: readonly PropertyCity[] = [
  "Srinagar Garhwal",
  "Tehri Garhwal / Kirtinagar side",
  "Pauri",
];

export type ImagePlan = {
  name: "free" | "standard" | "plus" | "premium";
  max_images: number;
  daily_commission: string;
  monthly_fixed: string;
};

export type CalendarEvent = {
  id: string;
  type: "booking" | "rent_due" | "rent_reminder" | "rent_paid";
  start_date: string;
  end_date: string;
  label: string;
  status: string;
  paid_at?: string;
};

export type CurrentMonthCalendar = {
  month: string;
  year: number;
  today: string;
  current_time: string;
  timezone: string;
  events: CalendarEvent[];
  truncated: boolean;
  next_payment?: { date: string; label: string } | null;
};

export type PropertySummary = {
  id: number;
  house_name: string;
  house_number: string | null;
  created_at: string;
  updated_at: string;
};

export type OwnedPropertySummary = {
  id: number;
  house_name: string;
  house_number: string | null;
  city: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  room_count: number;
};

export const MAX_PROPERTIES_PER_OWNER = 5;

export type PropertyDetails = PropertySummary & {
  property_type?: "apartment" | "independent_house" | "hostel" | "pg" | "building";
  total_floors: number;
  total_rooms?: number | null;
  preferred_payment_method: "bank_transfer";
  location: {
    address: string;
    landmark?: string;
    area: string;
    city: PropertyCity;
    state: "Uttarakhand";
    pincode: string;
    latitude?: number | string | null;
    longitude?: number | string | null;
  };
  contact: {
    owner_name?: string;
    phone: string;
    email?: string;
    alternate_phone?: string;
  };
  payment: {
    id?: number;
    bank_name: string;
    branch_name: string;
    account_holder: string;
    account_number: string;
    ifsc_code: string;
    upi_id?: string;
    is_verified: boolean;
  };
  rooms: Array<{
    id: number;
    room_type: string;
    room_number: string;
    room_name?: string;
    capacity: number;
    current_tenants?: number;
    status?: "available" | "full" | "inactive";
    monthly_rent?: number;
    deposit?: number | null;
    maintenance_fee?: number;
    amenities?: string[];
    included_services?: string[];
    billable_services?: Array<{ name: string; amount: number; unit?: string }>;
    why_love?: string[];
    rules?: string[];
    floor?: string;
    available_from?: string | null;
    gender_preference?: string;
    location?: {
      address: string;
      area: string;
      city: string;
      state: string;
      pincode: string;
      latitude?: number | string | null;
      longitude?: number | string | null;
    } | null;
    images: Array<{ id: number; image?: string; order: number }>;
  }>;
};

export type RoomPayload = {
  room_number: string;
  room_name?: string;
  room_type: "single" | "double" | "shared" | "studio" | "private" | "twin" | "triple" | "1rk";
  capacity: number;
  current_tenants?: number;
  status?: "available" | "full" | "inactive";
  monthly_rent?: number;
  deposit?: number | null;
  maintenance_fee?: number;
  image_plan?: "free" | "standard" | "plus" | "premium";
  amenities?: string[];
  included_services?: string[];
  billable_services?: Array<{ name: string; amount: number; unit?: string }>;
  why_love?: string[];
  rules?: string[];
  floor?: string;
  available_from?: string | null;
  gender_preference?: string;
  location?: {
    address: string;
    area: string;
    city: string;
    state: string;
    pincode: string;
    latitude?: number | null;
    longitude?: number | null;
  } | null;
  images?: string[];
  imageFiles?: File[];
  imageReplacementIds?: Array<number | null>;
};

export type HousePreview = {
  id: number;
  house_name: string;
  house_number: string | null;
  house_image?: string | null;
  cover_image?: string | null;
  owner_kyc_status?: string | null;
  room_count: number;
  city?: string;
};

export type HousePreviewResponse = {
  results: HousePreview[];
};

export type HouseRoomsResponse = {
  property_id: number;
  house_name: string;
  house_number: string | null;
  rooms: Array<{
    id: number;
    property_id?: number;
    room_number: string;
    room_type: string;
    capacity: number;
    monthly_rent?: number;
    deposit?: number | null;
    maintenance_fee?: number;
    amenities?: string[];
    included_services?: string[];
    billable_services?: Array<{ name: string; amount: number; unit?: string }>;
    why_love?: string[];
    rules?: string[] | Record<string, string>;
    floor?: string;
    available_from?: string | null;
    gender_preference?: string;
    images: Array<{ id: number; image?: string; order: number }>;
    reviews: Review[];
    average_rating: number | null;
    is_scheduled: boolean;
    scheduled_move_in_at: string | null;
    is_saved: boolean;
    remaining_capacity: number;
    is_available: boolean;
  }>;
};

export type PublicRoomListResponse = {
  count: number;
  next: string | null;
  previous: string | null;
  results: RoomDetailResponse[];
};

export type PublicRoomFilters = {
  search?: string;
  location?: string;
  availability?: "all" | "available" | "unavailable";
  min_price?: number;
  max_price?: number;
  min_rating?: number;
  ordering?: "room_number_asc" | "rating_desc" | "rating_asc" | "price_desc" | "price_asc" | "move_in_asc";
  move_in_from?: string;
  move_in_to?: string;
};

export type RoomDetailResponse = HouseRoomsResponse["rooms"][number] & {
  property_id: number;
  property_name: string;
  house_number: string | null;
  owner_name: string | null;
  location: {
    address: string;
    area: string;
    city: string;
    state: string;
    pincode: string;
    latitude: number | string | null;
    longitude: number | string | null;
  } | null;
  contact: {
    phone: string;
    alternate_phone?: string | null;
  } | null;
  is_scheduled: boolean;
  scheduled_move_in_at: string | null;
  is_saved: boolean;
  remaining_capacity: number;
  is_available: boolean;
  status?: "available" | "full" | "inactive";
  current_tenants?: number;
};

export type Review = {
  id: number;
  room_id?: number;
  room_number?: string;
  room_type?: string;
  property_name?: string;
  reviewer_id: number;
  reviewer_name: string;
  owner_name?: string;
  rating: 1 | 2 | 3 | 4 | 5;
  title: string;
  comment: string;
  owner_reply?: string;
  owner_replied_at?: string | null;
  is_visible?: boolean;
  moderation_note?: string;
  moderated_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type ReviewPanelData = {
  reviews: Review[];
  reviewable_rooms: Array<{
    id: number;
    room_number: string;
    room_type: string;
    property_name: string;
  }>;
};

export type CreateReviewPayload = {
  rating: 1 | 2 | 3 | 4 | 5;
  title: string;
  comment: string;
};

export type UserProperty = {
  id: number;
  house_name: string;
  house_number: string | null;
  created_at: string;
  updated_at: string;
  location: {
    address: string;
    area: string;
    city: string;
    state: string;
    pincode: string;
    latitude?: string;
    longitude?: string;
  };
  rooms: Array<{ id: number; room_type: string; images: Array<{ id: number; image?: string }>} >;
};

export type BookingItem = {
  id: number;
  room: number;
  room_type: string;
  room_capacity?: number;
  property: { id: number; house_name: string; house_number: string | null };
  start_date: string;
  end_date: string;
  next_payment_date?: string | null;
  rent_reminder_date?: string | null;
  requested_move_in_at?: string | null;
  total_amount: number;
  status: string;
  created_at: string;
};

export type UserDashboardData = {
  stats: {
    total_bookings: number;
    active_stays: number;
    upcoming_stays: number;
    paid_total: number;
    cashback_balance: number;
    scratch_card_count: number;
  };
  active_booking: BookingItem | null;
  upcoming_bookings: BookingItem[];
  recent_bookings: BookingItem[];
  payments: Array<{
    id: number;
    order_id: string;
    booking_id: number;
    property_name: string;
    payment_type: "generated" | "wifi" | "electricity" | "gas" | "rent";
    amount: number;
    currency: string;
    status: string;
    booking_status: string;
    payment_request_id: number | null;
    payment_request_status: string | null;
    created_at: string;
    paid_at: string | null;
  }>;
  room_payments: Array<{
    id: number;
    order_id: string;
    booking_id: number;
    property_name: string;
    amount: number;
    currency: string;
    status: string;
    booking_status: string;
    can_pay: boolean;
    payment_attempt_status: string | null;
    payment_type: "rent";
    created_at: string;
    paid_at: string | null;
  }>;
  generated_payments: Array<{
    id: number;
    booking_id: number;
    booking_status: string;
    property_name: string;
    room_type: string;
    payment_type: "generated" | "wifi" | "electricity" | "gas" | "rent";
    amount: number;
    currency: string;
    status: string;
    payment_order_status: string | null;
    payment_attempt_status: string | null;
    due_date: string | null;
    created_at: string;
    paid_at: string | null;
  }>;
  timezone: string;
  bookings_pagination: { page: number; pages: number; total: number; page_size: number };
  payments_pagination: { page: number; pages: number; total: number; page_size: number };
  next_month_rent: {
    amount: number;
    due_date: string;
    property_name: string;
    room_type: string;
  } | null;
  payment_summary: { current_month: number; previous_month: number };
  rent_payment_access?: RentPaymentAccess;
};

export type RentPaymentAccess = {
  has_pending_rent: boolean;
  booking_id: number | null;
  property_name: string | null;
  due_date: string | null;
  window_opens_on: string | null;
  deadline_at: string | null;
  payment_window_open: boolean;
  restricted: boolean;
};

export type OwnerDashboardData = {
  stats: {
    total_properties: number;
    total_rooms: number;
    occupied_rooms: number;
    occupancy_rate: number;
    monthly_earnings: number;
    pending_payout: number;
    cashback_balance: number;
    scratch_card_count: number;
  };
  properties: Array<{
    id: number;
    house_name: string;
    house_number: string;
    city: string;
    room_count: number;
    cover_image: string | null;
  }>;
  upcoming_bookings: Array<BookingItem & { renter_name: string }>;
  recent_bookings: Array<BookingItem & { renter_name: string }>;
  payments: Array<{
    id: number;
    amount: number;
    gross_amount: number;
    commission_amount: number;
    status: string;
    property_name: string;
    renter_name: string;
    created_at: string;
  }>;
};

export type OwnerRoom = {
  id: number;
  property_id: number;
  property_name: string;
  room_number: string;
  room_name?: string;
  room_type: "single" | "double" | "shared" | "studio" | "private" | "twin" | "triple" | "1rk";
  capacity: number;
  current_tenants: number;
  status: "available" | "full" | "inactive";
  monthly_rent?: number | null;
  deposit: number | null;
  maintenance_fee?: number | null;
  image_plan: string;
  is_active: boolean;
  amenities: string[];
  included_services: string[];
  billable_services: Array<{ name: string; amount: number; unit?: string }>;
  why_love: string[];
  rules: string[];
  floor: string;
  available_from: string | null;
  gender_preference: string;
  image_count: number;
  images: Array<{ id: number; image: string; order: number }>;
};

export const getOwnerRooms = async (propertyId?: number): Promise<OwnerRoom[]> => {
  if (propertyId !== undefined && (!Number.isInteger(propertyId) || propertyId < 1)) {
    throw new Error("Valid property ID is required");
  }
  const response = await axiosClient.get<OwnerRoom[]>("/properties/owner-rooms/", {
    params: propertyId === undefined ? undefined : { property_id: propertyId },
  });
  return response.data;
};

type OwnerRoomUpdatePayload = Omit<Partial<OwnerRoom>, "images"> &
  Omit<Partial<RoomPayload>, "images">;

export const updateOwnerRoom = async (
  roomId: number,
  payload: OwnerRoomUpdatePayload,
) => {
  const { imageFiles = [], imageReplacementIds, ...roomData } = payload;
  let requestData: object | FormData = roomData;
  if (imageFiles.length) {
    const formData = new FormData();
    formData.append(
      "data",
      JSON.stringify({
        ...roomData,
        image_replacement_ids: imageReplacementIds ?? imageFiles.map(() => null),
      }),
    );
    imageFiles.forEach((file) => formData.append("images", file, file.name));
    requestData = formData;
  }
  const response = await axiosClient.patch<OwnerRoom>(
    `/properties/owner-rooms/${roomId}/`,
    requestData,
    imageFiles.length ? { headers: { "Content-Type": "multipart/form-data" } } : undefined,
  );
  invalidateCacheByPrefix("owner-dashboard:");
  invalidateCache("house-previews");
  return response.data;
};

export type CreateBookingPayload = {
  room_id: number;
  start_date: string;
  end_date: string;
};

export type PaymentRequestItem = {
  id: number;
  user_id: number;
  user_name: string;
  room_id: number;
  room_type: string;
  property_id: number;
  property_name: string;
  booking_id: number;
  start_date: string;
  end_date: string;
  amount: number;
  payment_type: "generated" | "wifi" | "electricity" | "gas" | "rent";
  status: "requested" | "approved" | "rejected" | "paid" | "cancelled";
  note: string;
  review_note: string;
  created_at: string;
  reviewed_at: string | null;
};

/* =======================
   VALIDATION HELPERS
======================= */

const validateIFSC = (ifsc: string): boolean => {
  const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
  return ifscRegex.test(ifsc);
};

const validateAccountNumber = (accountNumber: string): boolean => {
  return /^\d{9,18}$/.test(accountNumber.replace(/\s/g, ""));
};

/* =======================
   ERROR HANDLER
======================= */

type ApiErrorResponse = {
  detail?: string;
  error?: string;
  message?: string;
  [key: string]: unknown;
};

export type PropertyRequestOptions = {
  suppressGlobalErrorToast?: boolean;
};

const getErrorMessage = (error: unknown): string => {
  if ((error as AxiosError).isAxiosError) {
    const axiosError = error as AxiosError<ApiErrorResponse>;
    const status = axiosError.response?.status;
    const errorData = axiosError.response?.data;

    if (typeof errorData === "object" && errorData !== null) {
      const houseNumberErrors = errorData.house_number;
      if (Array.isArray(houseNumberErrors) && houseNumberErrors.some((value) => String(value).includes("already registered"))) {
        return "This house number is already registered. Please enter a different house number.";
      }
      const directMessage = errorData.detail || errorData.error || errorData.message;
      if (typeof directMessage === "string" && directMessage.trim()) {
        return directMessage;
      }

      const fieldErrors = Object.entries(errorData)
        .filter(([key]) => !["code", "status"].includes(key))
        .map(([key, value]) => {
          if (Array.isArray(value)) {
            return `${key}: ${value.join(", ")}`;
          }
          return `${key}: ${value}`;
        })
        .join("; ");

      if (fieldErrors) {
        return fieldErrors;
      }
    }

    const messages: Record<number, string> = {
      400: "Bad request. Please check your input data.",
      401: "Unauthorized. Please login again.",
      403: "Forbidden. You don't have permission.",
      404: "Not found.",
      500: "Server error. Please try again later.",
    };

    return (
      messages[status || 500] ||
      (typeof errorData === "string" ? errorData : "") ||
      axiosError.message ||
      "Request failed"
    );
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "An unknown error occurred";
};

/* =======================
   API FUNCTIONS
======================= */

export const createPropertyBasics = async (
  payload: PropertyBasicsPayload,
  options: PropertyRequestOptions = {},
): Promise<PropertyDetails> => {
  try {
    const ownedProperties = await listMyPropertySummaries();
    if (ownedProperties.length >= MAX_PROPERTIES_PER_OWNER) {
      throw new Error("You've reached the maximum of 5 properties. You can still add rooms to existing properties.");
    }
    const houseNumber = payload.house_number?.trim();
    if (houseNumber && ownedProperties.some((property) => property.house_number?.trim() === houseNumber)) {
      throw new Error("This house number is already registered. Please enter a different house number.");
    }

    if (!payload.house_name?.trim()) {
      throw new Error("House name is required");
    }

    const normalizedHouseNumber = payload.house_number?.trim() || null;
    if (!Number.isInteger(payload.total_floors) || payload.total_floors < 1) {
      throw new Error("Enter a valid total floors count of at least 1.");
    }

    if (!payload.location?.address?.trim()) {
      throw new Error("Address is required");
    }

    if (!PROPERTY_CITY_OPTIONS.includes(payload.location.city)) {
      throw new Error("Choose one of the supported property cities.");
    }

    if (payload.location.state !== "Uttarakhand") {
      throw new Error("Property state must be Uttarakhand.");
    }

    if ((payload.location.landmark ?? "").trim().split(/\s+/).filter(Boolean).length > 15) {
      throw new Error("Use 15 words or fewer for the nearest landmark.");
    }

    if (!payload.location?.pincode?.trim()) {
      throw new Error("Pincode is required");
    }

    if (!payload.payment?.bank_name?.trim()) throw new Error("Bank name is required for bank transfer");
    if (!payload.payment?.branch_name?.trim()) throw new Error("Branch name is required for bank transfer");
    if (!payload.payment?.account_holder?.trim()) throw new Error("Account holder name is required for bank transfer");
    if (!payload.payment?.account_number?.trim()) throw new Error("Account number is required for bank transfer");
    if (!validateAccountNumber(payload.payment.account_number)) throw new Error("Account number must be 9-18 digits");
    if (!payload.payment?.ifsc_code?.trim()) throw new Error("IFSC code is required for bank transfer");
    if (!validateIFSC(payload.payment.ifsc_code)) throw new Error("IFSC code must be in format: ABCD0123456");
    if (payload.payment.upi_id?.trim() && !/^[A-Za-z0-9._-]{2,100}@[A-Za-z][A-Za-z0-9.-]{1,49}$/.test(payload.payment.upi_id.trim())) {
      throw new Error("Enter a valid UPI ID, such as name@bank.");
    }

    const { latitude, longitude } = payload.location;
    if ((latitude == null) !== (longitude == null)) {
      throw new Error("Choose a complete map location or clear the pin");
    }
    if (latitude != null && (latitude < -90 || latitude > 90)) {
      throw new Error("Latitude must be between -90 and 90");
    }
    if (longitude != null && (longitude < -180 || longitude > 180)) {
      throw new Error("Longitude must be between -180 and 180");
    }

    const requestBody = {
      ...payload,
      house_number: normalizedHouseNumber,
      preferred_payment_method: "bank_transfer",
      total_floors: payload.total_floors,
      location: {
        ...payload.location,
        city: payload.location.city,
        state: "Uttarakhand",
        landmark: payload.location.landmark?.trim() ?? "",
      },
      contact: {
        owner_name: payload.contact.owner_name?.trim() ?? "",
        email: payload.contact.email?.trim() ?? "",
        alternate_phone: payload.contact.alternate_phone?.trim() || undefined,
      },
      payment: payload.payment,
    };

    const formData = new FormData();
    formData.append("data", JSON.stringify(requestBody));

    const response = await axiosClient.post<PropertyDetails>(
      "/properties/",
      formData,
      {
        ...options,
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );
    invalidateCache("house-previews");
    invalidateCacheByPrefix("owner-dashboard:");
    return response.data;
  } catch (error: unknown) {
    const message = getErrorMessage(error);
    console.error("Property creation error:", message);
    throw new Error(message);
  }
};

export const listMyProperties = async (): Promise<PropertyDetails[]> => {
  try {
    const response = await axiosClient.get<PropertyDetails[]>("/properties/");
    return response.data;
  } catch (error: unknown) {
    const message = getErrorMessage(error);
    console.error("List properties error:", message);
    throw new Error(message);
  }
};

export const listMyPropertySummaries = async (options: PropertyRequestOptions = {}): Promise<OwnedPropertySummary[]> => {
  try {
    const response = await axiosClient.get<OwnedPropertySummary[]>("/properties/", {
      params: { summary: "true" },
      ...options,
    });
    return response.data;
  } catch (error: unknown) {
    const message = getErrorMessage(error);
    console.error("List property summaries error:", message);
    throw new Error(message);
  }
};

export const getProperty = async (
  propertyId: number
): Promise<PropertyDetails> => {
  try {
    if (!propertyId || propertyId < 1) {
      throw new Error("Valid property ID is required");
    }

    const response = await axiosClient.get<PropertyDetails>(
      `/properties/${propertyId}/`
    );
    return response.data;
  } catch (error: unknown) {
    const message = getErrorMessage(error);
    console.error("Get property error:", message);
    throw new Error(message);
  }
};

export const updateProperty = async (propertyId: number, payload: Partial<PropertyBasicsPayload>, options: PropertyRequestOptions = {}): Promise<PropertyDetails> => {
  try {
    const houseNumber = payload.house_number?.trim();
    if (houseNumber) {
      const ownedProperties = await listMyPropertySummaries();
      if (ownedProperties.some((property) => property.id !== propertyId && property.house_number?.trim() === houseNumber)) {
        throw new Error("This house number is already registered. Please enter a different house number.");
      }
    }
    const response = await axiosClient.patch<PropertyDetails>(
      `/properties/${propertyId}/`,
      {
        ...payload,
        ...(payload.house_number !== undefined ? { house_number: houseNumber || null } : {}),
      },
      options,
    );
    invalidateCache("house-previews");
    invalidateCache(`house-rooms:${propertyId}`);
    invalidateCacheByPrefix("owner-dashboard:");
    return response.data;
  } catch (error: unknown) {
    throw new Error(getErrorMessage(error));
  }
};

export const deleteProperty = async (propertyId: number): Promise<void> => {
  await axiosClient.delete(`/properties/${propertyId}/`);
  invalidateCache("house-previews");
  invalidateCache(`house-rooms:${propertyId}`);
  invalidateCacheByPrefix("owner-dashboard:");
};

export const addRoomToProperty = async (
  propertyId: number,
  payload: RoomPayload,
  options: PropertyRequestOptions = {},
): Promise<PropertyDetails> => {
  try {
    if (!propertyId || propertyId < 1) {
      throw new Error("Valid property ID is required");
    }

    const ownedProperties = await listMyPropertySummaries(options);
    const isOwnedProperty = ownedProperties.some((property) => property.id === propertyId);
    if (!isOwnedProperty) {
      throw new Error("You can only add a room to one of your own properties.");
    }

    if (!payload.room_type) {
      throw new Error("Room type is required");
    }

    if (!payload.capacity || payload.capacity < 1) {
      throw new Error("Capacity must be at least 1");
    }

    if (payload.deposit != null && payload.deposit < 0) {
      throw new Error("Deposit must be non-negative");
    }

    if (
      payload.monthly_rent !== undefined &&
      payload.monthly_rent < 0
    ) {
      throw new Error("Monthly rent must be non-negative");
    }

    const { imageFiles = [], images = [], ...roomData } = payload;
    const formData = new FormData();
    formData.append("data", JSON.stringify({ ...roomData, images }));
    imageFiles.forEach((file) => formData.append("images", file, file.name));

    const response = await axiosClient.post<PropertyDetails>(
      `/properties/${propertyId}/add-room/`,
      formData,
      {
        ...options,
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );

    invalidateCache("house-previews");
    invalidateCache(`house-rooms:${propertyId}`);
    invalidateCacheByPrefix("owner-dashboard:");
    return response.data;
  } catch (error: unknown) {
    const message = getErrorMessage(error);
    console.error("Add room error:", message);
    throw new Error(message);
  }
};

export const listImagePlans = async (options: PropertyRequestOptions = {}): Promise<ImagePlan[]> => {
  const response = await axiosClient.get<ImagePlan[]>("/properties/image-plans/", options);
  return response.data;
};

export const getCurrentMonthCalendar = async (
  year = new Date().getFullYear(),
  userId?: number,
): Promise<CurrentMonthCalendar> => {
  const fetchCalendar = async () => {
    const response = await axiosClient.get<CurrentMonthCalendar>("/bookings/calendar/current-month/", { params: { year } });
    return response.data;
  };
  return userId === undefined
    ? fetchCalendar()
    : fetchWithCache(`booking-calendar:${userId}:${year}`, fetchCalendar, DASHBOARD_CACHE_TTL_MS);
};

export const checkBasicSectionNeeded = async (): Promise<{
  needs_basic: boolean;
}> => {
  try {
    const response = await axiosClient.get<{ needs_basic: boolean }>(
      "/properties/check-status/"
    );
    return response.data;
  } catch (error: unknown) {
    const message = getErrorMessage(error);
    console.error("Basic status error:", message);
    throw new Error(message);
  }
};

export const getHousePreviews = async (): Promise<HousePreview[]> => {
  try {
    return await getCachedOrFetch<HousePreview[]>("house-previews", { role: "public" }, null, async () => {
      const response = await axiosClient.get<HousePreviewResponse>(
        "/house-render/"
      );
      return response.data.results;
    });
  } catch (error: unknown) {
    const message = getErrorMessage(error);
    console.error("House preview error:", message);
    throw new Error(message);
  }
};

export const getHouseRooms = async (
  propertyId: number
): Promise<HouseRoomsResponse> => {
  try {
    if (!propertyId || propertyId < 1) {
      throw new Error("Valid property ID is required");
    }

    return await getCachedOrFetch<HouseRoomsResponse>("house-rooms", { role: "public" }, { propertyId }, async () => {
      const response = await axiosClient.get<HouseRoomsResponse>(
        `/house-render/${propertyId}/rooms/`
      );
      return response.data;
    });
  } catch (error: unknown) {
    const message = getErrorMessage(error);
    console.error("House rooms error:", message);
    throw new Error(message);
  }
};

export const getPublicRooms = async (
  page = 1,
  pageSize = 12,
  filters: PublicRoomFilters = {},
): Promise<PublicRoomListResponse> => {
  try {
    return await getCachedOrFetch(
      "public-room-list",
      { role: "public" },
      { page, pageSize, filters },
      async () => {
        const response = await axiosClient.get<PublicRoomListResponse>(
          "/rooms/",
          { params: { page, page_size: pageSize, ...filters } },
        );
        return response.data;
      },
    );
  } catch (error: unknown) {
    const message = getErrorMessage(error);
    console.error("Get public rooms error:", message);
    throw new Error(message);
  }
};

export const getUpcomingRooms = async (page = 1, pageSize = 12, filters: PublicRoomFilters = {}): Promise<PublicRoomListResponse> => {
  return getCachedOrFetch(
    "upcoming-room-list",
    { role: "public" },
    { page, pageSize, filters },
    async () => {
      const response = await axiosClient.get<PublicRoomListResponse>(
        "/rooms/upcoming/",
        { params: { page, page_size: pageSize, ...filters } },
      );
      return response.data;
    },
  );
};

export const getUpcomingRoomDetail = async (roomId: number): Promise<RoomDetailResponse> => {
  return getCachedOrFetch(
    "room-detail",
    { role: "public" },
    { roomId, upcoming: true },
    async () => {
      const response = await axiosClient.get<RoomDetailResponse>(`/rooms/upcoming/${roomId}/`);
      return response.data;
    },
  );
};

export const getRoomDetail = async (roomId: number): Promise<RoomDetailResponse> => {
  try {
    if (!roomId || roomId < 1) {
      throw new Error("Valid room ID is required");
    }

    return await getCachedOrFetch(
      "room-detail",
      { role: "public" },
      { roomId, upcoming: false },
      async () => {
        const response = await axiosClient.get<RoomDetailResponse>(`/rooms/${roomId}/`);
        return response.data;
      },
    );
  } catch (error: unknown) {
    const message = getErrorMessage(error);
    if (error instanceof AxiosError && error.response?.status === 404) {
      throw new Error("This room is no longer available. Please return to the room list and choose another room.");
    }
    console.error("Room detail error:", message);
    throw new Error(message);
  }
};

export const createReview = async (
  roomId: number,
  payload: CreateReviewPayload
): Promise<Review> => {
  try {
    if (!roomId || roomId < 1) {
      throw new Error("Valid room ID is required");
    }

    if (!payload.rating || payload.rating < 1 || payload.rating > 5) {
      throw new Error("Rating must be between 1 and 5");
    }

    if (!payload.title?.trim()) {
      throw new Error("Review title is required");
    }

    if (!payload.comment?.trim()) {
      throw new Error("Review comment is required");
    }

    const response = await axiosClient.post<Review>(
      `/properties/rooms/${roomId}/reviews/`,
      payload
    );

    return response.data;
  } catch (error: unknown) {
    const message = getErrorMessage(error);
    console.error("Create review error:", message);
    throw new Error(message);
  }
};

export const getRoomReviews = async (roomId: number): Promise<Review[]> => {
  try {
    if (!roomId || roomId < 1) {
      throw new Error("Valid room ID is required");
    }

    const response = await axiosClient.get<Review[]>(
      `/properties/rooms/${roomId}/reviews/`
    );
    return response.data;
  } catch (error: unknown) {
    const message = getErrorMessage(error);
    console.error("Get reviews error:", message);
    throw new Error(message);
  }
};

export const getPanelReviews = async (): Promise<ReviewPanelData> => {
  const response = await axiosClient.get<ReviewPanelData>("/properties/reviews/panel/");
  return response.data;
};

export const replyToRoomReview = async (reviewId: number, ownerReply: string): Promise<Review> => {
  const response = await axiosClient.patch<Review>(`/properties/reviews/${reviewId}/owner-reply/`, {
    owner_reply: ownerReply,
  });
  return response.data;
};

export const getAdminReviewModeration = async (): Promise<Review[]> => {
  const response = await axiosClient.get<Review[]>("/properties/reviews/moderation/");
  return response.data;
};

export const moderateRoomReview = async (
  reviewId: number,
  changes: { is_visible?: boolean; moderation_note?: string },
): Promise<Review> => {
  const response = await axiosClient.patch<Review>(`/properties/reviews/moderation/${reviewId}/`, changes);
  return response.data;
};

export const deleteModeratedRoomReview = async (reviewId: number): Promise<void> => {
  await axiosClient.delete(`/properties/reviews/moderation/${reviewId}/`);
};

export const updateReview = async (
  roomId: number,
  reviewId: number,
  payload: Partial<CreateReviewPayload>
): Promise<Review> => {
  try {
    if (!roomId || roomId < 1) {
      throw new Error("Valid room ID is required");
    }

    if (!reviewId || reviewId < 1) {
      throw new Error("Valid review ID is required");
    }

    const response = await axiosClient.patch<Review>(
      `/properties/rooms/${roomId}/reviews/${reviewId}/`,
      payload
    );

    return response.data;
  } catch (error: unknown) {
    const message = getErrorMessage(error);
    console.error("Update review error:", message);
    throw new Error(message);
  }
};

export const deleteReview = async (
  roomId: number,
  reviewId: number
): Promise<void> => {
  try {
    if (!roomId || roomId < 1) {
      throw new Error("Valid room ID is required");
    }

    if (!reviewId || reviewId < 1) {
      throw new Error("Valid review ID is required");
    }

    await axiosClient.delete(
      `/properties/rooms/${roomId}/reviews/${reviewId}/`
    );
  } catch (error: unknown) {
    const message = getErrorMessage(error);
    console.error("Delete review error:", message);
    throw new Error(message);
  }
};

export const cancelBooking = async (bookingId: number): Promise<BookingItem> => {
  const response = await axiosClient.post<BookingItem>(`/bookings/${bookingId}/cancel/`);
  invalidateDashboardCache();
  return response.data;
};

export const scheduleBookingMoveIn = async (bookingId: number, requestedMoveInAt: string | null): Promise<BookingItem> => {
  const response = await axiosClient.post<BookingItem>(`/bookings/${bookingId}/schedule-move-in/`, {
    requested_move_in_at: requestedMoveInAt,
  });
  invalidateDashboardCache();
  return response.data;
};

export type AdminAllotmentRoom = {
  id: number;
  label: string;
  property_name: string;
  room_type: string;
  capacity: number;
  occupied: number;
  remaining: number;
};

export type AdminAllotmentUser = { id: number; name: string; email: string; phone: string };
export type AdminAllotmentData = { rooms: AdminAllotmentRoom[]; users: AdminAllotmentUser[] };

export const getAdminAllotmentData = async (query = ""): Promise<AdminAllotmentData> => {
  const response = await axiosClient.get<AdminAllotmentData>("/bookings/admin/allotment/", { params: { q: query } });
  return response.data;
};

export const allotRoomToUser = async (payload: { room_id: number; user_id: number; start_date: string; end_date: string }) => {
  const response = await axiosClient.post("/bookings/admin/allotment/", payload);
  invalidateCacheByPrefix("admin-dashboard-stats:");
  void invalidateLocalCacheResources(["admin-dashboard-stats", "user-dashboard-page", "owner-dashboard"]);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("rooista:admin-dashboard-invalidated"));
  }
  return response.data;
};

export const getUserDashboard = async (): Promise<UserDashboardData> => {
  const response = await axiosClient.get<UserDashboardData>("/bookings/dashboard/");
  return response.data;
};

export const getUserDashboardPage = async (
  userId: number,
  bookingsPage = 1,
  paymentsPage = 1,
): Promise<UserDashboardData> => {
  let responseRevision: string | null = null;
  const fetchDashboardPage = async () => {
    const response = await axiosClient.get<UserDashboardData>("/bookings/dashboard/", {
      params: { bookings_page: bookingsPage, payments_page: paymentsPage },
    });
    const revision = response.headers["x-dashboard-cache-revision"];
    responseRevision = typeof revision === "string" ? revision : null;
    return response.data;
  };
  if (paymentsPage !== 1) return fetchDashboardPage();
  return getCachedOrFetch(
    "user-dashboard-page",
    { role: "user", accountId: userId },
    { bookingsPage, paymentsPage },
    fetchDashboardPage,
    {
      getRevision: fetchDashboardCacheRevision,
      getFetchedRevision: () => responseRevision,
    },
  );
};

const RENT_PAYMENT_ACCESS_CACHE_TTL_MS = 5_000;

export const getRentPaymentAccess = async (userId: number): Promise<RentPaymentAccess> => fetchWithCache(
  `rent-payment-access:${userId}`,
  async () => {
    const response = await axiosClient.get<RentPaymentAccess>("/bookings/payment-access/");
    return response.data;
  },
  RENT_PAYMENT_ACCESS_CACHE_TTL_MS,
);

export const getOwnerDashboard = async (ownerId: number): Promise<OwnerDashboardData> => {
  let responseRevision: string | null = null;
  return getCachedOrFetch(
    "owner-dashboard",
    { role: "owner", accountId: ownerId },
    null,
    async () => {
      const response = await axiosClient.get<OwnerDashboardData>("/bookings/owner-dashboard/");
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

export const invalidateDashboardCache = () => {
  invalidateCacheByPrefix("owner-dashboard:");
  invalidateCacheByPrefix("user-dashboard:");
  void invalidateLocalCacheResources(["owner-dashboard", "user-dashboard-page"]);
};

export const createBooking = async (payload: CreateBookingPayload): Promise<BookingItem> => {
  const response = await axiosClient.post<BookingItem>("/bookings/create/", payload);
  invalidateDashboardCache();
  return response.data;
};

export const createCashfreeOrder = async (bookingId: number) => {
  const response = await axiosClient.post<{
    status: string;
    order_id: string;
    payment_session_id: string | null;
    amount: string;
    currency: string;
  }>("/payments/checkout/", { booking_id: bookingId });
  return response.data;
};

export const createPaymentRequest = async (payload: { room_id: number; start_date: string; end_date: string; note?: string }): Promise<PaymentRequestItem> => {
  const response = await axiosClient.post<PaymentRequestItem>("/payments/requests/", payload);
  invalidateDashboardCache();
  return response.data;
};

export const createPaymentRequestForUser = async (payload: { user_id: number; room_id: number; start_date: string; end_date: string; note?: string }): Promise<PaymentRequestItem> => {
  const response = await axiosClient.post<PaymentRequestItem>("/payments/requests/create-for-user/", payload);
  invalidateDashboardCache();
  return response.data;
};

export const getPaymentRequests = async (): Promise<PaymentRequestItem[]> => {
  const response = await axiosClient.get<PaymentRequestItem[]>("/payments/requests/");
  return response.data;
};

export type PaymentGenerationOptions = {
  rooms: Array<{ id: number; label: string }>;
  users: Array<{ id: number; name: string; email: string; phone: string }>;
  room_user_ids: Record<string, number[]>;
  pagination: {
    rooms: { page: number; pages: number; total: number; page_size: number };
    users: { page: number; pages: number; total: number; page_size: number };
  };
};

export type GeneratedPaymentInput = {
  user_id: number;
  room_id: number;
  payment_type: "generated" | "wifi" | "electricity" | "gas";
  amount: number;
  note?: string;
};

export type PaymentGenerationControlResponse = {
  results: PaymentRequestItem[];
  pagination: { page: number; pages: number; total: number; page_size: number };
};

export const getPaymentGenerationOptions = async (params: { room_page?: number; user_page?: number; page_size?: number; room_id?: number } = {}): Promise<PaymentGenerationOptions> => {
  const response = await axiosClient.get<PaymentGenerationOptions>("/payments/generation/options/", { params });
  return response.data;
};

export const generatePaymentRequests = async (payments: GeneratedPaymentInput[]): Promise<PaymentRequestItem[]> => {
  const response = await axiosClient.post<PaymentRequestItem[]>("/payments/generation/", { payments });
  return response.data;
};

export const getPaymentGenerationControl = async (params: {
  page?: number;
  q?: string;
  status?: string;
  payment_type?: string;
} = {}): Promise<PaymentGenerationControlResponse> => {
  const response = await axiosClient.get<PaymentGenerationControlResponse>("/payments/admin/generation-control/", { params });
  return response.data;
};

export type OwnerPayStatusItem = {
  id: number;
  order_id: string;
  booking_id: number;
  property_name: string;
  renter_name: string;
  gross_amount: number;
  commission_amount: number;
  owner_amount: number;
  status: "pending" | "ready" | "paid" | "failed" | "refunded";
  booking_status: "pending" | "confirmed" | "cancelled";
  payment_order_status: "created" | "paid" | "failed" | "cancelled";
  requires_admin_review: boolean;
  cancellation_review: {
    action: string;
    review_note: string;
    refund_reference: string;
    admin_id: number;
    resolved_at: string;
  } | null;
  paid_at: string | null;
  created_at: string;
};

export const getAdminOwnerPayStatus = async (): Promise<OwnerPayStatusItem[]> => {
  const response = await axiosClient.get<OwnerPayStatusItem[]>('/payments/admin/owner-pay-status/');
  return response.data;
};

export type OwnerPayStatusUpdate =
  | { status: "ready"; review_action?: "retain_booking"; review_note?: string }
  | { status: "paid" | "failed" }
  | {
      status: "refunded";
      review_action: "refund_confirmed";
      refund_reference: string;
    };

export const updateAdminOwnerPayStatus = async (
  id: number,
  update: OwnerPayStatusUpdate,
) => {
  const response = await axiosClient.patch<OwnerPayStatusItem>(
    `/payments/admin/owner-pay-status/${id}/`,
    update,
  );
  return response.data;
};

export const updatePaymentRequest = async (id: number, status: "approved" | "rejected" | "cancelled", review_note = "") => {
  const response = await axiosClient.patch<PaymentRequestItem>(`/payments/requests/${id}/`, { status, review_note });
  invalidateDashboardCache();
  return response.data;
};

export const createCashfreeOrderForRequest = async (paymentRequestId: number) => {
  const response = await axiosClient.post<{
    status: string;
    order_id: string;
    payment_session_id: string | null;
    amount: string;
    currency: string;
  }>("/payments/checkout/", { payment_request_id: paymentRequestId });
  return response.data;
};

export const getCashfreeOrderStatus = async (orderId: string) => {
  const response = await axiosClient.get<{
    order_id: string;
    status: string;
    payment_type: "police_verification" | "booking";
    booking_status: string | null;
    amount: string;
    currency: string;
    payment_attempt_status: string | null;
  }>(`/payments/orders/${encodeURIComponent(orderId)}/`);
  invalidateDashboardCache();
  return response.data;
};

export const createCashfreeOrderForBooking = async (bookingId: number) => {
  return createCashfreeOrder(bookingId);
};


