import { useEffect, useState } from "react";
import { ArrowLeft, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  generatePaymentRequests,
  getPaymentGenerationOptions,
  type GeneratedPaymentInput,
  type PaymentGenerationOptions,
} from "@/api/propertyApi";
import { useAuth } from "@/hooks/useAuth";

type PaymentDraft = Omit<GeneratedPaymentInput, "amount"> & { amount: string };
const newDraft = (): PaymentDraft => ({ user_id: 0, room_id: 0, payment_type: "generated", amount: "", note: "" });

const PaymentGenerationPage = ({ embedded = false }: { embedded?: boolean }) => {
  const auth = useAuth();
  const navigate = useNavigate();
  const [options, setOptions] = useState<PaymentGenerationOptions | null>(null);
  const [drafts, setDrafts] = useState<PaymentDraft[]>([newDraft()]);
  const [roomPage, setRoomPage] = useState(1);
  const [userPage, setUserPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedRoomId = drafts[0]?.room_id || undefined;

  useEffect(() => {
    void getPaymentGenerationOptions({ room_page: roomPage, user_page: userPage, page_size: 20, room_id: selectedRoomId })
      .then(setOptions)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Unable to load payment options."))
      .finally(() => setLoading(false));
  }, [roomPage, userPage, selectedRoomId]);

  if (!auth || auth.isLoading) return null;
  if (!auth.user) return <Navigate to="/login" replace />;
  if (auth.user.role !== "owner" && auth.user.role !== "admin") return <Navigate to="/dashboard" replace />;

  const updateDraft = (index: number, patch: Partial<PaymentDraft>) => {
    if (patch.room_id !== undefined) setUserPage(1);
    setDrafts((current) => current.map((draft, draftIndex) => draftIndex === index ? { ...draft, ...patch } : draft));
  };

  const usersForRoom = (roomId: number) => {
    if (!roomId) return [];
    const userIds = new Set(options?.room_user_ids[String(roomId)] || []);
    return (options?.users || []).filter((user) => userIds.has(user.id));
  };

  const submit = async () => {
    setError(null);
    setMessage(null);
    if (drafts.some((draft) => !draft.user_id || !draft.room_id || !draft.amount || Number(draft.amount) <= 0)) {
      setError("Select a room and user and enter a valid amount for every payment.");
      return;
    }
    setSaving(true);
    try {
      await generatePaymentRequests(drafts.map((draft) => ({ ...draft, amount: Number(draft.amount) })));
      setDrafts([newDraft()]);
      setMessage("Payment generated. It is now visible in the user's pending payments.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to generate payments.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#f8fafc] px-5 py-8 text-[#172033] sm:px-8">
      <div className="mx-auto max-w-[1050px]">
        {!embedded && <button onClick={() => navigate(auth.user?.role === "owner" ? "/owner-panel" : "/admin-panel")} className="mb-5 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft size={16} />Back to panel</button>}
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#f45b1c]">Payments</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Generate user payments</h1>
        <p className="mt-2 text-sm text-slate-500">Create one or several charges for users with an active booking in your rooms.</p>

        <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-semibold">Room rent will be generated automatically 5 days before the end date. Do not generate Room Rent manually.</p>
          <p className="mt-1">कमरे का किराया अंतिम तारीख से 5 दिन पहले अपने आप बनेगा। Room Rent को मैन्युअल रूप से जनरेट न करें।</p>
        </div>
        {error && <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
        {message && <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</p>}

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          {loading || !options ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500"><LoaderCircle className="animate-spin" size={17} />Loading rooms and users...</div>
          ) : (
            <>
              <div className="space-y-4">
                {drafts.map((draft, index) => (
                  <div key={index} className="grid gap-3 rounded-lg border border-slate-200 p-4 md:grid-cols-[1.3fr_1.2fr_1fr_0.8fr_auto] md:items-end">
                    <label className="text-xs font-semibold text-slate-600">Room<select value={draft.room_id || ""} onChange={(event) => updateDraft(index, { room_id: Number(event.target.value), user_id: 0 })} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"><option value="">Select room</option>{options.rooms.map((room) => <option key={room.id} value={room.id}>{room.label}</option>)}</select></label>
                    <label className="text-xs font-semibold text-slate-600">User<select value={draft.user_id || ""} onChange={(event) => updateDraft(index, { user_id: Number(event.target.value) })} disabled={!draft.room_id} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm disabled:bg-slate-50"><option value="">Select user</option>{usersForRoom(draft.room_id).map((user) => <option key={user.id} value={user.id}>{user.name} · {user.email}</option>)}</select></label>
                    <label className="text-xs font-semibold text-slate-600">Payment type<select value={draft.payment_type} onChange={(event) => updateDraft(index, { payment_type: event.target.value as PaymentDraft["payment_type"] })} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"><option value="generated">Other charge</option><option value="wifi">Wi-Fi</option><option value="electricity">Electricity</option><option value="gas">Gas</option></select></label>
                    <label className="text-xs font-semibold text-slate-600">Amount (INR)<input type="number" min="0.01" max="999999999.99" step="0.01" value={draft.amount} onChange={(event) => updateDraft(index, { amount: event.target.value })} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label>
                    <button type="button" disabled={drafts.length === 1} onClick={() => setDrafts((current) => current.filter((_, draftIndex) => draftIndex !== index))} className="flex h-10 items-center justify-center rounded-lg border border-rose-200 px-3 text-rose-600 disabled:opacity-30" aria-label="Remove payment"><Trash2 size={16} /></button>
                    <label className="text-xs font-semibold text-slate-600 md:col-span-5">Note (optional)<input value={draft.note || ""} maxLength={2000} onChange={(event) => updateDraft(index, { note: event.target.value })} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder="For example: November electricity bill" /></label>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap justify-between gap-3">
                <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                  <button type="button" disabled={roomPage <= 1} onClick={() => setRoomPage((page) => page - 1)} className="rounded border border-slate-300 px-2.5 py-2 disabled:opacity-40">Rooms previous</button>
                  <span className="px-1 py-2">Rooms {options.pagination.rooms.page} / {options.pagination.rooms.pages}</span>
                  <button type="button" disabled={roomPage >= options.pagination.rooms.pages} onClick={() => setRoomPage((page) => page + 1)} className="rounded border border-slate-300 px-2.5 py-2 disabled:opacity-40">Rooms next</button>
                  <button type="button" disabled={userPage <= 1} onClick={() => setUserPage((page) => page - 1)} className="rounded border border-slate-300 px-2.5 py-2 disabled:opacity-40">Users previous</button>
                  <span className="px-1 py-2">Users {options.pagination.users.page} / {options.pagination.users.pages}</span>
                  <button type="button" disabled={userPage >= options.pagination.users.pages} onClick={() => setUserPage((page) => page + 1)} className="rounded border border-slate-300 px-2.5 py-2 disabled:opacity-40">Users next</button>
                </div>
                <button type="button" disabled={drafts.length >= 20} onClick={() => setDrafts((current) => [...current, newDraft()])} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-40"><Plus size={16} />Add another payment</button>
                <button type="button" disabled={saving} onClick={() => void submit()} className="rounded-lg bg-[#172033] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Generating..." : "Generate payments"}</button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default PaymentGenerationPage;