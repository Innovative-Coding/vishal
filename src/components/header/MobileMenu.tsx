import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import type { NavItem } from "@/types/navigation";

interface MobileMenuProps {
  navItems: NavItem[];
  isAuthenticated?: boolean;
  signedInLabel?: string;
  onLogout?: () => void;
}

const MobileMenu: React.FC<MobileMenuProps> = ({
  navItems,
  isAuthenticated = false,
  signedInLabel,
  onLogout,
}) => {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  const isActive = (href: string) => href === "/"
    ? location.pathname === "/"
    : location.pathname === href || location.pathname.startsWith(`${href}/`);

  const handleLogout = () => {
    setOpen(false);
    onLogout?.();
  };

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`inline-flex items-center justify-center rounded-md p-2 text-gray-700 hover:text-indigo-600 hover:bg-gray-100 transition-all ${
          open ? "bg-gray-100" : ""
        }`}
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={open}
        aria-controls="mobile-primary-navigation"
      >
        <svg
          className="h-6 w-6"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          {open ? (
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          ) : (
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 6h16M4 12h16M4 18h16"
            />
          )}
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.15 }}
            className="absolute top-16 left-0 right-0 bg-white shadow-lg border-b border-gray-200 z-40"
          >
            <div id="mobile-primary-navigation" className="flex flex-col">
              {isAuthenticated && (
                <div className="bg-gradient-to-r from-indigo-50 to-blue-50 px-4 py-3 border-b border-gray-200">
                  <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    Signed in as
                  </p>
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {signedInLabel || "Your account"}
                  </p>
                </div>
              )}

              <nav aria-label="Primary mobile navigation" className="space-y-1 px-2 py-2">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    to={item.href}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={`block px-3 py-2 rounded-md text-base font-medium transition-colors ${
                      isActive(item.href)
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-gray-700 hover:text-indigo-600 hover:bg-indigo-50"
                    }`}
                    onClick={() => setOpen(false)}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>

              {isAuthenticated && (
                <div className="border-t border-gray-200 px-2 py-2">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full rounded-md bg-red-50 px-3 py-2 text-base font-medium text-red-600 hover:bg-red-100 transition-colors text-left"
                  >
                    Logout
                  </button>
                </div>
              )}

              {!isAuthenticated && (
                <div className="border-t border-gray-200 px-2 py-2 space-y-2">
                  <Link
                    to="/login"
                    className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                    onClick={() => setOpen(false)}
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    className="block px-3 py-2 rounded-md text-base font-medium text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:shadow-lg transition-all text-center"
                    onClick={() => setOpen(false)}
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MobileMenu;

