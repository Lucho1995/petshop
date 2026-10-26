import client from "./client";
import type { ConnectorInfo, PaymentGatewayAccount } from "@/types";

const BASE = "/admin/payment-gateways";

export interface GatewayAccountInput {
  gateway?: string;
  name?: string;
  environment?: "sandbox" | "production";
  store_id?: string | null;
  is_active?: boolean;
  /** secrets left blank keep their stored value */
  config?: Record<string, unknown>;
}

/** Admin: payment gateways and their merchant accounts. */
export const paymentGatewaysApi = {
  catalog: () => client.get<ConnectorInfo[]>(`${BASE}/catalog`),
  accounts: () => client.get<PaymentGatewayAccount[]>(`${BASE}/accounts`),
  create: (data: GatewayAccountInput) => client.post<PaymentGatewayAccount>(`${BASE}/accounts`, data),
  update: (id: string, data: GatewayAccountInput) => client.put<PaymentGatewayAccount>(`${BASE}/accounts/${id}`, data),
  remove: (id: string) => client.delete(`${BASE}/accounts/${id}`),
  test: (id: string) => client.post<PaymentGatewayAccount>(`${BASE}/accounts/${id}/test`),
};
