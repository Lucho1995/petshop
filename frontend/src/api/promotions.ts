import client from "./client";
import type { AdminCoupon, AdminPromotion, PaginatedResponse, PromotionSummary, WalletCoupon } from "@/types";

const BASE = "/promotions";

export const promotionsApi = {
  wallet: () => client.get<{ coupons: WalletCoupon[]; automatic: PromotionSummary[] }>(`${BASE}/wallet`),
};

export const promotionsAdminApi = {
  list: (params: Record<string, unknown>) =>
    client.get<PaginatedResponse<AdminPromotion>>(`${BASE}/admin/promotions`, { params }),
  get: (id: string) => client.get<AdminPromotion>(`${BASE}/admin/promotions/${id}`),
  create: (data: Record<string, unknown>) => client.post<AdminPromotion>(`${BASE}/admin/promotions`, data),
  update: (id: string, data: Record<string, unknown>) => client.put<AdminPromotion>(`${BASE}/admin/promotions/${id}`, data),
  setActive: (id: string, is_active: boolean) =>
    client.put<AdminPromotion>(`${BASE}/admin/promotions/${id}/active`, { is_active }),
  remove: (id: string) => client.delete(`${BASE}/admin/promotions/${id}`),
  coupons: (id: string, page = 1) =>
    client.get<PaginatedResponse<AdminCoupon>>(`${BASE}/admin/promotions/${id}/coupons`, { params: { page, per_page: 50 } }),
  createCoupons: (id: string, data: Record<string, unknown>) =>
    client.post<AdminCoupon[]>(`${BASE}/admin/promotions/${id}/coupons`, data),
  updateCoupon: (id: string, data: Record<string, unknown>) => client.put<AdminCoupon>(`${BASE}/admin/coupons/${id}`, data),
  deleteCoupon: (id: string) => client.delete(`${BASE}/admin/coupons/${id}`),
};
