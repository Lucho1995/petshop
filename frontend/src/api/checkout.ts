import api from "./client";

export interface PaymentMethodResponse {
  id: string;
  code: string;
  name: string;
  description: string;
  provider: string;
  icon_url: string | null;
  surcharge_percent: string;
  installments_available: number[];
}

export interface ShippingMethodResponse {
  id: string;
  code: string;
  name: string;
  description: string;
  carrier: string;
  icon_url: string | null;
  base_cost: string;
  free_shipping_threshold: string | null;
  estimated_days_min: number;
  estimated_days_max: number;
}

export interface CheckoutResponse {
  id: string;
  status: string;
  shipping_address_id: string | null;
  shipping_method_id: string | null;
  payment_method_id: string | null;
  subtotal: string;
  shipping_cost: string;
  tax_amount: string;
  discount_amount: string;
  surcharge_amount: string;
  total: string;
  coupon_code: string | null;
  applied_promotions?: import("@/types").AppliedPromotion[];
  coupon_error?: string | null;
  notes: string | null;
  shipping_selections?: import("@/types").ShippingSelection[];
  shipping_method: ShippingMethodResponse | null;
  payment_method: PaymentMethodResponse | null;
}

export interface CheckoutCompleteResponse {
  order_id: string;
  order_number: string;
  total: number;
  payment_provider: string | null;
  payment_method: string | null;
  status: string;
}

export const checkoutApi = {
  getPaymentMethods: () => api.get<PaymentMethodResponse[]>("/checkout/payment-methods"),
  getShippingMethods: () => api.get<ShippingMethodResponse[]>("/checkout/shipping-methods"),
  create: () => api.post<CheckoutResponse>("/checkout/"),
  get: () => api.get<CheckoutResponse>("/checkout/"),
  update: (data: {
    shipping_address_id?: string;
    shipping_method_id?: string;
    shipping_selections?: { quote_token: string; branch_token?: string | null }[];
    payment_method_id?: string;
    coupon_code?: string | null;
    notes?: string | null;
  }) => api.put<CheckoutResponse>("/checkout/", data),
  complete: () => api.post<CheckoutCompleteResponse>("/checkout/complete"),
};
