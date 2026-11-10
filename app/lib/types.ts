export type Lead = {
  id: number;
  name: string;
  email: string;
  whatsapp: string;
  email_verified: boolean;
  email_verified_at: Date | null;
  created_at: Date;
};

export type OrderStatus = "PENDENTE" | "PAGO" | "CANCELADO";

export type Order = {
  id: number;
  public_id: string;
  lead_id: number;
  product_slug: string;
  product_name: string;
  amount_cents: number;
  status: OrderStatus;
  mp_preference_id: string | null;
  mp_init_point: string | null;
  paid_at: Date | null;
  confirmation_email_sent_at: Date | null;
  created_at: Date;
};
