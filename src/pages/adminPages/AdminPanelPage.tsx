import { useEffect, useState } from "react";
import { BedDouble, Building2, CalendarDays, Check, ClipboardCheck, ClipboardList, FileCheck2, LayoutDashboard, LogOut, Menu, MessageSquare, Settings, ShieldAlert, Trophy, Users, WalletCards, X, XCircle } from "lucide-react";
import { Navigate } from "react-router-dom";
import { getAdminDashboardStats, getAdminKyc, updateAdminKycStatus, type AdminDashboardStats, type AdminKycRecord } from "@/api/authApi";
import { getApiErrorMessage } from "@/api/axiosClient";
import { useAuth } from "@/hooks/useAuth";
import { getStoredPanelSection, setStoredPanelSection } from "@/utils/browserCache";
import AdminImagePlans from "./AdminImagePlans";
import AdminRoomAllotment from "./AdminRoomAllotment";
import AdminUsers from "./AdminUsers";
import AdminOwnerPayStatus from "./AdminOwnerPayStatus";
import PaymentGenerationControlPage from "./PaymentGenerationControlPage";
import AdminPaymentReviewPage from "./AdminPaymentReviewPage";
import AdminBonusesPage from "./AdminBonusesPage";
import AdminPlatformControls from "./AdminPlatformControls";
import CurrentMonthCalendar from "@/components/CurrentMonthCalendar";
import ReviewManagementPage from "@/pages/shared/ReviewManagementPage";
import AdminLeaderboardControl from "./AdminLeaderboardControl";
import AdminPoliceVerifications from "./AdminPoliceVerifications";
import ProfileContactEditor from "@/components/ProfileContactEditor";

type Section = "overview" | "kyc" | "users" | "properties" | "bookings" | "rooms" | "onboarding" | "audit" | "allotment" | "subscriptions" | "owner-pay-status" | "payment-control" | "payment-review" | "bonuses" | "reviews" | "leaderboard" | "profile" | "police-verification";
type KycState = { owner_kyc: AdminKycRecord[]; user_kyc: AdminKycRecord[] };

const nav: Array<{ id: Section; label: string; icon: typeof LayoutDashboard }> = [
  { id: "overview", label: "Dashboard", icon: LayoutDashboard },
  { id: "kyc", label: "KYC Review", icon: FileCheck2 },
  { id: "police-verification", label: "Police Verification", icon: ShieldAlert },
  { id: "users", label: "Users & Owners", icon: Users },
  { id: "properties", label: "Properties", icon: Building2 },
  { id: "bookings", label: "Bookings", icon: CalendarDays },
  { id: "rooms", label: "Rooms", icon: BedDouble },
  { id: "onboarding", label: "Owner Onboarding", icon: ClipboardCheck },
  { id: "audit", label: "Audit History", icon: ClipboardList },
  { id: "allotment", label: "Room allotment", icon: Users },
  { id: "subscriptions", label: "Image subscriptions", icon: Settings },
  { id: "owner-pay-status", label: "Owner Pay Status", icon: WalletCards },
  { id: "payment-review", label: "Pending Payments", icon: WalletCards },
  { id: "bonuses", label: "Owner Bonuses", icon: WalletCards },
  { id: "reviews", label: "Reviews & comments", icon: MessageSquare },
  { id: "leaderboard", label: "Leaderboard Control", icon: Trophy },
  { id: "profile", label: "Profile Settings", icon: Settings },
  { id: "payment-control", label: "Payment Control", icon: Settings },
];

