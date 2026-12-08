import axiosClient from "./axiosClient";
import { invalidateCacheByPrefix } from "@/utils/browserCache";
import { invalidateLocalCacheResources } from "@/cache/localCache";

export type OwnerChargeLineItem = {
  id: number;
  booking_id: number;
  renter_name: string;
  renter_email: string;
  property_name: string;
  room_number: string;
  image_plan: string;
  amount: number;
};

export type OwnerChargeInvoice = {
  id: number;
  invoice_number: string;
  billing_month: string;
  total_amount: number;
  status: "pending" | "paid" | "waived";
  payment_reference: string;
  admin_note: string;
  email_sent_at: string | null;
  paid_at: string | null;
  created_at: string;
  owner_name: string;
  owner_email: string;
  line_items: OwnerChargeLineItem[];
};

export type PendingPaymentOrder = {
  id: number;
  order_id: string;
  user_name: string;
  user_email: string;
  booking_id: number | null;
  property_name: string | null;
  room_number: string | null;
  payment_type: string;
  amount: number;
  currency: string;
  status: "created";
  created_at: string;
};

export type PaymentOrderStatus = {
  order_id: string;
  status: "created" | "paid" | "failed" | "cancelled";
  booking_status: string | null;
  amount: string;
  currency: string;
  paid_at: string | null;
};

export type OwnerBonusRoom = {
  owner_id: number;
  property_name: string;
  room_number: string;
  room_id: number;
  online_rent_collected: number;
  platform_commission_collected: number;
  paid_order_count: number;
};

export type OwnerMonthlyBonus = {
  owner_id: number;
  owner_name: string;
  owner_email: string;
  owner_phone: string;
  month: string;
  online_rent_collected: number;
  platform_commission_collected: number;
  bonus_amount: number;
  admin_note: string;
  payout_account_count: number;
  room_breakdown: OwnerBonusRoom[];
};

export const getOwnerChargeInvoices = async () =>
  (await axiosClient.get<OwnerChargeInvoice[]>("payments/owner-charges/")).data;

export const getAdminOwnerChargeInvoices = async (status?: OwnerChargeInvoice["status"]) =>
  (await axiosClient.get<OwnerChargeInvoice[]>("payments/admin/owner-charges/", { params: { status } })).data;

export const updateAdminOwnerChargeInvoice = async (
  id: number,
  update: { status: "paid"; payment_reference: string } | { status: "waived"; admin_note: string },
) =>
  (await axiosClient.patch<OwnerChargeInvoice>(`payments/admin/owner-charges/${id}/`, update)).data;

export const getAdminPendingPaymentOrders = async () =>
  (await axiosClient.get<PendingPaymentOrder[]>("payments/admin/pending-orders/")).data;

export const verifyPaymentOrder = async (orderId: string) => {
  const result = (await axiosClient.get<PaymentOrderStatus>(
    `payments/orders/${encodeURIComponent(orderId)}/`,
  )).data;
  invalidateCacheByPrefix("user-dashboard:");
  invalidateCacheByPrefix("owner-dashboard:");
  void invalidateLocalCacheResources(["user-dashboard-page", "owner-dashboard"]);
  return result;
};

export const getOwnerMonthlyBonus = async (month: string) =>
  (await axiosClient.get<OwnerMonthlyBonus>("payments/owner-bonuses/", { params: { month } })).data;

export const getAdminMonthlyBonuses = async (filters: {
  month: string;
  q: string;
  min_collected: string;
  max_collected: string;
}) =>
  (await axiosClient.get<OwnerMonthlyBonus[]>("payments/admin/owner-bonuses/", {
    params: {
      ...filters,
      min_collected: filters.min_collected || undefined,
      max_collected: filters.max_collected || undefined,
    },
  })).data;

export const saveAdminMonthlyBonus = async (
  ownerId: number,
  month: string,
  bonus_amount: string,
  admin_note: string,
) =>
  (await axiosClient.patch<OwnerMonthlyBonus>(
    `payments/admin/owner-bonuses/${ownerId}/`,
    { bonus_amount, admin_note },
    { params: { month } },
  )).data;

export const downloadAdminMonthlyBonusExcel = async (filters: {
  month: string;
  q: string;
  min_collected: string;
  max_collected: string;
}) =>
  (await axiosClient.get<Blob>("payments/admin/owner-bonuses/export/", {
    params: {
      ...filters,
      min_collected: filters.min_collected || undefined,
      max_collected: filters.max_collected || undefined,
    },
    responseType: "blob",
  })).data;
