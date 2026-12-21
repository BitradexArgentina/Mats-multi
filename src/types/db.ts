// Tipos de la base escritos a mano a partir de supabase/migrations.
// Cuando exista el proyecto Supabase, reemplazar por los generados con:
//   npx supabase gen types typescript --project-id <id> > src/types/db.ts

type Table<Row, Required extends keyof Row = never> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: [];
};

type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type AbonoQuote = {
  month: number | null; now?: number | null; year: number | null; list: number | null; early: number; months: number; grace: number; founder: boolean; fpct?: number; tpct?: number;
  days: number; tier?: string; plans?: Record<string, PlanInfoDb>; extra?: number; pros?: number; max_staff?: number;
  courses?: number; max_courses?: number | null; plan?: string; bought?: boolean; until?: string | null; live?: boolean;
  next?: { tier?: string; extra?: number; courses?: number } | null; chg?: { tier?: string; extra?: number; courses?: number; amount?: number } | null; pending?: string | null;
};
export type ChangeQuote = { cur: number; new: number; days: number; now: number; tnow: number; down: boolean; same: boolean; until: string | null; paid: boolean };

export type Brand = {
  logo?: string;
  cover?: string;
  primary?: string;
  accent?: string;
  theme?: "dark" | "light";
  /** Estilo elegido (lib/themes.ts): paleta de la tienda, del panel, tono de fondo y letras. */
  palette?: string;
  panelPalette?: string;
  bg?: string;
  /** Foto o textura de fondo (se oscurece con bgDim % para que se lea). */
  bgImg?: string;
  bgDim?: number;
  font?: string;
  welcome?: string;
  headline?: string;
  /** Textos editables de la tienda (ver lib/texts.ts). */
  texts?: Record<string, string>;
  /** Carrusel de trabajos (fotos con epígrafe). */
  works?: { url: string; caption?: string; t?: "v"; po?: string; svc?: string }[];
  /** Frase de confianza al lado de «Nuestros trabajos». */
  wkpro?: string;
  wkoff?: boolean;
  /** Servicios y productos recomendados en el checkout (orden que eligió el dueño). */
  recs?: string[];
  /** Banner principal de la academia (si no, el de la tienda). */
  aca_cover?: string;
  /** Página del studio. */
  studio?: { about?: string; policies?: string; faq?: { q: string; a: string }[] };
  /** Orden y visibilidad de secciones de la tienda (módulo «diseno»). */
  layout?: { order?: string[]; hide?: string[] };
  /** Ícono de la pestaña del navegador. */
  icon?: string;
  /** Asistente de arranque del dueño: último paso hecho, si lo terminó y el rubro elegido. */
  wz?: { s?: number; done?: boolean; rubro?: string };
  /** Promo emergente al entrar a la tienda. */
  promo?: { on?: boolean; title?: string; text?: string; img?: string; cta?: string; until?: string; to?: string; link?: string };
};

export type Contact = {
  whatsapp?: string;
  address?: string;
  maps?: string;
  instagram?: string;
  tiktok?: string;
  facebook?: string;
  /** Link para dejar una reseña en Google (perfil del negocio). */
  google?: string;
};

export type Payments = {
  transfer?: boolean;
  mp?: boolean;
  titular?: string;
  banco?: string;
  alias?: string;
  cbu?: string;
  cvu?: string;
  instrucciones?: string;
  mplink?: string;
  /** Mercado Pago automático conectado (la clave queda en mp_keys, nunca acá). */
  mpauto?: boolean;
};

export type DaySchedule = { on: boolean; from: string; to: string };

export type BookingConfig = {
  step?: number; // minutos entre turnos
  dep?: number; // % de seña
  hold?: number; // horas que se guarda un turno sin pago
  lead?: number; // horas mínimas de anticipación
  ahead?: number; // días visibles
  days?: Partial<Record<"0" | "1" | "2" | "3" | "4" | "5" | "6", DaySchedule>>;
  off?: string[]; // "AAAA-MM-DD"
  policy?: string; // política de turnos que se muestra en el pago
  change_hours?: number; // hasta cuántas horas antes el cliente reagenda/cancela sola
  self?: { on?: boolean; h?: number; mv?: boolean; cx?: boolean; mx?: number; txt?: string };
  loyalty?: { every?: number; reward?: string }; // tarjeta de fidelidad
  gc?: Partial<GiftCfg>; // gift cards (como Luciana)
  care?: Record<string, string>; // cuidados después del servicio, por servicio (como Luciana)
  paused?: boolean; // el dueño apagó el turnero (no se toman reservas nuevas; nada se borra)
  /** Reservas por transferencia sin comprobante: aviso y liberación (minutos). */
  nowa?: { on?: boolean; warn?: number; free?: number };
};

