import { useEffect, useState } from "react";
import { Award, Building2, CalendarDays, CircleDollarSign, DoorOpen, FilePlus2, Gift, Home, LayoutDashboard, LogOut, Menu, MessageSquare, Pencil, Settings, ShieldCheck, Sparkles, Trophy, WalletCards, X } from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import { getOwnerDashboard, MAX_PROPERTIES_PER_OWNER, type OwnerDashboardData } from "@/api/propertyApi";
import { useAuth } from "@/hooks/useAuth";
import { getStoredPanelSection, setStoredPanelSection } from "@/utils/browserCache";
import OwnerRoomsPage from "./OwnerRoomsPage";
import PaymentGenerationPage from "./PaymentGenerationPage";
import OwnerChargesPage from "./OwnerChargesPage";
import OwnerBonusPage from "./OwnerBonusPage";
import CurrentMonthCalendar from "@/components/CurrentMonthCalendar";
import BrandLoader from "@/components/BrandLoader";
import ReviewManagementPage from "@/pages/shared/ReviewManagementPage";
import { OwnerLeaderboardPage } from "@/components/leaderboard/LeaderboardPage";
import AchievementsPage from "@/components/achievements/AchievementsPage";
import OwnerPoliceVerificationPage from "@/components/policeVerification/OwnerPoliceVerificationPage";
import ProfileContactEditor from "@/components/ProfileContactEditor";

type Section = "overview" | "properties" | "rooms" | "bookings" | "payouts" | "charges" | "bonuses" | "reviews" | "achievements" | "police-verification" | "leaderboard" | "profile" | "payment-generation";
const nav: Array<{ id: Section; label: string; icon: typeof Home }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "properties", label: "My Properties", icon: Building2 },
  { id: "rooms", label: "Rooms", icon: Home },
  { id: "bookings", label: "Bookings", icon: CalendarDays },
  { id: "payouts", label: "Payouts", icon: WalletCards },
  { id: "charges", label: "Platform charges", icon: CircleDollarSign },
  { id: "bonuses", label: "Bonuses", icon: Gift },
  { id: "reviews", label: "Reviews & replies", icon: MessageSquare },
  { id: "achievements", label: "Achievements", icon: Award },
  { id: "police-verification", label: "Police verification", icon: ShieldCheck },
  { id: "leaderboard", label: "Leaderboard", icon: Trophy },
  { id: "payment-generation", label: "Generate Payment", icon: WalletCards },
];
const money = (value: number) => `₹${Number(value || 0).toLocaleString("en-IN")}`;
const statusClass = (status: string) => status === "confirmed" || status === "paid" ? "bg-emerald-50 text-emerald-700" : status === "cancelled" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700";
const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthColors = ["#4f46e5", "#6366f1", "#8b5cf6", "#14b8a6", "#22c55e", "#f59e0b", "#ef4444", "#f97316", "#06b6d4", "#0ea5e9", "#ec4899", "#8b5cf6"];

const buildMonthlyRevenue = (payments: OwnerDashboardData["payments"]) => {
  const totals = new Map<string, number>();

  payments.forEach((payment) => {
    const date = new Date(payment.created_at);
    const year = date.getFullYear();
    const month = date.getMonth();
    const key = `${year}-${month}`;
    totals.set(key, (totals.get(key) || 0) + Number(payment.amount || 0));
  });

  const currentYear = new Date().getFullYear();

  return monthNames.map((month, index) => {
    const key = `${currentYear}-${index}`;
    const amount = totals.get(key) || 0;
    return { month, amount };
  });
};

