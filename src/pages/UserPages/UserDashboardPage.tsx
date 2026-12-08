import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  CalendarDays,
  CheckCircle2,
  Gift,
  Bookmark,
  CreditCard,
  FileCheck2,
  Home,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  MessageSquare,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getStoredPanelSection, setStoredPanelSection } from "@/utils/browserCache";
import UserProfileSettings from "./UserProfileSettings";
import UserKYCForm from "@/components/user/UserKYCForm";
import { SaveRoomButton } from "@/components/rooms/SaveRoomButton";
import CurrentMonthCalendar from "@/components/CurrentMonthCalendar";
import {
  cacheLocalSavedRoom,
  getLocalSavedRoomIds,
  getLocalSavedRoomSnapshots,
} from "@/features/houseRender/localSavedRooms";
import { openCashfreeCheckout } from "@/services/cashfree";
import {
  cancelBooking,
  createCashfreeOrder,
  createCashfreeOrderForRequest,
  getRoomDetail,
  getUserDashboardPage,
  scheduleBookingMoveIn,
  type BookingItem,
  type RoomDetailResponse,
  type UserDashboardData,
} from "@/api/propertyApi";
import { getApiErrorMessage } from "@/api/axiosClient";
import { useLocation, useNavigate } from "react-router-dom";
import { getLeaderboardControl } from "@/api/achievementsApi";
import ReviewManagementPage from "@/pages/shared/ReviewManagementPage";
import { UserLeaderboardPage } from "@/components/leaderboard/LeaderboardPage";
import AchievementsPage from "@/components/achievements/AchievementsPage";
import PoliceVerificationPage from "@/components/policeVerification/PoliceVerificationPage";

type Section =
  | "overview"
  | "kyc"
  | "bookings"
  | "saved"
  | "pending"
  | "completed"
  | "reviews"
  | "achievements"
  | "police-verification"
  | "leaderboard"
  | "profile";
type PaymentFilter =
  | "all"
  | "generated"
  | "wifi"
  | "electricity"
  | "gas"
  | "rent";
const money = (value: number) =>
  `₹${Number(value || 0).toLocaleString("en-IN")}`;
const dateLabel = (value: string | null) =>
  value
    ? new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "date pending";
const statusClass = (status: string) =>
  status === "paid" || status === "confirmed"
    ? "bg-emerald-50 text-emerald-700"
    : status === "cancelled"
      ? "bg-rose-50 text-rose-700"
      : "bg-amber-50 text-amber-700";
