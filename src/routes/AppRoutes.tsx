import { Routes, Route, Navigate, useParams, useLocation, useSearchParams } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import ProtectedRoute from "@/routes/ProtectedRoute";
import Header from "@/components/header/Header";
import BrandLoader from "@/components/BrandLoader";
import AccountSuspendedPage from "@/pages/UserAuthantication/AccountSuspendedPage";
import { useAuth } from "@/hooks/useAuth";
import type { NavItem } from "@/types/navigation";
import { setLastVisitedPath } from "@/utils/browserCache";

// Lazy load page components
const RoomShowcasePage = lazy(() => import("@/features/houseRender/pages/RoomShowcasePage"));
const RoomListPage = lazy(() => import("@/features/houseRender/pages/RoomListPage"));
const HomePage = lazy(() => import("@/pages/HomePage/index"));
const RoomsPage = lazy(() => import("@/pages/ownerPages/RoomsPage"));
const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const UserPanelPage = lazy(() => import("@/pages/UserPages/UserPanelPage"));
const OwnerPanelPage = lazy(() => import("@/pages/ownerPages/OwnerPanelPage"));
const OwnerRoomsPage = lazy(() => import("@/pages/ownerPages/OwnerRoomsPage"));
const RoomListingWizard = lazy(() => import("@/features/owner/pages/RoomListingWizard"));
const PropertyInformationPage = lazy(() => import("@/features/owner/pages/PropertyInformationPage"));
const PropertyCreatePage = () => <PropertyInformationPage />;
const RoomCreatePage = () => <RoomListingWizard />;
const OwnerOnboardingRoute = () => {
  const [searchParams] = useSearchParams();
  return searchParams.get("mode") === "room" ? <RoomListingWizard /> : <PropertyInformationPage />;
};
const AdminPanelPage = lazy(() => import("@/pages/adminPages/AdminPanelPage"));
const LoginPage = lazy(() => import("@/pages/UserAuthantication/LoginPage"));
const RegisterPage = lazy(() => import("@/pages/UserAuthantication/RegisterPage"));
const ForgotPassword = lazy(() => import("@/pages/UserAuthantication/forgot-password"));
const ResetPasswordPage = lazy(() => import("@/pages/UserAuthantication/ResetPasswordPage"));
const PaymentResultPage = lazy(() => import("@/pages/PaymentResultPage"));
const PaymentGenerationPage = lazy(() => import("@/pages/ownerPages/PaymentGenerationPage"));
const PaymentGenerationControlPage = lazy(() => import("@/pages/adminPages/PaymentGenerationControlPage"));

const LegacyRoomRedirect = () => {
  const { propertyId, roomId } = useParams<{ propertyId: string; roomId: string }>();
  return <Navigate to={`/room/${propertyId}/room/${roomId}`} replace />;
};

const navItems: NavItem[] = [
  { label: "Home", href: "/" },
  { label: "Rooms", href: "/rooms" },
  { label: "Upcoming Rooms", href: "/upcoming-rooms", roles: ["user"] },
  { label: "User Panel", href: "/user-panel", roles: ["user"] },
  { label: "Owner Panel", href: "/owner-panel", roles: ["owner"] },
  { label: "Generate Payment", href: "/owner/payment-generation", roles: ["owner"] },
  { label: "Admin Panel", href: "/admin-panel", roles: ["admin"] },
  { label: "Payment Control", href: "/admin/payment-generation", roles: ["admin"] },
  { label: "Login", href: "/login" },
  { label: "Register", href: "/register" },
];

const AppRoutes = () => {
  const auth = useAuth();
  const location = useLocation();

  useEffect(() => {
    const publicPaths = ["/login", "/register", "/forgot-password", "/reset-password"];
    if (!publicPaths.some((path) => location.pathname === path || location.pathname.startsWith(`${path}/`))) {
      setLastVisitedPath(location.pathname + location.search);
    }
  }, [location.pathname, location.search]);

  // The home page must always remain reachable. Panel navigation stores its
  // own section separately, so restoring a stale full route here is unsafe.

  if (auth?.isSuspended) return <AccountSuspendedPage />;

  return (
    <>
      <Header navItems={navItems} />

      <main className="pt-16">
        <Suspense fallback={
          <BrandLoader label="Loading page..." fullScreen />
        }>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/reset-password/:uid/:token" element={<ResetPasswordPage />} />
            <Route path="/payment/success" element={<ProtectedRoute><PaymentResultPage /></ProtectedRoute>} />

            <Route
              path="/owner/create-room"
              element={
                <ProtectedRoute roles={["owner"]}>
                  <RoomCreatePage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/owner/properties/new"
              element={
                <ProtectedRoute roles={["owner"]}>
                  <PropertyCreatePage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/owner/properties/:propertyId/edit"
              element={
                <ProtectedRoute roles={["owner"]}>
                  <PropertyCreatePage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/owner/rooms/new"
              element={
                <ProtectedRoute roles={["owner"]}>
                  <RoomCreatePage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/owner/rooms/:roomId/edit"
              element={
                <ProtectedRoute roles={["owner"]}>
                  <RoomCreatePage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/owner/onboarding"
              element={
                <ProtectedRoute roles={["owner", "user"]}>
                  <OwnerOnboardingRoute />
                </ProtectedRoute>
              }
            />

            <Route
              path="/room/:propertyId/room/:roomId"
              element={
                <ProtectedRoute>
                  <RoomShowcasePage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/house-render/:propertyId/room/:roomId"
              element={<LegacyRoomRedirect />}
            />

            <Route
              path="/upcoming-rooms/:propertyId/room/:roomId"
              element={
                <ProtectedRoute roles={["user", "owner", "admin"]}>
                  <RoomShowcasePage upcomingOnly />
                </ProtectedRoute>
              }
            />

            <Route path="/rooms" element={<RoomsPage />} />

            <Route
              path="/room-list"
              element={
                <ProtectedRoute roles={["user", "owner", "admin"]}>
                  <RoomListPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/upcoming-rooms"
              element={
                <ProtectedRoute roles={["user"]}>
                  <RoomListPage scheduledOnly />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute roles={["user", "owner", "admin"]}>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/user-panel"
              element={
                <ProtectedRoute roles={["user"]}>
                  <UserPanelPage />
                </ProtectedRoute>
              }
            />

            <Route path="/owner/payment-generation" element={<ProtectedRoute roles={["owner"]}><PaymentGenerationPage /></ProtectedRoute>} />

            <Route path="/dashboard/user" element={<Navigate to="/user-panel" replace />} />

            <Route
              path="/owner-panel"
              element={
                <ProtectedRoute roles={["owner"]}>
                  <OwnerPanelPage />
                </ProtectedRoute>
              }
            />
            <Route path="/owner/rooms" element={<ProtectedRoute roles={["owner"]}><OwnerRoomsPage /></ProtectedRoute>} />

            <Route path="/dashboard/owner" element={<Navigate to="/owner-panel" replace />} />

            <Route
              path="/admin-panel"
              element={
                <ProtectedRoute roles={["admin"]}>
                  <AdminPanelPage />
                </ProtectedRoute>
              }
            />

            <Route path="/admin/payment-generation" element={<ProtectedRoute roles={["admin"]}><PaymentGenerationControlPage /></ProtectedRoute>} />


            <Route path="/" element={<HomePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
    </>
  );
};

export default AppRoutes;
