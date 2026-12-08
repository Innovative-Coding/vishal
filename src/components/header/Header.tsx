import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { LogOut } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/hooks/useAuth";
import type { NavItem } from "@/types/navigation";
import { BRAND_LOGO_URL } from "@/assets/brandImages";
import UserDropdown from "./UserDropdown";
import MobileMenu from "./MobileMenu";
import "./header.css";

interface HeaderProps {
  navItems: NavItem[];
}

const uniqueNavItems = (items: NavItem[]) => {
  const seenHrefs = new Set<string>();
  return items.filter((item) => {
    if (seenHrefs.has(item.href)) return false;
    seenHrefs.add(item.href);
    return true;
  });
};

const panelNavigation = {
  user: { label: "User Panel", href: "/user-panel" },
  owner: { label: "Owner Panel", href: "/owner-panel" },
  admin: { label: "Admin Panel", href: "/admin-panel" },
} as const;

const Header: React.FC<HeaderProps> = ({ navItems }) => {
  const [logoLoaded, setLogoLoaded] = useState(true);
  const auth = useAuth();
  const isAuthenticated = !!auth?.user;
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 0);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const isActive = (href: string) => href === "/"
    ? location.pathname === "/"
    : location.pathname === href || location.pathname.startsWith(`${href}/`);

  const handleLogout = () => {
    auth?.logout?.();
  };

  const confirmLogout = () => {
    toast(
      (t) => (
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
          <p className="text-sm font-medium text-slate-700">Do you want to log out?</p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                toast.dismiss(t.id);
                handleLogout();
              }}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => toast.dismiss(t.id)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              No
            </button>
          </div>
        </div>
      ),
      {
        duration: Infinity,
        position: "top-right",
      },
    );
  };

  const visibleNavItems = uniqueNavItems(navItems.filter(
    (item) => !item.roles || (auth?.user ? item.roles.includes(auth.user.role) : false),
  ));

  const userPanelNavigation = auth?.user
    ? panelNavigation[auth.user.role]
    : null;
  const authenticatedNavigation = userPanelNavigation
    ? uniqueNavItems([
        userPanelNavigation,
        ...visibleNavItems.filter(
          (item) =>
            item.href !== userPanelNavigation.href
            && item.href !== "/login"
            && item.href !== "/register",
        ),
      ])
    : visibleNavItems;

  return (
    <motion.header
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className={`fixed top-0 left-0 w-full z-50 transition-all duration-300 ${
        scrolled
          ? "bg-white/95 backdrop-blur-md shadow-md border-b border-gray-200"
          : "bg-white/80 backdrop-blur border-b border-gray-100"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <div className="flex-shrink-0">
            <button
              onClick={() => navigate("/")}
              className="flex items-center gap-2 hover:opacity-80 transition-opacity"
              aria-label="Home"
            >
              {logoLoaded ? (
                <img
                  src={BRAND_LOGO_URL}
                  alt="Rooista logo"
                  className="h-14 w-auto"
                  loading="lazy"
                  decoding="async"
                  onError={() => {
                    setLogoLoaded(false);
                  }}
                />
              ) : (
                <span className="text-xl font-bold bg-gradient-to-r from-indigo-600 to-blue-600 bg-clip-text text-transparent">
                  Rooista
                </span>
              )}
            </button>
          </div>

          {/* Desktop Navigation */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            {(isAuthenticated ? authenticatedNavigation : visibleNavItems).map((item) => (
              <Link
                key={item.href}
                to={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-all duration-200 relative group ${
                  isActive(item.href)
                    ? "text-indigo-600"
                    : "text-gray-700 hover:text-indigo-600"
                }`}
              >
                {item.label}
                {isActive(item.href) && (
                  <span className="absolute bottom-1 left-0 w-full h-0.5 bg-gradient-to-r from-indigo-600 to-blue-600 rounded-full"></span>
                )}
              </Link>
            ))}
          </nav>

          {/* Right Section */}
          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <>
                <UserDropdown />
                <button
                  type="button"
                  onClick={confirmLogout}
                  className="hidden h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-red-50 hover:text-red-600 focus:outline-none focus:ring-2 focus:ring-red-300 md:flex"
                  aria-label="Logout"
                  title="Logout"
                >
                  <LogOut size={19} />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:text-indigo-600 md:inline-block"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="hidden rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2 text-sm font-semibold text-white transition-all duration-200 hover:shadow-lg hover:shadow-indigo-500/50 md:inline-flex"
                >
                  Register
                </Link>
              </>
            )}

            {/* Mobile Menu */}
            <MobileMenu
              navItems={isAuthenticated ? authenticatedNavigation : visibleNavItems}
              isAuthenticated={isAuthenticated}
              signedInLabel={auth?.user?.name || auth?.user?.email}
              onLogout={handleLogout}
            />
          </div>
        </div>
      </div>
    </motion.header>
  );
};

export default Header;
