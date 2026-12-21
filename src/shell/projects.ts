import wtyLogo from '../assets/wty-logo.png';
import ykLogo from '../assets/yk-logo.png';
import csLogo from '../assets/cs-logo.png';
import fbLogo from '../assets/fb-logo.png';
import blLogo from '../assets/bl-logo.png';
import imLogo from '../assets/im-logo.png';
import adLogo from '../assets/ad-logo.png';
import { supabase as wty } from '../modules/willtoyou/lib/supabase';
import { supabase as yk } from '../modules/yariskazan/lib/supabase';
import { supabase as cs } from '../modules/cekilislesat/lib/supabase';
import { supabase as fb } from '../modules/fastbird/lib/supabase';
import { supabase as bl } from '../modules/benimlesin/lib/supabase';
import { supabase as im } from '../modules/influencer/lib/supabase';

export type ProjectId = 'wty' | 'yk' | 'cs' | 'fb' | 'bl' | 'im' | 'ad';
export type View = 'home' | ProjectId;

export interface ProjectMeta {
  id: ProjectId;
  name: string;
  short: string;
  description: string;
  logo: string;
  /** Sekme ve kartlarda kullanılan vurgu rengi */
  accent: string;
  /** Supabase istemcisi; Laravel tabanlı Acil Destek gibi web panelli projelerde yok */
  client?: typeof wty;
  /** Web paneli adresi (client yoksa panel bu adreste açılır) */
  web?: string;
}

export const PROJECTS: ProjectMeta[] = [
  {
    id: 'wty',
    name: 'WillToYou',
    short: 'WillToYou',
    description: 'Dijital vasiyet, teslimat motoru, abonelikler',
    logo: wtyLogo,
    accent: '#2f7f9a',
    client: wty
  },
  {
    id: 'yk',
    name: 'Yarış Kazan',
    short: 'Yarış Kazan',
    description: 'Canlı bilgi yarışması, görevler, ödüller',
    logo: ykLogo,
    accent: '#ff6b00',
    client: yk
  },
  {
    id: 'cs',
    name: 'Çekilişle Sat',
    short: 'Çekilişle Sat',
    description: 'Çekilişli ilanlar, biletler, ödemeler',
    logo: csLogo,
    accent: '#052655',
    client: cs
  },
  {
    id: 'fb',
    name: 'FastBird',
    short: 'FastBird',
    description: 'Kurye platformu: slider, belgeler, talepler',
    logo: fbLogo,
    accent: '#ff6600',
    client: fb
  },
  {
    id: 'bl',
    name: 'Benimlesin',
    short: 'Benimlesin',
    description: 'Etkinlik ilanları, biletler, ödemeler',
    logo: blLogo,
    accent: '#420093',
    client: bl
  },
  {
    id: 'im',
    name: 'Influencer Manager',
    short: 'Influencer',
    description: 'Influencer havuzu, teklifler, bildirimler, referanslar',
    logo: imLogo,
    accent: '#dd0f74',
    client: im
  },
  {
    id: 'ad',
    name: 'Acil Destek',
    short: 'Acil Destek',
    description: 'Hizmet uzmanları, siparişler, ödemeler (web paneli)',
    logo: adLogo,
    accent: '#d62828',
    web: 'https://acill.organizeticaret.com/login'
  }
];

export const projectById = (id: ProjectId) => PROJECTS.find((p) => p.id === id)!;

/** Supabase ile ortak girişe katılan projeler */
export const SUPA_PROJECTS = PROJECTS.filter((p): p is ProjectMeta & { client: NonNullable<ProjectMeta['client']> } => !!p.client);
