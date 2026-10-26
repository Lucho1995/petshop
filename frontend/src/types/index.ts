// --- Auth ---
export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  avatar_url?: string;
  role: "customer" | "seller" | "admin" | "vet";
  is_active: boolean;
  is_verified: boolean;
}

export interface AuthResponse {
  user: User;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  phone?: string;
  website?: string; // honeypot, must stay empty
}

// --- Address ---
export interface Address {
  id: string;
  label: string;
  street: string;
  number: string;
  floor?: string;
  apartment?: string;
  city: string;
  state: string;
  zip_code: string;
  country: string;
  is_default: boolean;
}

// --- Seller ---
export interface Seller {
  id: string;
  user_id: string;
  business_name: string;
  tax_id: string;
  description?: string;
  logo_url?: string;
  is_approved: boolean;
  rating: number;
  total_sales: number;
}

// --- Store ---
export interface Store {
  id: string;
  seller_id: string;
  name: string;
  slug: string;
  description?: string;
  logo_url?: string;
  banner_url?: string;
  is_active: boolean;
}

// --- Product ---
export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  parent_id?: string;
  image_url?: string;
}

export interface ProductImage {
  id: string;
  url: string;
  alt_text?: string;
  sort_order: number;
  is_primary: boolean;
}

export interface ProductVariant {
  id: string;
  sku: string;
  name: string;
  price: string;
  attributes: Record<string, string>;
  is_active: boolean;
  stock: number;
}

export interface Product {
  id: string;
  store_id: string;
  name: string;
  slug: string;
  description?: string;
  base_price: string;
  currency: string;
  is_active: boolean;
  is_featured: boolean;
  pet_type?: string;
  brand?: string;
  weight?: number;
  weight_unit: string;
  category_list: Category[];
  variants: ProductVariant[];
  images: ProductImage[];
  created_at: string;
}

export interface ProductListItem {
  id: string;
  name: string;
  slug: string;
  base_price: string;
  pet_type?: string;
  brand?: string;
  is_featured: boolean;
  primary_image?: string;
  created_at: string;
}

// --- Cart ---
export interface CartItem {
  id: string;
  variant_id: string;
  product_name: string;
  variant_name: string;
  sku: string;
  price: string;
  quantity: number;
  subtotal: number;
}

export interface Cart {
  id: string;
  items: CartItem[];
  total: number;
  item_count: number;
}

// --- Order ---
export interface OrderItem {
  id: string;
  variant_id: string;
  product_name: string;
  variant_name: string;
  sku: string;
  unit_price: string;
  quantity: number;
  subtotal: string;
  image_url?: string | null;
}

export interface Order {
  id: string;
  order_number: string;
  status: string;
  subtotal: string;
  tax_amount: string;
  shipping_cost: string;
  discount_amount: string;
  total: string;
  currency: string;
  notes?: string;
  items: OrderItem[];
  created_at: string;
  shipping_address?: {
    street: string;
    number: string;
    floor?: string | null;
    apartment?: string | null;
    city: string;
    state: string;
    zip_code: string;
  } | null;
  shipping_method?: { name: string; estimated_days_min: number; estimated_days_max: number } | null;
  payment?: { method: string | null; code?: string | null; provider: string | null; status: string | null };
}

// --- Pagination ---
export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    page: number;
    per_page: number;
    total: number;
    pages: number;
    has_next: boolean;
    has_prev: boolean;
  };
}

// --- Review ---
export interface Review {
  id: string;
  product_id: string;
  rating: number;
  title?: string;
  comment?: string;
  is_verified_purchase: boolean;
  reviewer_name?: string;
  created_at: string;
}

// --- Notification ---
export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  reference_type?: string;
  reference_id?: string;
  created_at: string;
}

// --- Vet appointments ---
export type PetType = "dog" | "cat" | "bird" | "fish" | "rabbit" | "rodent" | "reptile" | "other";

export type AppointmentStatus = "confirmed" | "cancelled" | "completed" | "no_show";

export interface ScheduleBlock {
  id?: string;
  weekday: number; // 0 = Monday ... 6 = Sunday
  start_time: string; // "HH:MM"
  end_time: string;
}

export interface Veterinarian {
  id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  license_number: string;
  specialty: string | null;
  bio: string | null;
  photo_url: string | null;
  slot_minutes: number;
  is_active: boolean;
  schedules: ScheduleBlock[];
  // admin only
  upcoming_appointments?: number;
  total_appointments?: number;
  /** Login email for the vet panel, if the professional has access */
  access_email?: string | null;
}

export interface TimeSlot {
  start: string; // ISO 8601 with offset
  end: string;
}

