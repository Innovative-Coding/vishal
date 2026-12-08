import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { AuthContext, type UserProfile } from "@/auth/AuthContext";
import { getProfile, logoutUser } from "@/api/authApi";
import { isAccountSuspendedError, refreshAccessToken } from "@/api/axiosClient";
import {
  getAccessToken,
  hasSessionHint,
  setAccessToken,
  setSessionHint,
  subscribeAccessToken,
} from "@/auth/accessToken";
import { clearAllCachedValues } from "@/utils/browserCache";
import { clearPrivateLocalCache, clearPrivateLocalCacheForScope } from "@/cache/localCache";

interface AuthProviderProps {
  children: ReactNode;
}

const PRIVATE_LOCAL_DRAFT_PREFIXES = [
  "rooista:owner-room-draft:",
  "rooista:owner-property-draft:",
  "rooista:police-verification-owner-draft:",
];

const clearPrivateLocalDrafts = () => {
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (PRIVATE_LOCAL_DRAFT_PREFIXES.some((prefix) => key.startsWith(prefix))) {
        window.localStorage.removeItem(key);
      }
    }
  } catch (error) {
    console.warn("Unable to clear private local drafts.", error);
  }
};

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [accessToken, setCurrentAccessToken] = useState<string | null>(getAccessToken());
  const [isLoading, setIsLoading] = useState(true);
  const [isSuspended, setIsSuspended] = useState(false);

  const login = (tokens: { access: string }, profile?: UserProfile) => {
    clearAllCachedValues();
    if (profile && user && (profile.id !== user.id || profile.role !== user.role)) {
      clearPrivateLocalDrafts();
      void clearPrivateLocalCacheForScope({ role: user.role, accountId: user.id });
    }
    setSessionHint(true);
    setAccessToken(tokens.access);
    setIsSuspended(false);
    if (profile) setUser(profile);
    setIsLoading(false);
  };

  const clearSuspension = () => setIsSuspended(false);

  const logout = async () => {
    clearPrivateLocalDrafts();
    try {
      await logoutUser();
    } catch {
      // Clear the in-memory session even if the server cannot be reached.
    } finally {
      clearAllCachedValues();
      await clearPrivateLocalCache();
      setSessionHint(false);
      setAccessToken(null);
      setUser(null);
      setIsSuspended(false);
      setIsLoading(false);
      window.location.replace("/login");
    }
  };

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeAccessToken(setCurrentAccessToken);
    const clearLegacyAuthStorage = () => {
      try {
        for (const key of ["access_token", "refresh_token", "rooista:user-profile", "rooista.savedRooms", "user_email"]) {
          localStorage.removeItem(key);
        }
        for (const key of Object.keys(localStorage)) {
          const isUiPreference = key === "rooista:last-visited-path"
            || key === "rooista:session-hint"
            || key.startsWith("rooista:panel-section:");
          const isSavedRoomIds = key === "rooista.savedRoomIds";
          const isPrivateLocalDraft = PRIVATE_LOCAL_DRAFT_PREFIXES.some((prefix) => key.startsWith(prefix));
          if (key.startsWith("rooista:") && !isUiPreference && !isSavedRoomIds && !isPrivateLocalDraft) {
            localStorage.removeItem(key);
          }
        }
      } catch {
        // Storage can be disabled; the session is still held in memory.
      }
    };
    const onSessionExpired = () => {
      clearPrivateLocalDrafts();
      clearAllCachedValues();
      void clearPrivateLocalCache();
      setSessionHint(false);
      setUser(null);
      setCurrentAccessToken(null);
    };
    const onAccountSuspended = () => {
      clearPrivateLocalDrafts();
      clearAllCachedValues();
      void clearPrivateLocalCache();
      setSessionHint(false);
      setAccessToken(null);
      setUser(null);
      setIsSuspended(true);
    };
    const onPrivateCacheCleared = (event: Event) => {
      const detail = (event as CustomEvent<{ scope?: string }>).detail;
      if (detail?.scope !== "private") return;
      clearPrivateLocalDrafts();
      clearAllCachedValues();
      setSessionHint(false);
      setAccessToken(null);
      setUser(null);
    };
    clearLegacyAuthStorage();
    window.addEventListener("auth:session-expired", onSessionExpired);
    window.addEventListener("auth:account-suspended", onAccountSuspended);
    window.addEventListener("rooista:local-cache-updated", onPrivateCacheCleared);

    const initializeSession = async () => {
      try {
        if (!hasSessionHint()) return;
        await refreshAccessToken();
        if (!active) return;
        const data = await getProfile();
        if (active) setUser(data);
      } catch (error) {
        if (active) {
          void clearPrivateLocalCache();
          setSessionHint(false);
          setAccessToken(null);
          setUser(null);
          if (isAccountSuspendedError(error)) setIsSuspended(true);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void initializeSession();
    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener("auth:session-expired", onSessionExpired);
      window.removeEventListener("auth:account-suspended", onAccountSuspended);
      window.removeEventListener("rooista:local-cache-updated", onPrivateCacheCleared);
    };
  }, []);

  return (
    <AuthContext.Provider value={{ user, accessToken, isLoading, isSuspended, login, logout, setUser, clearSuspension }}>
      {children}
    </AuthContext.Provider>
  );
};
