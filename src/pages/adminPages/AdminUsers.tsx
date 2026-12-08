import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import {
  getAdminUsers,
  updateAdminUser,
  type AdminUserUpdate,
  type AdminUserRecord,
} from "@/api/authApi";

const AdminUsers = () => {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<number, { role: "user" | "owner"; is_active: boolean }>>({});
  const [savingUserId, setSavingUserId] = useState<number | null>(null);

  const load = useCallback(async (value: string) => {
    try { setUsers(await getAdminUsers(value)); setError(null); }
    catch (loadError) { setError(loadError instanceof Error ? loadError.message : "Unable to load users."); }
  }, []);

  const saveUser = async (user: AdminUserRecord) => {
    const draft = drafts[user.id] ?? { role: user.role === "owner" ? "owner" : "user", is_active: user.is_active };
    const update: AdminUserUpdate = {};
    if (draft.role !== user.role) update.role = draft.role;
    if (draft.is_active !== user.is_active) update.is_active = draft.is_active;
    if (!Object.keys(update).length) return;

    setSavingUserId(user.id);
    setError(null);
    try {
      const updated = await updateAdminUser(user.id, update);
      setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
      setDrafts((current) => {
        const next = { ...current };
        delete next[user.id];
        return next;
      });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to update this account.");
    } finally {
      setSavingUserId(null);
    }
  };

  useEffect(() => { void load(""); }, [load]);

  return (
    <Panel title="Users and owners">
      <div className="flex gap-2">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") void load(query); }}
          placeholder="Search name, email, or phone"
          className="flex-1 rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
        />
        <button
          onClick={() => void load(query)}
          aria-label="Search users"
          className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#5347e8] text-white"
        >
          <Search size={16} />
        </button>
      </div>
      {error && <p className="mt-4 text-sm text-rose-600">{error}</p>}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs text-slate-500">
            <tr>
              <th className="px-3 py-3">User</th>
              <th className="px-3 py-3">Role</th>
              <th className="px-3 py-3">Account</th>
              <th className="px-3 py-3">Created</th>
              <th className="px-3 py-3">Owner KYC</th>
              <th className="px-3 py-3">User KYC</th>
              <th className="px-3 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => {
              const draft = drafts[user.id] ?? {
                role: user.role === "owner" ? "owner" as const : "user" as const,
                is_active: user.is_active,
              };
              const isEditable = user.role !== "admin";
              const hasChanges = draft.role !== user.role || draft.is_active !== user.is_active;
              return (
                <tr key={user.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-3 py-4">
                    <p className="font-semibold">{user.name}</p>
                    <p className="mt-1 text-xs text-slate-500">{user.email} · {user.phone}</p>
                  </td>
                  <td className="px-3 py-4">
                    {isEditable ? (
                      <select
                        value={draft.role}
                        onChange={(event) => setDrafts((current) => ({
                          ...current,
                          [user.id]: {
                            ...draft,
                            role: event.target.value === "owner" ? "owner" : "user",
                          },
                        }))}
                        className="rounded-lg border border-slate-200 px-2 py-1.5"
                        aria-label={`Role for ${user.name}`}
                      >
                        <option value="user">User</option>
                        <option value="owner" disabled={user.owner_kyc_status !== "verified"}>Owner</option>
                      </select>
                    ) : "Admin"}
                  </td>
                  <td className="px-3 py-4">
                    {isEditable ? (
                      <select
                        value={draft.is_active ? "active" : "disabled"}
                        onChange={(event) => setDrafts((current) => ({
                          ...current,
                          [user.id]: { ...draft, is_active: event.target.value === "active" },
                        }))}
                        className="rounded-lg border border-slate-200 px-2 py-1.5"
                        aria-label={`Account status for ${user.name}`}
                      >
                        <option value="active">Active</option>
                        <option value="disabled">Disabled</option>
                      </select>
                    ) : "Not managed here"}
                  </td>
                  <td className="px-3 py-4 text-slate-500">{new Date(user.created_at).toLocaleDateString("en-IN")}</td>
                  <td className="px-3 py-4 capitalize">{user.owner_kyc_status || "not submitted"}</td>
                  <td className="px-3 py-4 capitalize">{user.user_kyc_status || "not submitted"}</td>
                  <td className="px-3 py-4">
                    {isEditable && (
                      <button
                        type="button"
                        disabled={savingUserId !== null || !hasChanges}
                        onClick={() => void saveUser(user)}
                        className="rounded-lg bg-[#5347e8] px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        {savingUserId === user.id ? "Saving..." : "Save"}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
};

const Panel = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="rounded-xl border border-slate-200 bg-white p-5"><h2 className="text-base font-bold">{title}</h2><div className="mt-4">{children}</div></section>;

export default AdminUsers;