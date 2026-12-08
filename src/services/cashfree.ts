type CashfreeClient = {
  checkout: (options: { paymentSessionId: string; redirectTarget: "_self" }) => Promise<unknown>;
};

type CashfreeLoader = (options: { mode: "sandbox" | "production" }) => CashfreeClient;

declare global {
  interface Window {
    Cashfree?: CashfreeLoader;
  }
}

export const openCashfreeCheckout = async (paymentSessionId: string): Promise<void> => {
  if (!paymentSessionId) throw new Error("Payment session is missing.");
  const loader = window.Cashfree;
  if (!loader) throw new Error("Cashfree checkout is unavailable. Reload and try again.");
  const mode = import.meta.env.VITE_CASHFREE_MODE === "production" ? "production" : "sandbox";
  const cashfree = loader({ mode });
  await cashfree.checkout({ paymentSessionId, redirectTarget: "_self" });
};