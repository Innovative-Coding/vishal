import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";

const UserDropdown: React.FC = () => {
  const auth = useAuth();
  const [showName, setShowName] = useState(false);

  const getInitials = (): string => {
    const name = auth?.user?.name;
    if (name) {
      return name
        .split(" ")
        .map((part) => part[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }

    const email = auth?.user?.email || "U";
    return email.charAt(0).toUpperCase();
  };

  const getDisplayName = (): string => {
    return auth?.user?.name || auth?.user?.email || "User";
  };

  return (
    <div className="relative flex flex-col items-center">
      <button
        type="button"
        onClick={() => setShowName((value) => !value)}
        className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-r from-indigo-600 to-blue-600 font-semibold text-white shadow-md transition-all duration-200 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
        aria-label="User menu"
        aria-expanded={showName}
      >
        {getInitials()}
      </button>
      {showName && (
        <span className="absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-md">
          {getDisplayName()}
        </span>
      )}
    </div>
  );
};

export default UserDropdown;
