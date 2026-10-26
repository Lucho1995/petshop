import client from "./client";
import type { Order, PaginatedResponse } from "@/types";

export const ordersApi = {
  create: (data: { shipping_address_id: string; notes?: string; coupon_code?: string }) =>
    client.post<Order>("/orders/", data),

  list: (page?: number, perPage?: number) =>
    client.get<PaginatedResponse<Order>>("/orders/", { params: { page, per_page: perPage } }),

  get: (id: string) => client.get<Order>(`/orders/${id}`),

  cancel: (id: string) => client.post<Order>(`/orders/${id}/cancel`),
};
