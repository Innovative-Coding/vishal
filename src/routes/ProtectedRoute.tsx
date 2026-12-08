import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import BrandLoader from "@/components/BrandLoader";

interface ProtectedRouteProps {
  children: ReactNode;
  roles?: Array<"user" | "owner" | "admin">;
}

const ProtectedRoute = ({ children, roles }: ProtectedRouteProps) => {
  const auth = useAuth();

  if (auth?.isLoading) {
    return <BrandLoader label="Checking your session..." fullScreen />;
  }

  if (!auth?.accessToken) {
    return <Navigate to="/login" replace />;
  }

  if (!auth.user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(auth.user.role)) {
    const roleHome = {
      admin: "/admin-panel",
      owner: "/owner-panel",
      user: "/user-panel",
    } as const;
    return <Navigate to={roleHome[auth.user.role]} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
