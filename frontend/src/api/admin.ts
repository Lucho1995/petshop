import api from "./client";

export const adminApi = {
  dashboard: () => api.get("/admin/dashboard"),

  // Users
  listUsers: (params?: Record<string, unknown>) => api.get("/admin/users", { params }),
  getUser: (id: string) => api.get(`/admin/users/${id}`),
  updateUser: (id: string, data: Record<string, unknown>) => api.put(`/admin/users/${id}`, data),
  deleteUser: (id: string) => api.delete(`/admin/users/${id}`),

  // User Addresses
  listUserAddresses: (userId: string) => api.get(`/admin/users/${userId}/addresses`),
  createUserAddress: (userId: string, data: Record<string, unknown>) =>
    api.post(`/admin/users/${userId}/addresses`, data),
  updateUserAddress: (userId: string, addressId: string, data: Record<string, unknown>) =>
    api.put(`/admin/users/${userId}/addresses/${addressId}`, data),
  deleteUserAddress: (userId: string, addressId: string) =>
    api.delete(`/admin/users/${userId}/addresses/${addressId}`),

  // Products
  listProducts: (params?: Record<string, unknown>) => api.get("/admin/products", { params }),
  getProduct: (id: string) => api.get(`/admin/products/${id}`),
  updateProduct: (id: string, data: Record<string, unknown>) => api.put(`/admin/products/${id}`, data),
  toggleProduct: (id: string) => api.post(`/admin/products/${id}/toggle`),
  featureProduct: (id: string) => api.post(`/admin/products/${id}/feature`),

  // Orders
  listOrders: (params?: Record<string, unknown>) => api.get("/admin/orders", { params }),
  updateOrderStatus: (id: string, status: string) => api.put(`/admin/orders/${id}/status`, { status }),

  // Stores
  listStores: (params?: Record<string, unknown>) => api.get("/admin/stores", { params }),
  getStore: (id: string) => api.get(`/admin/stores/${id}`),
  updateStore: (id: string, data: Record<string, unknown>) => api.put(`/admin/stores/${id}`, data),
  toggleStore: (id: string) => api.post(`/admin/stores/${id}/toggle`),
  getStoreShipping: (id: string) => api.get<import("@/types").StoreShippingConfig>(`/admin/stores/${id}/shipping`),
  setStoreShipping: (id: string, methods: { shipping_method_id: string; account_id: string | null }[]) =>
    api.put<import("@/types").StoreShippingConfig>(`/admin/stores/${id}/shipping`, { methods }),

  // Sellers
  listSellers: (params?: Record<string, unknown>) => api.get("/admin/sellers", { params }),
  approveSeller: (id: string) => api.post(`/admin/sellers/${id}/approve`),
  rejectSeller: (id: string) => api.post(`/admin/sellers/${id}/reject`),

  // Payment Methods
  listPaymentMethods: (params?: Record<string, unknown>) => api.get("/admin/payment-methods", { params }),
  createPaymentMethod: (data: Record<string, unknown>) => api.post("/admin/payment-methods", data),
  updatePaymentMethod: (id: string, data: Record<string, unknown>) => api.put(`/admin/payment-methods/${id}`, data),
  deletePaymentMethod: (id: string) => api.delete(`/admin/payment-methods/${id}`),

  // Shipping Methods
  listShippingMethods: (params?: Record<string, unknown>) => api.get("/admin/shipping-methods", { params }),
  createShippingMethod: (data: Record<string, unknown>) => api.post("/admin/shipping-methods", data),
  updateShippingMethod: (id: string, data: Record<string, unknown>) => api.put(`/admin/shipping-methods/${id}`, data),
  deleteShippingMethod: (id: string) => api.delete(`/admin/shipping-methods/${id}`),

  // Shipping Zones
  getShippingZones: (smId: string) => api.get(`/admin/shipping-methods/${smId}/zones`),
  updateShippingZones: (smId: string, zones: Record<string, unknown>[]) => api.put(`/admin/shipping-methods/${smId}/zones`, zones),

  // Countries
  listCountries: (params?: Record<string, unknown>) => api.get("/admin/countries", { params }),
  getCountry: (id: string) => api.get(`/admin/countries/${id}`),
  createCountry: (data: Record<string, unknown>) => api.post("/admin/countries", data),
  updateCountry: (id: string, data: Record<string, unknown>) => api.put(`/admin/countries/${id}`, data),
  deleteCountry: (id: string) => api.delete(`/admin/countries/${id}`),

  // Provinces
  listProvinces: (params?: Record<string, unknown>) => api.get("/admin/provinces", { params }),
  getProvince: (id: string) => api.get(`/admin/provinces/${id}`),
  createProvince: (data: Record<string, unknown>) => api.post("/admin/provinces", data),
  updateProvince: (id: string, data: Record<string, unknown>) => api.put(`/admin/provinces/${id}`, data),
  deleteProvince: (id: string) => api.delete(`/admin/provinces/${id}`),
};