const Card = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
    <h2 className="text-base font-bold">{title}</h2>
    <div className="mt-4">{children}</div>
  </section>
);
const Metric = ({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) => (
  <div className="rounded-xl border border-slate-200 bg-white p-4">
    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
      {icon}
    </div>
    <p className="mt-4 text-xs text-slate-500">{label}</p>
    <p className="mt-1 text-xl font-bold">{value}</p>
  </div>
);
const PageControls = ({
  page,
  pages,
  onChange,
}: {
  page: number;
  pages: number;
  onChange: (value: number) => void;
}) =>
  pages > 1 ? (
    <div className="mt-4 flex justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
      <button
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className="rounded border px-3 py-1.5 disabled:opacity-40"
      >
        Previous
      </button>
      <span>
        Page {page} of {pages}
      </span>
      <button
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
        className="rounded border px-3 py-1.5 disabled:opacity-40"
      >
        Next
      </button>
    </div>
  ) : null;

const EmptyState = ({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div className="flex min-h-28 items-center justify-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center">
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-50 text-orange-600">
      {icon}
    </span>
    <p className="text-sm font-semibold text-slate-700">{children}</p>
  </div>
);

const CancelDialog = ({
  close,
  confirm,
  loading,
}: {
  close: () => void;
  confirm: () => void;
  loading: boolean;
}) => {
  const [value, setValue] = useState("");
  const phrase = "I WANT TO CANCEL";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <div className="flex justify-between">
          <div>
            <h2 className="text-lg font-bold">Cancel booking?</h2>
            <p className="mt-1 text-sm text-slate-500">
              This releases the booking and cannot be undone.
            </p>
          </div>
          <button
            onClick={close}
            aria-label="Close"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>
        <label className="mt-5 block text-sm font-medium">
          Type <strong>{phrase}</strong> to confirm
          <input
            autoFocus
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={phrase}
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
          />
        </label>
        <div className="mt-5 flex justify-end gap-3">
          <button
            onClick={close}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold"
          >
            Keep booking
          </button>
          <button
            disabled={value !== phrase || loading}
            onClick={confirm}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {loading ? "Cancelling..." : "Confirm cancellation"}
          </button>
        </div>
      </div>
    </div>
  );
};

const CancelMoveInDialog = ({
  close,
  confirm,
  loading,
}: {
  close: () => void;
  confirm: () => void;
  loading: boolean;
}) => {
  const [value, setValue] = useState("");
  const phrase = "I WANT TO CANCEL MOVE-IN";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <div className="flex justify-between">
          <div>
            <h2 className="text-lg font-bold">Cancel move-in?</h2>
            <p className="mt-1 text-sm text-slate-500">
              This removes only the scheduled move-in date for this booking.
            </p>
          </div>
          <button
            onClick={close}
            aria-label="Close"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>
        <label className="mt-5 block text-sm font-medium">
          Type <strong>{phrase}</strong> to confirm
          <input
            autoFocus
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={phrase}
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
          />
        </label>
        <div className="mt-5 flex justify-end gap-3">
          <button
            onClick={close}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold"
          >
            Keep move-in
          </button>
          <button
            disabled={value.toUpperCase() !== phrase || loading}
            onClick={confirm}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {loading ? "Cancelling..." : "Confirm cancellation"}
          </button>
        </div>
      </div>
    </div>
  );
};

const ScheduleDialog = ({
  close,
  booking,
  submit,
  loading,
}: {
  close: () => void;
  booking: BookingItem;
  submit: (value: string) => Promise<void>;
  loading: boolean;
}) => {
  const [value, setValue] = useState(() =>
    booking.requested_move_in_at
      ? new Date(booking.requested_move_in_at).toISOString().slice(0, 16)
      : "",
  );
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <div className="flex justify-between">
          <div>
            <h2 className="text-lg font-bold">Schedule move-in</h2>
            <p className="mt-1 text-sm text-slate-500">
              Choose a preferred date and time for this booking.
            </p>
          </div>
          <button
            onClick={close}
            aria-label="Close"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>
        <label className="mt-5 block text-sm font-medium">
          Preferred move-in date & time
          <input
            type="datetime-local"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
          />
        </label>
        {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
        <div className="mt-5 flex justify-end gap-3">
          <button
            onClick={close}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            disabled={loading}
            onClick={() =>
              void submit(value).catch((requestError) =>
                setError(
                  requestError instanceof Error
                    ? requestError.message
                    : "Unable to schedule move-in.",
                ),
              )
            }
            className="rounded-lg bg-[#f45b1c] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {loading ? "Saving..." : "Save schedule"}
          </button>
        </div>
      </div>
    </div>
  );
};

