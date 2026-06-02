import client from "./client";
import type { Cart } from "@/types";

export const cartApi = {
  get: () => client.get<Cart>("/carts/"),

  addItem: (variant_id: string, quantity: number) =>
    client.post<Cart>("/carts/items", { variant_id, quantity }),

  updateItem: (itemId: string, quantity: number) =>
    client.put<Cart>(`/carts/items/${itemId}`, { quantity }),

  removeItem: (itemId: string) =>
    client.delete<Cart>(`/carts/items/${itemId}`),

  clear: () => client.delete<Cart>("/carts/clear"),
};
