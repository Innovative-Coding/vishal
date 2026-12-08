import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { getApiErrorMessage } from "@/api/axiosClient";
import {
  requestContactOtp,
  updateProfile,
  verifyContactOtp,
} from "@/api/authApi";
import type { AuthContextType } from "@/auth/AuthContext";

type Props = {
  auth: AuthContextType;
  helperText?: string;
};

type ContactChangeMode = "phone" | "email" | "both";

const OTP_RESEND_COOLDOWN_SECONDS = 60;
const currentTimeMs = () => Date.now();
const formatCountdown = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const ProfileContactEditor = ({ auth, helperText }: Props) => {
  const [name, setName] = useState(auth.user?.name || "");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [registeredEmailOtp, setRegisteredEmailOtp] = useState("");
  const [editingContacts, setEditingContacts] = useState(false);
  const [contactChangeMode, setContactChangeMode] = useState<ContactChangeMode>("phone");
  const [saving, setSaving] = useState(false);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [resendAvailableAt, setResendAvailableAt] = useState<number | null>(null);
  const [clockNow, setClockNow] = useState(0);
  const authReady = !auth.isLoading && Boolean(auth.accessToken) && Boolean(auth.user);

  useEffect(() => {
    setName(auth.user?.name || "");
    setNewEmail("");
    setNewPhone("");
    setChallengeId(null);
    setRegisteredEmailOtp("");
    setEditingContacts(false);
    setContactChangeMode("phone");
    setExpiresAt(null);
    setResendAvailableAt(null);
  }, [auth.user?.id, auth.user?.name, auth.user?.email, auth.user?.phone]);

  useEffect(() => {
    if (!challengeId) return undefined;
    const timer = window.setInterval(() => setClockNow(currentTimeMs()), 1000);
    return () => window.clearInterval(timer);
  }, [challengeId]);

  const phoneChanged = Boolean(
    auth.user
    && (contactChangeMode === "phone" || contactChangeMode === "both")
    && newPhone.trim() !== ""
    && newPhone.trim() !== auth.user.phone,
  );
  const emailChanged = Boolean(
    auth.user
    && (contactChangeMode === "email" || contactChangeMode === "both")
    && newEmail.trim() !== ""
    && newEmail.trim().toLowerCase() !== auth.user.email.toLowerCase(),
  );
  const contactChanged = phoneChanged || emailChanged;
  const nameChangeAvailableAt = auth.user?.name_changed_at
    ? new Date(new Date(auth.user.name_changed_at).getTime() + 60 * 24 * 60 * 60 * 1000)
    : null;
  const nameChangeLocked = Boolean(nameChangeAvailableAt && nameChangeAvailableAt.getTime() > Date.now());

  const sendCodes = async () => {
    if (!authReady) {
      toast.error("Please wait while your secure session is restored.");
      return;
    }
    if (
      (contactChangeMode === "email" || contactChangeMode === "both")
      && (!newEmail.trim()
        || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim()))
    ) {
      toast.error("Enter a valid new email address.");
      return;
    }
    if (
      (contactChangeMode === "phone" || contactChangeMode === "both")
      && !/^\d{10}$/.test(newPhone.trim())
    ) {
      toast.error("Enter a 10-digit phone number.");
      return;
    }
    setSaving(true);
    try {
      const challenge = await requestContactOtp({
        email: (contactChangeMode === "email" || contactChangeMode === "both")
          ? newEmail.trim().toLowerCase()
          : auth.user?.email ?? "",
        phone: (contactChangeMode === "phone" || contactChangeMode === "both")
          ? newPhone.trim()
          : auth.user?.phone ?? "",
      });
      const now = currentTimeMs();
      setChallengeId(challenge.challenge_id);
      setRegisteredEmailOtp("");
      setExpiresAt(now + challenge.expires_in * 1000);
      setResendAvailableAt(now + OTP_RESEND_COOLDOWN_SECONDS * 1000);
      setClockNow(now);
      toast.success(`A verification code was sent to ${auth.user?.email}.`);
    } catch (requestError) {
      toast.error(getApiErrorMessage(requestError, "Unable to send verification codes."));
    } finally {
      setSaving(false);
    }
  };

  const saveName = async () => {
    if (!authReady) {
      toast.error("Please wait while your secure session is restored.");
      return;
    }
    const nextName = name.trim();
    if (nextName.length < 2) {
      toast.error("Name must contain at least 2 characters.");
      return;
    }
    if (nextName.length > 100) {
      toast.error("Name cannot exceed 100 characters.");
      return;
    }
    if (/\d/.test(nextName)) {
      toast.error("Name cannot contain numbers.");
      return;
    }
    if (/<|>|\{|\}|;|https?:\/\/|\s{2,}/i.test(nextName)) {
      toast.error("Name contains unsupported characters.");
      return;
    }
    if (nameChangeLocked) {
      toast.error(`You can change your name again on ${nameChangeAvailableAt?.toLocaleDateString()}.`);
      return;
    }
    setSaving(true);
    try {
      const user = await updateProfile({ name: nextName });
      auth.setUser(user);
      toast.success("Name updated successfully.");
    } catch (requestError) {
      toast.error(getApiErrorMessage(requestError, "Unable to update name."));
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (!authReady) {
      toast.error("Please wait while your secure session is restored.");
      return;
    }
    setSaving(true);
    try {
      if (challengeId) {
        if (expiresAt !== null && currentTimeMs() >= expiresAt) {
          toast.error("The verification code expired. Request new codes to continue.");
          return;
        }
        if (!/^\d{6}$/.test(registeredEmailOtp)) {
          toast.error("Enter the 6-digit code sent to your registered email.");
          return;
        }
        const user = await verifyContactOtp({
          challenge_id: challengeId,
          email: (contactChangeMode === "email" || contactChangeMode === "both")
            ? newEmail.trim().toLowerCase()
            : auth.user?.email ?? "",
          phone: (contactChangeMode === "phone" || contactChangeMode === "both")
            ? newPhone.trim()
            : auth.user?.phone ?? "",
          registered_email_otp: registeredEmailOtp,
        });
        auth.setUser(user);
        setChallengeId(null);
        setEditingContacts(false);
        setRegisteredEmailOtp("");
        setExpiresAt(null);
        setResendAvailableAt(null);
        toast.success(
          user.role === "owner"
            ? "Verified contact details updated and synced to your properties."
            : "Verified contact details updated successfully.",
        );
        return;
      }

      if (!editingContacts) {
        setEditingContacts(true);
        return;
      }

      if (contactChanged) {
        await sendCodes();
        return;
      }

      toast.error("Choose an email or phone change before saving contacts.");
    } catch (requestError) {
      toast.error(getApiErrorMessage(requestError, "Unable to update profile."));
    } finally {
      setSaving(false);
    }
  };

  const cancelContactEdit = () => {
    setNewEmail("");
    setNewPhone("");
    setChallengeId(null);
    setRegisteredEmailOtp("");
    setExpiresAt(null);
    setResendAvailableAt(null);
    setEditingContacts(false);
    setContactChangeMode("phone");
  };

  const secondsUntilExpiry = Math.max(0, Math.ceil(((expiresAt ?? clockNow) - clockNow) / 1000));
  const secondsUntilResend = Math.max(0, Math.ceil(((resendAvailableAt ?? clockNow) - clockNow) / 1000));

  return (
    <div className="grid max-w-xl gap-4 sm:grid-cols-2">
      <section className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 sm:col-span-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">Update name</h3>
            <p className="mt-1 text-xs text-slate-500">One name change is allowed every 60 days.</p>
          </div>
        </div>
        <label className="mt-3 block text-sm text-slate-600">
          Name
          <input
            value={name}
            maxLength={100}
            disabled={nameChangeLocked}
            onChange={(event) => setName(event.target.value)}
            className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
          />
        </label>
        {nameChangeLocked && nameChangeAvailableAt && (
          <p className="mt-2 text-xs text-amber-700">
            Available again on {nameChangeAvailableAt.toLocaleDateString()}.
          </p>
        )}
        <button
          type="button"
          onClick={() => void saveName()}
          disabled={saving || !authReady || nameChangeLocked || name.trim() === (auth.user?.name || "").trim()}
          className="mt-3 rounded-lg bg-[#172033] px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          Save name
        </button>
      </section>
      <fieldset className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 text-sm text-slate-600 sm:col-span-2">
        <legend className="mb-2 font-medium">What do you want to change?</legend>
        <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-1">
          {([
            ["phone", "Phone only"],
            ["email", "Email only"],
            ["both", "Both"],
          ] as const).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              aria-pressed={contactChangeMode === mode}
              disabled={Boolean(challengeId)}
              onClick={() => {
                setContactChangeMode(mode);
                setEditingContacts(true);
                setNewEmail(mode === "phone" ? "" : newEmail);
              }}
              className={`rounded-md px-2 py-2 text-xs font-semibold transition sm:text-sm ${
                contactChangeMode === mode
                  ? "bg-[#172033] text-white shadow-sm"
                  : "text-slate-600 hover:bg-white"
              } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="text-sm text-slate-600">
        Previous phone number
        <input
          type="tel"
          inputMode="numeric"
          maxLength={10}
          readOnly
          value={auth.user?.phone || ""}
          className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-500"
        />
      </label>
      {editingContacts && (contactChangeMode === "phone" || contactChangeMode === "both") && (
        <label className="text-sm text-slate-600 sm:col-span-2">
          New phone number
          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            readOnly={Boolean(challengeId)}
            value={newPhone}
            onChange={(event) => setNewPhone(event.target.value.replace(/\D/g, ""))}
            placeholder="Enter 10-digit phone number"
            className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm read-only:bg-slate-50 read-only:text-slate-500"
          />
        </label>
      )}
      <label className="text-sm text-slate-600 sm:col-span-2">
        Registered email
        <input
          type="email"
          autoComplete="email"
          readOnly
          value={auth.user?.email || ""}
          className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm read-only:bg-slate-50 read-only:text-slate-500"
        />
      </label>
      {editingContacts && (contactChangeMode === "email" || contactChangeMode === "both") && (
        <label className="text-sm text-slate-600 sm:col-span-2">
          New email address
          <input
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            readOnly={Boolean(challengeId)}
            value={newEmail}
            onChange={(event) => setNewEmail(event.target.value)}
            className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm read-only:bg-slate-50 read-only:text-slate-500"
          />
        </label>
      )}
      {editingContacts && (contactChangeMode === "email" || contactChangeMode === "both") && (
        <p className="text-xs text-slate-500 sm:col-span-2">
          Verification is sent to your registered email: <span className="font-semibold text-slate-700">{auth.user?.email}</span>
        </p>
      )}
      {helperText && <p className="text-xs text-slate-500 sm:col-span-2">{helperText}</p>}
      {challengeId && (
        <section aria-labelledby="contact-otp-heading" className="rounded-xl border border-orange-200 bg-orange-50/70 p-4 sm:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 id="contact-otp-heading" className="text-sm font-semibold text-slate-800">Verify this contact change</h3>
              <p className="mt-1 text-xs leading-5 text-slate-600">
                Enter the code sent to your registered email. No code will be sent to the new address.
              </p>
            </div>
            <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-600">
              {secondsUntilExpiry ? `${formatCountdown(secondsUntilExpiry)} left` : "Expired"}
            </span>
          </div>
          <div className="mt-4">
            <label className="text-sm text-slate-600">
              Code sent to {auth.user?.email}
              <input
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
                value={registeredEmailOtp}
                onChange={(event) => setRegisteredEmailOtp(event.target.value.replace(/\D/g, ""))}
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
              />
            </label>
          </div>
          <p className="mt-3 text-xs text-amber-800">Never share your verification code. It expires after 10 minutes.</p>
        </section>
      )}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving || !authReady}
          className="rounded-lg bg-[#172033] px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-50"
        >
          {saving
            ? "Saving..."
            : challengeId
              ? "Verify and update"
              : contactChanged
                ? "Send verification codes"
                : "Save contact change"}
        </button>
        {editingContacts && (
          <button
            type="button"
            onClick={cancelContactEdit}
            disabled={saving}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50"
          >
            Cancel
          </button>
        )}
        {challengeId && (
          <button
            type="button"
            onClick={() => void sendCodes()}
            disabled={saving || !authReady || secondsUntilResend > 0}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50"
          >
            {secondsUntilResend > 0
              ? `Resend codes in ${formatCountdown(secondsUntilResend)}`
              : "Send new codes"}
          </button>
        )}
      </div>
    </div>
  );
};

export default ProfileContactEditor;
