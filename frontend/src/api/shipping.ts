import client from "./client";
import type { ShippingBranch, ShippingQuoteResponse } from "@/types";

export interface QuotePayload {
  postal_code?: string;
  province?: string | null;
  address_id?: string;
  items?: { variant_id: string; quantity: number }[];
  use_cart?: boolean;
}

export const shippingApi = {
  quote: (data: QuotePayload) => client.post<ShippingQuoteResponse>("/shipping/quote", data),
  branches: (quoteToken: string, province?: string | null) =>
    client.get<ShippingBranch[]>("/shipping/branches", { params: { quote_token: quoteToken, province: province || undefined } }),
};
