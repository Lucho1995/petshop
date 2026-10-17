import client from "./client";
import type { AuthResponse, LoginPayload, RegisterPayload } from "@/types";
import { getRecaptchaToken } from "@/utils/recaptcha";

// Tokens travel only as httpOnly cookies; responses carry just the user.
export const authApi = {
  register: async (data: RegisterPayload) =>
    client.post<AuthResponse>("/auth/register", {
      ...data,
      recaptcha_token: await getRecaptchaToken("register"),
    }),

  login: async (data: LoginPayload) =>
    client.post<AuthResponse>("/auth/login", {
      ...data,
      recaptcha_token: await getRecaptchaToken("login"),
    }),

  logout: () => client.post("/auth/logout"),

  changePassword: (data: { current_password: string; new_password: string }) =>
    client.put("/auth/change-password", data),
};
