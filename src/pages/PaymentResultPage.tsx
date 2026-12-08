import { useEffect, useState } from "react";
import { CheckCircle2, LoaderCircle, XCircle } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { getCashfreeOrderStatus } from "@/api/propertyApi";
import { getApiErrorMessage } from "@/api/axiosClient";
import { setStoredPanelSection } from "@/utils/browserCache";

const PaymentResultPage = () => {
  const [params] = useSearchParams();
  const orderId = params.get("order_id");
  const [status, setStatus] = useState<"loading" | "paid" | "review" | "pending" | "attempt_failed" | "failed" | "unavailable">("loading");
  const [message, setMessage] = useState("");
  const [verificationAttempt, setVerificationAttempt] = useState(0);

  useEffect(() => {
    if (!orderId) return;
    let active = true;
    const verify = async () => {
      let lastError: unknown;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const result = await getCashfreeOrderStatus(orderId);
          if (!active) return;
          if (
            result.status === "created" &&
            result.payment_attempt_status !== "FAILED" &&
            attempt < 2
          ) {
            await new Promise((resolve) => setTimeout(resolve, 1000));
            continue;
          }
          if (result.status === "paid") {
            setStatus(
              result.payment_type === "police_verification"
                || result.booking_status === "confirmed"
                ? "paid"
                : "review",
            );
          } else if (result.status === "created") {
            setStatus(result.payment_attempt_status === "FAILED" ? "attempt_failed" : "pending");
          } else if (result.status === "failed" || result.status === "cancelled") {
            setStatus("failed");
          } else {
            setStatus("unavailable");
            setMessage("The payment provider returned an unrecognized status. Please try verification again.");
          }
          return;
        } catch (error: unknown) {
          lastError = error;
          if (attempt < 2) {
            await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
          }
        }
      }
      if (active) {
        setStatus("unavailable");
        setMessage(getApiErrorMessage(lastError, "Unable to verify payment status. Please try again."));
      }
    };
    void verify();
    return () => {
      active = false;
    };
  }, [orderId, verificationAttempt]);

  const visibleStatus = orderId ? status : "failed";
  const content = {
    loading: { icon: <LoaderCircle className="animate-spin text-slate-500" size={44} />, title: "Verifying payment", text: "Checking the payment status with Cashfree..." },
    paid: { icon: <CheckCircle2 className="text-emerald-600" size={44} />, title: "Payment completed", text: "Your payment was verified successfully." },
    review: { icon: <CheckCircle2 className="text-amber-600" size={44} />, title: "Payment received — booking needs review", text: "Cashfree confirmed your payment, but the booking could not be confirmed. Contact support before trying to pay again." },
    pending: { icon: <LoaderCircle className="text-amber-500" size={44} />, title: "Payment is pending", text: "Cashfree has not confirmed the payment yet. Check My Payments shortly." },
    attempt_failed: { icon: <XCircle className="text-rose-600" size={44} />, title: "Payment attempt failed", text: "Cashfree reported a failed attempt. The order is still open, so you can retry it from Pending Payments." },
    failed: { icon: <XCircle className="text-rose-600" size={44} />, title: "Payment not completed", text: orderId ? "The payment provider reported that this payment failed or was cancelled." : "Missing payment order reference." },
    unavailable: { icon: <XCircle className="text-amber-600" size={44} />, title: "Could not verify payment", text: message || "The payment provider is temporarily unavailable. Your payment has not been marked as failed." },
  }[visibleStatus];

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#f8fafc] px-5">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="flex justify-center">{content.icon}</div>
        <h1 className="mt-5 text-2xl font-bold text-[#172033]">{content.title}</h1>
        <p className="mt-2 text-sm text-slate-500">{content.text}</p>
        {visibleStatus !== "loading" && (
          <div className="mt-6 flex justify-center gap-3">
            {(visibleStatus === "pending" || visibleStatus === "unavailable") && (
              <button
                type="button"
                onClick={() => {
                  setMessage("");
                  setStatus("loading");
                  setVerificationAttempt((attempt) => attempt + 1);
                }}
                className="inline-flex rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-[#172033]"
              >
                Check again
              </button>
            )}
            <Link
              to="/user-panel"
              onClick={() => {
                if (visibleStatus === "attempt_failed") {
                  setStoredPanelSection("user", "pending");
                } else if (visibleStatus === "paid" || visibleStatus === "review" || visibleStatus === "failed") {
                  setStoredPanelSection("user", "completed");
                }
              }}
              className="inline-flex rounded-lg bg-[#172033] px-4 py-2.5 text-sm font-semibold text-white"
            >
              {visibleStatus === "attempt_failed"
                ? "Retry from Pending Payments"
                : visibleStatus === "paid" || visibleStatus === "review" || visibleStatus === "failed"
                  ? "View My Payments"
                  : "Go to user panel"}
            </Link>
          </div>
        )}
      </section>
    </main>
  );
};

export default PaymentResultPage;