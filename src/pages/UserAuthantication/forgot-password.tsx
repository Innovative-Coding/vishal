import axios from "axios";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { forgotPasswordSchema } from "@/auth/validation/authSchema";
import { z } from "zod";
import { forgotPassword } from "@/services/authService";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

type FormData = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(forgotPasswordSchema),
  });
  const onSubmit = async (data: FormData) => {
    try {
      await forgotPassword(data);

      toast.success("If an account matches that email, a reset link has been sent.", {
        duration: 4000,
      });
    } catch (error: unknown) {
      if (!axios.isAxiosError(error)) {
        toast.error("We couldn't send the reset link. Please try again.");
      }
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4
    bg-gradient-to-br from-gray-100 via-white to-gray-200 relative overflow-hidden"
    >
      {/* Background Glow */}
      <div className="absolute w-[450px] h-[450px] bg-white/40 blur-3xl rounded-full -top-40 -left-40"></div>
      <div className="absolute w-[450px] h-[450px] bg-gray-300/40 blur-3xl rounded-full bottom-[-200px] right-[-200px]"></div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="w-full max-w-md p-8 rounded-3xl backdrop-blur-2xl bg-white/40 border border-white/60 shadow-[0_20px_60px_rgba(0,0,0,0.15)]"
      >
        <h2 className="text-3xl font-bold text-center text-gray-800 mb-2">
          Reset Password
        </h2>

        <p className="text-sm text-gray-600 text-center mb-6">
          Enter your email to receive reset link
        </p>

        <label className="text-sm font-medium text-gray-700">Email</label>

        <input
          placeholder="Enter email"
          {...register("email")}
          className="w-full p-3 mt-1 mb-2 rounded-lg bg-white/70 border border-gray-300 focus:ring-2 focus:ring-gray-400 focus:outline-none"
        />

        {errors.email && (
          <p className="text-red-500 text-sm mb-3">{errors.email.message}</p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3 mt-3 rounded-xl bg-gray-900 text-white font-semibold shadow-lg hover:shadow-xl hover:scale-[1.02] transition"
        >
          {isSubmitting ? "Sending..." : "Send Reset Link"}
        </button>

        <div className="flex justify-between mt-5 text-sm">
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="text-gray-700 hover:underline"
          >
            Back to Login
          </button>

          <button
            type="button"
            onClick={() => navigate("/register")}
            className="text-gray-700 hover:underline"
          >
            Create Account
          </button>
        </div>
      </form>
    </div>
  );
}
