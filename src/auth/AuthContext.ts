import { createContext } from "react";

export type UserProfile = {
  id: number;
  name?: string;
  email: string;
  phone: string;
  role: "user" | "owner" | "admin";
  created_at?: string;
  name_changed_at?: string | null;
  kyc?: {
    status: "pending" | "verified" | "failed";
    id_proof_url?: string;
    address_proof_url?: string;
    additional_doc_url?: string;
  } | null;
};

export interface AuthContextType {
  user: UserProfile | null;
  accessToken: string | null;
  isLoading: boolean;
  isSuspended: boolean;
  login: (tokens: { access: string }, user?: UserProfile) => void;
  logout: () => Promise<void>;
  setUser: (user: UserProfile | null) => void;
  clearSuspension: () => void;
}

export const AuthContext = createContext<AuthContextType | null>(null);
