// --- Auth ---
export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  avatar_url?: string;
  role: "customer" | "seller" | "admin";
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
  pet_name: string;
  pet_type: PetType;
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
