import axiosClient from "@/api/axiosClient";

/* TYPES */

interface RegisterData {
  name: string;
  email: string;
  phone: string;
  password: string;
}

interface LoginData {
  email_or_phone: string;
  password: string;
}
interface ForgotPasswordData {
  email: string;
}

interface ResetPasswordData {
  uid: string;
  token: string;
  password: string;
}


/* SERVICES */

export const register = (data: RegisterData) => {
  return axiosClient.post("register/", data, {
    suppressGlobalErrorToast: true,
    suppressGlobalSuccessToast: true,
  });
};

export const verifyRegistration = (
  data: RegisterData & { challenge_id: string; otp: string },
) => {
  return axiosClient.post("register/verify/", data, {
    suppressGlobalErrorToast: true,
    suppressGlobalSuccessToast: true,
  });
};

export const login = async (data: LoginData) => {
  const res = await axiosClient.post("login/", data, { suppressGlobalErrorToast: true });
  return res.data;
};

export const forgotPassword = (data: ForgotPasswordData) => {
  return axiosClient.post("forgot-password/", data);
};

export const resetPassword = (data: ResetPasswordData) => {
  return axiosClient.post("reset-password/", data);
};
