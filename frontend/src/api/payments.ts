import api from "./client";

export interface CreatePaymentRequest {
  order_id: string;
  provider: string;
  return_url: string;
}

export interface CreatePaymentResponse {
  payment_id: string;
  redirect_url: string;
  status: string;
}

export interface PaymentResponse {
  id: string;
  order_id: string;
  provider: string;
  external_id: string;
  status: string;
  amount: string;
  currency: string;
  payment_method: string;
  paid_at: string | null;
  created_at: string;
}

export const paymentsApi = {
  create: (data: CreatePaymentRequest) =>
    api.post<CreatePaymentResponse>("/payments/", data),
  getByOrder: (orderId: string) =>
    api.get<PaymentResponse>(`/payments/order/${orderId}`),
};