/** Plan pago tal como lo edita Mats en Panel maestro → Planes. */
export type PlanInfoDb = { label?: string; price?: number | null; hint?: string; order?: number; pros?: number; pro_price?: number; bullets?: string[]; max_turnos?: number; extra_off?: boolean; setup_inc?: boolean; max_items?: number; courses?: number; course_price?: number };
export type MatsBank = { alias?: string; cbu?: string; titular?: string; banco?: string; cuit?: string };

/** Plan Gratis (sin vencimiento): topes y reglas que edita Mats en Panel maestro → Planes → Gratis. */
export type GratisCfg = {
  on: boolean; label: string; hint: string; pros: number; max_turnos: number; max_items: number; photos: number; mails: number;
  max_shops: number; day_cap: number;
  /** Días sin uso: primer aviso, segundo aviso, pausa y lista para eliminar. */
  d1: number; d2: number; d3: number; d4: number;
};
/** Lo que usó este mes una tienda Gratis. */
export type GratisUse = GratisCfg & { turnos: number; items: number; used_mails: number; hidden: number; idle: boolean };
export type GratisRow = {
  id: string; slug: string; name: string; status: string; email: string | null; phone: string | null; last_use: string; days: number; since: string;
  idle_at: string | null; turnos: number; items: number; mails: number; s1: string | null; s2: string | null;
};

export type Business = {
  id: string;
  slug: string;
  name: string;
  status: "active" | "suspended";
  plan: "free" | "pro" | "gratis";
  tz: string;
  currency: string;
  brand: Brand;
  contact: Contact;
  payments: Payments;
  booking: BookingConfig;
  /** Servicios prendidos por la plataforma: {mp_auto: true, cupones: false, ...} */
  features?: Partial<Record<string, boolean>>;
  /** Qué trae cada plan (lo agrega getBusiness; no es columna). */
  plans?: Record<string, string[]>;
  /** Días de gracia después de vencer (lo agrega getBusiness). */
  grace?: number;
  founder?: boolean;
  ref_by?: string | null;
  /** Fecha en que la tienda se pausa sola (null = sin vencimiento). */
  active_until?: string | null;
  /** Máximo de servicios/productos (null = sin límite). */
  max_items?: number | null;
  /** Servicios/productos adicionales al límite del plan (los habilita Mats). */
  extra_items?: number;
  extra_courses?: number;
  next_cfg?: { tier?: string; extra?: number; courses?: number } | null;
  chg?: { tier?: string; extra?: number; courses?: number; amount?: number } | null;
  /** Máximo de profesionales activos en el turnero. */
  max_staff?: number;
  extra_pros?: number;
  buy_at?: string | null;
  /** Máximo de cursos de la academia (null = sin límite). */
  max_courses?: number | null;
  /** Fotos por producto o servicio (las fija Mats; por defecto 2). */
  max_photos?: number | null;
  /** Plan pago elegido (inicial, pro, academia, total). plan dice si está en prueba ('free') o pagando ('pro'). */
  tier?: string | null;
  /** Extras del panel del dueño (música, etc.). */
  panel?: { music?: string; musics?: { n: string; u: string }[] };
  order_seq: number;
  created_at: string;
};

export type BusinessSecrets = { business_id: string; mp_access_token: string | null; updated_at: string };
export type PlatformAdmin = { user_id: string };

export type MemberRole = "owner" | "guest" | "pro";
export type BusinessMember = {
  business_id: string;
  user_id: string;
  role: MemberRole;
  perms: Record<string, boolean>;
  display_name: string | null;
  created_at: string;
};

export type Media = { url: string; type: "image" | "video" };

export type Item = {
  id: string;
  business_id: string;
  kind: "service" | "product";
  name: string;
  category: string;
  short: string;
  descr: string;
  media: Media[];
  price: number;
  old_price: number;
  duration_min: number | null;
  deposit_pct: number | null;
  stock: number | null;
  /** Profesional fijo del servicio (como el "pro" de Luciana). */
  staff_id?: string | null;
  /** Otros profesionales que también hacen este servicio (el cliente elige con quién). */
  staff_more?: string[];
  retouch_days?: number | null;
  active: boolean;
  sort: number;
  created_at: string;
};

