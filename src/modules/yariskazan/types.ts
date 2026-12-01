// supabase/migrations/20261127000000_init.sql şemasıyla birebir eşleşir

export interface Profile {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  city: string | null;
  age: number | null;
  gender: 'male' | 'female' | 'unspecified' | null;
  referral_code: string;
  referred_by: string | null;
  is_phone_verified: boolean;
  is_admin: boolean;
  is_banned: boolean;
  created_at: string;
}

export interface Settings {
  id: 1;
  live_show_time: string;
  prize_amount: number;
  tomorrow_prize: string;
  payout_time: string;
  invite_message: string;
  is_live: boolean;
  public_web_url: string | null; // sponsor sayfalarına gömülecek cevap butonunun web adresi
  updated_at: string;
}

export interface Host {
  id: string;
  name: string;
  link: string | null;
  location: string | null;
  is_active: boolean;
  is_tomorrow: boolean;
  sort_order: number;
  user_id: string | null; // sunucu paneline girecek kullanıcı hesabı
  profiles?: Pick<Profile, 'name' | 'email'> | null;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  organization: string | null;
  amount: number | null;
  task_date: string;
  deadline: string | null;
  is_published: boolean;
  created_at: string;
}

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface TaskSubmission {
  id: string;
  task_id: string;
  user_id: string;
  method: 'card' | 'wallet' | 'transfer';
  receipt_path: string | null;
  status: ReviewStatus;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  profiles?: Pick<Profile, 'name' | 'email' | 'phone'> | null;
  tasks?: Pick<Task, 'title' | 'amount'> | null;
}

export type ContestStatus = 'scheduled' | 'live' | 'final' | 'finished';

export interface Contest {
  id: string;
  title: string;
  contest_date: string;
  status: ContestStatus;
  winner_id: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  sponsor_name: string | null;
  answer_url: string | null;
  prize_label: string | null;
  prize_amount: number | null;
}

export type QuestionStatus = 'draft' | 'live' | 'closed';

export interface Question {
  id: string;
  contest_id: string | null;
  text: string;
  options: string[];
  time_limit: number;
  sort_order: number;
  status: QuestionStatus;
  published_at: string | null;
  closed_at: string | null;
  question_keys?: { correct_answer: number } | null;
}

export type ParticipantStatus = 'playing' | 'finalist' | 'eliminated' | 'winner';

export interface Participant {
  contest_id: string;
  user_id: string;
  status: ParticipantStatus;
  joined_at: string;
  profiles?: Pick<Profile, 'name' | 'city' | 'phone'> | null;
}

export interface ContestStats {
  total_players: number;
  still_perfect: number;
  finalist_count: number;
  eliminated_count: number;
}

export type PayoutStatus = 'awaiting_iban' | 'pending' | 'paid';

export interface Payout {
  id: string;
  contest_id: string;
  user_id: string;
  amount: number;
  prize_label: string | null;
  iban: string | null;
  status: PayoutStatus;
  scheduled_for: string | null;
  paid_at: string | null;
  created_at: string;
  profiles?: Pick<Profile, 'name' | 'phone'> | null;
  contests?: Pick<Contest, 'title' | 'contest_date'> | null;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  target_city: string | null;
  target_gender: 'male' | 'female' | null;
  target_min_age: number | null;
  target_max_age: number | null;
  target_user_ids: string[] | null;
  created_at: string;
}
