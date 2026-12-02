// Supabase 연결. 테이블에는 직접 접근하지 않고 RPC 함수만 호출해요.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
if (!url || !anonKey) throw new Error('VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY 가 비어 있어요. .env 를 확인하세요.');

// 게임 테이블과 함수는 전용 스키마 nunchi 에 있어요 (다른 앱과 같은 프로젝트를 써도 충돌 없음).
export const sb = createClient<any, 'nunchi', any>(url, anonKey, {
  db: { schema: 'nunchi' },
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'nunchi-auth' },
});

export type Result = 'win' | 'live' | 'out';

export interface GameState {
  serverTime: number;
  round: number;
  profile: {
    nickname: string; coins: number; converted: number; streak: number; pendingRestore: number;
    plays: number; wins: number; lives: number; avg: number | null; lastSeenRound: number;
  };
  cur: { number: number; boxAmount: number | null } | null;
  last: {
    round: number; number: number; result: Result; reward: number; streakBonus: number; doubled: boolean;
    roomNo: number; size: number; counts: number[]; winner: number | null; crowdN: number; crowdK: number;
  } | null;
  history: { round: number; number: number; result: Result; reward: number; crowdN: number; crowdK: number }[];
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

/** 익명 세션을 만들고 토스 사용자 키와 연결해요. */
export async function signIn(hash: string): Promise<void> {
  const { data } = await sb.auth.getSession();
  if (!data.session) {
    const { error } = await sb.auth.signInAnonymously();
    if (error) throw new Error(error.message);
  }
  await rpc('link_account', { p_hash: hash });
}

export const getState = () => rpc<GameState>('get_state');
export const submitPick = (n: number) => rpc<{ round: number; streak: number; streakBonus: number }>('submit_pick', { p_number: n });
export const openBox = () => rpc<number>('open_box');
export const doubleWin = (round: number) => rpc<void>('double_win', { p_round: round });
export const restoreStreak = () => rpc<number>('restore_streak');
export const markSeen = (round: number) => rpc<void>('mark_seen', { p_round: round });
export const beginConversion = () => rpc<{ id: string; amount: number }>('begin_conversion');
export const finishConversion = (id: string, ok: boolean, key?: string, error?: string) =>
  rpc<void>('finish_conversion', { p_id: id, p_ok: ok, p_key: key ?? null, p_error: error ?? null });

/** 서버 에러 코드를 사용자에게 보여줄 문장으로 */
export function friendlyError(e: unknown): string {
  const m = (e as Error)?.message ?? '';
  if (m.includes('already_submitted')) return '이번 판에는 이미 숫자를 냈어요.';
  if (m.includes('box_unavailable')) return '이번 판 코인 상자는 이미 열었어요.';
  if (m.includes('double_unavailable')) return '이미 받았거나 받을 수 없는 보상이에요.';
  if (m.includes('restore_unavailable')) return '되살릴 연속 기록이 없어요.';
  if (m.includes('not_enough_coins')) return '코인이 100개 이상 있어야 바꿀 수 있어요.';
  if (m.includes('conversion_in_progress')) return '전환 요청을 처리하고 있어요. 잠시 후 다시 시도하세요.';
  if (m.includes('Failed to fetch') || m.includes('NetworkError')) return '인터넷 연결을 확인해 주세요.';
  return '잠시 문제가 생겼어요. 다시 시도해 주세요.';
}