export interface Availability {
  vet_id: string;
  timezone: string;
  slot_minutes: number;
  cancel_min_hours: number;
  bookable_from: string; // YYYY-MM-DD
  bookable_until: string;
  days: { date: string; slots: TimeSlot[] }[];
}

export interface Appointment {
  id: string;
  code: string;
  vet: { id: string; full_name: string; specialty: string | null };
  start_at: string;
  end_at: string;
  status: AppointmentStatus;
  pet_id: string | null;
  owner_name: string;
  owner_phone: string;
  owner_email: string;
  pet_name: string;
  pet_type: PetType;
  pet_breed: string | null;
  pet_age_years: number | null;
  reason: string | null;
  cancelled_at: string | null;
  cancelled_by: "client" | "clinic" | null;
  cancel_reason: string | null;
  created_at: string;
  can_modify: boolean;
  // admin only
  user_id?: string;
  admin_notes?: string | null;
}

export interface BookAppointmentPayload {
  vet_id: string;
  start_at: string;
  owner_name: string;
  owner_phone: string;
  owner_email: string;
  /** Pick one of my pets, or type pet_name/pet_type */
  pet_id?: string | null;
  pet_name?: string | null;
  pet_type?: PetType | null;
  pet_breed?: string | null;
  pet_age_years?: number | null;
  reason?: string | null;
}

export interface TimeOff {
  id: string;
  start_at: string;
  end_at: string;
  reason: string | null;
}

// --- Promotions & coupons ---
export type PromotionKind = "percentage" | "fixed" | "free_shipping" | "buy_x_pay_y" | "nth_unit" | "volume";
export type PromotionScope = "all" | "products" | "categories" | "pet_types" | "stores";

export interface PromotionSummary {
  id: string;
  name: string;
  description: string | null;
  kind: PromotionKind;
  discount_value: string;
  buy_quantity: number | null;
  pay_quantity: number | null;
  tiers: { min_quantity: number; percent: number }[];
  same_product_only: boolean;
  applies_to: PromotionScope;
  target_names: string[];
  min_purchase: string;
  min_quantity: number;
  max_discount: string | null;
  first_purchase_only: boolean;
  start_date: string;
  end_date: string;
}

export type WalletStatus = "available" | "used" | "expired" | "exhausted" | "upcoming" | "not_eligible" | "inactive";

export interface WalletCoupon {
  code: string;
  status: WalletStatus;
  personal: boolean;
  valid_until: string;
  uses_left: number | null;
  promotion: PromotionSummary;
}

export interface AppliedPromotion {
  promotion_id: string;
  name: string;
  kind: PromotionKind;
  target: "items" | "shipping";
  amount: string;
  coupon_code: string | null;
}

export interface AdminPromotion {
  id: string;
  name: string;
  description: string | null;
  discount_type: PromotionKind;
  discount_value: string;
  buy_quantity: number | null;
  pay_quantity: number | null;
  tiers: { min_quantity: number; percent: number }[];
  same_product_only: boolean;
  applies_to: PromotionScope;
  target_ids: string[];
  min_purchase: string;
  min_quantity: number;
  max_discount: string | null;
  first_purchase_only: boolean;
  start_date: string;
  end_date: string;
  is_active: boolean;
  requires_coupon: boolean;
  stackable: boolean;
  priority: number;
  usage_limit: number;
  per_user_limit: number;
  stats: { redemptions: number; total_discount: string; coupons: number };
}

export interface AdminCoupon {
  id: string;
  code: string;
  usage_limit: number;
  per_user_limit: number;
  times_used: number;
  is_active: boolean;
  is_public: boolean;
  user_email: string | null;
  expires_at: string | null;
  created_at: string;
}

// --- Pets ---

export type PetSex = "male" | "female" | "unknown";
export type PetStatus = "active" | "archived" | "deceased";

export interface Pet {
  id: string;
  name: string;
  species: PetType;
  breed: string | null;
  sex: PetSex;
  birth_date: string | null;
  birth_date_estimated: boolean;
  age: { years: number; months: number } | null;
  weight_kg: string | null;
  color: string | null;
  neutered: boolean | null;
  microchip: string | null;
  allergies: string | null;
  conditions: string | null;
  notes: string | null;
  status: PetStatus;
  photo_url: string | null;
  next_appointment: { id: string; start_at: string; vet_name: string } | null;
  created_at: string;
}

export type PetInput = Partial<Omit<Pet, "id" | "age" | "photo_url" | "next_appointment" | "created_at">> & {
  name?: string;
  species?: PetType;
};

// --- Vet panel / clinical records ---

export type VaccinationKind = "vaccine" | "deworming_internal" | "deworming_external";

