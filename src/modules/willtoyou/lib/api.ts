import { supabase } from './supabase';

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export interface Stats {
  users_total: number;
  users_new_7d: number;
  users_active_30d: number;
  warned_users: number;
  by_plan: Record<string, number>;
  by_engine: Record<string, number>;
  deliveries: Record<string, number>;
  content: { messages: number; videos: number; diary: number };
}

export interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  role: 'user' | 'admin';
  plan: 'free' | 'silver' | 'gold' | 'platinum';
  subscription_end: string | null;
  last_seen_at: string;
  created_at: string;
  engine_status: 'active' | 'pending' | 'deceased';
  warnings_sent: number;
  paused_until: string | null;
  language: string;
  letters: number;
  videos: number;
  diary: number;
  trusted: number;
}

export type FormFieldType = 'text' | 'textarea' | 'email' | 'phone' | 'select' | 'checkbox';
export interface FormField {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  options?: string[];
}
export interface AdminForm {
  id: string;
  slug: string;
  title: string;
  description: string;
  fields: FormField[];
  submit_label: string;
  success_message: string;
  notify_email: string;
  is_active: boolean;
  created_at: string;
  total: number;
  unread: number;
}
export interface FormSubmission {
  id: string;
  answers: { id: string; label: string; value: string }[];
  is_read: boolean;
  created_at: string;
}

export interface PaymentRow {
  id: string;
  created_at: string;
  paid_at: string | null;
  status: 'pending' | 'paid' | 'failed';
  kind: 'plan' | 'gift';
  ref: Record<string, unknown>;
  amount_cents: number;
  currency: string;
  failed_reason: string;
  user_email: string;
  user_name: string;
}

export interface ClientError {
  id: string;
  created_at: string;
  platform: string;
  app_version: string;
  message: string;
  stack: string;
  path: string;
}

export interface EngineEvent {
  id: string;
  kind: string;
  detail: Record<string, unknown>;
  created_at: string;
  user_id: string;
  email: string | null;
}

export interface DeliveryRow {
  id: string;
  kind: string;
  channel: string;
  status: 'pending' | 'sent' | 'failed' | 'skipped' | 'cancelled';
  attempts: number;
  last_error: string | null;
  scheduled_for: string;
  sent_at: string | null;
  opened_at: string | null;
  created_at: string;
  owner_email: string | null;
  to_masked: string;
}

export interface AuditRow {
  id: string;
  admin_email: string;
  action: string;
  target_user: string | null;
  target_email: string | null;
  detail: Record<string, unknown>;
  created_at: string;
}

export interface GiftOrderRow {
  id: string;
  created_at: string;
  status: 'selected' | 'paid' | 'preparing' | 'shipped' | 'delivered' | 'cancelled';
  quantity: number;
  unit_price_cents: number;
  currency: string;
  product_title: string;
  owner_email: string;
  owner_name: string;
  owner_engine_status: 'active' | 'pending' | 'deceased';
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  ship_to: string;
  gift_note: string;
  delivery_mode: 'on_death' | 'on_date';
  send_month: number | null;
  send_day: number | null;
}

export interface EngineSettings {
  warning_days: number[];
  decision_days: number;
  min_hours_after_last_warning: number;
  trusted_wait_days: number;
  app_url: string;
}

export const api = {
  whoami: () => rpc<{ role: string; aal: string }>('admin_whoami'),
  stats: () => rpc<Stats>('admin_stats'),
  users: (search = '', limit = 50, offset = 0) => rpc<AdminUser[]>('admin_list_users', { p_search: search, p_limit: limit, p_offset: offset }),
  setPlan: (user: string, plan: string, end: string | null) => rpc<void>('admin_set_plan', { p_user: user, p_plan: plan, p_end: end }),
  revive: (user: string) => rpc<void>('admin_revive_user', { p_user: user }),
  cancelDeliveries: (user: string) => rpc<number>('admin_cancel_deliveries', { p_user: user }),
  retryDelivery: (id: string) => rpc<void>('admin_retry_delivery', { p_id: id }),
  events: (limit = 100) => rpc<EngineEvent[]>('admin_recent_events', { p_limit: limit }),
  deliveries: (status: string | null = null, limit = 100) => rpc<DeliveryRow[]>('admin_recent_deliveries', { p_limit: limit, p_status: status }),
  audit: (limit = 100) => rpc<AuditRow[]>('admin_audit_list', { p_limit: limit }),
  updateSettings: (s: { warningDays: number[]; decisionDays: number; minHours: number; trustedWait: number; appUrl: string }) =>
    rpc<void>('admin_update_settings', {
      p_warning_days: s.warningDays,
      p_decision_days: s.decisionDays,
      p_min_hours: s.minHours,
      p_trusted_wait: s.trustedWait,
      p_app_url: s.appUrl
    }),
  setConfig: (key: 'pricing' | 'limits' | 'features' | 'sponsors', value: unknown) => rpc<void>('admin_set_config', { p_key: key, p_value: value }),
  giftOrders: (status: string | null = null, limit = 200) => rpc<GiftOrderRow[]>('admin_gift_orders', { p_status: status, p_limit: limit }),
  setGiftStatus: (id: string, status: string) => rpc<void>('admin_set_gift_status', { p_id: id, p_status: status }),
  forms: () => rpc<AdminForm[]>('admin_forms'),
  saveForm: (f: Omit<AdminForm, 'id' | 'slug' | 'created_at' | 'total' | 'unread'> & { id: string | null }) =>
    rpc<string>('admin_save_form', {
      p_id: f.id,
      p_title: f.title,
      p_description: f.description,
      p_fields: f.fields,
      p_submit_label: f.submit_label,
      p_success_message: f.success_message,
      p_notify_email: f.notify_email,
      p_is_active: f.is_active
    }),
  deleteForm: (id: string) => rpc<void>('admin_delete_form', { p_id: id }),
  formSubmissions: (form: string) => rpc<FormSubmission[]>('admin_form_submissions', { p_form: form }),
  markSubmission: (id: string, read: boolean) => rpc<void>('admin_mark_submission', { p_id: id, p_read: read }),
  deleteSubmission: (id: string) => rpc<void>('admin_delete_submission', { p_id: id }),
  payments: (limit = 200) => rpc<PaymentRow[]>('admin_payments', { p_limit: limit }),
  clientErrors: (limit = 100) => rpc<ClientError[]>('admin_client_errors', { p_limit: limit }),
  async getSettings(): Promise<EngineSettings | null> {
    const { data, error } = await supabase.from('engine_settings').select('*').eq('id', 1).maybeSingle();
    if (error) throw new Error(error.message);
    return data as EngineSettings | null;
  },
  async getConfig(): Promise<Record<string, any>> {
    const { data, error } = await supabase.from('app_config').select('key, value');
    if (error) throw new Error(error.message);
    return Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  }
};

export const fmtDate = (iso: string | null | undefined, withTime = false) =>
  iso
    ? new Date(iso).toLocaleString('tr-TR', withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' })
    : '—';
