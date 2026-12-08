import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import {
  getAdminAuditLog,
  getAdminBookings,
  getAdminOwnerOnboarding,
  getAdminProperties,
  getAdminRooms,
  getAdminUsers,
  updateAdminBookingStatus,
  updateAdminPropertyStatus,
  updateAdminRoomStatus,
  type AdminAuditRecord,
  type AdminBookingRecord,
  type AdminOwnerOnboarding,
  type AdminPage,
  type AdminPropertyRecord,
  type AdminRoomRecord,
  type AdminUserRecord,
} from "@/api/authApi";
import { getApiErrorMessage } from "@/api/axiosClient";
import { verifyPaymentOrder } from "@/api/paymentApi";

type Control = "properties" | "bookings" | "rooms" | "onboarding" | "audit";

const dateLabel = (value: string) => new Date(value).toLocaleDateString();

const ErrorMessage = ({ message }: { message: string | null }) =>
  message ? <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{message}</p> : null;

const SearchBar = ({ value, onChange, onSearch, placeholder }: {
  value: string;
  onChange: (value: string) => void;
  onSearch: () => void;
  placeholder: string;
}) => (
  <form className="mb-5 flex gap-2" onSubmit={(event) => { event.preventDefault(); onSearch(); }}>
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
    />
    <button type="submit" className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#5347e8] text-white" aria-label="Search">
      <Search size={16} />
    </button>
  </form>
);

const Pagination = ({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) => (
  <div className="mt-4 flex items-center justify-between text-sm text-slate-500">
    <span>Page {page} of {Math.max(pages, 1)}</span>
    <div className="flex gap-2">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">Previous</button>
      <button type="button" disabled={page >= pages} onClick={() => onChange(page + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">Next</button>
    </div>
  </div>
);

const usePagedSearch = <T,>(fetchPage: (query: string, page: number) => Promise<AdminPage<T>>) => {
  const [data, setData] = useState<AdminPage<T> | null>(null);
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchPage(activeQuery, page));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to load admin records."));
    } finally {
      setLoading(false);
    }
  }, [activeQuery, fetchPage, page]);

  useEffect(() => { void load(); }, [load]);

  const search = () => {
    setPage(1);
    setActiveQuery(query.trim());
  };
  return { data, setData, query, setQuery, page, setPage, loading, error, search, load };
};

const fetchProperties = (q: string, page: number) => getAdminProperties({ q, page });
const fetchRooms = (q: string, page: number) => getAdminRooms({ q, page });
const fetchBookings = (q: string, page: number) => getAdminBookings({ q, page, page_size: 5 });

const PropertiesControl = () => {
  const state = usePagedSearch<AdminPropertyRecord>(fetchProperties);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const update = async (property: AdminPropertyRecord) => {
    const status = property.moderation_status === "approved" ? "suspended" : "approved";
    const moderation_note = status === "suspended" ? window.prompt("Enter a reason for suspending this property:")?.trim() : "";
    if (status === "suspended" && !moderation_note) return;
    setSavingId(property.id);
    setActionError(null);
    try {
      await updateAdminPropertyStatus(property.id, status, moderation_note);
      state.setData((current) => current ? {
        ...current,
        results: current.results.map((item) => item.id === property.id
          ? { ...item, moderation_status: status, moderation_note: moderation_note ?? "" }
          : item),
      } : current);
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError, "Unable to update property status."));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section>
      <SearchBar value={state.query} onChange={state.setQuery} onSearch={state.search} placeholder="Search property or owner" />
      <ErrorMessage message={state.error || actionError} />
      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-100">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500"><tr>{["Property", "Owner", "Location", "Rooms", "Status", "Action"].map((item) => <th key={item} className="px-3 py-3">{item}</th>)}</tr></thead>
          <tbody>{state.data?.results.map((property) => (
            <tr key={property.id} className="border-t border-slate-100">
              <td className="px-3 py-3 font-semibold">{property.house_name}<p className="mt-1 text-xs font-normal text-slate-500">#{property.id} · {property.property_type}</p></td>
              <td className="px-3 py-3">{property.owner.name}<p className="text-xs text-slate-500">{property.owner.email}</p></td>
              <td className="px-3 py-3">{property.city || "—"}</td>
              <td className="px-3 py-3">{property.room_count}</td>
              <td className="px-3 py-3 capitalize">{property.moderation_status}</td>
              <td className="px-3 py-3"><button type="button" disabled={savingId === property.id} onClick={() => void update(property)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-50">{savingId === property.id ? "Saving…" : property.moderation_status === "approved" ? "Suspend" : "Approve"}</button></td>
            </tr>
          ))}</tbody>
        </table>
        {state.loading && <p role="status" className="p-4 text-sm text-slate-500">Loading properties…</p>}
        {!state.loading && !state.data?.results.length && <p className="p-4 text-sm text-slate-500">No properties found.</p>}
      </div>
      {state.data && <Pagination page={state.data.pagination.page} pages={state.data.pagination.pages} onChange={state.setPage} />}
    </section>
  );
};

