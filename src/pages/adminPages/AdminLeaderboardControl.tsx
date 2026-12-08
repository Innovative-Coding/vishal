import { useEffect, useState } from "react";
import { Calculator, Home, LoaderCircle, Users } from "lucide-react";
import { getApiErrorMessage } from "@/api/axiosClient";
import {
  getLeaderboardControl,
  recalculateAchievementPoints,
  updateUserLeaderboardControl,
} from "@/api/achievementsApi";

const AdminLeaderboardControl = () => {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [calculating, setCalculating] = useState<"user" | "owner" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getLeaderboardControl()
      .then((control) => {
        if (active) setEnabled(control.user_leaderboard_enabled);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            getApiErrorMessage(requestError, "Unable to load leaderboard controls."),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggle = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const control = await updateUserLeaderboardControl(!enabled);
      setEnabled(control.user_leaderboard_enabled);
      setNotice(
        control.user_leaderboard_enabled
          ? "The user leaderboard is now unlocked."
          : "The user leaderboard is now locked.",
      );
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, "Unable to update leaderboard access."),
      );
    } finally {
      setSaving(false);
    }
  };

  const calculatePoints = async (role: "user" | "owner") => {
    setCalculating(role);
    setError(null);
    setNotice(null);
    try {
      const result = await recalculateAchievementPoints(role);
      const audience = role === "user" ? "user" : "owner";
      setNotice(
        result.points_created
          ? `Added ${result.points_created.toLocaleString()} missing point ${result.points_created === 1 ? "entry" : "entries"} for ${audience}s. The ${audience} leaderboard will show the updated totals.`
          : `All ${audience} achievement points are already up to date.`,
      );
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, `Unable to calculate ${role} achievement points.`),
      );
    } finally {
      setCalculating(null);
    }
  };

  return (
    <section className="max-w-4xl space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold">User leaderboard access</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Lock or unlock the renter leaderboard. This setting does not affect the
          owner leaderboard or achievements and points.
        </p>
        {loading ? (
          <p role="status" className="mt-5 text-sm text-slate-500">
            Loading leaderboard controls…
          </p>
        ) : (
          <div className="mt-5 flex flex-col gap-4 rounded-lg border border-slate-100 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">
                User leaderboard is {enabled ? "unlocked" : "locked"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {enabled
                  ? "Users can open the leaderboard."
                  : "Users cannot open or retrieve leaderboard rankings."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void toggle()}
              disabled={saving || calculating !== null || Boolean(error)}
              className={`rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                enabled
                  ? "bg-rose-600 hover:bg-rose-700"
                  : "bg-[#f28a3b] hover:bg-[#e77c2b]"
              }`}
            >
              {saving
                ? "Saving…"
                : enabled
                  ? "Lock user leaderboard"
                  : "Unlock user leaderboard"}
            </button>
          </div>
        )}
        <p className="mt-4 text-xs text-slate-500">
          Owner leaderboard: always enabled. Access changes are recorded in admin audit history.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-[#e77c2b]">
            <Calculator size={19} />
          </span>
          <div>
            <h2 className="text-base font-bold">Recalculate leaderboard points</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
              Backfill eligible booking, room-publishing, verification, and cancellation points.
              Existing entries are preserved, so running this again is safe.
            </p>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void calculatePoints("user")}
            disabled={calculating !== null || saving}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#f28a3b] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#e77c2b] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {calculating === "user" ? <LoaderCircle size={16} className="animate-spin" /> : <Users size={16} />}
            {calculating === "user" ? "Calculating user points…" : "Calculate user points"}
          </button>
          <button
            type="button"
            onClick={() => void calculatePoints("owner")}
            disabled={calculating !== null || saving}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1d2d3f] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#293f56] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {calculating === "owner" ? <LoaderCircle size={16} className="animate-spin" /> : <Home size={16} />}
            {calculating === "owner" ? "Calculating owner points…" : "Calculate owner points"}
          </button>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Only missing point entries are added. Cashback rewards are not created by this action.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {notice}
        </p>
      )}
    </section>
  );
};

export default AdminLeaderboardControl;
