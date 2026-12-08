import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  CalendarDays,
  Check,
  CircleHelp,
  MapPin,
  MessageSquare,
  Search,
  ShieldCheck,
  Star,
  Trophy,
  X,
} from "lucide-react";
import { LEADERBOARD_BACKGROUND_URL } from "@/assets/brandImages";
import { getApiErrorMessage } from "@/api/axiosClient";
import { getAchievementLeaderboard, type AchievementLeaderboardEntry } from "@/api/achievementsApi";

export type LeaderboardCategory =
  | "all"
  | "top"
  | "reliable"
  | "rated"
  | "responsive";

export type LeaderboardParticipant = {
  id: string;
  name: string;
  location: string;
  score: number;
  change: number;
  strengths: Array<"reliability" | "rating" | "response" | "listing" | "payments" | "community">;
  category: Exclude<LeaderboardCategory, "all" | "top">;
};

export type LeaderboardCriterion = {
  id: LeaderboardParticipant["strengths"][number];
  label: string;
  weight: number;
};

export type LeaderboardPageProps = {
  title: string;
  participantLabel: string;
  participants: LeaderboardParticipant[];
  criteria: LeaderboardCriterion[];
  currentParticipantId?: string;
  preview?: boolean;
  minimumEligibility?: string[];
  tips?: string[];
};

const defaultTips = [
  "Respond to booking enquiries promptly.",
  "Keep room availability and details up to date.",
  "Offer a consistent, welcoming stay.",
  "Resolve renter concerns constructively.",
];