const RoomsControl = () => {
  const state = usePagedSearch<AdminRoomRecord>(fetchRooms);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const update = async (room: AdminRoomRecord) => {
    setSavingId(room.id);
    setActionError(null);
    try {
      await updateAdminRoomStatus(room.id, !room.is_active);
      state.setData((current) => current ? {
        ...current,
        results: current.results.map((item) => item.id === room.id
          ? { ...item, is_active: !room.is_active }
          : item),
      } : current);
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError, "Unable to update room status."));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section>
      <SearchBar value={state.query} onChange={state.setQuery} onSearch={state.search} placeholder="Search room, property, or owner" />
      <ErrorMessage message={state.error || actionError} />
      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-100">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500"><tr>{["Room", "Property", "Owner", "Occupancy", "Status", "Action"].map((item) => <th key={item} className="px-3 py-3">{item}</th>)}</tr></thead>
          <tbody>{state.data?.results.map((room) => (
            <tr key={room.id} className="border-t border-slate-100">
              <td className="px-3 py-3 font-semibold">{room.room_name || `Room ${room.room_number}`}<p className="text-xs font-normal text-slate-500">{room.room_type} · ₹{room.monthly_rent}/month</p></td>
              <td className="px-3 py-3">{room.property_name}<p className="text-xs text-slate-500">Property #{room.property_id}</p></td>
              <td className="px-3 py-3">{room.owner.name}</td>
              <td className="px-3 py-3">{room.current_tenants}/{room.capacity}</td>
              <td className="px-3 py-3 capitalize">{room.is_active ? room.status : "inactive"}</td>
              <td className="px-3 py-3"><button type="button" disabled={savingId === room.id} onClick={() => void update(room)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-50">{savingId === room.id ? "Saving…" : room.is_active ? "Deactivate" : "Reactivate"}</button></td>
            </tr>
          ))}</tbody>
        </table>
        {state.loading && <p role="status" className="p-4 text-sm text-slate-500">Loading rooms…</p>}
        {!state.loading && !state.data?.results.length && <p className="p-4 text-sm text-slate-500">No rooms found.</p>}
      </div>
      {state.data && <Pagination page={state.data.pagination.page} pages={state.data.pagination.pages} onChange={state.setPage} />}
    </section>
  );
};