const BookingRow = ({
  booking,
  cancelled,
  updated,
  restrictedAccess,
}: {
  booking: BookingItem;
  cancelled: (id: number) => void;
  updated: (booking: BookingItem) => void;
  restrictedAccess: boolean;
}) => {
  const [bookingState, setBookingState] = useState(booking);
  const [showCancel, setShowCancel] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [showMoveInCancel, setShowMoveInCancel] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const cancel = async () => {
    setLoading(true);
    try {
      const updatedBooking = await cancelBooking(bookingState.id);
      setBookingState(updatedBooking);
      cancelled(bookingState.id);
      setShowCancel(false);
      toast.success(`Booking #${bookingState.id} was cancelled.`);
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "Unable to cancel booking.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };
  const cancelMoveIn = async () => {
    setLoading(true);
    try {
      const updatedBooking = await scheduleBookingMoveIn(bookingState.id, null);
      setBookingState(updatedBooking);
      updated(updatedBooking);
      setShowMoveInCancel(false);
      toast.success(`Move-in cancelled for booking #${bookingState.id}.`);
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "Unable to cancel move-in.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };
  const schedule = async (value: string) => {
    setScheduleLoading(true);
    try {
      const updatedBooking = await scheduleBookingMoveIn(
        bookingState.id,
        value ? new Date(value).toISOString() : null,
      );
      setBookingState(updatedBooking);
      updated(updatedBooking);
      setShowSchedule(false);
      toast.success(
        bookingState.requested_move_in_at
          ? `Move-in updated for booking #${bookingState.id}.`
          : `Move-in scheduled for booking #${bookingState.id}.`,
      );
    } catch (requestError) {
      toast.error(requestError instanceof Error ? requestError.message : "Unable to schedule move-in.");
      throw requestError;
    } finally {
      setScheduleLoading(false);
    }
  };
  return (
    <>
      <div className={`flex items-center gap-3 border-b border-slate-100 py-4 last:border-0 ${bookingState.status === "cancelled" ? "opacity-75" : ""}`}>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
          <Home size={17} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            {bookingState.property.house_name}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-600">
            Room: {bookingState.room_type} · Booking #{bookingState.id}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {bookingState.room_type} · {bookingState.start_date} to{" "}
            {bookingState.end_date}
          </p>
          {bookingState.status !== "cancelled" && bookingState.requested_move_in_at && (
            <p className="mt-1 text-[11px] text-slate-500">
              Move-in requested:{" "}
              {new Date(bookingState.requested_move_in_at).toLocaleString(
                "en-IN",
                { dateStyle: "medium", timeStyle: "short" },
              )}
            </p>
          )}
        </div>
        <div className="text-right">
          <p className="text-sm font-semibold">
            {money(bookingState.total_amount)}
          </p>
          <span
            className={`mt-1 inline-flex rounded-full px-2 py-1 text-[10px] font-semibold capitalize ${statusClass(bookingState.status)}`}
          >
            {bookingState.status}
          </span>
          {bookingState.status === "cancelled" ? (
            <p className="mt-2 text-[11px] text-slate-500">Cancelled booking record</p>
          ) : ["pending", "confirmed"].includes(bookingState.status) && (
            <div className="mt-2 flex flex-wrap justify-end gap-2">
              {!restrictedAccess && (
                <button
                  onClick={() => setShowSchedule(true)}
                  className="rounded-md border border-blue-300 bg-blue-50 px-3 py-1.5 text-[11px] font-semibold text-blue-700"
                >
                  {bookingState.requested_move_in_at
                    ? "Update move-in"
                    : "Schedule move-in"}
                </button>
              )}
              {!restrictedAccess && bookingState.requested_move_in_at && (
                <button
                  onClick={() => setShowMoveInCancel(true)}
                  className="rounded-md border border-rose-300 bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-700"
                >
                  Cancel move-in
                </button>
              )}
              <button
                onClick={() => setShowCancel(true)}
                className="rounded-md border border-rose-300 bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-700"
              >
                Cancel booking
              </button>
            </div>
          )}
          {error && <p className="mt-2 text-[11px] text-rose-600">{error}</p>}
        </div>
      </div>
      {showCancel && (
        <CancelDialog
          close={() => setShowCancel(false)}
          confirm={() => void cancel()}
          loading={loading}
        />
      )}
      {showMoveInCancel && (
        <CancelMoveInDialog
          close={() => setShowMoveInCancel(false)}
          confirm={() => void cancelMoveIn()}
          loading={loading}
        />
      )}
      {showSchedule && (
        <ScheduleDialog
          close={() => setShowSchedule(false)}
          booking={bookingState}
          submit={schedule}
          loading={scheduleLoading}
        />
      )}
    </>
  );
};

const PendingPayments = ({ data }: { data: UserDashboardData }) => {
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pendingGenerated = data.generated_payments.filter(
    (payment) =>
      ["pending", "failed"].includes(payment.status) &&
      payment.booking_status !== "cancelled",
  );
  const pendingRent = data.room_payments.filter(
    (payment) =>
      ["created", "failed"].includes(payment.status) &&
      payment.booking_status !== "cancelled",
  );
  const pendingItems = [
    ...pendingGenerated.map((payment) => ({
      key: `generated-${payment.id}`,
      id: payment.id,
      bookingId: payment.booking_id,
      label: `${payment.property_name} · ${payment.room_type}`,
      meta:
        payment.payment_type === "rent"
          ? `Rent payment · due ${dateLabel(payment.due_date)} · request #${payment.id}`
          : `${payment.payment_type} · request #${payment.id}`,
      amount: payment.amount,
      canPay: true,
      failedAttempt:
        payment.status === "failed" ||
        payment.payment_attempt_status === "FAILED",
      kind: "generated" as const,
    })),
    ...pendingRent.map((payment) => ({
      key: `rent-${payment.id}`,
      id: payment.id,
      bookingId: payment.booking_id,
      label: payment.property_name,
      meta: `Booking payment · booking #${payment.booking_id}`,
      amount: payment.amount,
      canPay: payment.can_pay,
      failedAttempt:
        payment.status === "failed" ||
        payment.payment_attempt_status === "FAILED",
      kind: "rent" as const,
    })),
  ];
  const pay = async (item: {
    key: string;
    kind: "generated" | "rent";
    id: number;
    bookingId: number;
  }) => {
    setWorking(item.key);
    try {
      const checkout =
        item.kind === "generated"
          ? await createCashfreeOrderForRequest(item.id)
          : await createCashfreeOrder(item.bookingId);
      if (!checkout.payment_session_id)
        throw new Error("Payment session was not returned by Cashfree.");
      await openCashfreeCheckout(checkout.payment_session_id);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to start payment.",
      );
    } finally {
      setWorking(null);
    }
  };
  return (
    <Card title={`Pending payments (${pendingItems.length})`}>
      {pendingItems.length ? (
        pendingItems.map((payment) => (
          <div
            key={payment.key}
            className="flex flex-col gap-3 border-b border-slate-100 py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="font-semibold">{payment.label}</p>
              <p className="mt-1 text-xs capitalize text-slate-500">
                {payment.meta}
              </p>
              {payment.failedAttempt && (
                <p className="mt-1 text-xs font-semibold text-rose-700">
                  Last payment attempt failed. You can retry this order.
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              <strong>{money(payment.amount)}</strong>
              {payment.canPay ? (
                <button
                  disabled={working === payment.key}
                  onClick={() => void pay(payment)}
                  className="rounded-lg bg-[#f45b1c] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {working === payment.key
                    ? "Opening..."
                    : payment.failedAttempt
                      ? "Retry payment"
                      : "Pay with Cashfree"}
                </button>
              ) : (
                <span className="max-w-40 text-right text-xs text-rose-700">
                  Room is no longer available for payment.
                </span>
              )}
            </div>
          </div>
        ))
      ) : (
        <EmptyState icon={<CheckCircle2 size={19} />}>
          No pending payments right now.
        </EmptyState>
      )}
      {error && (
        <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </p>
      )}
    </Card>
  );
};

const CompletedPayments = ({ data }: { data: UserDashboardData }) => {
  const [filter, setFilter] = useState<PaymentFilter>("all");
  const [workingPaymentId, setWorkingPaymentId] = useState<number | null>(null);
  const [retryError, setRetryError] = useState<string | null>(null);
  const history = data.payments.filter((payment) =>
    ["paid", "failed"].includes(payment.status),
  );
  const filtered =
    filter === "all"
      ? history
      : history.filter((payment) => payment.payment_type === filter);
  const retry = async (payment: UserDashboardData["payments"][number]) => {
    setWorkingPaymentId(payment.id);
    setRetryError(null);
    try {
      const checkout = payment.payment_request_id
        ? await createCashfreeOrderForRequest(payment.payment_request_id)
        : await createCashfreeOrder(payment.booking_id);
      if (!checkout.payment_session_id) {
        throw new Error("Payment session was not returned by Cashfree.");
      }
      await openCashfreeCheckout(checkout.payment_session_id);
    } catch (requestError) {
      setRetryError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to retry payment.",
      );
    } finally {
      setWorkingPaymentId(null);
    }
  };
  return (
    <Card title="My payments">
      <div className="mb-4 flex justify-end">
        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value as PaymentFilter)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="all">All types</option>
          <option value="generated">Generated</option>
          <option value="rent">Room rent</option>
          <option value="wifi">Wi-Fi</option>
          <option value="electricity">Electricity</option>
          <option value="gas">Gas</option>
        </select>
      </div>
      {filtered.length ? (
        filtered.map((payment) => (
          <div
            key={payment.id}
            className="flex items-center justify-between border-b border-slate-100 py-4 last:border-0"
          >
            <div>
              <p className="font-semibold">{payment.property_name}</p>
              <p className="mt-1 text-xs capitalize text-slate-500">
                {payment.payment_type || "rent"} ·{" "}
                {new Intl.DateTimeFormat("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: data.timezone,
                }).format(new Date(payment.paid_at || payment.created_at))}
              </p>
            </div>
            <div className="text-right">
              <p className="font-semibold">{money(payment.amount)}</p>
              <span className={`mt-1 inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${payment.status === "paid" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                {payment.status}
              </span>
              {payment.status === "failed"
                && payment.booking_status !== "cancelled"
                && (!payment.payment_request_id || payment.payment_request_status === "approved")
                && (
                  <button
                    type="button"
                    onClick={() => void retry(payment)}
                    disabled={workingPaymentId === payment.id}
                    className="mt-2 block w-full rounded-md bg-[#f45b1c] px-2 py-1.5 text-[10px] font-semibold text-white disabled:opacity-50"
                  >
                    {workingPaymentId === payment.id ? "Opening..." : "Retry payment"}
                  </button>
                )}
              {payment.status === "paid" && payment.booking_status === "pending" && (
                <p className="mt-2 max-w-40 text-[10px] text-amber-700">
                  Payment received; booking needs support review.
                </p>
              )}
            </div>
          </div>
        ))
      ) : (
        <EmptyState icon={<CreditCard size={19} />}>
          No payment history for this filter.
        </EmptyState>
      )}
      {retryError && (
        <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
          {retryError}
        </p>
      )}
    </Card>
  );
};

const UserDashboardPage = () => {
  const auth = useAuth();
  const userId = auth?.user?.role === "user" ? auth.user.id : null;
  const location = useLocation();
  const navigate = useNavigate();
  const restrictedAccess =
    location.pathname === "/user-panel" &&
    new URLSearchParams(location.search).get("section") === "pending";
  const [data, setData] = useState<UserDashboardData | null>(null);
  const [bookingsPage, setBookingsPage] = useState(1);
  const [dashboardRefresh, setDashboardRefresh] = useState(0);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [section, setSection] = useState<Section>(() =>
    restrictedAccess ? "pending" : getStoredPanelSection<Section>("user", "overview"),
  );
  const visibleSection = restrictedAccess ? "pending" : section;
  const [userLeaderboardEnabled, setUserLeaderboardEnabled] = useState(false);
  const [leaderboardControlLoading, setLeaderboardControlLoading] = useState(true);
  const [leaderboardControlError, setLeaderboardControlError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [savedRooms, setSavedRooms] = useState<RoomDetailResponse[]>(getLocalSavedRoomSnapshots);
  const [savedRoomIds, setSavedRoomIds] = useState<number[]>(getLocalSavedRoomIds);
  const needsDashboardData = ["overview", "bookings", "pending", "completed"].includes(visibleSection);

  useEffect(() => {
    setStoredPanelSection("user", visibleSection);
  }, [visibleSection]);
  useEffect(() => {
    if (visibleSection !== "leaderboard") return;
    let active = true;
    void getLeaderboardControl()
      .then((control) => {
        if (active) setUserLeaderboardEnabled(control.user_leaderboard_enabled);
      })
      .catch(() => {
        if (active) {
          setLeaderboardControlError("Leaderboard access status is unavailable.");
        }
      })
      .finally(() => {
        if (active) setLeaderboardControlLoading(false);
      });
    return () => {
      active = false;
    };
  }, [visibleSection]);
  useEffect(() => {
    if (!userId || !needsDashboardData) return;
    let active = true;
    void getUserDashboardPage(userId, bookingsPage, 1)
      .then((dashboard) => {
        if (active) {
          setData(dashboard);
          setDashboardError(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setDashboardError(
            getApiErrorMessage(error, "We couldn't load your dashboard."),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId, bookingsPage, dashboardRefresh, needsDashboardData]);
  useEffect(() => {
    const refreshDashboard = () => setDashboardRefresh((refresh) => refresh + 1);
    window.addEventListener("rooista:dashboard-invalidated", refreshDashboard);
    return () => {
      window.removeEventListener("rooista:dashboard-invalidated", refreshDashboard);
    };
  }, []);
  useEffect(() => {
    const refreshSavedRoomIds = () => setSavedRoomIds(getLocalSavedRoomIds());
    window.addEventListener("rooista:saved-rooms-changed", refreshSavedRoomIds);
    window.addEventListener("storage", refreshSavedRoomIds);
    return () => {
      window.removeEventListener("rooista:saved-rooms-changed", refreshSavedRoomIds);
      window.removeEventListener("storage", refreshSavedRoomIds);
    };
  }, []);
  useEffect(() => {
    if (visibleSection !== "saved") return;
    let active = true;
    void Promise.allSettled(savedRoomIds.map((roomId) => getRoomDetail(roomId))).then((results) => {
      if (!active) return;
      const snapshots = new Map(getLocalSavedRoomSnapshots().map((room) => [room.id, room]));
      const refreshedRooms = results.flatMap((result, index) => {
        if (result.status === "fulfilled") {
          cacheLocalSavedRoom(result.value);
          snapshots.set(result.value.id, result.value);
        }
        const roomId = savedRoomIds[index];
        return snapshots.has(roomId) ? [snapshots.get(roomId)!] : [];
      });
      setSavedRooms(refreshedRooms);
    });
    return () => { active = false; };
  }, [savedRoomIds, visibleSection]);
  if (!auth || !auth.user) return null;
  if (!data && needsDashboardData) {
    if (loading) {
      return (
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
          <LoaderCircle className="mr-2 animate-spin" size={17} />
          Loading your dashboard...
        </div>
      );
    }

    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-5 text-center">
        <p role="alert" className="max-w-md text-sm text-rose-700">
          {dashboardError || "We couldn't load your dashboard."}
        </p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setDashboardError(null);
            setDashboardRefresh((refresh) => refresh + 1);
          }}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
        >
          Try again
        </button>
      </div>
    );
  }

  const dashboardData = data as UserDashboardData;
  const markCancelled = (id: number) =>
    setData((current) =>
      current
        ? {
            ...current,
            recent_bookings: current.recent_bookings.map((booking) =>
              booking.id === id ? { ...booking, status: "cancelled" } : booking,
            ),
            upcoming_bookings: current.upcoming_bookings.filter(
              (booking) => booking.id !== id,
            ),
            room_payments: current.room_payments.map((payment) =>
              payment.booking_id === id
                ? { ...payment, booking_status: "cancelled", can_pay: false }
                : payment,
            ),
            generated_payments: current.generated_payments.filter(
              (payment) => payment.booking_id !== id,
            ),
          }
        : current,
    );
  const updateBooking = (updatedBooking: BookingItem) =>
    setData((current) =>
      current
        ? {
            ...current,
            recent_bookings: current.recent_bookings.map((booking) =>
              booking.id === updatedBooking.id ? updatedBooking : booking,
            ),
            upcoming_bookings: current.upcoming_bookings.map((booking) =>
              booking.id === updatedBooking.id ? updatedBooking : booking,
            ),
          }
        : current,
    );
  const pendingCount = data
    ?     data.generated_payments.filter(
      (payment) =>
        ["pending", "failed"].includes(payment.status) &&
        payment.booking_status !== "cancelled",
    ).length +
    data.room_payments.filter(
      (payment) =>
        ["created", "failed"].includes(payment.status) &&
        payment.booking_status !== "cancelled",
    ).length
    : 0;
  const body =
    visibleSection === "achievements" ? (
      <AchievementsPage role="user" />
    ) : visibleSection === "police-verification" ? (
      <PoliceVerificationPage />
    ) : visibleSection === "leaderboard" ? (
      leaderboardControlLoading ? (
        <div role="status" className="p-8 text-sm text-slate-500">
          Checking leaderboard access…
        </div>
      ) : leaderboardControlError ? (
        <div role="alert" className="p-8 text-sm text-rose-600">
          {leaderboardControlError}
        </div>
      ) : userLeaderboardEnabled ? (
        <UserLeaderboardPage />
      ) : (
        <div role="status" className="m-5 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          The user leaderboard is currently locked by an administrator.
        </div>
      )
    ) : visibleSection === "reviews" ? (
      <ReviewManagementPage mode="user" />
    ) : visibleSection === "profile" ? (
      <UserProfileSettings />
    ) : visibleSection === "kyc" ? (
      <Card title="KYC verification">
        <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <p className="text-sm font-semibold">
            Current status:{" "}
            <span className="capitalize text-[#f45b1c]">
              {auth.user.kyc?.status || "not submitted"}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Submit your documents and track admin verification here.
          </p>
        </div>
        <UserKYCForm
          currentKycStatus={auth.user.kyc?.status}
          onSuccess={(user) => auth.setUser(user)}
          onError={(message) => window.alert(message)}
        />
      </Card>
    ) : visibleSection === "bookings" ? (
      <Card title="My bookings">
        {dashboardData.recent_bookings.length ? (
          dashboardData.recent_bookings.map((booking) => (
            <BookingRow
              key={booking.id}
              booking={booking}
              cancelled={markCancelled}
              updated={updateBooking}
              restrictedAccess={restrictedAccess}
            />
          ))
        ) : (
          <EmptyState icon={<CalendarDays size={19} />}>
            No bookings found.
          </EmptyState>
        )}
        <PageControls
          page={dashboardData.bookings_pagination.page}
          pages={dashboardData.bookings_pagination.pages}
          onChange={setBookingsPage}
        />
      </Card>
    ) : visibleSection === "saved" ? (
      <Card title="Saved rooms">
        {savedRooms.length ? savedRooms.map((room) => (
          <div key={room.id} className="flex items-center gap-3 border-b border-slate-100 py-4 last:border-0">
            <div className="h-16 w-20 overflow-hidden rounded-lg bg-slate-100">
              {room.images[0]?.image && <img src={room.images[0].image} alt={`${room.room_type} room`} className="h-full w-full object-cover" />}
            </div>
            <button type="button" onClick={() => navigate(`${room.is_scheduled ? "/upcoming-rooms" : "/room"}/${room.property_id}/room/${room.id}`)} className="min-w-0 flex-1 text-left">
              <p className="truncate font-semibold">{room.property_name}</p>
              <p className="mt-1 text-xs capitalize text-slate-500">{room.room_type} room · {room.location?.city || "Location unavailable"}</p>
              {room.is_scheduled && <p className="mt-1 text-xs font-semibold text-amber-700">Scheduled move-in{room.scheduled_move_in_at ? ` · ${new Date(room.scheduled_move_in_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}` : ""}</p>}
            </button>
            <SaveRoomButton
              room={room}
              saved
              onChange={(isSaved) => {
                setSavedRoomIds(getLocalSavedRoomIds());
                if (!isSaved) {
                  setSavedRooms((current) => current.filter((savedRoom) => savedRoom.id !== room.id));
                }
              }}
            />
          </div>
        )) : <p className="text-sm text-slate-500">No saved rooms yet.</p>}
      </Card>
    ) : visibleSection === "pending" ? (
      <PendingPayments data={dashboardData} />
    ) : visibleSection === "completed" ? (
      <CompletedPayments data={dashboardData} />
    ) : (
      <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric
            icon={<Gift size={18} />}
            label="Cashback balance"
            value={money(dashboardData.stats.cashback_balance)}
          />
          <Metric
            icon={<Sparkles size={18} />}
            label="Scratch cards"
            value={dashboardData.stats.scratch_card_count}
          />
          <Metric
            icon={<Home size={18} />}
            label="Active stays"
            value={dashboardData.stats.active_stays}
          />
          <Metric
            icon={<CreditCard size={18} />}
            label="Previous month payments"
            value={money(dashboardData.payment_summary.previous_month)}
          />
          <Metric
            icon={<CreditCard size={18} />}
            label="This month payments"
            value={money(dashboardData.payment_summary.current_month)}
          />
        </div>
        <div className="mt-5">
          <Card title="Payment status">
            <p className="text-sm text-slate-600">
              You have{" "}
              <strong className="text-[#f45b1c]">{pendingCount}</strong> pending
              payment{pendingCount === 1 ? "" : "s"}.
            </p>
          </Card>
        </div>
        <div className="mt-5">
          <CurrentMonthCalendar />
        </div>
      </>
    );
  const nav = [
    ["overview", "Overview", Home],
    ["kyc", "KYC Verification", FileCheck2],
    ["bookings", "My Bookings", CalendarDays],
    ["saved", "Saved", Bookmark],
    ["pending", `Pending Payments (${pendingCount})`, CreditCard],
    ["completed", "My Payments", CheckCircle2],
    ["reviews", "Reviews", MessageSquare],
    ["achievements", "Achievements", Trophy],
    ["police-verification", "Police verification", ShieldCheck],
    ["leaderboard", "Leaderboard", Trophy],
    ["profile", "Profile Settings", Settings],
  ] as const;
  const visibleNav = restrictedAccess
    ? nav.filter(([id]) => ["overview", "bookings", "pending"].includes(id))
    : nav;
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#f8fafc] text-[#172033]">
      <div className="flex min-h-[calc(100vh-4rem)]">
        <aside className="hidden w-[238px] shrink-0 flex-col border-r border-slate-200 bg-white p-3 md:flex">
          <p className="px-3 py-3 text-xs font-bold uppercase tracking-[0.15em] text-slate-400">
            My panel
          </p>
          {visibleNav.map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setSection(id)}
              disabled={id === "leaderboard" && (!userLeaderboardEnabled || leaderboardControlLoading || Boolean(leaderboardControlError))}
              aria-current={visibleSection === id ? "page" : undefined}
              className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium ${visibleSection === id ? "bg-orange-50 text-orange-600" : "text-slate-600 hover:bg-slate-50"} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <Icon size={17} />
              {label}
              {id === "leaderboard" && !leaderboardControlLoading && !userLeaderboardEnabled && <LockKeyhole size={14} aria-label="Locked" />}
            </button>
          ))}
          <div className="mt-auto border-t border-slate-100 pt-3">
            <button
              onClick={() => auth.logout()}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <LogOut size={17} />
              Logout
            </button>
          </div>
        </aside>
        <main className={`min-w-0 flex-1 ${visibleSection === "leaderboard" || visibleSection === "achievements" ? "p-0" : "p-5 sm:p-8"}`}>
          {leaderboardControlError && (
            <p role="alert" className="mx-5 mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {leaderboardControlError}
            </p>
          )}
          <div className="mb-5 flex gap-2 overflow-x-auto px-5 pt-5 pb-1 md:hidden">
            {visibleNav.map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => setSection(id)}
                disabled={id === "leaderboard" && (!userLeaderboardEnabled || leaderboardControlLoading || Boolean(leaderboardControlError))}
                aria-current={visibleSection === id ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${visibleSection === id ? "bg-orange-50 text-orange-600" : "bg-white text-slate-600"} disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <Icon size={15} />
                {label}
                {id === "leaderboard" && !leaderboardControlLoading && !userLeaderboardEnabled && <LockKeyhole size={13} aria-label="Locked" />}
              </button>
            ))}
          </div>
          {visibleSection !== "leaderboard" && visibleSection !== "achievements" && (
            <div className="mx-auto mb-6 max-w-[1100px]">
              <p className="text-xs uppercase tracking-[0.16em] text-orange-500">
                User panel
              </p>
              <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
                Welcome back, {auth.user?.name?.split(" ")[0] || "there"}
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Bookings, KYC, and payments in one place.
              </p>
            </div>
          )}
          <div className={visibleSection === "leaderboard" || visibleSection === "achievements" ? "w-full" : "mx-auto max-w-[1100px]"}>
            {body}
          </div>
        </main>
      </div>
    </div>
  );
};

export default UserDashboardPage;
