import client from "./client";
import type { AuthResponse, LoginPayload, RegisterPayload } from "@/types";

export const authApi = {
  register: (data: RegisterPayload) =>
    client.post<AuthResponse>("/auth/register", data),

  login: (data: LoginPayload) =>
    client.post<AuthResponse>("/auth/login", data),

  refresh: () => client.post<{ access_token: string }>("/auth/refresh"),

  changePassword: (data: { current_password: string; new_password: string }) =>
    client.put("/auth/change-password", data),
};
