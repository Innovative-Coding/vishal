import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import UserDashboardPage from "./UserDashboardPage";

const UserPanelPage = () => {
	const auth = useAuth();

	if (!auth) return null;
	if (auth.isLoading) return <div className="min-h-screen bg-slate-950 p-6 text-slate-300">Loading your panel...</div>;
	if (!auth.user) return <Navigate to="/login" replace />;
	if (auth.user.role !== "user") return <Navigate to="/dashboard" replace />;

	return <UserDashboardPage />;
};

export default UserPanelPage;
