import client from "./client";
import type { CarrierAccount, ConnectorInfo } from "@/types";

const BASE = "/admin/carriers";

export interface CarrierAccountInput {
  carrier?: string;
  name?: string;
  environment?: "sandbox" | "production";
  store_id?: string | null;
  is_active?: boolean;
  /** secrets left blank keep their stored value */
  config?: Record<string, unknown>;
}

/** Admin: shipping companies and their connections. */
export const carriersApi = {
  catalog: () => client.get<ConnectorInfo[]>(`${BASE}/catalog`),
  accounts: (storeId?: string) => client.get<CarrierAccount[]>(`${BASE}/accounts`, { params: { store_id: storeId } }),
  create: (data: CarrierAccountInput) => client.post<CarrierAccount>(`${BASE}/accounts`, data),
  update: (id: string, data: CarrierAccountInput) => client.put<CarrierAccount>(`${BASE}/accounts/${id}`, data),
  remove: (id: string) => client.delete(`${BASE}/accounts/${id}`),
  test: (id: string) => client.post<CarrierAccount>(`${BASE}/accounts/${id}/test`),
};
