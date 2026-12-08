import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, LoaderCircle, RefreshCw, ShieldCheck } from "lucide-react";
import {
  getAdminOwnerChargeInvoices,
  getAdminPendingPaymentOrders,
  updateAdminOwnerChargeInvoice,
  verifyPaymentOrder,
  type OwnerChargeInvoice,
  type PendingPaymentOrder,
} from "@/api/paymentApi";
import { getApiErrorMessage } from "@/api/axiosClient";

const money = (amount: number) => `₹${Number(amount || 0).toLocaleString("en-IN")}`;

const AdminPaymentReviewPage = () => {
  const [orders, setOrders] = useState<PendingPaymentOrder[]>([]);
  const [invoices, setInvoices] = useState<OwnerChargeInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState<string | null>(null);
  const [updatingInvoice, setUpdatingInvoice] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pendingOrders, ownerInvoices] = await Promise.all([
        getAdminPendingPaymentOrders(),
        getAdminOwnerChargeInvoices("pending"),
      ]);
      setOrders(pendingOrders);
      setInvoices(ownerInvoices);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to load pending payments."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const verify = async (orderId: string) => {
    setVerifying(orderId);
    setError(null);
    setMessage(null);
    try {
      const result = await verifyPaymentOrder(orderId);
      if (result.status !== "created") {
        setOrders((current) => current.filter((order) => order.order_id !== orderId));
      }
      setMessage(
        result.status === "paid"
          ? `Cashfree confirms order ${orderId} is paid.`
          : `Cashfree reports order ${orderId} as ${result.status}.`,
      );
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Cashfree verification failed."));
    } finally {
      setVerifying(null);
    }
  };

  const updateInvoice = async (invoice: OwnerChargeInvoice, nextStatus: "paid" | "waived") => {
    const value = window.prompt(
      nextStatus === "paid"
        ? `Enter the verified payment reference for ${invoice.invoice_number}:`
        : `Enter a reason for waiving ${invoice.invoice_number}:`,
    )?.trim();
    if (!value) return;

    setUpdatingInvoice(invoice.id);
    setError(null);
    setMessage(null);
    try {
      const updated = await updateAdminOwnerChargeInvoice(
        invoice.id,
        nextStatus === "paid"
          ? { status: "paid", payment_reference: value }
          : { status: "waived", admin_note: value },
      );
      setInvoices((current) => current.map((item) => item.id === updated.id ? updated : item));
      setMessage(`${updated.invoice_number} marked ${nextStatus}.`);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to update the owner invoice."));
    } finally {
      setUpdatingInvoice(null);
    }
  };

  const pendingInvoices = invoices.filter((invoice) => invoice.status === "pending");

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="max-w-3xl text-sm text-slate-600">Verify online payments directly with Cashfree. Owner invoices are paid only after an offline transfer has been checked and its reference recorded.</p>
      <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">
        {loading ? <LoaderCircle size={15} className="animate-spin" /> : <RefreshCw size={15} />} Refresh
      </button>
    </div>
    {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
    {message && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p>}
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4"><h2 className="font-bold">Pending online payments</h2><p className="mt-1 text-xs text-slate-500">Verification fetches the order from Cashfree; local status changes only from the provider response.</p></div>
      {loading && !orders.length ? <p role="status" className="py-6 text-sm text-slate-500">Loading pending online payments...</p> : <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs text-slate-500"><tr><th className="px-3 py-3">Renter / order</th><th className="px-3 py-3">Property / room</th><th className="px-3 py-3">Type</th><th className="px-3 py-3">Amount</th><th className="px-3 py-3">Created</th><th className="px-3 py-3">Action</th></tr></thead>
          <tbody>{orders.map((order) => <tr key={order.id} className="border-b border-slate-100">
            <td className="px-3 py-4"><p className="font-semibold">{order.user_name}</p><p className="mt-1 text-xs text-slate-500">{order.user_email} · {order.order_id}</p></td>
            <td className="px-3 py-4">{order.property_name || (order.payment_type === "police_verification" ? "Standalone application" : "—")}<p className="text-xs text-slate-500">{order.room_number ? `Room ${order.room_number}` : order.booking_id ? "Room —" : "Not linked to a booking"}</p></td>
            <td className="px-3 py-4">{order.payment_type === "police_verification" ? "Police verification" : order.payment_type}</td>
            <td className="px-3 py-4 font-semibold">{money(order.amount)}</td>
            <td className="px-3 py-4 text-xs text-slate-600">{new Date(order.created_at).toLocaleString()}</td>
            <td className="px-3 py-4"><button type="button" onClick={() => void verify(order.order_id)} disabled={verifying === order.order_id} className="inline-flex items-center gap-1.5 rounded-lg bg-[#172033] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
              {verifying === order.order_id ? <LoaderCircle size={14} className="animate-spin" /> : <ShieldCheck size={14} />}Verify with Cashfree
            </button></td>
          </tr>)}</tbody>
        </table>
        {!orders.length && !loading && <p className="py-8 text-center text-sm text-slate-500">No pending Cashfree orders.</p>}
      </div>}
    </section>
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4"><h2 className="font-bold">Pending owner charge invoices</h2><p className="mt-1 text-xs text-slate-500">Record a bank/UPI reference only after checking the transfer. Waivers require a reason.</p></div>
      <div className="space-y-3">
        {pendingInvoices.map((invoice) => <article key={invoice.id} className="rounded-lg border border-slate-200 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="font-semibold">{invoice.owner_name} <span className="font-normal text-slate-500">· {invoice.owner_email}</span></p><p className="mt-1 text-xs text-slate-500">{invoice.invoice_number} · {new Date(`${invoice.billing_month}T00:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</p><p className="mt-2 text-sm font-bold">{money(invoice.total_amount)}</p></div>
            <div className="flex gap-2"><button type="button" disabled={updatingInvoice === invoice.id} onClick={() => void updateInvoice(invoice, "paid")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"><CheckCircle2 size={14} />Mark paid</button><button type="button" disabled={updatingInvoice === invoice.id} onClick={() => void updateInvoice(invoice, "waived")} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">Waive</button></div>
          </div>
          <div className="mt-3 space-y-1 border-t border-slate-100 pt-3">{invoice.line_items.map((line) => <p key={line.id} className="text-xs text-slate-600">{line.property_name} · Room {line.room_number} · {line.renter_name} · {line.image_plan}: {money(line.amount)}</p>)}</div>
        </article>)}
        {!pendingInvoices.length && !loading && <p className="py-6 text-center text-sm text-slate-500">No pending owner charge invoices.</p>}
      </div>
    </section>
  </div>;
};

export default AdminPaymentReviewPage;
