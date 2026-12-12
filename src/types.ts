export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Preparing'
  | 'Ready for Pickup'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type OrderType = 'delivery' | 'pickup';
export type PaymentMethod = 'pay_on_delivery' | 'pay_on_pickup';
export type ManualKitchenStatus = 'auto' | 'open' | 'paused';

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
}

export interface Meal {
  id: number;
  category_id: number;
  category_name: string;
  category_slug: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  image_url: string;
  is_available: boolean;
  is_featured: boolean;
  prep_time_mins: number;
  spice_level: 'Mild' | 'Medium' | 'Spicy';
  created_at: string;
  updated_at: string;
}

export interface OpeningHour {
  id: number;
  day_of_week: number;
  day_name: string;
  is_open: boolean;
  open_time: string;
  close_time: string;
}

export interface KitchenStatusInfo {
  is_currently_open: boolean;
  status_label: 'Open Now' | 'Closed' | 'Orders Paused';
  reason: string;
  current_wat_time: string;
  current_day_name: string;
  today_hours: string;
  next_open_label: string;
  can_order_now: boolean;
  can_schedule: boolean;
}

export interface RestaurantSettings {
  id: number;
  restaurant_name: string;
  phone: string;
  whatsapp_number: string;
  address: string;
  delivery_enabled: boolean;
  delivery_fee: number;
  minimum_order: number;
  manual_status: ManualKitchenStatus;
  allow_scheduled_orders: boolean;
  updated_at: string;
}

export interface PublicStorefrontConfig {
  settings: RestaurantSettings;
  opening_hours: OpeningHour[];
  kitchen_status: KitchenStatusInfo;
}

export interface CartItem {
  meal_id: number;
  name: string;
  price: number;
  quantity: number;
  image_url: string;
  category_name: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  meal_id: number | null;
  meal_name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface Order {
  id: number;
  order_ref: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  delivery_address: string;
  delivery_notes: string;
  order_type: OrderType;
  payment_method: PaymentMethod;
  status: OrderStatus;
  scheduled_for: string | null;
  subtotal: number;
  delivery_fee: number;
  total_amount: number;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

export interface SalesSummary {
  total_orders: number;
  pending_orders: number;
  completed_orders: number;
  total_sales: number;
  available_meals: number;
  today_orders: number;
  weekly_sales: number;
  monthly_sales: number;
  daily_revenue: Array<{ date: string; label: string; revenue: number; orders: number }>;
  top_meals: Array<{ meal_name: string; quantity: number; revenue: number }>;
  recent_orders: Order[];
}
