import { useCallback, useEffect, useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import {
  downloadAdminPoliceVerificationForms,
  getAdminPoliceVerifications,
  updateAdminPoliceVerification,
  type AdminPoliceVerification,
  type PoliceVerificationFormData,
} from "@/api/achievementsApi";
import { getApiErrorMessage } from "@/api/axiosClient";

const AdminPoliceVerifications = () => {
  const [query, setQuery] = useState("");
  const [records, setRecords] = useState<AdminPoliceVerification[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [tenantJson, setTenantJson] = useState("{}");
  const [ownerJson, setOwnerJson] = useState("{}");
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (search: string, preferredId?: number) => {
    setLoading(true);
    setError(null);
    try {
      const result = await getAdminPoliceVerifications(search);
      setRecords(result.results);
      setHasMore(result.has_more);
      const selected = result.results.find((record) => record.id === preferredId) ?? result.results[0];
      setSelectedId(selected?.id ?? null);
      setTenantJson(JSON.stringify(selected?.tenant_data ?? {}, null, 2));
      setOwnerJson(JSON.stringify(selected?.owner_data ?? {}, null, 2));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to load police verification records."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load("");
  }, [load]);

  const selectRecord = (record: AdminPoliceVerification) => {
    setSelectedId(record.id);
    setTenantJson(JSON.stringify(record.tenant_data, null, 2));
    setOwnerJson(JSON.stringify(record.owner_data, null, 2));
    setNotice(null);
  };

  const parseFormData = (value: string, label: string): PoliceVerificationFormData => {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error(`${label} must be a JSON object.`);
    }
    return parsed as PoliceVerificationFormData;
  };

  const save = async () => {
    if (selectedId === null) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const tenantData = parseFormData(tenantJson, "Renter form");
      const ownerData = parseFormData(ownerJson, "Owner form");
      await updateAdminPoliceVerification(
        selectedId,
        tenantData,
        ownerData,
      );
      setRecords((current) => current.map((record) => record.id === selectedId
        ? { ...record, tenant_data: tenantData, owner_data: ownerData }
        : record));
      setNotice("Police verification form updated and the change was recorded in the admin audit log.");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to update the form."));
    } finally {
      setSaving(false);
    }
  };

  const downloadExcel = async () => {
    setDownloading(true);
    setError(null);
    setNotice(null);
    try {
      const file = await downloadAdminPoliceVerificationForms();
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = "police-verification-forms.xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("Police verification forms downloaded. The workbook excludes payment details and private document contents.");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to download police verification forms."));
    } finally {
      setDownloading(false);
    }
  };

  const selected = records.find((record) => record.id === selectedId);

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">Police verification records</h2>
            <p className="mt-1 text-sm text-slate-500">Search by applicant, owner phone, email, booking ID, property name, or property ID.</p>
          </div>
          <button
            type="button"
            onClick={() => void downloadExcel()}
            disabled={downloading}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {downloading ? <LoaderCircle size={15} className="animate-spin" /> : <Download size={15} />}
            Download Excel
          </button>
        </div>
        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            void load(query);
          }}
        >
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search verification records"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="submit" disabled={loading} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {loading ? "Searching…" : "Search"}
          </button>
        </form>
      </section>

      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

      <div className="grid gap-5 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.5fr)]">
        <section className="max-h-[70vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-3">
          <h3 className="px-2 py-2 text-sm font-bold">Matching applications</h3>
          {records.length ? records.map((record) => (
            <button
              key={record.id}
              type="button"
              onClick={() => selectRecord(record)}
              className={`mb-2 w-full rounded-lg border p-3 text-left ${record.id === selectedId ? "border-indigo-500 bg-indigo-50" : "border-slate-200 hover:bg-slate-50"}`}
            >
              <span className="block text-sm font-semibold">{record.user_name} · #{record.id}</span>
              <span className="mt-1 block text-xs text-slate-500">{record.user_email}</span>
              <span className="mt-1 block text-xs text-slate-500">{record.booking_id ? `Booking #${record.booking_id} · ${record.property_name} · ${record.room_name}` : "Standalone application · not linked to a property"}</span>
              <span className="mt-2 inline-flex rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold capitalize text-slate-700">{record.status} · ₹{record.amount}</span>
            </button>
          )) : (
            <p className="px-2 py-8 text-center text-sm text-slate-500">{loading ? "Loading records…" : "No matching records."}</p>
          )}
          {hasMore && <p className="px-2 py-2 text-xs text-amber-700">Showing the latest 100 matches. Narrow your search to see older records.</p>}
        </section>

        {selected ? (
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <h3 className="text-base font-bold">Edit application #{selected.id}</h3>
              <p className="mt-1 text-xs text-slate-500">
                {selected.user_name} · {selected.booking_id
                  ? `${selected.property_name} · Booking #${selected.booking_id}`
                  : "Standalone application"} · Owner {selected.owner_name || "not provided"}
              </p>
              <p className="mt-1 text-xs text-slate-500">Edit the JSON objects below. Server-side field validation still applies.</p>
            </div>
            <label className="block text-xs font-semibold text-slate-600">
              Renter form data
              <textarea
                value={tenantJson}
                onChange={(event) => setTenantJson(event.target.value)}
                rows={16}
                spellCheck={false}
                autoComplete="off"
                className="mt-1 w-full rounded-lg border border-slate-300 p-3 font-mono text-xs text-slate-900"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              Shared owner form data
              <textarea
                value={ownerJson}
                onChange={(event) => setOwnerJson(event.target.value)}
                rows={16}
                spellCheck={false}
                autoComplete="off"
                className="mt-1 w-full rounded-lg border border-slate-300 p-3 font-mono text-xs text-slate-900"
              />
            </label>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => void save()}
                className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save admin changes"}
              </button>
            </div>
          </section>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Select an application to inspect or edit its form.
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminPoliceVerifications;
