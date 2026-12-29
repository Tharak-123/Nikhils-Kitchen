// Hand-written mirrors of the backend's Pydantic models (backend/models/*) — nothing
// infers across the HTTP boundary, so keep these in sync in the same edit.

export type Role = "admin" | "partner" | "customer";

export type OrderStatus =
  | "placed"
  | "accepted"
  | "preparing"
  | "ready"
  | "out_for_delivery"
  | "reached_location"
  | "delivered"
  | "rejected"
  | "cancelled";

export type PaymentMethod = "upi";
export type PaymentApp = "paytm" | "gpay" | "phonepe" | "upi";

export const PORTION_OPTIONS = [
  { label: "Regular", surcharge: 0, note: "Standard chef portion" },
  { label: "Jumbo", surcharge: 80, note: "Extra hearty · serves 1–2" },
] as const;

export const ADDON_OPTIONS = [
  { name: "Burani Raita", price: 30 },
  { name: "Extra Mirchi Ka Salan", price: 35 },
  { name: "Double Ghee Roast", price: 45 },
  { name: "Mint Chutney", price: 20 },
] as const;

export interface MenuVariant {
  label: string;
  price: number;
}

export interface DishCustomization {
  spice_level?: number;
  variant?: string;
  portion?: string;
  addons?: string[];
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  image_url: string;
  video_url?: string;
  image_audited?: boolean;
  audit_note?: string;
  is_veg: boolean;
  is_available: boolean;
  is_special: boolean;
  spice_level: number;
  variants?: MenuVariant[];
}

export type MenuItemInput = Omit<MenuItem, "id">;

export interface OrderItem {
  item_id: string;
  name: string;
  price: number;
  qty: number;
  is_veg: boolean;
  spice_level?: number | null;
  variant?: string | null;
  portion?: string | null;
  addons?: string[];
}

export interface Order {
  id: string;
  number: number;
  user_id: string;
  customer_name: string;
  customer_phone: string;
  whatsapp_number?: string | null;
  whatsapp_bill_opt_in?: boolean;
  address: string;
  note: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  delivery_fee: number;
  delivery_distance_km?: number;
  rider_net_payout?: number;
  platform_fee?: number;
  total: number;
  coupon_code?: string | null;
  loyalty_reward_unlocked?: string | null;
  milestone_bonus_unlocked?: number | null;
  order_sequence_for_user?: number;
  payment_method: PaymentMethod;
  payment_app?: PaymentApp;
  utr?: string;
  payment_status: "pending" | "paid";
  status: OrderStatus;
  partner_id: string | null;
  partner_name: string | null;
  partner_phone?: string | null;
  live_location_url?: string | null;
  rider_issue_note?: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderCreateBody {
  items: {
    item_id: string;
    qty: number;
    spice_level?: number;
    variant?: string;
    portion?: string;
    addons?: string[];
  }[];
  customer_name: string;
  customer_phone: string;
  whatsapp_number?: string;
  whatsapp_bill_opt_in?: boolean;
  address: string;
  note: string;
  delivery_distance_km?: number;
  customer_lat?: number;
  customer_lng?: number;
  payment_method: PaymentMethod;
  payment_app: PaymentApp;
  utr: string;
  coupon_code?: string;
}

export interface Voucher {
  id: string;
  code: string;
  title: string;
  description: string;
  discount_amount: number;
  min_order: number;
  used: boolean;
  created_at: string;
}

export interface LoyaltySummary {
  completed_orders: number;
  cycle_progress: number;
  next_is_sixth: boolean;
  vouchers: Voucher[];
}

export interface OrderStats {
  orders_today: number;
  revenue_today: number;
  pending_count: number;
  active_deliveries: number;
}

export interface KitchenSettings {
  id: string;
  kitchen_name: string;
  tagline: string;
  kitchen_whatsapp: string;
  admin_phone?: string;
  support_phone?: string;
  upi_id: string;
  upi_name: string;
  delivery_fee: number;
  per_km_fee?: number;
  free_km_limit?: number;
  origin_lat?: number;
  origin_lng?: number;
  platform_fee?: number;
  free_delivery_above: number;
  kitchen_open: boolean;
  busy_mode?: boolean;
  daily_revenue_target?: number;
  address: string;
  location_url?: string;
  eta_minutes: number;
}

export interface Me {
  user_id: string;
  role: Role;
  name: string;
  email: string;
  phone: string;
  env?: string;
}

export interface RiderPayoutSummary {
  today_completed_orders: number;
  today_net_earnings: floatOrNum;
  avg_payout_per_order: number;
  today_distance_km: number;
  daily_target: number;
  lifetime_completed_orders: number;
  loyalty_bonus_earned: number;
  weekly_bars: { day: string; amount: number }[];
}

type floatOrNum = number;

export interface AdminRiderBonusEntry {
  partner_id: string;
  partner_name: string;
  partner_phone: string;
  lifetime_completed_orders: number;
  milestone_cycle_progress: number;
  gross_delivery_fees: number;
  net_paid_to_rider: number;
  silent_reserve_balance: number;
  loyalty_bonuses_awarded: number;
}

export interface UsersResponse {
  roles: Role[];
  users: Me[];
}

export interface RoleChange {
  user_id: string;
  role: Role;
}
