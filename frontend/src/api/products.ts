import client from "./client";
import type {
  Product,
  ProductListItem,
  Category,
  PaginatedResponse,
} from "@/types";

export interface ProductFilters {
  page?: number;
  per_page?: number;
  pet_type?: string;
  brand?: string;
  store_id?: string;
  category_id?: string;
  search?: string;
  min_price?: number;
  max_price?: number;
}

export const productsApi = {
  list: (filters?: ProductFilters) =>
    client.get<PaginatedResponse<ProductListItem>>("/products/", {
      params: filters,
    }),

  listFeatured: () => client.get<ProductListItem[]>("/products/featured"),

  get: (id: string) => client.get<Product>(`/products/${id}`),

  create: (data: Partial<Product>) =>
    client.post<Product>("/products/", data),

  update: (id: string, data: Partial<Product>) =>
    client.put<Product>(`/products/${id}`, data),

  delete: (id: string) => client.delete(`/products/${id}`),

  listCategories: () => client.get<Category[]>("/products/categories"),

  getCategory: (id: string) =>
    client.get<Category>(`/products/categories/${id}`),
};