export type Staff = {
  id: string;
  business_id: string;
  user_id: string | null;
  name: string;
  photo: string | null;
  active: boolean;
  sort: number;
  /** Horario propio; null = usa el de la tienda. */
  hours?: StaffHours | null;
  /** % de comisión sobre lo que factura (0 = sin comisión). */
  commission?: number;
  created_at: string;
};
export type StaffHours = { days?: BookingConfig["days"]; off?: string[] };
export type StaffItem = { staff_id: string; item_id: string };

export type PayMode = "sena" | "total" | "vip";
export type Order = {
  id: string;
  business_id: string;
  no: number;
  customer: { n: string; a?: string; te: string; em?: string; nota?: string };
  items: Json[];
  total: number;
  due: number;
  pay: "transfer" | "mp" | "vip";
  pay_mode: PayMode;
  pay_status: "pendiente" | "pagado" | "no_pago";
  status: "nuevo" | "confirmado" | "completado" | "cancelado";
  receipt_path: string | null;
  access_token: string;
  mp_payment_id: string | null;
  wa_sent_at?: string | null;
  discount?: number;
  code?: string | null;
  code_kind?: "cupon" | "giftcard" | null;
  created_at: string;
};

export type BookingStatus = "pendiente" | "reservado" | "completado" | "cancelado" | "vencido" | "bloqueado";
export type Booking = {
  id: string;
  business_id: string;
  order_id: string | null;
  item_id: string | null;
  staff_id: string | null;
  service: string;
  starts_at: string;
  ends_at: string;
  status: BookingStatus;
  pay_mode: PayMode | "bloqueo";
  price: number;
  due: number;
  customer: { n?: string; te?: string; em?: string };
  note: string;
  created_at: string;
  confirmed_at: string | null;
  /** El cliente tocó «Confirmo que voy» en el recordatorio. */
  client_ok_at?: string | null;
  wa_conf_at?: string | null;
  moved_from?: string | null;
  moved_at?: string | null;
  reminded_at?: string | null;
  /** Eliminado desde el panel: no aparece en las listas, queda en Historial → Eliminados. */
  hidden_at?: string | null;
  moves?: number;
  noshow: boolean;
  over?: boolean;
  credit?: number;
};

export type Waitlist = {
  id: string;
  business_id: string;
  item_id: string | null;
  service: string;
  name: string;
  phone: string;
  pref: string;
  status: "esperando" | "avisada" | "listo";
  created_at: string;
};

export type Coupon = {
  id: string;
  business_id: string;
  code: string;
  kind: "pct" | "amt";
  value: number;
  max_uses: number | null;
  uses: number;
  until: string | null;
  active: boolean;
  created_at: string;
};

export type GiftCfg = { montos: number[]; svc: boolean; libre: boolean; min: number; dias: number; fis: boolean; fisCost: number; fistxt: string };

export type GiftCard = {
  id: string;
  business_id: string;
  code: string;
  initial: number;
  balance: number;
  to_name: string;
  from_name: string;
  until: string | null;
  active: boolean;
  created_at: string;
  kind: "monto" | "servicio";
  item_id: string | null;
  svc: string;
  msg: string;
  tel: string;
  fmt: "digital" | "fisica";
  pay: "studio" | "transfer" | "mp";
  status: "pendiente" | "activa" | "anulada";
  charge: number | null;
  uses: GiftUse[];
  active_at: string | null;
  expires_at: string | null;
  wa_at: string | null;
};

export type GiftUse = { a: number; at?: string; note?: string; no?: number; who?: string };

export type Client = {
  business_id: string;
  phone: string;
  name: string;
  birthday: string | null;
  notes: string;
  redeemed?: number;
  updated_at: string;
};

export type Review = {
  id: string;
  business_id: string;
  booking_id: string;
  name: string;
  rating: number;
  comment: string | null;
  visible: boolean;
  created_at: string;
  item_id: string | null;
};

