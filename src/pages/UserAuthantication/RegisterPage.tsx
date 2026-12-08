import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema } from "@/auth/validation/authSchema";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { registerUser, verifyRegistrationOtp } from "@/api/authApi";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { getApiErrorMessage } from "@/api/axiosClient";

type FormData = z.infer<typeof registerSchema>;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const currentTimeMs = () => Date.now();

const formatCountdown = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export default function RegisterPage() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [sentToEmail, setSentToEmail] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [resendAvailableAt, setResendAvailableAt] = useState<number | null>(null);
  const [clockNow, setClockNow] = useState(0);

  useEffect(() => {
    if (!challengeId) return undefined;
    const timer = window.setInterval(() => setClockNow(currentTimeMs()), 1000);
    return () => window.clearInterval(timer);
  }, [challengeId]);

  const {
    register: inputRegister,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: FormData) => {
    try {
      const registrationData = {
        name: data.name,              // ✅ mapped to DB
        email: data.email,
        phone: data.phone,
        password: data.password,     // backend → password_hash
      };
      if (!challengeId) {
        const response = await registerUser(registrationData);
        const now = currentTimeMs();
        setChallengeId(response.challenge_id);
        setSentToEmail(data.email);
        setExpiresAt(now + response.expires_in * 1000);
        setResendAvailableAt(now + OTP_RESEND_COOLDOWN_SECONDS * 1000);
        setClockNow(now);
        setOtp("");
        toast.success(`Verification email accepted for ${data.email}. Check your inbox and spam folder.`);
        return;
      }
      if (expiresAt !== null && currentTimeMs() >= expiresAt) {
        toast.error("This verification code has expired. Request a new code.");
        return;
      }
      if (!/^\d{6}$/.test(otp)) {
        toast.error("Enter the 6-digit code sent to your email.");
        return;
      }

      await verifyRegistrationOtp({
        ...registrationData,
        challenge_id: challengeId,
        otp,
      });
      toast.success(`Email verified for ${sentToEmail || data.email}. You can now sign in.`);
      navigate("/login");

    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, "We couldn't complete registration. Please try again."));
    }
  };

  const resendCode = async (data: FormData) => {
    try {
      const response = await registerUser({
        name: data.name,
        email: data.email,
        phone: data.phone,
        password: data.password,
      });
      const now = currentTimeMs();
      setChallengeId(response.challenge_id);
      setSentToEmail(data.email);
      setExpiresAt(now + response.expires_in * 1000);
      setResendAvailableAt(now + OTP_RESEND_COOLDOWN_SECONDS * 1000);
      setClockNow(now);
      setOtp("");
      toast.success(`A new verification email was accepted for ${data.email}. Check your inbox and spam folder.`);
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, "We couldn't resend the verification code."));
    }
  };

  const secondsUntilExpiry = Math.max(0, Math.ceil(((expiresAt ?? clockNow) - clockNow) / 1000));
  const secondsUntilResend = Math.max(0, Math.ceil(((resendAvailableAt ?? clockNow) - clockNow) / 1000));

  return (
    <div className="min-h-screen flex items-center justify-center px-4
    bg-gradient-to-br from-gray-100 via-white to-gray-200 relative overflow-hidden">

      <div className="absolute w-[450px] h-[450px] bg-white/40 blur-3xl rounded-full -top-40 -left-40"></div>
      <div className="absolute w-[450px] h-[450px] bg-gray-300/40 blur-3xl rounded-full bottom-[-200px] right-[-200px]"></div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="w-full max-w-md p-8 rounded-3xl backdrop-blur-xl bg-white/50 border border-white/70 shadow-[0_12px_40px_rgba(0,0,0,0.15)]"
      >
        <h2 className="text-3xl font-bold text-center text-gray-800 mb-2">
          Create Account
        </h2>

        {/* NAME */}
        <label className="text-sm font-medium text-gray-700">Full Name</label>
        <input
          placeholder="John Doe"
          {...inputRegister("name")}
          className="w-full p-3 mb-2 mt-1 rounded-lg bg-white/70 border border-gray-300 focus:ring-2 focus:ring-gray-400 focus:outline-none"
        />
        {errors.name && (
          <p className="text-red-500 text-sm mb-3">{errors.name.message}</p>
        )}

        {/* EMAIL */}
        <label className="text-sm font-medium text-gray-700">Email</label>
        <input
          placeholder="example@email.com"
          readOnly={Boolean(challengeId)}
          {...inputRegister("email")}
          className="w-full p-3 mb-2 mt-1 rounded-lg bg-white/70 border border-gray-300 focus:ring-2 focus:ring-gray-400 focus:outline-none"
        />
        {errors.email && (
          <p className="text-red-500 text-sm mb-3">{errors.email.message}</p>
        )}

        {/* PHONE */}
        <label className="text-sm font-medium text-gray-700">Phone</label>
        <input
          placeholder="+91 9876543210"
          readOnly={Boolean(challengeId)}
          {...inputRegister("phone")}
          className="w-full p-3 mb-2 mt-1 rounded-lg bg-white/70 border border-gray-300 focus:ring-2 focus:ring-gray-400 focus:outline-none"
        />
        {errors.phone && (
          <p className="text-red-500 text-sm mb-3">{errors.phone.message}</p>
        )}

        {/* PASSWORD */}
        <label className="text-sm font-medium text-gray-700">Password</label>
        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            placeholder="Create password"
            {...inputRegister("password")}
            className="w-full p-3 mt-1 rounded-lg bg-white/70 border border-gray-300 focus:ring-2 focus:ring-gray-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-3 text-sm text-gray-600"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>

        {errors.password && (
          <p className="text-red-500 text-sm mb-3">{errors.password.message}</p>
        )}

        {/* CONFIRM PASSWORD */}
        <label className="text-sm font-medium text-gray-700">
          Confirm Password
        </label>
        <input
          type="password"
          placeholder="Repeat password"
          {...inputRegister("confirmPassword")}
          className="w-full p-3 mb-2 mt-1 rounded-lg bg-white/70 border border-gray-300 focus:ring-2 focus:ring-gray-400 focus:outline-none"
        />
        {errors.confirmPassword && (
          <p className="text-red-500 text-sm mb-3">
            {errors.confirmPassword.message}
          </p>
        )}

        {/* TERMS */}
        <div className="flex items-center mb-2">
          <input type="checkbox" {...inputRegister("termsAccepted")} className="mr-2" />
          <span className="text-sm text-gray-700">
            I agree to Terms & Conditions
          </span>
        </div>

        {errors.termsAccepted && (
          <p className="text-red-500 text-sm mb-3">
            {errors.termsAccepted.message}
          </p>
        )}

        {challengeId && (
          <section aria-labelledby="registration-otp-heading" className="my-4 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="registration-otp-heading" className="text-sm font-bold text-gray-800">
                  Verify this email address
                </h3>
                <p className="mt-1 break-all text-sm font-medium text-indigo-800">{sentToEmail}</p>
              </div>
              <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-gray-600">
                {secondsUntilExpiry ? `${formatCountdown(secondsUntilExpiry)} left` : "Expired"}
              </span>
            </div>
            <label className="text-sm font-medium text-gray-700">
              6-digit email code
            </label>
            <input
              inputMode="numeric"
              maxLength={6}
              autoComplete="one-time-code"
              placeholder="6-digit code"
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
              aria-label={`Verification code sent to ${sentToEmail}`}
              className="w-full p-3 mb-2 mt-1 rounded-lg bg-white/70 border border-gray-300 focus:ring-2 focus:ring-gray-400 focus:outline-none"
            />
            <p className="mb-2 text-xs leading-5 text-gray-600">
              This code is for {sentToEmail} only. Your account will not be created until this code is verified.
            </p>
            <button
              type="button"
              onClick={() => void handleSubmit(resendCode)()}
              disabled={isSubmitting || secondsUntilResend > 0}
              className="mt-1 text-sm font-semibold text-indigo-700 underline disabled:cursor-not-allowed disabled:text-gray-400"
            >
              {secondsUntilResend > 0
                ? `Resend code in ${formatCountdown(secondsUntilResend)}`
                : "Send a new code"}
            </button>
            <button
              type="button"
              onClick={() => {
                setChallengeId(null);
                setSentToEmail(null);
                setExpiresAt(null);
                setResendAvailableAt(null);
                setOtp("");
              }}
              className="ml-4 mt-1 text-sm font-medium text-gray-600 underline"
            >
              Change details
            </button>
          </section>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3 mt-3 rounded-xl bg-gray-900 text-white font-semibold shadow-lg hover:shadow-xl hover:scale-[1.02] transition"
        >
          {isSubmitting ? "Please wait..." : challengeId ? "Verify and create account" : "Send verification code"}
        </button>
      </form>
    </div>
  );
}