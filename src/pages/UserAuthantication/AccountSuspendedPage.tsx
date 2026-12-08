import { ArrowLeft, Mail, ShieldAlert } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

const SUPPORT_EMAIL = "rooistateam@gmail.com";

const AccountSuspendedPage = () => {
  const auth = useAuth();
  const navigate = useNavigate();

  const returnToLogin = () => {
    auth?.clearSuspension();
    navigate("/login", { replace: true });
  };

  return (
    <section className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#f5f7fb] px-4 py-10 md:px-8">
      <div className="w-full max-w-3xl overflow-hidden rounded-[28px] border border-[#e9edf2] bg-white shadow-[0_22px_60px_rgba(15,23,42,0.08)]">
        <div className="h-1.5 bg-[#f28a3b]" />

        <div className="px-6 pb-7 pt-8 sm:px-10 sm:pb-9 sm:pt-10">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fff3ea] text-[#f28a3b]">
            <ShieldAlert size={28} aria-hidden="true" />
          </div>
          <p className="mt-6 inline-flex items-center rounded-full border border-[#f4a36e] bg-[#fff3ea] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#f28a3b]">
            Account access
          </p>
          <h1 className="mt-3 text-3xl font-black tracking-[-0.04em] text-[#1e2a39] sm:text-4xl">
            Your account is suspended
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-[#53657b]">
            An administrator has suspended access to your Rooista account. You can’t use your account while it is suspended.
          </p>

          <div className="mt-7 rounded-2xl border border-[#edf1f5] bg-[#f9fafb] p-5 sm:p-6">
            <p className="text-base font-semibold text-[#1e2a39]">Need help or think this is a mistake?</p>
            <p className="mt-2 text-sm leading-6 text-[#64748b]">
              Contact the Rooista team and include the email or phone number on your account so they can review it.
            </p>
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=Rooista%20account%20suspension`}
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#f28a3b] px-5 py-3 text-sm font-semibold text-white shadow-[0_12px_24px_rgba(242,138,59,0.25)] transition hover:bg-[#e77c2b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f28a3b] focus-visible:ring-offset-2 sm:w-auto"
            >
              <Mail size={17} aria-hidden="true" />
              Email {SUPPORT_EMAIL}
            </a>
          </div>

          <button
            type="button"
            onClick={returnToLogin}
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#e9edf2] bg-white px-4 py-3 text-sm font-semibold text-[#1e2a39] transition hover:bg-[#f9fafb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f28a3b] focus-visible:ring-offset-2"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Return to sign in
          </button>
          <p className="mt-4 text-center text-xs text-[#7b8aa0]">Rooista support will help you understand the next steps.</p>
        </div>
      </div>
    </section>
  );
};

export default AccountSuspendedPage;
