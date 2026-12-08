import { useEffect, useState } from "react";
import axios from "axios";
import {
  getAdminOwnerPayStatus,
  updateAdminOwnerPayStatus,
  type OwnerPayStatusItem,
  type OwnerPayStatusUpdate,
} from "@/api/propertyApi";

const money = (value: number) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

const errorMessage = (error: unknown) => {
  if (axios.isAxiosError(error)) {
    const detail: unknown = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
  }
  return error instanceof Error ? error.message : "Unable to complete the request.";
};

const AdminOwnerPayStatus = () => {
  const [items, setItems] = useState<OwnerPayStatusItem[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});
  const [refundReferences, setRefundReferences] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      setItems(await getAdminOwnerPayStatus());
      setError(null);
    } catch (loadError) {
      setError(errorMessage(loadError));
    }
  };

  useEffect(() => {
    let active = true;
    getAdminOwnerPayStatus()
      .then((result) => {
        if (!active) return;
        setItems(result);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorMessage(loadError));
      });
    return () => { active = false; };
  }, []);

  const update = async (item: OwnerPayStatusItem, change: OwnerPayStatusUpdate) => {
    try {
      const updated = await updateAdminOwnerPayStatus(item.id, change);
      setItems((current) => current.map((currentItem) => (
        currentItem.id === updated.id ? updated : currentItem
      )));
      setError(null);
    } catch (updateError) {
      setError(errorMessage(updateError));
    }
  };

  const updateStatus = (item: OwnerPayStatusItem, value: string) => {
    if (value === "ready" || value === "paid" || value === "failed") {
      void update(item, { status: value });
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold">Owner Pay Status</h2>
          <p className="mt-1 text-xs text-slate-500">
            Only mark a settlement paid after Cashfree confirms the owner transfer.
          </p>
        </div>
        <button
          onClick={() => void load()}
          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600"
        >
          Refresh
        </button>
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-rose-600">{error}</p>}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs text-slate-500">
            <tr>
              <th className="px-3 py-3">Owner payment</th>
              <th className="px-3 py-3">Rent</th>
              <th className="px-3 py-3">Commission</th>
              <th className="px-3 py-3">Owner receives</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b border-slate-100">
                <td className="px-3 py-4">
                  <p className="font-semibold">{item.property_name}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {item.renter_name} · Order {item.order_id}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Booking: {item.booking_status} · Order: {item.payment_order_status}
                  </p>
                </td>
                <td className="px-3 py-4">{money(item.gross_amount)}</td>
                <td className="px-3 py-4">{money(item.commission_amount)}</td>
                <td className="px-3 py-4 font-semibold">{money(item.owner_amount)}</td>
                <td className="px-3 py-4">
                  <span className={`rounded-full px-2 py-1 text-[10px] font-semibold capitalize ${
                    item.status === "paid" || item.status === "refunded"
                      ? "bg-emerald-50 text-emerald-700"
                      : item.status === "failed"
                        ? "bg-rose-50 text-rose-700"
                        : "bg-amber-50 text-amber-700"
                  }`}>
                    {item.status}
                  </span>
                  {item.requires_admin_review && (
                    <p className="mt-2 max-w-48 text-xs font-semibold text-amber-700">
                      Review required before payout
                    </p>
                  )}
                </td>
                <td className="px-3 py-4">
                  {item.requires_admin_review ? (
                    <div className="flex min-w-64 flex-col gap-2">
                      {item.booking_status === "cancelled" ? (
                        <p className="text-xs text-slate-600">
                          This cancelled booking cannot be released for payout.
                        </p>
                      ) : (
                        <>
                          <label className="text-xs text-slate-600" htmlFor={`retain-note-${item.id}`}>
                            Retain-booking review note
                          </label>
                          <input
                            id={`retain-note-${item.id}`}
                            value={reviewNotes[item.id] ?? ""}
                            maxLength={500}
                            onChange={(event) => setReviewNotes((current) => ({
                              ...current,
                              [item.id]: event.target.value,
                            }))}
                            placeholder="Why the booking remains active"
                            className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                          />
                          <button
                            onClick={() => void update(item, {
                              status: "ready",
                              review_action: "retain_booking",
                              review_note: reviewNotes[item.id] ?? "",
                            })}
                            className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold"
                          >
                            Confirm booking retained
                          </button>
                        </>
                      )}
                      <label className="text-xs text-slate-600" htmlFor={`refund-reference-${item.id}`}>
                        Cashfree refund reference
                      </label>
                      <input
                        id={`refund-reference-${item.id}`}
                        value={refundReferences[item.id] ?? ""}
                        maxLength={120}
                        onChange={(event) => setRefundReferences((current) => ({
                          ...current,
                          [item.id]: event.target.value,
                        }))}
                        placeholder="Enter reference after refund completes"
                        className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                      />
                      <button
                        onClick={() => void update(item, {
                          status: "refunded",
                          review_action: "refund_confirmed",
                          refund_reference: refundReferences[item.id] ?? "",
                        })}
                        className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold"
                      >
                        Record completed refund
                      </button>
                    </div>
                  ) : (
                    <select
                      value={item.status === "pending" ? "" : item.status}
                      onChange={(event) => updateStatus(item, event.target.value)}
                      className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                    >
                      <option value="">Choose status</option>
                      <option value="ready">Ready</option>
                      <option value="paid">Paid</option>
                      <option value="failed">Failed</option>
                    </select>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!items.length && !error && (
        <p className="py-10 text-center text-sm text-slate-500">No Cashfree settlements found.</p>
      )}
    </section>
  );
};

export default AdminOwnerPayStatus;
