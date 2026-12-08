import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema } from "@/auth/validation/authSchema";
import { z } from "zod";
import { login as loginService } from "@/services/authService";
import { useNavigate } from "react-router-dom";
import { useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import axios from "axios";
import toast from "react-hot-toast";

type FormData = z.infer<typeof loginSchema>;

export default function LoginPage() {

  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const loginInFlight = useRef(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(loginSchema)
  });

  const auth = useAuth();

  const onSubmit = async (data: FormData) => {
    if (loginInFlight.current) return;
    loginInFlight.current = true;

    try {
      const res = await loginService(data);

      if (!res.access || !res.user) {
        throw new Error("Invalid login data");
      }

      auth?.login({ access: res.access }, {
        id: res.user.id,
        name: res.user.name || "",
        email: res.user.email,
        phone: res.user.phone,
        role: res.user.role as "user" | "owner" | "admin",
        kyc: res.user.kyc ?? null,
      });

      toast.success("You're signed in.");
      navigate("/");
    } catch (error) {
      if (!axios.isAxiosError(error)) toast.error("We couldn't sign you in. Please try again.");
    } finally {
      loginInFlight.current = false;
    }
  };
  return (

<div className="min-h-screen flex items-center justify-center px-4
bg-gradient-to-br from-gray-100 via-white to-gray-200">

<form
onSubmit={handleSubmit(onSubmit)}
aria-busy={isSubmitting}
className={`
w-full max-w-md
p-8
rounded-3xl
backdrop-blur-xl
bg-white/50
border border-white/70
shadow-[0_12px_40px_rgba(0,0,0,0.15)]
${isSubmitting ? " pointer-events-none opacity-80" : ""}`}
>

<h2 className="text-3xl font-bold text-center text-gray-800 mb-2">
Welcome Back
</h2>

<p className="text-sm text-gray-600 text-center mb-6">
Login to continue booking rooms
</p>

{/* EMAIL / PHONE */}

<label className="text-sm font-medium text-gray-700">
Email or Phone
</label>

<input
placeholder="Enter email or phone"
{...register("email_or_phone")}
className="
w-full p-3 mt-1 mb-2
rounded-lg
bg-white/80
border border-gray-300
focus:ring-2 focus:ring-gray-400
focus:outline-none
"
/>

{errors.email_or_phone && (
<p className="text-red-500 text-sm mb-3">
{errors.email_or_phone.message}
</p>
)}

{/* PASSWORD */}

<label className="text-sm font-medium text-gray-700">
Password
</label>

<div className="relative">

<input
type={showPassword ? "text" : "password"}
placeholder="Enter password"
{...register("password")}
className="
w-full p-3 mt-1
rounded-lg
bg-white/80
border border-gray-300
focus:ring-2 focus:ring-gray-400
focus:outline-none
"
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
<p className="text-red-500 text-sm mb-3">
{errors.password.message}
</p>
)}

{/* LOGIN BUTTON */}

<button
type="submit"
disabled={isSubmitting}
className="
w-full py-3 mt-4
rounded-xl
bg-gray-900
text-white
font-semibold
shadow-lg
hover:scale-[1.02]
transition
"
>
{isSubmitting ? "Signing in..." : "Login"}
</button>

{/* NAVIGATION BUTTONS */}

<div className="flex justify-between mt-5">

<button
type="button"
onClick={() => navigate("/register")}
className="text-gray-700 text-sm hover:underline"
>
Create Account
</button>

<button
type="button"
onClick={() => navigate("/forgot-password")}
className="text-gray-700 text-sm hover:underline"
>
Forgot Password
</button>

</div>

</form>

</div>

  );
}