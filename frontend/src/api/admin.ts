import api from "./client";

export const adminApi = {
  dashboard: () => api.get("/admin/dashboard"),

  // Users
  listUsers: (params?: Record<string, unknown>) => api.get("/admin/users", { params }),
  getUser: (id: string) => api.get(`/admin/users/${id}`),
  updateUser: (id: string, data: Record<string, unknown>) => api.put(`/admin/users/${id}`, data),
  deleteUser: (id: string) => api.delete(`/admin/users/${id}`),

  // Products
  listProducts: (params?: Record<string, unknown>) => api.get("/admin/products", { params }),
  toggleProduct: (id: string) => api.post(`/admin/products/${id}/toggle`),
  featureProduct: (id: string) => api.post(`/admin/products/${id}/feature`),

  // Orders
  listOrders: (params?: Record<string, unknown>) => api.get("/admin/orders", { params }),
  updateOrderStatus: (id: string, status: string) => api.put(`/admin/orders/${id}/status`, { status }),

  // Stores
  listStores: (params?: Record<string, unknown>) => api.get("/admin/stores", { params }),
  toggleStore: (id: string) => api.post(`/admin/stores/${id}/toggle`),

  // Sellers
  listSellers: (params?: Record<string, unknown>) => api.get("/admin/sellers", { params }),
  approveSeller: (id: string) => api.post(`/admin/sellers/${id}/approve`),
  rejectSeller: (id: string) => api.post(`/admin/sellers/${id}/reject`),
};
