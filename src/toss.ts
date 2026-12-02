// 앱인토스 SDK 래퍼.
// 토스 앱 밖(일반 브라우저)에서는 SDK 브릿지가 없으므로, 개발용 가짜 동작으로 대체해요.
import { User, Promotion, loadFullScreenAd, showFullScreenAd } from '@apps-in-toss/web-framework';

const AD_GROUP_ID = import.meta.env.VITE_AD_GROUP_ID as string | undefined;
const PROMOTION_CODE = import.meta.env.VITE_PROMOTION_CODE as string | undefined;

function safeSupported(fn: { isSupported?: () => boolean } | undefined): boolean {
  try { return !!fn?.isSupported?.(); } catch { return false; }
}

export const inToss = safeSupported(User.getAnonymousKey);

/** 토스 사용자 고유 키 (게임용 익명 키). 브라우저에서는 기기별 가짜 키. */
export async function getUserHash(): Promise<string> {
  if (inToss) {
    const res = await User.getAnonymousKey();
    return res.hash;
  }
  const KEY = 'nunchi-dev-hash';
  let h: string | null = null;
  try { h = localStorage.getItem(KEY); } catch { /* 저장소 없음 */ }
  if (!h) {
    h = 'dev-' + crypto.randomUUID();
    try { localStorage.setItem(KEY, h); } catch { /* 저장소 없음 */ }
  }
  return h;
}

// ───────── 보상형 광고 ─────────
let adLoaded = false;
let adLoading = false;

/** 광고를 미리 불러 둬요. 앱 시작과 광고 시청 직후에 호출. */
export function preloadAd(): void {
  if (!inToss || !AD_GROUP_ID || adLoaded || adLoading || !safeSupported(loadFullScreenAd)) return;
  adLoading = true;
  loadFullScreenAd({
    options: { adGroupId: AD_GROUP_ID },
    onEvent: (e) => { if (e.type === 'loaded') { adLoaded = true; adLoading = false; } },
    onError: () => { adLoading = false; },
  });
}

/**
 * 보상형 광고를 보여주고, 끝까지 봐서 보상 조건을 채웠으면 true.
 * 브라우저에서는 개발용 가짜 광고(3초)를 띄워요.
 */
export function showRewardedAd(devFallback: () => Promise<boolean>): Promise<boolean> {
  if (!inToss || !AD_GROUP_ID || !safeSupported(showFullScreenAd)) return devFallback();
  return new Promise((resolve) => {
    let earned = false;
    let done = false;
    const finish = (ok: boolean) => { if (done) return; done = true; adLoaded = false; preloadAd(); resolve(ok); };
    showFullScreenAd({
      options: { adGroupId: AD_GROUP_ID },
      onEvent: (e) => {
        if (e.type === 'userEarnedReward') earned = true;
        if (e.type === 'dismissed') finish(earned);
        if (e.type === 'failedToShow') finish(false);
      },
      onError: () => finish(false),
    });
  });
}

// ───────── 토스포인트 지급 ─────────
export type GrantResult = { ok: true; key: string } | { ok: false; error: string };

/** 토스포인트를 지급해요 (프로모션 코드 기반). 브라우저에서는 성공한 척해요. */
export async function grantTossPoints(amount: number): Promise<GrantResult> {
  if (!inToss) return { ok: true, key: 'dev-' + Date.now() };
  if (!PROMOTION_CODE) return { ok: false, error: 'NO_PROMOTION_CODE' };
  try {
    const res = await Promotion.grantReward({ promotionCode: PROMOTION_CODE, amount });
    return { ok: true, key: res.key };
  } catch (e) {
    const code = (e as { code?: string })?.code ?? (e as Error)?.message ?? 'UNKNOWN_ERROR';
    return { ok: false, error: String(code) };
  }
}
