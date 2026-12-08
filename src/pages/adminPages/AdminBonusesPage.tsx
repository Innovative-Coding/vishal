import { useCallback, useEffect, useState } from "react";
import { Download, LoaderCircle, Search } from "lucide-react";
import {
  downloadAdminMonthlyBonusExcel,
  getAdminMonthlyBonuses,
  saveAdminMonthlyBonus,
  type OwnerMonthlyBonus,
} from "@/api/paymentApi";
import { getApiErrorMessage } from "@/api/axiosClient";

const currentMonth = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
};
const money = (value: number) => `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

const AdminBonusesPage = () => {
  const [appliedFilters, setAppliedFilters] = useState(() => ({
    month: currentMonth(),
    query: "",
    minimum: "",
    maximum: "",
  }));
  const [month, setMonth] = useState(appliedFilters.month);
  const [query, setQuery] = useState("");
  const [minimum, setMinimum] = useState("");
  const [maximum, setMaximum] = useState("");
  const [rows, setRows] = useState<OwnerMonthlyBonus[]>([]);
  const [amounts, setAmounts] = useState<Record<number, string>>({});
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAdminMonthlyBonuses({
        month: appliedFilters.month,
        q: appliedFilters.query,
        min_collected: appliedFilters.minimum,
        max_collected: appliedFilters.maximum,
      });
      setRows(data);
      setAmounts(Object.fromEntries(data.map((row) => [row.owner_id, String(row.bonus_amount)])));
      setNotes(Object.fromEntries(data.map((row) => [row.owner_id, row.admin_note])));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to load monthly owner collections."));
    } finally {
      setLoading(false);
    }
  }, [appliedFilters]);

  useEffect(() => { void load(); }, [load]);

  const save = async (row: OwnerMonthlyBonus) => {
    setSavingId(row.owner_id);
    setError(null);
    setMessage(null);
    try {
      const updated = await saveAdminMonthlyBonus(
        row.owner_id,
        appliedFilters.month,
        amounts[row.owner_id] ?? "0",
        notes[row.owner_id] ?? "",
      );
      setRows((current) => current.map((item) => item.owner_id === updated.owner_id ? updated : item));
      setMessage(`Bonus amount saved for ${updated.owner_name}. No payment was initiated.`);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to save this bonus amount."));
    } finally {
      setSavingId(null);
    }
  };

  const download = async () => {
    setDownloading(true);
    setError(null);
    try {
      const file = await downloadAdminMonthlyBonusExcel({
        month: appliedFilters.month,
        q: appliedFilters.query,
        min_collected: appliedFilters.minimum,
        max_collected: appliedFilters.maximum,
      });
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = `owner-bonus-${appliedFilters.month}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setMessage("Excel report downloaded. It contains owner payout details; store it securely.");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to download the Excel report."));
    } finally {
      setDownloading(false);
    }
  };

  const applyFilters = () => {
    const nextFilters = {
      month,
      query: query.trim(),
      minimum,
      maximum,
    };
    if (
      nextFilters.month === appliedFilters.month
      && nextFilters.query === appliedFilters.query
      && nextFilters.minimum === appliedFilters.minimum
      && nextFilters.maximum === appliedFilters.maximum
    ) {
      void load();
      return;
    }
    setAppliedFilters(nextFilters);
  };

  return <div className="space-y-5">
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-base font-bold">Monthly owner bonuses</h2><p className="mt-1 max-w-3xl text-xs text-slate-500">Collections are successful Cashfree rent orders for the selected month. Enter each bonus amount for the Excel payout list; this page does not transfer money and has no pay action.</p></div>
        <button type="button" onClick={() => void download()} disabled={downloading || loading} className="inline-flex items-center gap-2 rounded-lg bg-[#172033] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
          {downloading ? <LoaderCircle size={15} className="animate-spin" /> : <Download size={15} />}Download Excel only
        </button>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="text-xs font-semibold text-slate-600">Month<input type="month" value={month} onChange={(event) => setMonth(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
        <label className="text-xs font-semibold text-slate-600">Search owner / property<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, phone, email or property" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
        <label className="text-xs font-semibold text-slate-600">Minimum collected (₹)<input type="number" min="0" value={minimum} onChange={(event) => setMinimum(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
        <label className="text-xs font-semibold text-slate-600">Maximum collected (₹)<input type="number" min="0" value={maximum} onChange={(event) => setMaximum(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
      </div>
      <div className="mt-3 flex justify-end"><button type="button" onClick={applyFilters} disabled={loading || !month} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">{loading ? <LoaderCircle size={14} className="animate-spin" /> : <Search size={14} />}Apply filters</button></div>
    </section>
    {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
    {message && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p>}
    <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-5">
      <table className="w-full min-w-[1040px] text-left text-sm">
        <thead className="border-b border-slate-200 text-xs text-slate-500"><tr><th className="px-3 py-3">Owner contact</th><th className="px-3 py-3">Online rent collected</th><th className="px-3 py-3">Platform commission</th><th className="px-3 py-3">Room collections</th><th className="px-3 py-3">Bonus amount (manual)</th><th className="px-3 py-3">Action</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.owner_id} className="border-b border-slate-100 align-top">
          <td className="px-3 py-4"><p className="font-semibold">{row.owner_name}</p><p className="mt-1 text-xs text-slate-500">{row.owner_phone} · {row.owner_email}</p><p className="mt-1 text-xs text-slate-500">{row.payout_account_count} payout account(s) in Excel</p></td>
          <td className="px-3 py-4 font-semibold">{money(row.online_rent_collected)}</td>
          <td className="px-3 py-4">{money(row.platform_commission_collected)}</td>
          <td className="px-3 py-4"><div className="space-y-1">{row.room_breakdown.map((room) => <p key={room.room_id} className="text-xs text-slate-600">{room.property_name} · Room {room.room_number}: {money(room.online_rent_collected)} collected</p>)}</div></td>
          <td className="px-3 py-4"><input aria-label={`Bonus amount for ${row.owner_name}`} type="number" min="0" step="0.01" value={amounts[row.owner_id] ?? "0"} onChange={(event) => setAmounts((current) => ({ ...current, [row.owner_id]: event.target.value }))} className="w-36 rounded-lg border border-slate-300 px-2 py-1.5" /><input aria-label={`Bonus note for ${row.owner_name}`} value={notes[row.owner_id] ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [row.owner_id]: event.target.value }))} placeholder="Optional note" className="mt-2 block w-44 rounded-lg border border-slate-300 px-2 py-1.5 text-xs" /></td>
          <td className="px-3 py-4"><button type="button" onClick={() => void save(row)} disabled={savingId === row.owner_id} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">{savingId === row.owner_id ? "Saving..." : "Save amount"}</button></td>
        </tr>)}</tbody>
      </table>
      {!loading && rows.length === 0 && <p className="py-10 text-center text-sm text-slate-500">No online rent collections match this month and filters.</p>}
    </section>
  </div>;
};

export default AdminBonusesPage;
