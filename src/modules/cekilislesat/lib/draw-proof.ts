import { supabase } from './supabase';
import { sha256Hex } from './sha256';

// Kanıtlanabilir adil çekiliş (bkz. Çekilişle Sat/supabase/migrations/011_automated_draws.sql):
//   mühür  = SHA-256(tohum)                      -> ilan yayına alınırken herkese açık yazılır
//   özet   = SHA-256(tohum ":" drand_rastgeleliği ":" ilan_no)
//   kazanan bilet = (özetin ilk 15 hanesi, 16'lık sayı) mod bilet_sayısı + 1
export interface DrawProof {
  listingId: string;
  winnerId: string;
  winnerName: string;
  drawnAt: string;
  seed: string;
  seedHash: string;
  chain: string;
  round: number;
  randomness: string;
  ticketCount: number;
  winningNumber: number;
}

interface Row {
  listing_id: string;
  winner_id: string;
  drawn_at: string;
  seed: string | null;
  seed_hash: string | null;
  drand_chain: string | null;
  drand_round: number | string | null;
  drand_randomness: string | null;
  ticket_count: number | null;
  winning_ticket_number: number | null;
}

export async function fetchDrawProof(listingId: string): Promise<DrawProof | null> {
  const { data, error } = await supabase
    .from('draws')
    .select('listing_id, winner_id, drawn_at, seed, seed_hash, drand_chain, drand_round, drand_randomness, ticket_count, winning_ticket_number')
    .eq('listing_id', listingId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const r = data as unknown as Row;
  const { data: profile } = await supabase.from('public_profiles').select('full_name').eq('id', r.winner_id).maybeSingle();
  return {
    listingId: r.listing_id,
    winnerId: r.winner_id,
    winnerName: (profile as { full_name: string | null } | null)?.full_name ?? '',
    drawnAt: r.drawn_at,
    seed: r.seed ?? '',
    seedHash: r.seed_hash ?? '',
    chain: r.drand_chain ?? '',
    round: Number(r.drand_round ?? 0),
    randomness: r.drand_randomness ?? '',
    ticketCount: Number(r.ticket_count ?? 0),
    winningNumber: Number(r.winning_ticket_number ?? 0)
  };
}

export interface Verification {
  sealOk: boolean;
  computedNumber: number;
  matches: boolean;
}

export function verifyDraw(p: DrawProof): Verification {
  const sealOk = !!p.seed && sha256Hex(p.seed) === p.seedHash;
  if (!p.seed || !p.randomness || p.ticketCount < 1) return { sealOk, computedNumber: 0, matches: false };
  const digest = sha256Hex(`${p.seed}:${p.randomness}:${p.listingId}`);
  const index = BigInt('0x' + digest.slice(0, 15)) % BigInt(p.ticketCount);
  const computedNumber = Number(index) + 1;
  return { sealOk, computedNumber, matches: sealOk && computedNumber === p.winningNumber };
}
