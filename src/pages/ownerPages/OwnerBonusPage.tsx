import { useCallback, useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { getOwnerMonthlyBonus, type OwnerMonthlyBonus } from "@/api/paymentApi";
import { getApiErrorMessage } from "@/api/axiosClient";

const monthNow = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
};
const money = (value: number) => `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

const OwnerBonusPage = () => {
  const [month, setMonth] = useState(monthNow);
  const [report, setReport] = useState<OwnerMonthlyBonus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setReport(await getOwnerMonthlyBonus(month));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to load your monthly bonus summary."));
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => { void load(); }, [load]);

  return <section className="rounded-xl border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="text-base font-bold">Monthly bonus summary</h2><p className="mt-1 text-xs text-slate-500">Online rent collections and any bonus amount recorded by the admin. Rooista does not pay bonuses through this panel.</p></div>
      <label className="text-xs font-semibold text-slate-600">Month<input type="month" value={month} onChange={(event) => setMonth(event.target.value)} className="ml-2 rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
    </div>
    {error && <p role="alert" className="mt-4 text-sm text-rose-600">{error}</p>}
    {loading ? <p role="status" className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500"><LoaderCircle size={16} className="animate-spin" />Loading monthly collections...</p> : report && <>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg bg-slate-50 p-4"><p className="text-xs text-slate-500">Online rent collected</p><p className="mt-1 text-lg font-bold">{money(report.online_rent_collected)}</p></div>
        <div className="rounded-lg bg-slate-50 p-4"><p className="text-xs text-slate-500">Platform commission collected</p><p className="mt-1 text-lg font-bold">{money(report.platform_commission_collected)}</p></div>
        <div className="rounded-lg bg-indigo-50 p-4"><p className="text-xs text-indigo-700">Bonus amount recorded</p><p className="mt-1 text-lg font-bold text-indigo-900">{money(report.bonus_amount)}</p></div>
      </div>
      {report.admin_note && <p className="mt-4 text-sm text-slate-600">Admin note: {report.admin_note}</p>}
      <div className="mt-5 divide-y divide-slate-100 rounded-lg border border-slate-200">
        <p className="px-4 py-3 text-sm font-semibold">Room-wise online collections</p>
        {report.room_breakdown.map((room) => <div key={room.room_id} className="flex flex-wrap justify-between gap-2 px-4 py-3 text-sm"><span>{room.property_name} · Room {room.room_number}</span><span className="font-semibold">{money(room.online_rent_collected)}</span></div>)}
        {!report.room_breakdown.length && <p className="px-4 py-5 text-sm text-slate-500">No confirmed online rent collection in this month.</p>}
      </div>
    </>}
  </section>;
};

export default OwnerBonusPage;
