import wtyLogo from '../assets/wty-logo.png';
import ykLogo from '../assets/yk-logo.png';
import csLogo from '../assets/cs-logo.png';
import { supabase as wty } from '../modules/willtoyou/lib/supabase';
import { supabase as yk } from '../modules/yariskazan/lib/supabase';
import { supabase as cs } from '../modules/cekilislesat/lib/supabase';

export type ProjectId = 'wty' | 'yk' | 'cs';
export type View = 'home' | ProjectId;

export interface ProjectMeta {
  id: ProjectId;
  name: string;
  short: string;
  description: string;
  logo: string;
  /** Sekme ve kartlarda kullanılan vurgu rengi */
  accent: string;
  client: typeof wty;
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
  }
];

export const projectById = (id: ProjectId) => PROJECTS.find((p) => p.id === id)!;
