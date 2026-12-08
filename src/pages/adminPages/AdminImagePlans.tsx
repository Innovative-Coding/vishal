import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { getAdminImagePlans, updateAdminImagePlan, type AdminImagePlan } from "@/api/authApi";

const AdminImagePlans = () => {
  const [plans, setPlans] = useState<AdminImagePlan[]>([]);
  const [saving, setSaving] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void getAdminImagePlans().then(setPlans).catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Unable to load image subscriptions."));
  }, []);

  const updateField = (id: number, field: keyof AdminImagePlan, value: string | boolean) => {
    setPlans((current) => current.map((plan) => plan.id === id ? { ...plan, [field]: value } : plan));
  };

  const save = async (plan: AdminImagePlan) => {
    setSaving(plan.id);
    setMessage(null);
    try {
      const updated = await updateAdminImagePlan(plan.id, {
        name: plan.name,
        max_images: Number(plan.max_images),
        daily_commission: plan.daily_commission,
        monthly_fixed: plan.monthly_fixed,
        is_active: plan.is_active,
      });
      setPlans(updated);
      setMessage(`${plan.name} subscription updated.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save subscription.");
    } finally {
      setSaving(null);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-4">
        <div><h2 className="text-base font-bold">Image subscriptions</h2><p className="mt-1 text-xs text-slate-500">These fixed charges are deducted from owner payouts for each booked room.</p></div>
        {message && <p className="text-xs text-slate-500">{message}</p>}
      </div>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs text-slate-500"><tr><th className="px-3 py-3">Plan</th><th className="px-3 py-3">Images</th><th className="px-3 py-3">Daily display</th><th className="px-3 py-3">Fixed commission</th><th className="px-3 py-3">Active</th><th className="px-3 py-3">Save</th></tr></thead>
          <tbody>{plans.map((plan) => <tr key={plan.id} className="border-b border-slate-100 last:border-0">
            <td className="px-3 py-4"><input value={plan.name} onChange={(event) => updateField(plan.id, "name", event.target.value)} className="w-32 rounded border border-slate-200 px-2 py-1.5" /><p className="mt-1 text-[10px] uppercase text-slate-400">{plan.code}</p></td>
            <td className="px-3 py-4"><input type="number" min="1" value={plan.max_images} onChange={(event) => updateField(plan.id, "max_images", event.target.value)} className="w-20 rounded border border-slate-200 px-2 py-1.5" /></td>
            <td className="px-3 py-4"><input value={plan.daily_commission} onChange={(event) => updateField(plan.id, "daily_commission", event.target.value)} className="w-24 rounded border border-slate-200 px-2 py-1.5" /></td>
            <td className="px-3 py-4"><input value={plan.monthly_fixed} onChange={(event) => updateField(plan.id, "monthly_fixed", event.target.value)} className="w-24 rounded border border-slate-200 px-2 py-1.5" /></td>
            <td className="px-3 py-4"><input type="checkbox" checked={plan.is_active} onChange={(event) => updateField(plan.id, "is_active", event.target.checked)} /></td>
            <td className="px-3 py-4"><button disabled={saving === plan.id} onClick={() => void save(plan)} aria-label={`Save ${plan.name} subscription`} className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 disabled:opacity-50"><Save size={16} /></button></td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>
  );
};

export default AdminImagePlans;