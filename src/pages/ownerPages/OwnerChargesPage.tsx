import { useCallback, useEffect, useState } from "react";
import { LoaderCircle, RefreshCw } from "lucide-react";
import { getOwnerChargeInvoices, type OwnerChargeInvoice } from "@/api/paymentApi";
import { getApiErrorMessage } from "@/api/axiosClient";

const money = (amount: number) => `₹${Number(amount || 0).toLocaleString("en-IN")}`;

const OwnerChargesPage = () => {
  const [invoices, setInvoices] = useState<OwnerChargeInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setInvoices(await getOwnerChargeInvoices());
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to load owner charge invoices."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return <section className="rounded-xl border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-base font-bold">Monthly platform charges</h2><p className="mt-1 max-w-2xl text-xs text-slate-500">Each invoice covers the previous month. Offline platform bookings are charged once per renter and room using that room's image plan. Online rent commissions are deducted automatically from the payment settlement.</p></div>
      <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">{loading ? <LoaderCircle size={14} className="animate-spin" /> : <RefreshCw size={14} />}Refresh</button>
    </div>
    {error && <p role="alert" className="mt-4 text-sm text-rose-600">{error}</p>}
    {loading && !invoices.length ? <p role="status" className="py-10 text-center text-sm text-slate-500">Loading invoices...</p> : <div className="mt-4 space-y-4">
      {invoices.map((invoice) => <article key={invoice.id} className="rounded-xl border border-slate-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div><p className="font-semibold">{invoice.invoice_number}</p><p className="mt-1 text-xs text-slate-500">{new Date(`${invoice.billing_month}T00:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</p></div>
          <div className="text-right"><p className="text-lg font-bold">{money(invoice.total_amount)}</p><span className={`text-xs font-semibold capitalize ${invoice.status === "paid" ? "text-emerald-700" : invoice.status === "waived" ? "text-slate-500" : "text-amber-700"}`}>{invoice.status}</span></div>
        </div>
        <div className="divide-y divide-slate-100">{invoice.line_items.map((line) => <div key={line.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
          <div><p className="font-medium">{line.property_name} · Room {line.room_number}</p><p className="mt-1 text-xs text-slate-500">{line.renter_name} · {line.image_plan} image plan</p></div><p className="font-semibold">{money(line.amount)}</p>
        </div>)}</div>
        {invoice.payment_reference && <p className="mt-2 text-xs text-slate-500">Payment reference: {invoice.payment_reference}</p>}
        {invoice.admin_note && <p className="mt-2 text-xs text-slate-500">Admin note: {invoice.admin_note}</p>}
      </article>)}
      {!invoices.length && !loading && <p className="py-10 text-center text-sm text-slate-500">There are no monthly owner charge invoices yet.</p>}
    </div>}
  </section>;
};

export default OwnerChargesPage;