const strengthStyle: Record<LeaderboardParticipant["strengths"][number], { label: string; className: string; icon: typeof Check }> = {
  reliability: { label: "Reliable", className: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/20", icon: Check },
  rating: { label: "Top rated", className: "bg-amber-500/15 text-amber-300 ring-amber-400/20", icon: Star },
  response: { label: "Responsive", className: "bg-sky-500/15 text-sky-300 ring-sky-400/20", icon: MessageSquare },
  listing: { label: "Complete listing", className: "bg-violet-500/15 text-violet-300 ring-violet-400/20", icon: ShieldCheck },
  payments: { label: "Payment reliability", className: "bg-cyan-500/15 text-cyan-300 ring-cyan-400/20", icon: CalendarDays },
  community: { label: "Community", className: "bg-pink-500/15 text-pink-300 ring-pink-400/20", icon: Award },
};

const scoreColor: Record<LeaderboardParticipant["strengths"][number], string> = {
  reliability: "bg-emerald-400",
  rating: "bg-amber-400",
  response: "bg-sky-400",
  listing: "bg-violet-400",
  payments: "bg-cyan-400",
  community: "bg-pink-400",
};

const filters: Array<{ id: LeaderboardCategory; label: string }> = [
  { id: "all", label: "All participants" },
  { id: "top", label: "Top 10%" },
  { id: "reliable", label: "Most reliable" },
  { id: "rated", label: "Best rated" },
  { id: "responsive", label: "Fastest responder" },
];

type LeaderboardSort = "score" | "change";

const rankStyle = (rank: number) => {
  if (rank === 1) return "border-amber-300/30 bg-amber-300/10 text-amber-300";
  if (rank === 2) return "border-slate-300/25 bg-slate-300/10 text-slate-200";
  if (rank === 3) return "border-orange-300/25 bg-orange-300/10 text-orange-300";
  return "border-white/10 bg-white/[0.04] text-slate-300";
};

const initial = (name: string) => name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();

const LeaderboardPage = ({
  title,
  participantLabel,
  participants,
  criteria,
  currentParticipantId,
  preview = false,
  minimumEligibility = ["3 completed bookings or stays", "2 eligible renter reviews"],
  tips = defaultTips,
}: LeaderboardPageProps) => {
  const [category, setCategory] = useState<LeaderboardCategory>("all");
  const [period, setPeriod] = useState("90 days");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<LeaderboardSort>("score");
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState<"leaders" | "my-rank" | "how-it-works">("leaders");

  const rankedParticipants = useMemo(
    () => [...participants].sort((first, second) => second.score - first.score || first.name.localeCompare(second.name)),
    [participants],
  );
  const rankById = useMemo(
    () => new Map(rankedParticipants.map((participant, index) => [participant.id, index + 1])),
    [rankedParticipants],
  );
  const currentRank = currentParticipantId ? rankById.get(currentParticipantId) ?? null : null;
  const displayedParticipants = useMemo(
    () => sortBy === "score"
      ? rankedParticipants
      : [...rankedParticipants].sort((first, second) => second.change - first.change || second.score - first.score),
    [rankedParticipants, sortBy],
  );
  const filteredParticipants = useMemo(() => {
    const query = search.trim().toLowerCase();
    const topParticipantIds = new Set(
      rankedParticipants.slice(0, Math.max(1, Math.floor(rankedParticipants.length * 0.1))).map((participant) => participant.id),
    );
    return displayedParticipants.filter((participant) => {
      const categoryMatches = category === "all"
        || (category === "top" ? topParticipantIds.has(participant.id) : participant.category === category);
      return categoryMatches && (!query || `${participant.name} ${participant.location}`.toLowerCase().includes(query));
    });
  }, [category, displayedParticipants, rankedParticipants, search]);
  const pageSize = 8;
  const pageCount = Math.max(1, Math.ceil(filteredParticipants.length / pageSize));
  const visibleParticipants = filteredParticipants.slice((page - 1) * pageSize, page * pageSize);
  const leaders = rankedParticipants.slice(0, 3);
  const currentParticipant = currentParticipantId
    ? rankedParticipants.find((participant) => participant.id === currentParticipantId)
    : undefined;
  const resetFilters = () => {
    setCategory("all");
    setSearch("");
    setSortBy("score");
    setPage(1);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full bg-[#061815] p-3 text-white sm:p-5 lg:p-7">
      <div className="mx-auto w-full max-w-[1440px] space-y-5">
        {preview && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-300/20 bg-amber-300/10 px-4 py-3 text-xs leading-5 text-amber-100">
            <CircleHelp size={16} className="mt-0.5 shrink-0" />
            <span><strong>Design preview · sample rankings.</strong> Scores, rank changes, and criteria below are illustrative and are not connected to live account data.</span>
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section className="relative min-h-[360px] overflow-hidden rounded-2xl border border-white/10 bg-[#102b25] p-5 sm:p-7 lg:min-h-[390px] lg:p-8">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_20%,rgba(244,173,87,0.3),transparent_32%),radial-gradient(ellipse_at_60%_100%,rgba(53,124,91,0.45),transparent_48%),linear-gradient(120deg,#071b18_8%,#15372f_54%,#213e35)]" />
            <img src={LEADERBOARD_BACKGROUND_URL} alt="" aria-hidden="true" decoding="async" className="absolute inset-0 h-full w-full object-cover object-center opacity-75" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#061815]/85 via-[#061815]/35 to-[#061815]/10" />
            <div className="absolute inset-x-0 bottom-0 h-[70%] bg-gradient-to-t from-[#071c18]/85 via-[#071c18]/30 to-transparent" />
            <div className="relative z-10 flex flex-col items-start justify-between gap-4 sm:flex-row">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-200/80">Rooista recognition</p>
                <h1 className="mt-3 max-w-xl font-serif text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-[2.75rem]">Rooista {title}</h1>
                <p className="mt-3 max-w-sm text-sm leading-6 text-emerald-50/85">
                  Celebrating {participantLabel.toLowerCase()} who go the extra mile to make every stay better.
                </p>
              </div>
              <label className="flex shrink-0 items-center gap-2 rounded-full border border-white/20 bg-[#061815]/55 px-3 py-2 text-xs font-medium text-white backdrop-blur">
                <CalendarDays size={14} className="text-emerald-100/70" />
                <select value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Preview leaderboard period" className="cursor-pointer bg-transparent outline-none [&>option]:text-slate-900">
                  <option value="30 days">Last 30 days · preview</option>
                  <option value="90 days">Last 90 days · preview</option>
                  <option value="12 months">Last 12 months · preview</option>
                </select>
              </label>
            </div>

            <ol
              aria-label="Top three leaderboard participants"
              className="relative z-10 mt-7 flex min-h-[224px] items-end justify-center gap-2 sm:mt-5 sm:min-h-[244px] sm:gap-5"
            >
              {leaders[0] && (
                <li className="order-2 flex w-1/3 items-end justify-center">
                  <PodiumCard participant={leaders[0]} place={1} />
                </li>
              )}
              {leaders[1] && (
                <li className="order-1 flex w-1/3 items-end justify-center">
                  <PodiumCard participant={leaders[1]} place={2} />
                </li>
              )}
              {leaders[2] && (
                <li className="order-3 flex w-1/3 items-end justify-center">
                  <PodiumCard participant={leaders[2]} place={3} />
                </li>
              )}
            </ol>
            <div role="group" aria-label="Leaderboard sections" className="relative z-10 mt-4 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-white/10 bg-[#061815]/55 p-1 backdrop-blur">
              {([
                ["leaders", `Top ${participantLabel}`],
                ["my-rank", "My rank"],
                ["how-it-works", "How it works"],
              ] as const).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`shrink-0 rounded-full px-4 py-2 text-[11px] font-semibold transition ${tab === id ? "bg-[#f2d59b] text-[#273124]" : "text-white/75 hover:bg-white/10 hover:text-white"}`}>
                  {label}
                </button>
              ))}
            </div>
            <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-[#071c18]/60 to-transparent" />
          </section>

          <aside className="rounded-2xl border border-emerald-200/10 bg-[#0b211d]/95 p-5">
            <div className="flex items-center gap-2">
              <Award size={18} className="text-amber-300" />
              <h2 className="text-sm font-bold">What makes a great {participantLabel.toLowerCase().replace(/s$/, "")}?</h2>
            </div>
            <p className="mt-1 text-xs text-emerald-100/55">We evaluate performance across {criteria.length} key areas.</p>
            <div className="mt-4 space-y-3">
              {criteria.map((criterion) => {
                const Icon = strengthStyle[criterion.id].icon;
                return (
                  <div key={`${criterion.id}-${criterion.label}`} className="flex items-center gap-2.5">
                    <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${strengthStyle[criterion.id].className}`}>
                      <Icon size={14} />
                    </span>
                    <span className="min-w-0 flex-1 text-xs text-emerald-50/85">{criterion.label}</span>
                    <span className="text-xs font-semibold text-white">{criterion.weight}%</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 rounded-xl border border-emerald-200/10 bg-black/10 p-3">
              <p className="text-xs font-semibold text-white">Minimum to be eligible</p>
              {minimumEligibility.map((item) => (
                <p key={item} className="mt-2 flex items-center gap-2 text-[11px] text-emerald-100/65">
                  <Check size={13} className="text-emerald-300" />{item}
                </p>
              ))}
            </div>
            <button type="button" onClick={() => setTab("how-it-works")} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 hover:text-emerald-200">
              View scoring details <ArrowRight size={13} />
            </button>
          </aside>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section className="min-w-0 overflow-hidden rounded-2xl border border-emerald-200/10 bg-[#091e1a]">
            <div className="flex flex-col gap-3 border-b border-white/[0.07] p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
              <div role="group" aria-label="Filter leaderboard" className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-white/[0.04] p-1">
                {filters.map((filter) => (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => { setCategory(filter.id); setPage(1); setTab("leaders"); }}
                    aria-pressed={category === filter.id && tab === "leaders"}
                    className={`shrink-0 rounded-full px-3 py-2 text-[11px] font-semibold transition ${category === filter.id && tab === "leaders" ? "bg-[#f2d59b] text-[#273124]" : "text-emerald-50/60 hover:bg-white/[0.06] hover:text-white"}`}
                  >
                    {filter.id === "all" ? `All ${participantLabel}` : filter.label}
                  </button>
                ))}
              </div>
              <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
                <label className="flex min-w-0 items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 sm:w-56">
                  <Search size={14} className="shrink-0 text-emerald-100/50" />
                  <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search by name or location..." className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-emerald-100/40" />
                  {search && <button type="button" aria-label="Clear search" onClick={() => setSearch("")}><X size={13} className="text-emerald-100/50" /></button>}
                </label>
                <label className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-emerald-100/65">
                  <span className="sr-only">Sort participants</span>
                  <select value={sortBy} onChange={(event) => { setSortBy(event.target.value as LeaderboardSort); setPage(1); }} className="w-full cursor-pointer bg-transparent text-xs text-white outline-none [&>option]:text-slate-900">
                    <option value="score">Sort: score rank</option>
                    <option value="change">Sort: biggest rise</option>
                  </select>
                </label>
              </div>
            </div>

            {tab === "leaders" && (
              <>
                <div className="space-y-2 p-3 md:hidden">
                  {visibleParticipants.map((participant) => {
                    const rank = rankById.get(participant.id) ?? 0;
                    return (
                      <article key={participant.id} className={`rounded-xl border p-3 ${participant.id === currentParticipantId ? "border-emerald-300/25 bg-emerald-400/[0.08]" : "border-white/[0.07] bg-white/[0.025]"}`}>
                        <div className="flex items-center gap-3">
                          <span className={`inline-flex min-w-8 items-center justify-center gap-1 rounded-full border px-2 py-1 text-[10px] font-bold ${rankStyle(rank)}`}>{rank <= 3 && <Trophy size={10} />}{rank}</span>
                          <Avatar name={participant.name} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-white">{participant.name}{participant.id === currentParticipantId && <span className="ml-1.5 text-[9px] text-emerald-300">You</span>}</p>
                            <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] text-emerald-100/45"><MapPin size={10} />{participant.location}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-bold text-white">{participant.score.toFixed(1)}<span className="ml-1 text-[9px] font-medium text-emerald-100/40">/100</span></p>
                            <p className={`mt-0.5 inline-flex items-center justify-end gap-0.5 text-[10px] ${participant.change > 0 ? "text-emerald-300" : participant.change < 0 ? "text-rose-300" : "text-emerald-100/45"}`}>
                              {participant.change > 0 ? <ArrowUp size={10} /> : participant.change < 0 ? <ArrowDown size={10} /> : null}
                              {participant.change === 0 ? "No change" : `${Math.abs(participant.change)} places`}
                            </p>
                          </div>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2">
                          <div className="flex gap-1.5">
                            {participant.strengths.slice(0, 3).map((strength, index) => {
                              const Icon = strengthStyle[strength].icon;
                              return <span key={`${strength}-${index}`} title={strengthStyle[strength].label} aria-label={strengthStyle[strength].label} className={`flex h-6 w-6 items-center justify-center rounded-md ring-1 ${strengthStyle[strength].className}`}><Icon size={12} /></span>;
                            })}
                          </div>
                          <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-200">Top {Math.max(1, Math.ceil((rank / rankedParticipants.length) * 100))}%</span>
                        </div>
                      </article>
                    );
                  })}
                </div>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[700px] border-separate border-spacing-y-1 px-2 text-left text-xs">
                    <caption className="sr-only">{participantLabel} leaderboard, ranked by score</caption>
                    <thead className="text-[10px] font-medium text-emerald-100/45">
                      <tr>
                        <th className="px-3 py-2">Rank</th>
                        <th className="px-3 py-2">{participantLabel.slice(0, -1)}</th>
                        <th className="px-3 py-2">Score</th>
                        <th className="px-3 py-2">Change</th>
                        <th className="px-3 py-2">Key strengths</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleParticipants.map((participant) => {
                        const rank = rankById.get(participant.id) ?? 0;
                        return (
                          <tr key={participant.id} className={`group ${participant.id === currentParticipantId ? "bg-emerald-400/[0.09]" : "bg-white/[0.025] hover:bg-white/[0.06]"}`}>
                            <td className="rounded-l-xl px-3 py-2.5">
                              <span className={`inline-flex min-w-7 items-center justify-center gap-1 rounded-full border px-2 py-1 font-bold ${rankStyle(rank)}`}>
                                {rank <= 3 ? <Trophy size={11} /> : null}{rank}
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-2.5">
                                <Avatar name={participant.name} />
                                <div>
                                  <p className="font-semibold text-white">{participant.name}{participant.id === currentParticipantId && <span className="ml-1.5 text-[9px] text-emerald-300">You</span>}</p>
                                  <p className="mt-0.5 flex items-center gap-1 text-[10px] text-emerald-100/45"><MapPin size={10} />{participant.location}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 font-bold text-white">{participant.score.toFixed(1)}</td>
                            <td className="px-3 py-2.5">
                              <span className={`inline-flex items-center gap-0.5 ${participant.change > 0 ? "text-emerald-300" : participant.change < 0 ? "text-rose-300" : "text-emerald-100/45"}`}>
                                {participant.change > 0 ? <ArrowUp size={12} /> : participant.change < 0 ? <ArrowDown size={12} /> : null}
                                {participant.change === 0 ? "—" : Math.abs(participant.change)}
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="flex gap-1.5">
                                {participant.strengths.slice(0, 3).map((strength, index) => {
                                  const Icon = strengthStyle[strength].icon;
                                  return <span key={`${strength}-${index}`} title={strengthStyle[strength].label} aria-label={strengthStyle[strength].label} className={`flex h-6 w-6 items-center justify-center rounded-md ring-1 ${strengthStyle[strength].className}`}><Icon size={12} /></span>;
                                })}
                              </div>
                            </td>
                            <td className="rounded-r-xl px-3 py-2.5">
                              <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${rank <= 1 ? "bg-emerald-400/15 text-emerald-300" : rank <= 4 ? "bg-cyan-400/15 text-cyan-200" : "bg-sky-400/15 text-sky-200"}`}>
                              Top {Math.max(1, Math.ceil((rank / rankedParticipants.length) * 100))}%
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {!filteredParticipants.length && <div className="px-5 py-12 text-center">
                  <p className="text-sm font-semibold text-white">No matching {participantLabel.toLowerCase()}</p>
                  <p className="mt-1 text-xs text-emerald-100/50">Try a different search or filter.</p>
                  <button type="button" onClick={resetFilters} className="mt-4 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-white/[0.06]">Reset filters</button>
                </div>}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] px-4 py-3 text-[10px] text-emerald-100/45">
                  <span>Showing {filteredParticipants.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filteredParticipants.length)} of {filteredParticipants.length} {participantLabel.toLowerCase()}</span>
                  <span>{sortBy === "score" ? "Ranked by score" : "Sorted by biggest rise"} · sample data</span>
                  {pageCount > 1 && <div className="flex items-center gap-1.5">
                    <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="rounded-md p-1.5 text-emerald-100/70 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30"><ArrowDown className="rotate-90" size={13} /></button>
                    {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => <button key={pageNumber} type="button" aria-label={`Page ${pageNumber}`} aria-current={pageNumber === page ? "page" : undefined} onClick={() => setPage(pageNumber)} className={`h-7 min-w-7 rounded-md px-2 text-[10px] font-semibold ${pageNumber === page ? "bg-[#f2d59b] text-[#273124]" : "text-emerald-100/60 hover:bg-white/10"}`}>{pageNumber}</button>)}
                    <button type="button" aria-label="Next page" disabled={page === pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))} className="rounded-md p-1.5 text-emerald-100/70 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30"><ArrowDown className="-rotate-90" size={13} /></button>
                  </div>}
                </div>
              </>
            )}

            {tab === "my-rank" && (
              <div className="p-5 sm:p-8">
                {currentParticipant && currentRank ? (
                  <div className="max-w-xl rounded-xl border border-emerald-200/10 bg-white/[0.03] p-5">
                    <p className="text-xs text-emerald-100/50">Your preview position</p>
                    <div className="mt-3 flex items-center gap-4"><Avatar name={currentParticipant.name} large /><div><h3 className="font-semibold">{currentParticipant.name}</h3><p className="mt-1 text-sm text-emerald-100/50">{currentParticipant.location}</p></div><div className="ml-auto text-right"><p className="text-2xl font-bold text-[#f2d59b]">#{currentRank}</p><p className="text-xs text-emerald-100/50">{currentParticipant.score.toFixed(1)} score</p></div></div>
                    {preview && <p className="mt-4 text-xs leading-5 text-amber-100/70">This is sample data for the design preview, not your real leaderboard position.</p>}
                  </div>
                ) : (
                  <p className="py-10 text-center text-sm text-emerald-100/55">Your account is not mapped to a leaderboard entry yet.</p>
                )}
              </div>
            )}

            {tab === "how-it-works" && (
              <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
                {criteria.map((criterion) => (
                  <div key={`${criterion.label}-detail`} className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white">{criterion.label}</h3>
                      <span className="rounded-full bg-emerald-400/10 px-2 py-1 text-xs font-bold text-emerald-200">{criterion.weight}%</span>
                    </div>
                    <div className="mt-3 h-1.5 rounded-full bg-white/10"><div className={`h-full rounded-full ${scoreColor[criterion.id]}`} style={{ width: `${criterion.weight}%` }} /></div>
                    <p className="mt-3 text-xs leading-5 text-emerald-100/55">This category contributes to the overall score. Final calculation rules will be confirmed before the leaderboard goes live.</p>
                  </div>
                ))}
                <p className="text-xs leading-5 text-emerald-100/50 sm:col-span-2">Scores and rank positions shown here are for frontend preview only. Eligibility, period handling, ties, and scoring rules need product approval before live ranking.</p>
              </div>
            )}
          </section>

          <aside className="space-y-4">
            <section className="rounded-2xl border border-emerald-200/10 bg-[#0b211d] p-5">
              <div className="flex items-center gap-2"><Award size={17} className="text-emerald-300" /><h2 className="text-sm font-bold">Your performance</h2></div>
              {currentParticipant && currentRank ? (
                <>
                  <p className="mt-1 text-xs text-emerald-100/50">Your position in the sample leaderboard.</p>
                  <div className="mt-5 flex items-center gap-4">
                    <ScoreGauge score={currentParticipant.score} />
                    <div><p className="text-[10px] text-emerald-100/45">Your rank</p><p className="mt-1 text-2xl font-bold">#{currentRank}</p><span className="mt-2 inline-flex rounded-full bg-emerald-400/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">Preview only</span></div>
                  </div>
                  <button type="button" onClick={() => setTab("my-rank")} className="mt-4 w-full rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs font-semibold text-emerald-50/80 hover:bg-white/[0.08]">View your position</button>
                </>
              ) : (
                <div className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
                  <p className="text-xs font-semibold text-white">Position unavailable</p>
                  <p className="mt-1 text-xs leading-5 text-emerald-100/50">Your account is not linked to a leaderboard entry in this frontend preview.</p>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-emerald-200/10 bg-[#0b211d] p-5">
              <div className="flex items-center gap-2"><Star size={16} className="text-amber-300" /><h2 className="text-sm font-bold">Tips for a higher score</h2></div>
              <ul className="mt-4 space-y-3">
                {tips.map((tip) => <li key={tip} className="flex items-start gap-2 text-xs leading-5 text-emerald-100/65"><Check size={13} className="mt-0.5 shrink-0 text-emerald-300" />{tip}</li>)}
              </ul>
              <button type="button" onClick={() => setTab("how-it-works")} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 hover:text-emerald-200">How scores work <ArrowRight size={13} /></button>
            </section>

            <section className="relative min-h-28 overflow-hidden rounded-2xl border border-emerald-200/10 bg-gradient-to-br from-[#254239] to-[#10251f] p-5">
              <img src={LEADERBOARD_BACKGROUND_URL} alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover opacity-35" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0b211d]/90 via-[#0b211d]/65 to-transparent" />
              <div className="absolute -right-7 -top-7 h-24 w-24 rounded-full border border-white/10" />
              <p className="relative font-serif text-lg font-semibold leading-snug text-[#f2d59b]">Better stays build stronger communities.</p>
              <p className="relative mt-3 text-xs text-emerald-100/55">Thank you for being part of Rooista.</p>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
};

const Avatar = ({ name, large = false }: { name: string; large?: boolean }) => (
  <span className={`flex shrink-0 items-center justify-center rounded-full border border-white/15 bg-gradient-to-br from-[#d9bb83] via-[#a98259] to-[#38645a] font-bold text-[#fff7e8] shadow-inner ${large ? "h-14 w-14 text-base" : "h-8 w-8 text-[10px]"}`} aria-hidden="true">
    {initial(name)}
  </span>
);

const PodiumCard = ({ participant, place }: { participant: LeaderboardParticipant; place: number }) => (
  <div
    className={`relative flex w-full max-w-[94px] flex-col items-center rounded-t-2xl border border-white/15 bg-[#071b18]/75 px-2 pb-3 pt-3 text-center backdrop-blur sm:max-w-[130px] sm:px-2.5 ${
      place === 1
        ? "mb-6 min-h-[166px] border-amber-200/40 bg-[#1c3026]/85 shadow-[0_0_28px_rgba(242,213,155,0.16)] sm:mb-8 sm:min-h-[186px]"
        : "min-h-[130px] sm:min-h-[150px]"
    }`}
  >
    <Trophy size={place === 1 ? 18 : 14} className={`mb-2 ${place === 1 ? "text-amber-300" : place === 2 ? "text-slate-200" : "text-orange-300"}`} />
    <Avatar name={participant.name} large={place === 1} />
    <p className="mt-2 w-full truncate text-[10px] font-semibold text-white sm:text-xs">{participant.name}</p>
    <p className="mt-0.5 w-full truncate text-[9px] text-emerald-100/55">{participant.location.split(",")[0]}</p>
    <p className="mt-1 text-xs font-bold text-[#f2d59b]">{participant.score.toFixed(1)} <Star size={10} className="inline fill-amber-300 text-amber-300" /></p>
    <span className="absolute -top-2 right-2 rounded-full bg-[#f2d59b] px-1.5 py-0.5 text-[9px] font-bold text-[#273124]">{place}</span>
  </div>
);

const ScoreGauge = ({ score }: { score: number }) => {
  const percentage = Math.min(Math.max(score, 0), 100);
  return (
    <div className="relative flex h-[82px] w-[82px] shrink-0 items-center justify-center rounded-full" style={{ background: `conic-gradient(from 220deg, #f2c36b ${percentage * 2.6}deg, rgba(255,255,255,.12) ${percentage * 2.6}deg 280deg, transparent 280deg)` }}>
      <div className="flex h-[66px] w-[66px] flex-col items-center justify-center rounded-full bg-[#0b211d]">
        <span className="text-xl font-bold">{score.toFixed(1)}</span>
        <span className="text-[9px] text-emerald-100/50">/ 100</span>
      </div>
    </div>
  );
};

const LiveLeaderboardPage = ({ role }: { role: "owner" | "user" }) => {
  const [leaderboard, setLeaderboard] = useState<{
    role: "owner" | "user";
    entries: AchievementLeaderboardEntry[];
    error: string | null;
    loaded: boolean;
  }>({ role, entries: [], error: null, loaded: false });

  useEffect(() => {
    let active = true;
    getAchievementLeaderboard()
      .then((data) => {
        if (active) setLeaderboard({ role, entries: data, error: null, loaded: true });
      })
      .catch((requestError) => {
        if (active) {
          setLeaderboard({
            role,
            entries: [],
            error: getApiErrorMessage(requestError, "Unable to load leaderboard."),
            loaded: true,
          });
        }
      });
    return () => { active = false; };
  }, [role]);

  const isCurrentRole = leaderboard.role === role;
  const entries = isCurrentRole ? leaderboard.entries : [];
  const error = isCurrentRole ? leaderboard.error : null;
  const loading = !isCurrentRole || !leaderboard.loaded;
  const current = entries.find((entry) => entry.is_current_user);

  return (
    <section className="min-h-[calc(100vh-4rem)] bg-[#f8fafc] px-4 py-5 text-[#172033] sm:px-6 sm:py-6">
      <div className="mx-auto max-w-[1100px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#e77c2b]">Community rankings</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-[28px]">{role === "owner" ? "Owner" : "User"} leaderboard</h1>
            <p className="mt-1 text-sm text-slate-500">Live rankings based on lifetime achievement points.</p>
          </div>
          {current && (
            <div className="rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-right">
              <p className="text-xs text-slate-500">Your rank</p>
              <p className="mt-1 text-xl font-bold text-[#1e2a39]">#{current.rank}</p>
            </div>
          )}
        </div>

        {error && <p role="alert" className="mt-5 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="overflow-hidden rounded-xl border border-[#edf1f5] bg-white shadow-sm">
            <div className="grid grid-cols-[52px_minmax(0,1fr)_90px] items-center border-b border-[#edf1f5] bg-slate-50/70 px-4 py-3 text-xs font-semibold text-slate-500 sm:grid-cols-[64px_minmax(0,1fr)_110px]">
              <span>Rank</span><span>{role === "owner" ? "Owner" : "User"}</span><span className="text-right">Points</span>
            </div>
            {loading ? (
              <p className="px-5 py-12 text-center text-sm text-slate-500">Loading rankings…</p>
            ) : entries.length ? entries.map((entry) => (
              <div key={`${entry.rank}-${entry.name}`} className={`grid grid-cols-[52px_minmax(0,1fr)_90px] items-center px-4 py-4 sm:grid-cols-[64px_minmax(0,1fr)_110px] ${entry.is_current_user ? "bg-orange-50/70" : "border-t border-[#edf1f5]"}`}>
                <span className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${entry.rank <= 3 ? "bg-orange-100 text-orange-800" : "bg-slate-100 text-slate-600"}`}>{entry.rank}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{entry.name}</p>
                  {entry.is_current_user && <p className="mt-1 text-xs font-medium text-[#e77c2b]">You</p>}
                </div>
                <p className="text-right text-sm font-bold text-[#1e2a39]">{entry.points.toLocaleString()} <span className="text-xs font-medium text-slate-400">pts</span></p>
              </div>
            )) : (
              <p className="px-5 py-12 text-center text-sm text-slate-500">No ranked {role === "owner" ? "owners" : "users"} yet. Earn points to appear here.</p>
            )}
          </div>

          <aside className="rounded-xl border border-[#edf1f5] bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold">How ranking works</h2>
            <ul className="mt-3 space-y-3 text-xs leading-5 text-slate-600">
              <li>Points accumulate across achievements.</li>
              <li>Confirmed booking rewards add points to both parties.</li>
              <li>Only the 10 highest-ranked active accounts are shown.</li>
              <li>Tied totals are ordered consistently by account ID.</li>
            </ul>
          </aside>
        </div>
      </div>
    </section>
  );
};

export const OwnerLeaderboardPage = () => <LiveLeaderboardPage role="owner" />;
export const UserLeaderboardPage = () => <LiveLeaderboardPage role="user" />;

export default LeaderboardPage;
