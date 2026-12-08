// Tipos de la base escritos a mano a partir de supabase/migrations.
// Cuando exista el proyecto Supabase, reemplazar por los generados con:
//   npx supabase gen types typescript --project-id <id> > src/types/db.ts

type Table<Row, Required extends keyof Row = never> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: [];
};

export type BookingStatus = "held" | "confirmed" | "cancelled" | "completed" | "no_show";
export type OrderStatus = "pending" | "paid" | "cancelled" | "refunded";

export type Profile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  role: "customer" | "admin";
  created_at: string;
};

export type Service = {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  price_cents: number;
  currency: string;
  active: boolean;
  created_at: string;
};

export type Staff = { id: string; name: string; active: boolean; created_at: string };
export type StaffService = { staff_id: string; service_id: string };

export type AvailabilityRule = {
  id: string;
  staff_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
};

export type Booking = {
  id: string;
  user_id: string;
  service_id: string;
  staff_id: string;
  order_id: string | null;
  starts_at: string;
  ends_at: string;
  status: BookingStatus;
  hold_expires_at: string | null;
  created_at: string;
};

export type Cart = { id: string; user_id: string; updated_at: string };

export type CartItem = {
  id: string;
  cart_id: string;
  service_id: string;
  booking_id: string | null;
  quantity: number;
  created_at: string;
};

export type Order = {
  id: string;
  user_id: string;
  status: OrderStatus;
  total_cents: number;
  currency: string;
  payment_provider: string | null;
  payment_reference: string | null;
  paid_at: string | null;
  created_at: string;
};

export type OrderItem = {
  id: string;
  order_id: string;
  service_id: string;
  booking_id: string | null;
  unit_price_cents: number;
  quantity: number;
};

export type Review = {
  id: string;
  booking_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, "id">;
      services: Table<Service, "name" | "duration_minutes" | "price_cents">;
      staff: Table<Staff, "name">;
      staff_services: Table<StaffService, "staff_id" | "service_id">;
      availability_rules: Table<AvailabilityRule, "staff_id" | "weekday" | "start_time" | "end_time">;
      bookings: Table<Booking, "user_id" | "service_id" | "staff_id" | "starts_at" | "ends_at">;
      carts: Table<Cart, "user_id">;
      cart_items: Table<CartItem, "cart_id" | "service_id">;
      orders: Table<Order, "user_id">;
      order_items: Table<OrderItem, "order_id" | "service_id" | "unit_price_cents">;
      reviews: Table<Review, "booking_id" | "user_id" | "rating">;
    };
    Views: { [_ in never]: never };
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