const BookingsControl = () => {
  const state = usePagedSearch<AdminBookingRecord>(fetchBookings);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [verifyingOrderId, setVerifyingOrderId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const update = async (booking: AdminBookingRecord, status: "confirmed" | "cancelled") => {
    setSavingId(booking.id);
    setActionError(null);
    try {
      await updateAdminBookingStatus(booking.id, status);
      state.setData((current) => current ? {
        ...current,
        results: current.results.map((item) => item.id === booking.id
          ? { ...item, status }
          : item),
      } : current);
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError, "Unable to update booking status."));
    } finally {
      setSavingId(null);
    }
  };

  const verifyPayment = async (orderId: string) => {
    setVerifyingOrderId(orderId);
    setActionError(null);
    try {
      await verifyPaymentOrder(orderId);
      await state.load();
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError, "Unable to verify payment with Cashfree."));
    } finally {
      setVerifyingOrderId(null);
    }
  };

  return (
    <section>
      <SearchBar value={state.query} onChange={state.setQuery} onSearch={state.search} placeholder="Search renter or owner name/email/phone, booking/payment ID, room, or property" />
      <ErrorMessage message={state.error || actionError} />
      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-100">
        <table className="w-full min-w-[1180px] text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500"><tr>{["Booking", "Renter", "Owner", "Room / property", "Dates", "Payment verification", "Status", "Actions"].map((item) => <th key={item} className="px-3 py-3">{item}</th>)}</tr></thead>
          <tbody>{state.data?.results.map((booking) => (
            <tr key={booking.id} className="border-t border-slate-100">
              <td className="px-3 py-3 font-semibold">#{booking.id}<p className="text-xs font-normal text-slate-500">{dateLabel(booking.created_at)}</p></td>
              <td className="px-3 py-3">{booking.user.name}<p className="text-xs text-slate-500">{booking.user.email}</p><p className="text-xs text-slate-500">{booking.user.phone}</p></td>
              <td className="px-3 py-3">{booking.owner.name}<p className="text-xs text-slate-500">{booking.owner.email}</p><p className="text-xs text-slate-500">{booking.owner.phone}</p></td>
              <td className="px-3 py-3">{booking.property_name}<p className="text-xs text-slate-500">Room {booking.room_number}</p></td>
              <td className="px-3 py-3">{booking.start_date} – {booking.end_date}</td>
              <td className="px-3 py-3">
                <p className="text-xs capitalize">{booking.rent_collection_method} collection · ₹{Number(booking.total_amount || 0).toLocaleString("en-IN")}</p>
                {booking.payment_orders.length ? booking.payment_orders.map((order) => (
                  <div key={order.id} className="mt-1 text-xs">
                    <p className="font-medium">Order ID: {order.order_id}</p>
                    <p className="text-slate-500">Payment #{order.id} · {order.status} · ₹{Number(order.amount || 0).toLocaleString("en-IN")}</p>
                    {order.paid_at && <p className="text-slate-500">Paid {new Date(order.paid_at).toLocaleString()}</p>}
                    {order.status === "created" && <button type="button" disabled={verifyingOrderId === order.order_id} onClick={() => void verifyPayment(order.order_id)} className="mt-1 rounded bg-indigo-50 px-2 py-1 font-semibold text-indigo-700 disabled:opacity-50">{verifyingOrderId === order.order_id ? "Checking…" : "Verify with Cashfree"}</button>}
                  </div>
                )) : <p className="mt-1 text-xs text-amber-700">{booking.rent_collection_method === "online" ? "No payment order found" : "No online payment required"}</p>}
              </td>
              <td className="px-3 py-3 capitalize">{booking.status}</td>
              <td className="px-3 py-3"><div className="flex gap-2">
                {booking.status === "pending" && <button type="button" disabled={savingId === booking.id || (booking.rent_collection_method === "online" && !booking.payment_orders.some((order) => order.status === "paid"))} onClick={() => void update(booking, "confirmed")} className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 disabled:opacity-50">Confirm</button>}
                {booking.status !== "cancelled" && <button type="button" disabled={savingId === booking.id} onClick={() => void update(booking, "cancelled")} className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 disabled:opacity-50">Cancel</button>}
                {booking.status === "pending" && booking.rent_collection_method === "online" && !booking.payment_orders.some((order) => order.status === "paid") && <span className="text-xs text-slate-500">Payment must be verified before confirmation.</span>}
              </div></td>
            </tr>
          ))}</tbody>
        </table>
        {state.loading && <p role="status" className="p-4 text-sm text-slate-500">Loading bookings…</p>}
        {!state.loading && !state.data?.results.length && <p className="p-4 text-sm text-slate-500">No bookings found.</p>}
      </div>
      {state.data && <Pagination page={state.data.pagination.page} pages={state.data.pagination.pages} onChange={state.setPage} />}
    </section>
  );
};

const OnboardingControl = () => {
  const [query, setQuery] = useState("");
  const [owners, setOwners] = useState<AdminUserRecord[]>([]);
  const [selected, setSelected] = useState<AdminOwnerOnboarding | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const searchOwners = async () => {
    setLoading(true);
    setError(null);
    setSelected(null);
    try {
      setOwners((await getAdminUsers(query.trim())).filter((user) => user.role === "owner"));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to search owners."));
    } finally {
      setLoading(false);
    }
  };
  const selectOwner = async (owner: AdminUserRecord) => {
    setLoading(true);
    setError(null);
    try {
      setSelected(await getAdminOwnerOnboarding(owner.id));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to load owner onboarding."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section>
      <SearchBar value={query} onChange={setQuery} onSearch={() => void searchOwners()} placeholder="Search owner by name, email, or phone" />
      <ErrorMessage message={error} />
      {loading && <p role="status" className="py-3 text-sm text-slate-500">Loading owner information…</p>}
      {!!owners.length && !selected && <div className="mb-5 divide-y divide-slate-100 rounded-xl border border-slate-100">{owners.map((owner) => <button type="button" key={owner.id} onClick={() => void selectOwner(owner)} className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-slate-50"><span><span className="block text-sm font-semibold">{owner.name}</span><span className="text-xs text-slate-500">{owner.email}</span></span><span className="text-xs text-[#5347e8]">View onboarding</span></button>)}</div>}
      {selected && <div className="space-y-5">
        <div className="rounded-xl border border-slate-100 bg-slate-50 p-4"><h2 className="font-bold">{selected.owner.name}</h2><p className="mt-1 text-sm text-slate-500">{selected.owner.email} · {selected.owner.phone}</p><div className="mt-3 flex flex-wrap gap-2 text-xs">{[["Account", selected.readiness.account_active], ["KYC verified", selected.readiness.kyc_verified], ["Has property", selected.readiness.has_property], ["Approved property", selected.readiness.has_approved_property], ["Active room", selected.readiness.has_active_room], ["Ready for renters", selected.readiness.ready_for_renters]].map(([label, ready]) => <span key={String(label)} className={`rounded-full px-2.5 py-1 ${ready ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{label}: {ready ? "Yes" : "No"}</span>)}</div><p className="mt-3 text-sm">KYC: <span className="font-semibold capitalize">{selected.kyc?.status || "not submitted"}</span>{selected.kyc?.rejection_reason ? ` · ${selected.kyc.rejection_reason}` : ""}</p></div>
        <div className="overflow-x-auto rounded-xl border border-slate-100"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr>{["Property", "Moderation", "Rooms", "Payment details"].map((label) => <th key={label} className="px-3 py-3">{label}</th>)}</tr></thead><tbody>{selected.properties.map((property) => <tr key={property.id} className="border-t border-slate-100"><td className="px-3 py-3">{property.house_name}<p className="text-xs text-slate-500">{property.house_number}</p></td><td className="px-3 py-3 capitalize">{property.moderation_status}</td><td className="px-3 py-3">{property.active_room_count} active / {property.room_count} total</td><td className="px-3 py-3">{property.payment_details_verified ? "Verified" : "Unverified"}</td></tr>)}</tbody></table>{!selected.properties.length && <p className="p-4 text-sm text-slate-500">No properties registered.</p>}</div>
        <button type="button" onClick={() => setSelected(null)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold">Choose another owner</button>
      </div>}
      {!loading && !owners.length && <p className="text-sm text-slate-500">Search for an owner to review their onboarding readiness.</p>}
    </section>
  );
};

const AuditControl = () => {
  const [data, setData] = useState<AdminPage<AdminAuditRecord> | null>(null);
  const [action, setAction] = useState("");
  const [targetType, setTargetType] = useState("");
  const [filters, setFilters] = useState({ action: "", target_type: "" });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getAdminAuditLog({ page, action: filters.action, target_type: filters.target_type }));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to load the audit log."));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => { void load(); }, [load]);
  const submitFilters = (event: React.FormEvent) => {
    event.preventDefault();
    setPage(1);
    setFilters({ action: action.trim(), target_type: targetType.trim() });
  };

  return (
    <section>
      <form onSubmit={submitFilters} className="mb-5 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input value={action} onChange={(event) => setAction(event.target.value)} placeholder="Filter by action" className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm" />
        <input value={targetType} onChange={(event) => setTargetType(event.target.value)} placeholder="Filter by target type" className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm" />
        <button type="submit" className="rounded-lg bg-[#5347e8] px-4 py-2 text-sm font-semibold text-white">Filter</button>
      </form>
      <ErrorMessage message={error} />
      <div className="overflow-x-auto rounded-xl border border-slate-100">
        <table className="w-full min-w-[800px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr>{["When", "Admin", "Action", "Target", "Changes"].map((label) => <th key={label} className="px-3 py-3">{label}</th>)}</tr></thead>
          <tbody>{data?.results.map((event) => <tr key={event.id} className="border-t border-slate-100 align-top"><td className="whitespace-nowrap px-3 py-3">{new Date(event.created_at).toLocaleString()}</td><td className="px-3 py-3">{event.actor.name}<p className="text-xs text-slate-500">#{event.actor.id}</p></td><td className="px-3 py-3 font-medium">{event.action}</td><td className="px-3 py-3 capitalize">{event.target_type} #{event.target_id}</td><td className="max-w-md whitespace-pre-wrap break-words px-3 py-3 text-xs text-slate-600">{JSON.stringify(event.changes)}</td></tr>)}</tbody>
        </table>
        {loading && <p role="status" className="p-4 text-sm text-slate-500">Loading audit history…</p>}
        {!loading && !data?.results.length && <p className="p-4 text-sm text-slate-500">No audit events found.</p>}
      </div>
      {data && <Pagination page={data.pagination.page} pages={data.pagination.pages} onChange={setPage} />}
    </section>
  );
};

export default function AdminPlatformControls({ control }: { control: Control }) {
  if (control === "properties") return <PropertiesControl />;
  if (control === "bookings") return <BookingsControl />;
  if (control === "rooms") return <RoomsControl />;
  if (control === "onboarding") return <OnboardingControl />;
  return <AuditControl />;
}
