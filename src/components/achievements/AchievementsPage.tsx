import { useCallback, useEffect, useState } from "react";
import {
  Award,
  CalendarCheck2,
  CheckCircle2,
  CircleX,
  LoaderCircle,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { getApiErrorMessage } from "@/api/axiosClient";
import {
  getAchievementSummary,
  revealBookingReward,
  type AchievementActivity,
  type AchievementSummary,
} from "@/api/achievementsApi";

type AchievementsPageProps = {
  role: "owner" | "user";
};

const pointsLabel = (points: number) => `${points > 0 ? "+" : ""}${points}`;

const AchievementMetric = ({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: typeof Award;
}) => (
  <div className="rounded-xl border border-white/10 bg-white/[0.045] p-4">
    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-300/10 text-amber-200">
      <Icon size={19} />
    </span>
    <p className="mt-4 text-xs text-slate-400">{label}</p>
    <p className="mt-1 text-2xl font-bold text-white">{value}</p>
    <p className="mt-1 text-[11px] text-slate-400">{hint}</p>
  </div>
);

const ActivityRow = ({ entry }: { entry: AchievementActivity }) => {
  const negative = entry.points < 0;
  const Icon =
    entry.event_type === "police_verification"
      ? ShieldCheck
      : entry.event_type === "booking_cancellation"
        ? CircleX
        : entry.event_type === "room_published"
          ? Star
          : CalendarCheck2;

  return (
    <div className="flex items-center gap-3 border-b border-white/10 py-3 last:border-0">
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          negative
            ? "bg-rose-500/15 text-rose-300"
            : entry.event_type === "police_verification"
              ? "bg-sky-500/15 text-sky-300"
              : "bg-emerald-500/15 text-emerald-300"
        }`}
      >
        <Icon size={17} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-100">
          {entry.description}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          {new Date(entry.created_at).toLocaleString()}
        </p>
      </div>
      <strong className={negative ? "text-rose-300" : "text-emerald-300"}>
        {pointsLabel(entry.points)}
      </strong>
    </div>
  );
};

const AchievementsPage = ({ role }: AchievementsPageProps) => {
  const [data, setData] = useState<AchievementSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"achievements" | "history">(
    "achievements",
  );
  const [historyPage, setHistoryPage] = useState(1);
  const [revealing, setRevealing] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    try {
      setData(await getAchievementSummary(historyPage));
      setError(null);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to load achievements."));
    } finally {
      setLoading(false);
    }
  }, [historyPage]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const successfulBookings = data?.event_totals.booking_success ?? 0;
  const publishedRooms = data?.event_totals.room_published ?? 0;
  const verifications = data?.event_totals.police_verification ?? 0;
  const cancellations = data?.event_totals.booking_cancellation ?? 0;
  const cashbackBalance = Number(data?.cashback_balance ?? 0);

  const revealCard = async (rewardId: number) => {
    setRevealing(rewardId);
    setError(null);
    try {
      const result = await revealBookingReward(rewardId);
      await refresh();
      window.alert(`You received ₹${Number(result.cashback_amount).toLocaleString("en-IN")} cashback.`);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to reveal this scratch card."));
    } finally {
      setRevealing(null);
    }
  };

  return (
    <section className="min-h-screen bg-[#041817] px-4 py-5 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(ellipse_at_75%_0%,rgba(32,135,142,.45),transparent_45%),linear-gradient(120deg,#0d302d,#061c1b_65%,#0a2522)] p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-8 -top-10 h-52 w-52 rounded-full bg-emerald-300/10 blur-3xl" />
          <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-amber-200/30 bg-amber-200/10 px-3 py-1 text-xs font-semibold text-amber-100">
                <Award size={14} /> {role === "owner" ? "Owner" : "User"}
              </span>
              <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                Achievements
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
                {role === "owner"
                  ? "Earn points for welcoming guests, publishing rooms, and supporting successful verifications."
                  : "Earn points for successful bookings and build trust through verified stays."}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
            <div className="flex min-w-44 items-center gap-3 rounded-xl border border-amber-200/25 bg-slate-950/35 p-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-300/15 text-amber-200">
                <Star size={24} fill="currentColor" />
              </span>
              <div>
                <p className="text-xs text-slate-300">Total points</p>
                <p className="text-2xl font-bold text-amber-100">
                  {(data?.total_points ?? 0).toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex min-w-44 items-center gap-3 rounded-xl border border-emerald-200/25 bg-slate-950/35 p-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-300/15 text-emerald-200">
                <Sparkles size={24} />
              </span>
              <div>
                <p className="text-xs text-slate-300">Cashback balance</p>
                <p className="text-2xl font-bold text-emerald-100">
                  ₹{cashbackBalance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-400/30 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
          >
            {error}
            <button
              type="button"
              onClick={() => void refresh()}
              className="ml-3 font-semibold underline underline-offset-2"
            >
              Try again
            </button>
          </div>
        )}

        <div className="mt-4 rounded-2xl border border-white/10 bg-[#071f1e] p-4 sm:p-5">
          <div className="mb-4 flex w-fit rounded-full border border-white/15 bg-black/20 p-1">
            {(["achievements", "history"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setActiveTab(tab);
                  if (tab === "achievements") setHistoryPage(1);
                }}
                className={`rounded-full px-4 py-2 text-xs font-semibold capitalize ${
                  activeTab === tab
                    ? "bg-amber-200 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {tab === "history" ? "Points History" : "Achievements"}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="flex min-h-52 items-center justify-center text-sm text-slate-300">
              <LoaderCircle className="mr-2 animate-spin" size={18} />
              Loading achievements…
            </div>
          ) : activeTab === "history" ? (
            <div>
              <h2 className="mb-2 text-base font-bold">Points history</h2>
              {data?.recent_activity.length ? (
                data.recent_activity.map((entry) => (
                  <ActivityRow key={entry.id} entry={entry} />
                ))
              ) : (
                <p className="rounded-lg border border-dashed border-white/15 p-6 text-center text-sm text-slate-400">
                  Your points activity will appear here after your first achievement.
                </p>
              )}
              {data && data.history_total > 0 && (
                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-slate-400">
                  <span>
                    {data.history_total} entries · page {data.history_page} of{" "}
                    {data.history_pages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={data.history_page <= 1}
                      onClick={() => setHistoryPage((page) => page - 1)}
                      className="rounded-lg border border-white/15 px-3 py-1.5 disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={data.history_page >= data.history_pages}
                      onClick={() => setHistoryPage((page) => page + 1)}
                      className="rounded-lg border border-white/15 px-3 py-1.5 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <AchievementMetric
                  label="Successful bookings"
                  value={successfulBookings}
                  hint="+50 points per confirmed booking"
                  icon={CalendarCheck2}
                />
                {role === "owner" ? (
                  <AchievementMetric
                    label="Rooms published"
                    value={publishedRooms}
                    hint="+30 points once per room"
                    icon={Sparkles}
                  />
                ) : (
                  <AchievementMetric
                    label="Cancellation penalties"
                    value={cancellations}
                    hint="−60 points per cancellation within 15 days"
                    icon={CircleX}
                  />
                )}
                <AchievementMetric
                  label="Police verifications"
                  value={verifications}
                  hint="+100 points after successful payment"
                  icon={ShieldCheck}
                />
                <AchievementMetric
                  label="Total points"
                  value={(data?.total_points ?? 0).toLocaleString()}
                  hint="Your lifetime achievement balance"
                  icon={Star}
                />
              </div>

              {data && data.scratch_card_count > 0 && (
                <div className="mt-5 border-t border-white/10 pt-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-base font-bold">Scratch cards</h2>
                    <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-bold text-emerald-200">
                      {data.scratch_card_count} available
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {data.scratch_cards.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        disabled={revealing === card.id}
                        onClick={() => void revealCard(card.id)}
                        className="group rounded-xl border border-dashed border-amber-300/40 bg-gradient-to-br from-amber-300/15 to-emerald-300/10 p-4 text-left transition hover:-translate-y-0.5 hover:border-amber-200/70 disabled:cursor-wait disabled:opacity-60"
                      >
                        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-300/15 text-amber-200">
                          {revealing === card.id ? <LoaderCircle className="animate-spin" size={19} /> : <Sparkles size={19} />}
                        </span>
                        <p className="mt-3 text-sm font-bold">Booking scratch card</p>
                        <p className="mt-1 text-xs text-slate-400">
                          {card.plan_code} plan · Booking #{card.booking_id}
                        </p>
                        <span className="mt-3 inline-flex text-xs font-bold text-amber-200">Tap to reveal</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-5 border-t border-white/10 pt-4">
                <h2 className="mb-3 text-base font-bold">Available achievements</h2>
                <div className="grid gap-3 lg:grid-cols-2">
                  <div className="flex items-center gap-3 rounded-xl border border-emerald-400/30 bg-emerald-950/25 p-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-200">
                      <CheckCircle2 size={23} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold">Successful booking</h3>
                      <p className="mt-1 text-xs leading-5 text-slate-300">
                        Both the {role === "owner" ? "owner and user" : "user and room owner"} earn 50 points when a booking is confirmed.
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-400/15 px-3 py-1.5 text-xs font-bold text-emerald-200">
                      +50 points
                    </span>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl border border-sky-400/30 bg-sky-950/25 p-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sky-400/15 text-sky-200">
                      <ShieldCheck size={23} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold">Police verification</h3>
                      <p className="mt-1 text-xs leading-5 text-slate-300">
                        Both parties earn 100 points after the verification payment is confirmed.
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-sky-400/15 px-3 py-1.5 text-xs font-bold text-sky-200">
                      +100 points
                    </span>
                  </div>

                  {role === "owner" ? (
                    <div className="flex items-center gap-3 rounded-xl border border-amber-300/30 bg-amber-950/20 p-4 lg:col-span-2">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-300/15 text-amber-100">
                        <Sparkles size={23} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-bold">Publish a room</h3>
                        <p className="mt-1 text-xs leading-5 text-slate-300">
                          Earn 30 points when you publish each active room. Each room can earn this reward only once.
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-amber-300/15 px-3 py-1.5 text-xs font-bold text-amber-100">
                        +30 points
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 rounded-xl border border-rose-400/30 bg-rose-950/20 p-4 lg:col-span-2">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-rose-400/15 text-rose-200">
                        <CircleX size={23} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-bold">Cancellation penalty</h3>
                        <p className="mt-1 text-xs leading-5 text-slate-300">
                          Cancelling your booking within 15 days of booking creation deducts 60 points from your account.
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-rose-400/15 px-3 py-1.5 text-xs font-bold text-rose-200">
                        −60 points
                      </span>
                    </div>
                  )}
                </div>

                {role === "user" && (
                  <div className="mt-4 rounded-xl border border-white/10 bg-black/15 p-4">
                    <h3 className="text-sm font-bold">Apply for police verification</h3>
                    <p className="mt-1 text-xs leading-5 text-slate-400">
                      Complete the owner and renter form, then pay the fee from the Police verification section in your user panel. The payment button is enabled only for confirmed bookings with a complete form.
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-5 border-t border-white/10 pt-4">
                <div className="mb-1 flex items-center justify-between">
                  <h2 className="text-base font-bold">Recent activity</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab("history")}
                    className="text-xs font-semibold text-sky-300 hover:text-sky-200"
                  >
                    View all →
                  </button>
                </div>
                {data?.recent_activity.slice(0, 4).map((entry) => (
                  <ActivityRow key={entry.id} entry={entry} />
                ))}
                {!data?.recent_activity.length && (
                  <p className="py-5 text-center text-sm text-slate-400">
                    No points activity yet.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};

export default AchievementsPage;
