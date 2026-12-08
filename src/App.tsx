import { BrowserRouter } from "react-router-dom";
import AppRoutes from "./routes/AppRoutes";
import { AuthProvider } from "./auth/AuthProvider";
import { Toaster, ToastBar, toast } from "react-hot-toast";
import ApiActivityIndicator from "@/components/ApiActivityIndicator";

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="top-right" reverseOrder={false}>
          {(toastItem) => (
            <ToastBar toast={toastItem}>
              {({ icon, message }) => (
                <div className="flex max-w-sm items-start gap-3">
                  {icon}
                  <span className="flex-1">{message}</span>
                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={() => toast.dismiss(toastItem.id)}
                    className="rounded px-1 text-current/60 hover:bg-black/10 hover:text-current"
                  >
                    ×
                  </button>
                </div>
              )}
            </ToastBar>
          )}
        </Toaster>
        <ApiActivityIndicator />
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;