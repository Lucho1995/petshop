import client from "./client";
import type { User, Address } from "@/types";

export const usersApi = {
  getProfile: () => client.get<User>("/users/me"),

  updateProfile: (data: Partial<User>) =>
    client.put<User>("/users/me", data),

  listAddresses: () => client.get<Address[]>("/users/me/addresses"),

  addAddress: (data: Omit<Address, "id">) =>
    client.post<Address>("/users/me/addresses", data),

  updateAddress: (id: string, data: Partial<Address>) =>
    client.put<Address>(`/users/me/addresses/${id}`, data),

  deleteAddress: (id: string) =>
    client.delete(`/users/me/addresses/${id}`),
};
