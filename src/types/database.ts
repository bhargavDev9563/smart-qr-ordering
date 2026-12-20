export type TableStatus = "free" | "occupied" | "bill_pending";
export type OrderStatus = "new" | "preparing" | "ready" | "served";
export type PaymentMethod = "upi" | "card" | "cash";
export type PaymentStatus = "pending" | "paid";
export type MenuCategory =
  | "Starter"
  | "Main Course"
  | "Breads"
  | "Rice"
  | "Drinks"
  | "Dessert";

export interface Restaurant {
  id: string;
  name: string;
  address: string;
  phone?: string;
  gst_percent: number;
  upi_id: string;
  google_review_url?: string;
}

export interface RestaurantTable {
  id: string;
  restaurant_id?: string | null;
  table_number: number;
  qr_code: string;
  status: TableStatus;
  updated_at?: string;
}

export interface MenuItem {
  id: string;
  restaurant_id?: string | null;
  name: string;
  description: string;
  price: number;
  category: MenuCategory;
  image: string;
  is_veg: boolean;
  spicy_level: number; // 0 = Mild, 1 = Low, 2 = Medium, 3 = Hot
  is_available: boolean;
  stock: number;
  created_at?: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  menu_item_id: string | null;
  item_name: string;
  unit_price: number;
  qty: number;
  note: string;
  created_at?: string;
}

export interface Order {
  id: string;
  restaurant_id?: string | null;
  table_id: string;
  status: OrderStatus;
  subtotal: number;
  gst_amount: number;
  total: number;
  payment_method: PaymentMethod | null;
  payment_status: PaymentStatus;
  created_at: string;
  preparing_at?: string | null;
  ready_at?: string | null;
  served_at?: string | null;
  paid_at?: string | null;
  // Joined fields for UI convenience
  table_number?: number;
  order_items?: OrderItem[];
}

export interface StaffCall {
  id: string;
  table_id: string;
  reason: string;
  status: "open" | "dismissed";
  created_at: string;
  resolved_at?: string | null;
  table_number?: number;
}

export interface CartItem {
  menuItem: MenuItem;
  qty: number;
  note: string;
}

export const MENU_CATEGORIES: MenuCategory[] = [
  "Starter",
  "Main Course",
  "Breads",
  "Rice",
  "Drinks",
  "Dessert",
];