export interface Vaccination {
  id: string;
  kind: VaccinationKind;
  name: string;
  applied_on: string;
  next_due_on: string | null;
  /** null: no next dose */
  due_status: "ok" | "soon" | "overdue" | null;
  batch: string | null;
  notes: string | null;
  veterinarian_id: string;
  vet_name: string | null;
  vet_license: string | null;
  appointment_id: string | null;
  created_at: string;
}

export type VaccinationInput = Partial<Pick<Vaccination, "kind" | "name" | "applied_on" | "next_due_on" | "batch" | "notes" | "appointment_id">>;

export interface VetAppointment extends Appointment {
  pet: Pick<Pet, "id" | "name" | "species" | "breed" | "age" | "birth_date_estimated" | "photo_url" | "allergies" | "conditions" | "status"> | null;
}

export interface VetPatientDetail {
  pet: Pet;
  owner: { name: string; email: string; phone: string | null };
  vaccinations: Vaccination[];
  appointments: VetAppointment[];
}

// --- Shipping quotes ---

export type DeliveryType = "home" | "branch" | "store";

export interface ShippingOption {
  method_id: string;
  name: string;
  description: string | null;
  carrier: string;
  delivery_type: DeliveryType;
  price: string;
  days_min: number | null;
  days_max: number | null;
  /** true: the method's configured estimate (no live carrier price) */
  estimated: boolean;
  needs_branch: boolean;
  pickup_address: string | null;
  /** signed, short-lived: sent back to the checkout instead of a price */
  token: string;
}

export interface ShippingGroup {
  key: string;
  label: string;
  subtotal: string;
  weight_kg: number;
  items: { name: string; variant: string; quantity: number }[];
  options: ShippingOption[];
}

export interface ShippingQuoteResponse {
  destination: { postal_code: string; province: string | null };
  groups: ShippingGroup[];
}

export interface ShippingBranch {
  id: string;
  name: string;
  address: string;
  city: string | null;
  postal_code: string | null;
  province: string | null;
  hours: string | null;
  token: string;
}

export interface ShippingSelection {
  group_key: string;
  group_label: string;
  method_id: string;
  method_name: string;
  carrier: string;
  delivery_type: DeliveryType;
  price: string;
  days_min: number | null;
  days_max: number | null;
  estimated: boolean;
  branch: Omit<ShippingBranch, "token"> | null;
  pickup_address: string | null;
  postal_code: string;
}

// --- Third-party connections (admin): carriers and payment gateways ---

/** A configuration field declared by a carrier or gateway (drives the admin form). */
export interface ConfigFieldInfo {
  key: string;
  label: string;
  type: "text" | "secret" | "number" | "boolean" | "select" | "url" | "textarea";
  required: boolean;
  help: string;
  default: unknown;
  options: { value: string; label: string }[];
  placeholder: string;
  secret: boolean;
}

/** Catalog entry of a carrier or payment gateway. */
export interface ConnectorInfo {
  key: string;
  label: string;
  description: string;
  requires_account: boolean;
  capabilities: string[];
  fields: ConfigFieldInfo[];
  delivery_types?: DeliveryType[];
}

interface ConnectionAccountBase {
  id: string;
  name: string;
  environment: "sandbox" | "production";
  store_id: string | null;
  store_name: string | null;
  settings: Record<string, string | boolean>;
  /** masked values ("••••1234"), never the real secret */
  secrets: Record<string, string>;
  is_active: boolean;
  last_check_at: string | null;
  last_check_ok: boolean | null;
  last_error: string | null;
  updated_at: string;
}

export interface CarrierAccount extends ConnectionAccountBase {
  carrier: string;
}

export interface PaymentGatewayAccount extends ConnectionAccountBase {
  gateway: string;
}

export interface AdminShippingMethod {
  id: string;
  code: string;
  name: string;
  description: string | null;
  carrier: string;
  is_active: boolean;
  sort_order: number;
  base_cost: string;
  free_shipping_threshold: string | null;
  estimated_days_min: number;
  estimated_days_max: number;
  max_weight_kg: number | null;
  zones: Record<string, unknown>[];
  provider: string;
  provider_label: string;
  account_id: string | null;
  account_name: string | null;
  delivery_type: DeliveryType;
  service_code: string | null;
  markup_percent: string;
  markup_fixed: string;
  round_to: number;
  zones_only: boolean;
}

export interface StoreShippingConfig {
  configured: boolean;
  methods: {
    shipping_method_id: string;
    name: string;
    provider: string;
    delivery_type: DeliveryType;
    default_account_id: string | null;
    enabled: boolean;
    account_id: string | null;
  }[];
  accounts: { id: string; name: string; provider: string; environment: string; store_id: string | null }[];
}
