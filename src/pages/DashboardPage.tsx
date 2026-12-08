import { useAuth } from "@/hooks/useAuth";
import OwnerPanelPage from "@/pages/ownerPages/OwnerPanelPage";
import AdminPanelPage from "@/pages/adminPages/AdminPanelPage";
import UserPanelPage from "@/pages/UserPages/UserPanelPage";

const DashboardPage = () => { 
  const auth = useAuth();

  if (!auth) {
    return null;
  }

  if (auth.isLoading) {
    return <div className="min-h-screen bg-slate-950 p-6 text-slate-300">Loading your panel...</div>;
  }

  if (!auth.user) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
        <p className="text-slate-300">Please log in to view your dashboard.</p>
      </div>
    );
  }

  if (auth.user.role === "owner") {
    return <OwnerPanelPage />;
  }

  if (auth.user.role === "admin") {
    return <AdminPanelPage />;
  }

  return <UserPanelPage />;
};

export default DashboardPage;