export type Database = {
  public: {
    Tables: {
      businesses: Table<Business, "slug" | "name">;
      business_secrets: Table<BusinessSecrets, "business_id">;
      platform_admins: Table<PlatformAdmin, "user_id">;
      business_members: Table<BusinessMember, "business_id" | "user_id" | "role">;
      items: Table<Item, "business_id" | "name" | "price">;
      staff: Table<Staff, "business_id" | "name">;
      staff_items: Table<StaffItem, "staff_id" | "item_id">;
      orders: Table<Order, "business_id" | "no" | "customer" | "items" | "total" | "due" | "pay" | "pay_mode">;
      bookings: Table<Booking, "business_id" | "starts_at" | "ends_at">;
      waitlist: Table<Waitlist, "business_id" | "name" | "phone">;
      platform_cfg: Table<{ id: number; support_wa: string; plans: Record<string, string[]>; early_pct: number; grace_days: number; founder_price: number | null; founder_pct: number; founder_slots: number; year_months: number; sales_promo: Record<string, unknown>; price_month: number | null; trial_days: number; plan_days: number; updated_at: string }, never>;
      cal_keys: Table<{ business_id: string; key: string; created_at: string }, "business_id">;
      coupons: Table<Coupon, "business_id" | "code" | "kind" | "value">;
      giftcards: Table<GiftCard, "business_id" | "code" | "initial" | "balance">;
      clients: Table<Client, "business_id" | "phone">;
      reviews: Table<Review, "business_id" | "booking_id" | "rating">;
      notice_seen: Table<{ business_id: string; ref: string; seen_at: string }, "business_id" | "ref">;
      biz_events: Table<{ id: string; business_id: string; kind: string; icon: string; title: string; body: string; url: string; ref: string | null; created_at: string }, "business_id" | "kind" | "title">;
      signups: Table<
        { id: string; created_at: string; business: string; slug: string; owner: string; email: string; phone: string; city: string | null; status: "nueva" | "aprobada" | "descartada"; business_id: string | null; toast: boolean },
        "business" | "slug" | "owner" | "email" | "phone"
      >;
      academia_cfg: Table<{ business_id: string; key: string; val: Json; updated_at: string }, "business_id" | "key">;
      academia_lessons: Table<{ business_id: string; val: Json; comu: Json; updated_at: string }, "business_id">;
      setup_requests: Table<{ id: string; business_id: string; status: "pedido" | "armado" | "revisar" | "entregado"; data: Json; created_at: string; updated_at: string }, "business_id">;
      academia_students: Table<
        { id: number; business_id: string; name: string | null; email: string | null; wa: string | null; course_id: string; status: string; plan: string | null; user_id: string | null; data: Json; created_at: string },
        "business_id" | "course_id" | "status"
      >;
      plan_payments: Table<{ id: string; business_id: string; mp_payment: string; amount: number; days: number; created_at: string }, "business_id" | "mp_payment" | "amount" | "days">;
    };
    Views: { [_ in never]: never };
    Functions: {
      photo_read_take: { Args: { p_business: string }; Returns: number };
      is_platform_admin: { Args: Record<string, never>; Returns: boolean };
      mats_contact: { Args: Record<string, never>; Returns: string };
      signup_ref: { Args: { p_slug: string; p_ref: string }; Returns: undefined };
      biz_wins: { Args: { p_business: string }; Returns: { turnos: number; plata: number; clientas: number } | null };
      ref_count: { Args: { p_business: string }; Returns: number };
      abono_quote: { Args: { p_business: string }; Returns: AbonoQuote | null };
      abono_change_quote: { Args: { p_business: string; p_tier: string; p_extra: number; p_courses: number }; Returns: ChangeQuote };
      abono_change_req: { Args: { p_business: string; p_tier: string; p_extra: number; p_courses: number }; Returns: { ok: boolean; mode: "pay" | "scheduled" | "applied"; amount?: number; tamount?: number; until?: string } };
      abono_change_transfer: { Args: { p_business: string; p_path: string; p_note?: string }; Returns: number };
      platform_transfers2: { Args: Record<string, never>; Returns: { id: number; business_id: string; slug: string; name: string; tier: string; extra_pros: number; amount: number; year: boolean; path: string; note: string; status: string; created_at: string; phone: string | null; kind: string; chg: { tier?: string; extra?: number; courses?: number } | null; email: string | null; first: boolean }[] };
      platform_set_transfer_pct: { Args: { p: number }; Returns: undefined };
      biz_max_courses: { Args: { p_biz: string }; Returns: number | null };
      abono_set_courses: { Args: { p_business: string; p_n: number }; Returns: undefined };
      bk_wa_conf: { Args: { p_id: string }; Returns: boolean };
      platform_trials: {
        Args: Record<string, never>;
        Returns: { id: string; slug: string; name: string; plan: string; status: string; created_at: string; active_until: string | null; servicios: number; turnos: number; plata: number; email: string | null; phone: string | null; last_in: string | null; logo: boolean }[];
      };
      gratis_offer: { Args: Record<string, never>; Returns: GratisCfg & { open: boolean } };
      gratis_use: { Args: { p_business: string }; Returns: GratisUse | null };
      gratis_wake: { Args: { p_business: string }; Returns: undefined };
      gratis_rows: { Args: Record<string, never>; Returns: GratisRow[] };
      platform_set_gratis: { Args: { p: Partial<GratisCfg> }; Returns: undefined };
      plan_defaults: { Args: Record<string, never>; Returns: Record<string, string[]> };
      platform_set_plans: { Args: { p: Record<string, string[]> }; Returns: undefined };
      plan_meta: { Args: Record<string, never>; Returns: Record<string, PlanInfoDb> };
      recent_sales: { Args: Record<string, never>; Returns: { k: string; kind: "buy" | "trial"; n: string | null; tier: string; amount: number; at: string }[] };
      sales_promo: { Args: Record<string, never>; Returns: { title?: string; text?: string; cta?: string; to?: string; link?: string; img?: string; v?: string } | null };
      platform_set_plan_meta: { Args: { p: Record<string, PlanInfoDb> }; Returns: undefined };
      setup_info: { Args: Record<string, never>; Returns: Record<string, unknown> | null };
      platform_set_setup_cfg: { Args: { p: Record<string, unknown> }; Returns: undefined };
      platform_delete_business: { Args: { p_id: string }; Returns: { ok: boolean; slug?: string; users?: number; error?: string } };
      platform_delete_signup: { Args: { p_id: string }; Returns: boolean };
      abono_set_extra: { Args: { p_business: string; p_n: number }; Returns: undefined };
      biz_max_staff: { Args: { p_biz: string }; Returns: number };
      biz_max_items: { Args: { p_biz: string }; Returns: number | null };
      mats_bank: { Args: Record<string, never>; Returns: MatsBank };
      platform_set_bank: { Args: { p: MatsBank }; Returns: undefined };
      plan_buy: { Args: { p_business: string; p_slug: string; p_owner: string; p_email: string; p_phone: string; p_tier: string; p_extra?: number; p_device?: string | null }; Returns: { ok: boolean; slug: string; id: string; email: string; pass: string; amount: number | null } };
      abono_transfer: { Args: { p_business: string; p_path: string; p_year?: boolean; p_note?: string }; Returns: number };
      platform_transfers: { Args: Record<string, never>; Returns: { id: number; business_id: string; slug: string; name: string; tier: string; extra_pros: number; amount: number; year: boolean; path: string; note: string; status: string; created_at: string; phone: string | null }[] };
      platform_transfer_review: { Args: { p_id: number; p_ok: boolean }; Returns: string };
      bday_ask: { Args: { p_token: string }; Returns: boolean };
      bday_set: { Args: { p_token: string; p_bd: string }; Returns: boolean };
      aca_login: { Args: { p_business: string; p_login: string }; Returns: string | null };
      abono_set_tier: { Args: { p_business: string; p_tier: string }; Returns: undefined };
      signup_trial: {
        Args: { p_business: string; p_slug: string; p_owner: string; p_email: string; p_phone: string; p_city?: string | null; p_ref?: string | null; p_device?: string | null; p_tier?: string | null };
        Returns: { ok: boolean; slug: string; days: number };
      };
      mats_offer: { Args: Record<string, never>; Returns: { wa: string; price: number | null; trial: number; mp: boolean } };
      platform_set_mp: { Args: { p_token: string | null }; Returns: boolean };
      platform_approve_signup: { Args: { p_id: string; p_password: string }; Returns: string };
      signup_request: {
        Args: { p_business: string; p_slug: string; p_owner: string; p_email: string; p_phone: string; p_city?: string | null };
        Returns: { ok: boolean };
      };
      mp_set_token: { Args: { p_business: string; p_token: string }; Returns: boolean };
      is_member: { Args: { p_business: string }; Returns: boolean };
      is_owner: { Args: { p_business: string }; Returns: boolean };
      platform_owners: { Args: Record<string, never>; Returns: { business_id: string; email: string }[] };
      platform_set_owner_password: { Args: { p_business: string; p_password: string }; Returns: undefined };
      platform_seed_business: { Args: { p_business: string }; Returns: undefined };
      push_public_key: { Args: Record<string, never>; Returns: string };
      save_push_sub: { Args: { p_endpoint: string; p_p256dh: string; p_auth: string }; Returns: boolean };
      save_push_sub2: { Args: { p_endpoint: string; p_p256dh: string; p_auth: string; p_origin: string }; Returns: boolean };
      drop_push_sub: { Args: { p_endpoint: string }; Returns: boolean };
      test_push: { Args: Record<string, never>; Returns: boolean };
      platform_create_business: {
        Args: { p_slug: string; p_name: string; p_email: string; p_password: string; p_plan?: string };
        Returns: string;
      };
      bk_busy: {
        Args: { p_slug: string; p_from: string; p_to: string };
        Returns: { staff_id: string | null; s: string; e: string }[];
      };
      place_order: {
        Args: { p_slug: string; p_pay: string; p_mode: string; p_customer: Json; p_items: Json };
        Returns: Json;
      };
      order_view: { Args: { p_token: string }; Returns: Json };
      order_wa: { Args: { p_token: string }; Returns: boolean };
      clients_summary: { Args: { p_business: string }; Returns: Json };
      bk_manual: {
        Args: {
          p_business: string;
          p_start: string;
          p_minutes: number;
          p_service: string;
          p_name: string;
          p_phone: string;
          p_price?: number;
          p_staff?: string | null;
          p_item?: string | null;
          p_over?: boolean;
        };
        Returns: string;
      };
      code_check: { Args: { p_slug: string; p_code: string; p_total: number }; Returns: Json };
      order_apply_code: { Args: { p_token: string; p_code: string }; Returns: Json };
      gc_buy: {
        Args: { p_slug: string; p_kind: string; p_item: string | null; p_amount: number; p_de: string; p_para: string; p_msg: string; p_tel: string; p_fmt: string; p_pay: string };
        Returns: Json;
      };
      gc_view: { Args: { p_slug: string; p_code: string }; Returns: Json };
      gc_wa: { Args: { p_slug: string; p_code: string }; Returns: boolean };
      gc_admin_new: {
        Args: { p_business: string; p_kind: string; p_item: string | null; p_amount: number; p_de: string; p_para: string; p_msg: string; p_tel: string; p_fmt: string; p_days: number };
        Returns: Json;
      };
      gc_set: { Args: { p_id: string; p_status: string }; Returns: boolean };
      gc_use: { Args: { p_business: string; p_code: string; p_amount: number; p_note?: string }; Returns: Json };
      gc_expiry: { Args: { p_id: string; p_until: string | null }; Returns: boolean };
      loyalty_view: { Args: { p_token: string }; Returns: Json };
      loyalty_redeem: { Args: { p_business: string; p_phone: string }; Returns: boolean };
      team_invite: { Args: { p_business: string; p_email: string; p_password: string; p_name: string; p_perms: Json }; Returns: string };
      team_list: {
        Args: { p_business: string };
        Returns: { user_id: string; email: string; role: string; perms: Record<string, boolean>; display_name: string }[];
      };
      cal_feed: { Args: { p_slug: string; p_key: string }; Returns: Json };
      wl_join: { Args: { p_slug: string; p_item: string | null; p_name: string; p_phone: string; p_pref: string }; Returns: boolean };
      bk_noshow: { Args: { p_id: string; p_val: boolean }; Returns: boolean };
      bk_client_change: { Args: { p_token: string; p_booking: string; p_start: string | null }; Returns: Json };
      bk_client_ok: { Args: { p_token: string; p_booking: string }; Returns: Json };
      review_add: { Args: { p_token: string; p_booking: string; p_rating: number; p_comment?: string }; Returns: Json };
      mail_usage: { Args: Record<string, never>; Returns: Json };
      bk_set: { Args: { p_id: string; p_status: string }; Returns: boolean };
      bk_hide: { Args: { p_id: string; p_on: boolean }; Returns: boolean };
      order_approve: { Args: { p_order: string }; Returns: boolean };
      bk_block: {
        Args: { p_business: string; p_start: string; p_end: string; p_note: string; p_staff?: string };
        Returns: string;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