const EarningsOverviewChart = ({ payments }: { payments: OwnerDashboardData["payments"] }) => {
  const revenue = buildMonthlyRevenue(payments);
  const maxValue = Math.max(...revenue.map((item) => item.amount), 1);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-indigo-50/30 to-slate-50 p-4 shadow-[0_12px_30px_rgba(79,70,229,0.08)]">
      <div className="relative z-10">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">Collected rent</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{money(revenue.reduce((sum, item) => sum + item.amount, 0))}</p>
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">This year</span>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="flex min-w-[620px] items-end gap-3">
            {revenue.map((item) => (
              <div key={item.month} className="flex min-w-[42px] flex-1 flex-col items-center gap-2">
                <div className="flex h-28 w-full items-end justify-center rounded-t-xl bg-gradient-to-t from-indigo-500 via-violet-500 to-indigo-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_12px_18px_rgba(79,70,229,0.15)]" style={{ height: `${Math.max(18, (item.amount / maxValue) * 100)}%` }}>
                  <span className="mb-2 text-[10px] font-semibold text-white">{money(item.amount)}</span>
                </div>
                <span className="text-[11px] font-medium text-slate-500">{item.month}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {revenue.map((item, index) => (
            <div key={`${item.month}-meta`} className="rounded-lg border border-slate-200 bg-white/80 px-2 py-1.5">
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: monthColors[index] }} />
                {item.month}
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-800">{money(item.amount)}</p>
            </div>
          ))}
        </div>
        <div className="mt-5 border-t border-slate-200 pt-4">
          <CurrentMonthCalendar embedded />
        </div>
      </div>
    </div>
  );
};

const OwnerQuickActionButton = ({
  label,
  icon: Icon,
  onClick,
  variant = "primary",
  disabled = false,
}: {
  label: string;
  icon: typeof FilePlus2;
  onClick: () => void;
  variant?: "primary" | "secondary";
  disabled?: boolean;
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`${variant === "primary"
      ? "flex items-center gap-1 rounded-lg bg-[#172033] px-3 py-2 text-xs font-semibold text-white"
      : "flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#4662e8] hover:text-[#4662e8]"} disabled:cursor-not-allowed disabled:opacity-50`}
  >
    <Icon size={14} />
    {label}
  </button>
);