const AdminPanelPage = () => {
  const auth = useAuth();
  const adminId = auth?.user?.role === "admin" ? auth.user.id : null;
  const [section, setSection] = useState<Section>(() => {
    const storedSection = getStoredPanelSection<string>("admin", "overview");
    if (storedSection === "listings") return "properties";
    return nav.find((item) => item.id === storedSection)?.id ?? "overview";
  });
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [kyc, setKyc] = useState<KycState>({ owner_kyc: [], user_kyc: [] });
  const [kycLoaded, setKycLoaded] = useState(false);
  const [kycLoading, setKycLoading] = useState(false);
  const [kycError, setKycError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dashboardRefresh, setDashboardRefresh] = useState(0);
  const [dashboardStatsStale, setDashboardStatsStale] = useState(false);
  const [kycRefresh, setKycRefresh] = useState(0);

  useEffect(() => {
    setStoredPanelSection("admin", section);
  }, [section]);

  useEffect(() => {
    const refreshDashboard = () => setDashboardStatsStale(true);
    window.addEventListener("rooista:admin-dashboard-invalidated", refreshDashboard);
    return () => {
      window.removeEventListener("rooista:admin-dashboard-invalidated", refreshDashboard);
    };
  }, []);

  useEffect(() => {
    if (section !== "overview" || !dashboardStatsStale) return;
    setDashboardStatsStale(false);
    setDashboardRefresh((refresh) => refresh + 1);
  }, [dashboardStatsStale, section]);

  useEffect(() => {
    if (!adminId) return;
    let active = true;
    setLoading(true);
    setError(null);

    const loadAdminStats = async () => {
      try {
        const statsResponse = await getAdminDashboardStats(adminId);
        if (active) setStats(statsResponse);
      } catch (requestError) {
        if (active) setError(getApiErrorMessage(requestError, "Unable to load admin data."));
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadAdminStats();
    return () => {
      active = false;
    };
  }, [adminId, dashboardRefresh]);

  useEffect(() => {
    if (!adminId || section !== "kyc") return;
    let active = true;
    setKycLoading(true);
    setKycError(null);

    const loadKyc = async () => {
      try {
        const response = await getAdminKyc(adminId);
        if (active) {
          setKyc(response);
          setKycLoaded(true);
        }
      } catch (requestError) {
        if (active) setKycError(getApiErrorMessage(requestError, "Unable to load KYC records."));
      } finally {
        if (active) setKycLoading(false);
      }
    };

    void loadKyc();
    return () => {
      active = false;
    };
  }, [adminId, section, kycRefresh]);

  if (!auth || auth.isLoading) return null;
  if (!auth.user) return <Navigate to="/login" replace />;
  if (auth.user.role !== "admin") return <Navigate to="/dashboard" replace />;

  const pendingKyc = stats?.pending_kyc ?? 0;
  const choose = (next: Section) => { setSection(next); setMobileOpen(false); };
  const currentLabel = nav.find((item) => item.id === section)?.label || "Dashboard";

  const sidebar = (
    <aside className="flex h-full w-[238px] shrink-0 flex-col bg-[#071a35] text-white">
      <div className="flex h-[76px] items-center gap-3 border-b border-white/10 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff641f]"><LayoutDashboard size={19} /></div>
        <div><p className="text-lg font-bold leading-none">Rooista</p><p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-slate-400">Admin Panel</p></div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pt-6">
        <p className="px-3 pb-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Management</p>
        {nav.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => choose(id)} className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium ${section === id ? "bg-[#5347e8] text-white" : "text-slate-300 hover:bg-white/10"}`}>
            <Icon size={17} />{label}{id === "kyc" && pendingKyc > 0 && <span className="ml-auto rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] text-slate-900">{pendingKyc}</span>}
          </button>
        ))}
      </div>
      <div className="mt-auto px-3 pb-5"><button onClick={() => choose("profile")} className="mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-slate-300 hover:bg-white/10"><Settings size={17} />Profile Settings</button><button onClick={() => auth.logout()} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-slate-300 hover:bg-white/10"><LogOut size={17} />Logout</button></div>
    </aside>
  );

  const overviewStats = stats ?? {
    total_users: 0,
    total_owners: 0,
    total_admins: 0,
    total_properties: 0,
    total_bookings: 0,
    pending_kyc: 0,
    pending_owner_kyc: 0,
    pending_user_kyc: 0,
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#172033]">
      <div className="flex min-h-screen">
        {mobileOpen && <div className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden" onClick={() => setMobileOpen(false)} />}
        {mobileOpen && <button className="fixed right-4 top-20 z-[60] text-slate-700 lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={22} /></button>}
        <div className={`fixed top-16 bottom-0 left-0 z-50 transition-transform lg:inset-y-0 lg:static lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>{sidebar}</div>
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-[1240px] p-5 sm:p-8">
            <div className="mb-3 lg:hidden">
              <button type="button" onClick={() => setMobileOpen(true)} aria-label="Open panel navigation" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
                <Menu size={18} /> Panel navigation
              </button>
            </div>
            <p className="text-xs text-slate-400">Dashboard <span className="px-1">›</span> {currentLabel}</p>
            <div className="mb-6 mt-2">
              <h1 className="text-2xl font-bold sm:text-[28px]">{section === "overview" ? "Admin Overview" : currentLabel}</h1>
              <p className="mt-1 text-sm text-slate-500">Manage users, properties, bookings, rooms, payments, and subscriptions.</p>
            </div>
            {section === "overview" && (loading && !stats
              ? <div role="status" className="py-8 text-sm text-slate-500">Loading overview data...</div>
              : error
                ? <DashboardLoadError message={error} onRetry={() => setDashboardRefresh((refresh) => refresh + 1)} />
                : <Overview stats={overviewStats} pendingKyc={pendingKyc} choose={choose} />)}
            {section === "kyc" && (kycLoading || (!kycLoaded && !kycError)
              ? <div role="status" className="py-8 text-sm text-slate-500">Loading KYC records...</div>
              : kycError
                ? <DashboardLoadError message={kycError} onRetry={() => setKycRefresh((refresh) => refresh + 1)} />
                : <KycReview
                    records={kyc}
                    setRecords={setKyc}
                    onStatusChange={(record) => {
                      setStats((current) => {
                        if (!current) return current;
                        const pendingKey = record.type === "owner" ? "pending_owner_kyc" : "pending_user_kyc";
                        return {
                          ...current,
                          pending_kyc: Math.max(0, current.pending_kyc - 1),
                          [pendingKey]: Math.max(0, current[pendingKey] - 1),
                        };
                      });
                    }}
                  />)}
            {section === "users" && <AdminUsers />}
            {section === "police-verification" && <AdminPoliceVerifications />}
            {section === "properties" && <AdminPlatformControls control="properties" />}
            {section === "bookings" && <AdminPlatformControls control="bookings" />}
            {section === "rooms" && <AdminPlatformControls control="rooms" />}
            {section === "onboarding" && <AdminPlatformControls control="onboarding" />}
            {section === "audit" && <AdminPlatformControls control="audit" />}
            {section === "allotment" && <AdminRoomAllotment />}
            {section === "subscriptions" && <AdminImagePlans />}
            {section === "owner-pay-status" && <AdminOwnerPayStatus />}
            {section === "payment-review" && <AdminPaymentReviewPage />}
            {section === "bonuses" && <AdminBonusesPage />}
            {section === "reviews" && <ReviewManagementPage mode="admin" />}
            {section === "leaderboard" && <AdminLeaderboardControl />}
            {section === "profile" && <Panel title="Profile settings"><ProfileContactEditor auth={auth} helperText="Admin name, phone, and verified email are controlled from this secure profile editor." /></Panel>}
            {section === "payment-control" && <PaymentGenerationControlPage />}
          </div>
        </main>
      </div>
    </div>
  );
};

const Overview = ({ stats, pendingKyc, choose }: { stats: AdminDashboardStats; pendingKyc: number; choose: (section: Section) => void }) => (
  <div className="space-y-5"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"><Metric label="Total users" value={stats.total_users} caption="All accounts" color="bg-blue-50 text-blue-600" /><Metric label="Owners" value={stats.total_owners} caption="Property owners" color="bg-violet-50 text-violet-600" /><Metric label="Properties" value={stats.total_properties} caption="Published records" color="bg-emerald-50 text-emerald-600" /><Metric label="Bookings" value={stats.total_bookings} caption="All reservations" color="bg-orange-50 text-orange-600" /><Metric label="Pending KYC" value={pendingKyc} caption="Requires action" color="bg-amber-50 text-amber-600" /></div><div className="grid gap-5 xl:grid-cols-2"><Panel title="Review queue" action={<button onClick={() => choose("kyc")} className="text-xs font-semibold text-[#5347e8]">View queue</button>}><Queue label="Pending owner KYC" value={stats.pending_owner_kyc} /><Queue label="Pending user KYC" value={stats.pending_user_kyc} /><Queue label="Administrators" value={stats.total_admins} /></Panel><Panel title="Platform health"><Health text="Admin API services operational" icon={<Check size={19} />} /><Health text="Admin role protection enabled" icon={<ShieldAlert size={19} />} /></Panel></div><Panel title="Quick actions"><div className="grid gap-3 sm:grid-cols-3"><QuickAction title="Review KYC" text="Process identity checks" onClick={() => choose("kyc")} /><QuickAction title="Review listings" text="Moderate property content" onClick={() => choose("properties")} /><QuickAction title="Users and owners" text="View platform accounts" onClick={() => choose("users")} /></div></Panel><CurrentMonthCalendar /></div>
);

const DashboardLoadError = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div className="flex flex-col items-start gap-3 py-8">
    <p role="alert" className="text-sm text-rose-600">{message}</p>
    <button
      type="button"
      onClick={onRetry}
      className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
    >
      Try again
    </button>
  </div>
);

const KycReview = ({
  records,
  setRecords,
  onStatusChange,
}: {
  records: KycState;
  setRecords: (records: KycState) => void;
  onStatusChange: (record: AdminKycRecord & { type: "owner" | "user" }) => void;
}) => {
  const combined = [
    ...records.owner_kyc.map((record) => ({ ...record, type: "owner" as const })),
    ...records.user_kyc.map((record) => ({ ...record, type: "user" as const })),
  ];

  const update = async (
    record: AdminKycRecord & { type: "owner" | "user" },
    nextStatus: AdminKycRecord["status"],
  ) => {
    if (!record.user_id) return;
    const rejectionReason = nextStatus === "failed"
      ? window.prompt("Enter the rejection reason:", record.rejection_reason || "")?.trim()
      : undefined;
    if (nextStatus === "failed" && !rejectionReason) return;

    await updateAdminKycStatus(record.user_id, nextStatus, record.type, rejectionReason);
    setRecords({
      owner_kyc: records.owner_kyc.map((item) => (
        item.id === record.id && record.type === "owner" ? { ...item, status: nextStatus } : item
      )),
      user_kyc: records.user_kyc.map((item) => (
        item.id === record.id && record.type === "user"
          ? { ...item, status: nextStatus, rejection_reason: rejectionReason }
          : item
      )),
    });
    if (record.status === "pending" && nextStatus !== "pending") onStatusChange(record);
  };

  return (
    <Panel title="KYC review queue">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs text-slate-500">
            <tr><th className="px-3 py-3">User</th><th className="px-3 py-3">Type</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Actions</th></tr>
          </thead>
          <tbody>
            {combined.map((record) => (
              <tr key={`${record.type}-${record.id}`} className="border-b border-slate-100">
                <td className="px-3 py-4 font-medium">User #{record.user_id ?? "Unknown"}</td>
                <td className="px-3 py-4 capitalize">{record.type} KYC</td>
                <td className="px-3 py-4">
                  <span className={`rounded-full px-2 py-1 text-[10px] font-semibold capitalize ${record.status === "pending" ? "bg-amber-50 text-amber-700" : record.status === "verified" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                    {record.status}
                  </span>
                </td>
                <td className="px-3 py-4">
                  {record.status === "pending" ? (
                    <div className="flex gap-2">
                      <button onClick={() => void update(record, "verified")} aria-label="Approve KYC" className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-emerald-700"><Check size={13} /></button>
                      <button onClick={() => void update(record, "failed")} aria-label="Reject KYC" className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-rose-700"><XCircle size={13} /></button>
                    </div>
                  ) : <span className="text-xs text-slate-400">Reviewed</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {combined.length === 0 && <p className="py-12 text-center text-sm text-slate-500">No KYC submissions found.</p>}
      </div>
    </Panel>
  );
};

const Metric = ({ label, value, caption, color }: { label: string; value: React.ReactNode; caption: string; color: string }) => <div className="rounded-xl border border-slate-200 bg-white p-4"><div className={`h-2 w-10 rounded-full ${color}`} /><p className="mt-4 text-xs text-slate-500">{label}</p><p className="mt-1 text-xl font-bold">{value}</p><p className="mt-1 text-[11px] text-slate-400">{caption}</p></div>;
const Panel = ({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) => <section className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><h2 className="text-base font-bold">{title}</h2>{action}</div><div className="mt-4">{children}</div></section>;
const Queue = ({ label, value }: { label: string; value: number }) => <div className="flex items-center justify-between border-b border-slate-100 py-4 last:border-0"><span className="text-sm text-slate-600">{label}</span><span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">{value}</span></div>;
const Health = ({ text, icon }: { text: string; icon: React.ReactNode }) => <div className="mb-3 flex items-center gap-3 rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800 last:mb-0">{icon}{text}</div>;
const QuickAction = ({ title, text, onClick }: { title: string; text: string; onClick: () => void }) => <button onClick={onClick} className="rounded-xl border border-slate-200 p-4 text-left hover:border-[#5347e8]"><span className="block text-sm font-semibold">{title}</span><span className="mt-1 block text-xs text-slate-500">{text}</span></button>;
export default AdminPanelPage;
