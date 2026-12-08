let accessToken: string | null = null;
const listeners = new Set<(token: string | null) => void>();
const sessionHintKey = "rooista:session-hint";

export const getAccessToken = () => accessToken;

export const hasSessionHint = () => {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(sessionHintKey) === "1";
  } catch {
    return false;
  }
};

export const setSessionHint = (hasSession: boolean) => {
  try {
    if (typeof window === "undefined") return;
    if (hasSession) window.localStorage.setItem(sessionHintKey, "1");
    else window.localStorage.removeItem(sessionHintKey);
  } catch {
    // The hint is an optimization only; authentication remains server-validated.
  }
};

export const setAccessToken = (token: string | null) => {
  accessToken = token;
  listeners.forEach((listener) => listener(token));
};

export const subscribeAccessToken = (listener: (token: string | null) => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};