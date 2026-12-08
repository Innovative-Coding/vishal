import { useEffect, useState } from "react";
import { LoaderCircle, Search } from "lucide-react";
import { Navigate } from "react-router-dom";
import { getPaymentGenerationControl, updatePaymentRequest, type PaymentRequestItem } from "@/api/propertyApi";
import { useAuth } from "@/hooks/useAuth";

const PaymentGenerationControlPage = () => {
  const auth = useAuth();
  const [items, setItems] = useState<PaymentRequestItem[]>([]);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    if (auth?.user?.role !== "admin") return;
    let active = true;
    const load = async () => {
      try {
        const response = await getPaymentGenerationControl({
          page,
          q: submittedQuery,
          status,
        });
        if (!active) return;
        setItems(response.results);
        setPages(response.pagination.pages);
        setError(null);
      } catch (reason) {
        if (active) {
          setError(reason instanceof Error ? reason.message : "Unable to load payment controls.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [auth?.user?.id, auth?.user?.role, page, status, submittedQuery, refreshVersion]);

  const search = () => {
    const nextQuery = query.trim();
    const parametersChanged = nextQuery !== submittedQuery || page !== 1;
    setLoading(true);
    setError(null);
    setPage(1);
    setSubmittedQuery(nextQuery);
    if (!parametersChanged) {
      setRefreshVersion((current) => current + 1);
    }
  };

  const changeStatusFilter = (value: string) => {
    setLoading(true);
    setError(null);
    setStatus(value);
    setPage(1);
  };

  const changePage = (nextPage: number) => {
    setLoading(true);
    setError(null);
    setPage(nextPage);
  };
  if (!auth || auth.isLoading) return null;
  if (!auth.user) return <Navigate to="/login" replace />;
  if (auth.user.role !== "admin") return <Navigate to="/dashboard" replace />;

  const changeStatus = async (item: PaymentRequestItem, nextStatus: "approved" | "rejected" | "cancelled") => {
    try {
      const updated = await updatePaymentRequest(item.id, nextStatus);
      setItems((current) => current.map((entry) => entry.id === updated.id ? updated : entry));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update payment status.");
    }
  };

  return <div className="min-h-[calc(100vh-4rem)] bg-[#f8fafc] px-5 py-8 text-[#172033] sm:px-8"><div className="mx-auto max-w-[1250px]"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#f45b1c]">Admin</p><h1 className="mt-2 text-2xl font-bold sm:text-3xl">Payment generation control</h1><p className="mt-2 text-sm text-slate-500">Search, review, and control every generated payment.</p>{error && <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}<div className="mt-6 flex flex-wrap gap-3"><div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3"><Search size={16} className="text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") search(); }} placeholder="Search user, room, property, type" className="w-full py-2.5 text-sm outline-none" /></div><select value={status} onChange={(event) => changeStatusFilter(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="">All statuses</option><option value="requested">Requested</option><option value="approved">Approved</option><option value="paid">Paid</option><option value="rejected">Rejected</option><option value="cancelled">Cancelled</option></select><button onClick={search} className="rounded-lg bg-[#172033] px-4 py-2.5 text-sm font-semibold text-white">Search</button></div><section className="mt-5 overflow-x-auto rounded-xl border border-slate-200 bg-white">{loading ? <div className="flex items-center justify-center gap-2 px-5 py-16 text-sm text-slate-500"><LoaderCircle className="animate-spin" size={17} />Loading payments...</div> : <table className="w-full min-w-[950px] text-left text-sm"><thead className="border-b border-slate-200 text-xs text-slate-500"><tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Room</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr></thead><tbody>{items.map((item) => <tr key={item.id} className="border-b border-slate-100 last:border-0"><td className="px-4 py-4"><p className="font-semibold">{item.user_name}</p><p className="mt-1 text-xs text-slate-500">Request #{item.id}</p></td><td className="px-4 py-4"><p>{item.property_name}</p><p className="mt-1 text-xs text-slate-500">{item.room_type}</p></td><td className="px-4 py-4 capitalize">{item.payment_type}</td><td className="px-4 py-4 font-semibold">₹{Number(item.amount).toLocaleString("en-IN")}</td><td className="px-4 py-4"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold capitalize">{item.status}</span></td><td className="px-4 py-4"><div className="flex gap-2">{item.status === "requested" && <button onClick={() => void changeStatus(item, "approved")} className="rounded border border-emerald-200 px-2 py-1 text-xs text-emerald-700">Approve</button>}{["requested", "approved"].includes(item.status) && <button onClick={() => void changeStatus(item, "rejected")} className="rounded border border-rose-200 px-2 py-1 text-xs text-rose-700">Reject</button>}{["requested", "approved"].includes(item.status) && <button onClick={() => void changeStatus(item, "cancelled")} className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-600">Cancel</button>}</div></td></tr>)}</tbody></table>}{!loading && !items.length && <p className="px-5 py-12 text-center text-sm text-slate-500">No generated payments found.</p>}</section><div className="mt-4 flex items-center justify-between text-sm text-slate-500"><button disabled={page <= 1} onClick={() => changePage(page - 1)} className="rounded border border-slate-300 bg-white px-3 py-2 disabled:opacity-40">Previous</button><span>Page {page} of {pages}</span><button disabled={page >= pages} onClick={() => changePage(page + 1)} className="rounded border border-slate-300 bg-white px-3 py-2 disabled:opacity-40">Next</button></div></div></div>;
};

export default PaymentGenerationControlPage;