const OwnerPanelPage = () => {
  const auth = useAuth();
  const ownerId = auth?.user?.role === "owner" ? auth.user.id : null;
  const navigate = useNavigate();
  const [data, setData] = useState<OwnerDashboardData | null>(null);
  const [section, setSection] = useState<Section>(() => getStoredPanelSection<Section>("owner", "overview"));
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dashboardRefresh, setDashboardRefresh] = useState(0);
  const needsDashboardData = ["overview", "properties", "bookings", "payouts"].includes(section);

  useEffect(() => {
    setStoredPanelSection("owner", section);
  }, [section]);

  useEffect(() => {
    const refreshDashboard = () => setDashboardRefresh((refresh) => refresh + 1);
    window.addEventListener("rooista:dashboard-invalidated", refreshDashboard);
    window.addEventListener("rooista:owner-dashboard-invalidated", refreshDashboard);
    return () => {
      window.removeEventListener("rooista:dashboard-invalidated", refreshDashboard);
      window.removeEventListener("rooista:owner-dashboard-invalidated", refreshDashboard);
    };
  }, []);

  useEffect(() => {
    if (!ownerId || !needsDashboardData) return;
    let active = true;
    getOwnerDashboard(ownerId)
      .then((dashboard) => {
        if (active) {
          setData(dashboard);
          setError(null);
        }
      })
      .catch(() => {
        if (active) setError("We could not load your owner data.");
      });
    return () => {
      active = false;
    };
  }, [ownerId, needsDashboardData, dashboardRefresh]);

  if (!auth || auth.isLoading) return null;
  if (!auth.user) return <Navigate to="/login" replace />;
  if (auth.user.role !== "owner") return <Navigate to="/dashboard" replace />;

  if (error && needsDashboardData && !data) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#f8fafc] p-8 text-center">
      <p role="alert" className="text-sm text-rose-600">{error}</p>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setDashboardRefresh((refresh) => refresh + 1);
        }}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
      >
        Try again
      </button>
    </div>
  );
  if (needsDashboardData && !data) return <BrandLoader label="Loading your owner panel..." />;

  const dashboardData = data as OwnerDashboardData;
  const current = nav.find((item) => item.id === section)?.label || "Overview";
  const choose = (next: Section) => { setSection(next); setOpen(false); };
  const upcomingBookingsCount = dashboardData?.upcoming_bookings?.length ?? 0;
  const sidebar = <aside className="flex h-full w-[238px] shrink-0 flex-col border-r border-slate-200 bg-white"><div className="flex h-[76px] items-center gap-3 border-b border-slate-100 px-5"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff641f] text-white"><Home size={20} /></div><div><p className="text-lg font-bold leading-none text-[#172033]">Rooista</p><p className="mt-1 text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">Owner Panel</p></div></div><div className="px-3 pt-6"><p className="px-3 pb-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Manage</p>{nav.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => choose(id)} className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium ${section === id ? "bg-[#eef2ff] text-[#4662e8]" : "text-slate-600 hover:bg-slate-50"}`}><Icon size={17} />{label}{id === "bookings" && upcomingBookingsCount > 0 && <span className="ml-auto rounded-full bg-[#eef2ff] px-1.5 py-0.5 text-[10px] text-[#4662e8]">{upcomingBookingsCount}</span>}</button>)}</div><div className="mt-auto px-3 pb-5"><button onClick={() => choose("profile")} className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium ${section === "profile" ? "bg-[#eef2ff] text-[#4662e8]" : "text-slate-600 hover:bg-slate-50"}`}><Settings size={17} />Profile Settings</button><button onClick={() => auth.logout()} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-600 hover:bg-slate-50"><LogOut size={17} />Logout</button></div></aside>;

  const atPropertyLimit = (dashboardData?.properties.length ?? 0) >= MAX_PROPERTIES_PER_OWNER;
  return <div className="min-h-screen bg-[#f8fafc] text-[#172033]"><div className="flex min-h-screen">{open && <div className="fixed inset-x-0 bottom-0 top-16 z-40 bg-slate-900/30 lg:hidden" onClick={() => setOpen(false)} />}{open && <button className="fixed right-4 top-20 z-[60] text-slate-700 lg:hidden" onClick={() => setOpen(false)} aria-label="Close navigation"><X size={22} /></button>}<div className={`fixed top-16 bottom-0 left-0 z-50 transition-transform lg:inset-y-0 lg:static lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>{sidebar}</div><main className="min-w-0 flex-1"><div className={section === "leaderboard" || section === "achievements" ? "w-full" : "mx-auto max-w-[1240px] p-5 sm:p-8"}><div className="mb-3 px-5 pt-5 lg:hidden"><button type="button" onClick={() => setOpen(true)} aria-label="Open panel navigation" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700"><Menu size={18} />Panel navigation</button></div>{section !== "payment-generation" && section !== "leaderboard" && section !== "achievements" && <div className="mb-6 flex items-end justify-between gap-4"><div><h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">{section === "overview" ? `Welcome back, ${auth.user.name?.split(" ")[0] || "Owner"}!` : current}</h1><p className="mt-1 text-sm text-slate-500">{section === "overview" ? "Here's what's happening with your properties." : "Manage your Rooista owner account."}</p></div>{section === "overview" && <button type="button" disabled={atPropertyLimit} onClick={() => { if (!atPropertyLimit) navigate("/owner/properties/new"); }} title={atPropertyLimit ? "Maximum of 5 properties reached" : "Add property"} className="hidden items-center gap-2 rounded-lg bg-[#172033] px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50 sm:flex"><FilePlus2 size={15} />Add property</button>}</div>}{error && needsDashboardData && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}{section === "overview" ? <Overview data={dashboardData} choose={choose} navigate={navigate} /> : section === "properties" ? <Properties data={dashboardData} navigate={navigate} /> : section === "rooms" ? <OwnerRoomsPage /> : section === "bookings" ? <Bookings data={dashboardData} /> : section === "payouts" ? <Payouts data={dashboardData} /> : section === "charges" ? <OwnerChargesPage /> : section === "bonuses" ? <OwnerBonusPage /> : section === "reviews" ? <ReviewManagementPage mode="owner" /> : section === "achievements" ? <AchievementsPage role="owner" /> : section === "police-verification" ? <OwnerPoliceVerificationPage /> : section === "leaderboard" ? <OwnerLeaderboardPage /> : section === "payment-generation" ? <PaymentGenerationPage embedded /> : section === "profile" ? <Profile auth={auth} /> : <Empty title="Owner messages" text="Messages will appear here when renters contact you." />}</div></main></div></div>;
};

const Metric = ({ icon, label, value, caption, color }: { icon: React.ReactNode; label: string; value: React.ReactNode; caption?: string; color: string }) => <div className="rounded-xl border border-slate-200 bg-white p-4"><div className={`flex h-9 w-9 items-center justify-center rounded-lg ${color}`}>{icon}</div><p className="mt-4 text-xs text-slate-500">{label}</p><p className="mt-1 text-xl font-bold">{value}</p>{caption ? <p className="mt-1 text-[11px] text-slate-400">{caption}</p> : null}</div>;
const Panel = ({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) => <section className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><h2 className="text-base font-bold">{title}</h2>{action}</div><div className="mt-4">{children}</div></section>;
const Overview = ({ data, choose, navigate }: { data: OwnerDashboardData; choose: (s: Section) => void; navigate: ReturnType<typeof useNavigate> }) => <div className="space-y-5"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><Metric icon={<Building2 size={18} />} label="Total properties" value={data.stats.total_properties} caption="Active properties" color="bg-blue-50 text-blue-600" /><Metric icon={<Home size={18} />} label="Occupied rooms" value={`${data.stats.occupied_rooms}/${data.stats.total_rooms}`} caption={`${data.stats.occupancy_rate}% occupancy`} color="bg-emerald-50 text-emerald-600" /><Metric icon={<CircleDollarSign size={18} />} label="Monthly earnings" value={money(data.stats.monthly_earnings)} color="bg-violet-50 text-violet-600" /><Metric icon={<Gift size={18} />} label="Cashback balance" value={money(data.stats.cashback_balance)} caption="Available rewards" color="bg-amber-50 text-amber-700" /><Metric icon={<Sparkles size={18} />} label="Scratch cards" value={data.stats.scratch_card_count} caption="Ready to reveal" color="bg-emerald-50 text-emerald-700" /><Metric icon={<WalletCards size={18} />} label="Pending payout" value={money(data.stats.pending_payout)} color="bg-orange-50 text-orange-600" /></div><div className="grid gap-5 xl:grid-cols-[1fr_1fr]"><Panel title="Upcoming bookings" action={<button onClick={() => choose("bookings")} className="text-xs font-semibold text-[#4662e8]">View all</button>}>{data.upcoming_bookings.length ? data.upcoming_bookings.slice(0, 4).map((booking) => <BookingRow key={booking.id} booking={booking} />) : <Empty title="No upcoming bookings" text="New renter bookings will appear here." />}</Panel><Panel title="Earnings overview" action={<CircleDollarSign size={19} className="text-[#4662e8]" />}><EarningsOverviewChart payments={data.payments} /></Panel></div><div className="grid gap-5 xl:grid-cols-[1fr_1fr]"><Panel title="Property summary" action={<button onClick={() => choose("properties")} className="text-xs font-semibold text-[#4662e8]">View all</button>}>{data.properties.length ? data.properties.slice(0, 4).map((property) => <div key={property.id} className="flex items-center gap-3 border-b border-slate-100 py-3 last:border-0"><div className="h-12 w-16 overflow-hidden rounded-lg bg-slate-100">{property.cover_image ? <img src={property.cover_image} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-slate-400"><Home size={18} /></div>}</div><div className="flex-1"><p className="text-sm font-semibold">{property.house_name}</p><p className="mt-1 text-xs text-slate-500">{property.city || "Location pending"} Â· {property.room_count} rooms</p></div></div>) : <Empty title="No properties yet" text="Complete onboarding to publish your first property." />}</Panel><Panel title="Quick actions"><div className="grid grid-cols-2 gap-3"><button onClick={() => navigate("/owner/create-room")} className="rounded-lg border border-slate-200 p-4 text-left hover:border-[#4662e8]"><FilePlus2 size={18} className="text-[#4662e8]" /><p className="mt-3 text-sm font-semibold">Add property</p><p className="mt-1 text-xs text-slate-500">List a new room</p></button><button onClick={() => choose("bookings")} className="rounded-lg border border-slate-200 p-4 text-left hover:border-[#4662e8]"><CalendarDays size={18} className="text-emerald-600" /><p className="mt-3 text-sm font-semibold">Bookings</p><p className="mt-1 text-xs text-slate-500">Review requests</p></button></div></Panel></div></div>;
const BookingRow = ({ booking }: { booking: OwnerDashboardData["upcoming_bookings"][number] }) => <div className="flex items-center gap-3 border-b border-slate-100 py-3 last:border-0"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#fff1e9] text-[#f45b1c]"><Home size={17} /></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{booking.property.house_name}</p><p className="mt-1 text-xs text-slate-500">{booking.room_type} · {booking.renter_name}</p></div><div className="text-right"><p className="text-xs font-medium">{booking.start_date}</p><span className={`mt-1 inline-flex rounded-full px-2 py-1 text-[10px] font-semibold capitalize ${statusClass(booking.status)}`}>{booking.status}</span></div></div>;
const Properties = ({ data, navigate }: { data: OwnerDashboardData; navigate: ReturnType<typeof useNavigate> }) => {
  const [selectedProperty, setSelectedProperty] = useState<OwnerDashboardData["properties"][number] | null>(null);
  const atPropertyLimit = data.properties.length >= MAX_PROPERTIES_PER_OWNER;
  const goToAddProperty = () => { if (!atPropertyLimit) navigate("/owner/properties/new"); };
  const goToAddRoom = () => navigate("/owner/rooms/new");

  return (
    <>
      <Panel title="My properties" action={
        <div className="flex flex-wrap items-center gap-2">
          <OwnerQuickActionButton label="Add property" icon={FilePlus2} onClick={goToAddProperty} variant="primary" disabled={atPropertyLimit} />
          <OwnerQuickActionButton label="Add room" icon={Home} onClick={goToAddRoom} variant="secondary" />
        </div>
      }>
        {atPropertyLimit && <p role="status" className="mb-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">You've reached the maximum of 5 properties. Add rooms to your existing properties instead.</p>}
        {data.properties.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.properties.map((property) => <article key={property.id} className="overflow-hidden rounded-xl border border-slate-200"><button type="button" onClick={() => setSelectedProperty(property)} aria-haspopup="dialog" className="block w-full text-left hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4662e8]"><div className="h-36 bg-slate-100">{property.cover_image && <img src={property.cover_image} alt={property.house_name} className="h-full w-full object-cover" />}</div><div className="p-4"><h3 className="font-semibold">{property.house_name}</h3><p className="mt-1 text-xs text-slate-500">{property.city || "Location pending"} · {property.room_count} rooms</p><p className="mt-3 text-xs font-semibold text-[#4662e8]">Property options</p></div></button></article>)}</div> : <Empty title="No properties yet" text="Complete owner verification before publishing a property." />}
      </Panel>
      {selectedProperty && <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/45 p-4" onClick={() => setSelectedProperty(null)}>
        <section role="dialog" aria-modal="true" aria-labelledby="selected-property-title" onClick={(event) => event.stopPropagation()} className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
          <header className="flex items-start justify-between gap-4">
            <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Property options</p><h2 id="selected-property-title" className="mt-1 text-lg font-bold">{selectedProperty.house_name}</h2><p className="mt-1 text-sm text-slate-500">{selectedProperty.city || "Location pending"} · {selectedProperty.room_count} rooms</p></div>
            <button type="button" onClick={() => setSelectedProperty(null)} aria-label="Close property options" className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"><X size={18} /></button>
          </header>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => navigate(`/owner/properties/${selectedProperty.id}/edit`)} className="inline-flex items-center justify-center gap-2 rounded-md bg-[#172033] px-4 py-3 text-sm font-semibold text-white"><Pencil size={16} />Edit property</button>
            <button type="button" onClick={() => navigate(`/owner/rooms?propertyId=${selectedProperty.id}`)} className="inline-flex items-center justify-center gap-2 rounded-md border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:border-slate-400"><DoorOpen size={17} />Edit rooms</button>
          </div>
        </section>
      </div>}
    </>
  );
};
const Bookings = ({ data }: { data: OwnerDashboardData }) => {
  const [bookingFilter, setBookingFilter] = useState<"all" | "pending" | "confirmed" | "cancelled">("all");
  const filteredBookings = bookingFilter === "all"
    ? data.recent_bookings
    : data.recent_bookings.filter((booking) => booking.status === bookingFilter);

  return (
    <Panel title="Booking requests" action={
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "pending", "confirmed", "cancelled"] as const).map((filter) => (
          <button
            key={filter}
            onClick={() => setBookingFilter(filter)}
            className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${bookingFilter === filter ? "border-[#4662e8] bg-[#eef2ff] text-[#4662e8]" : "border-slate-200 bg-white text-slate-500"}`}
          >
            {filter}
          </button>
        ))}
      </div>
    }>
      {filteredBookings.length ? filteredBookings.map((booking) => <BookingRow key={booking.id} booking={booking} />) : <Empty title="No matching bookings" text="Try another status filter for this account." />}
    </Panel>
  );
};
const Payouts = ({ data }: { data: OwnerDashboardData }) => <Panel title="Payouts"><p className="mb-3 text-xs text-slate-500">Showing only owner transfers confirmed as paid by admin after Cashfree settlement.</p>{data.payments.length ? data.payments.map((payment) => <div key={payment.id} className="flex items-center justify-between border-b border-slate-100 py-4 text-sm last:border-0"><div><p className="font-semibold">{payment.property_name}</p><p className="mt-1 text-xs text-slate-500">{payment.renter_name} · Rent {money(payment.gross_amount)} - Commission {money(payment.commission_amount)}</p><p className="mt-1 text-xs text-slate-400">{new Date(payment.created_at).toLocaleDateString("en-IN")}</p></div><div className="text-right"><p className="font-semibold">{money(payment.amount)}</p><span className={`mt-1 inline-flex rounded-full px-2 py-1 text-[10px] font-semibold capitalize ${statusClass(payment.status)}`}>{payment.status}</span></div></div>) : <Empty title="No paid owner transfers" text="A payout appears here only after admin marks the Cashfree settlement paid." />}</Panel>;
const Profile = ({ auth }: { auth: NonNullable<ReturnType<typeof useAuth>> }) => {
  const kycStatus = auth.user?.kyc?.status || "not submitted";
  const statusClass = kycStatus === "verified"
    ? "bg-emerald-50 text-emerald-700"
    : kycStatus === "pending"
      ? "bg-amber-50 text-amber-700"
      : kycStatus === "failed"
        ? "bg-rose-50 text-rose-700"
        : "bg-slate-100 text-slate-600";

  return (
    <Panel title="Profile settings">
      <ProfileContactEditor
        auth={auth}
        helperText="Owner name, phone, and verified email are synced to your property listings."
      />
      <div className="mt-4 max-w-xl">
        <div className="sm:col-span-2">
          <p className="text-sm text-slate-600">KYC status</p>
          <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
            <span className="text-sm capitalize text-slate-700">{kycStatus}</span>
            <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold capitalize ${statusClass}`}>
              {kycStatus}
            </span>
          </div>
        </div>
      </div>
    </Panel>
  );
};
const Empty = ({ title, text }: { title: string; text: string }) => <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-5 py-12 text-center"><p className="text-sm font-semibold text-slate-700">{title}</p><p className="mt-1 text-xs text-slate-500">{text}</p></div>;

export default OwnerPanelPage;
