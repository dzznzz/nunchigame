import './styles.css';
import { SPRITES } from './sprites';
import * as api from './api';
import type { GameState, Result } from './api';
import { getUserHash, preloadAd, showRewardedAd, grantTossPoints } from './toss';

// ───────── 게임 규칙 (서버 SQL 과 같은 값) ─────────
const MAXN = 50, ROOM = 50;
const R = { join: 1, live: 5, win: 10, streak7: 50, convert: 100, boxMin: 1, boxMax: 3, minRoom: 10 };

// ───────── DOM ─────────
document.body.insertAdjacentHTML('afterbegin', SPRITES);
const $ = (id: string) => document.getElementById(id)!;
const ic = (name: string, cls = 'ic') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const chick = (cls: string, think = false) => `<svg class="${cls}" viewBox="0 0 140 130" aria-hidden="true"><use href="#${think ? 'chickThink' : 'chick'}"/></svg>`;

// ───────── 상태 ─────────
type View = 'loading' | 'error' | 'result' | 'pick' | 'record' | 'rules';
let S: GameState | null = null;
let view: View = 'loading';
let backTo: View = 'pick';
let selected: number | null = null;
let busy = false;
let clockOffset = 0; // 서버시간 - 기기시간 (초)
let refreshTimer: number | undefined;
const RULES_SEEN_KEY = 'nunchi-rules-seen';

// ───────── 시간 (KST, 2시간 단위 회차) ─────────
const startOf = (r: number) => new Date((r * 7200 - 32400) * 1000);
const kst = (d: Date) => {
  const parts = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', hourCycle: 'h23' }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return { m: get('month'), d: get('day'), wd: get('weekday'), h: get('hour').padStart(2, '0') };
};
const hh = (r: number) => `${kst(startOf(r)).h}:00`;
const roundLabel = (r: number) => { const k = kst(startOf(r)); return `${k.m}월 ${k.d}일 (${k.wd}) ${k.h}:00`; };
const shortLabel = (r: number) => { const k = kst(startOf(r)); return `${k.m}/${k.d} ${k.h}:00`; };
const nowSec = () => Date.now() / 1000 + clockOffset;

// ───────── 유틸 ─────────
let toastTimer: number | undefined;
function toast(msg: string) {
  const el = $('toast'); el.textContent = msg; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => (el.hidden = true), 2600);
}
function devAd(): Promise<boolean> {
  return new Promise((resolve) => {
    const ov = $('adOverlay'), cnt = $('adCount'), btn = $('adDone') as HTMLButtonElement;
    let n = 3; cnt.textContent = String(n); btn.disabled = true; ov.hidden = false;
    const iv = window.setInterval(() => {
      n--; cnt.textContent = n > 0 ? String(n) : '완료';
      if (n <= 0) { window.clearInterval(iv); btn.disabled = false; btn.focus(); }
    }, 1000);
    btn.onclick = () => { ov.hidden = true; resolve(true); };
  });
}
const PILL: Record<Result | 'miss', [string, string]> = { win: ['win', '1등'], live: ['live', '생존'], out: ['out', '탈락'], miss: ['miss', '불참'] };
const pill = (st: Result) => `<span class="pill ${PILL[st][0]}">${PILL[st][1]}</span>`;
const topChips = () => `<span class="chip" title="연속 참여">${ic('fire')}${S!.profile.streak}일</span><span class="chip" title="코인">${ic('coin')}${S!.profile.coins}</span>`;
const helpBtn = () => `<button class="chip help" id="goRules" aria-label="게임 방법">?</button>`;
const logo = () => `<div class="logo">${chick('mini')}눈치<span>게임</span></div>`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function decorations(win: boolean) {
  const conf = win ? [['6%', '22%', '#FF7AA2', -20], ['91%', '18%', '#FFD45A', 25], ['8%', '58%', '#7EE7FF', 35], ['92%', '50%', '#FF7AA2', -35], ['5%', '86%', '#FFD45A', 15], ['93%', '84%', '#7EE7FF', -15], ['4%', '40%', '#7EF0C4', 50], ['95%', '34%', '#FFFFFF', -50]] : [];
  const sparks = [['18%', '32%', 14], ['80%', '38%', 18], ['70%', '8%', 10], ['30%', '78%', 10], ['90%', '70%', 12]];
  return `<span class="rays"></span>` +
    conf.map(([l, t, c, r], i) => `<span class="confetti" style="left:${l};top:${t};background:${c};rotate:${r}deg;animation-delay:${i * 0.3}s"></span>`).join('') +
    sparks.map(([l, t, s], i) => `<svg class="spark" style="left:${l};top:${t};width:${s}px;height:${s}px;animation-delay:${i * 0.45}s" aria-hidden="true"><use href="#i-spark"/></svg>`).join('');
}

// ───────── 화면: 결과 ─────────
function renderResult(): string {
  const L = S!.last; if (!L) return '';
  const c = [0, ...L.counts], mine = L.number, max = Math.max(...c);
  const verdict = L.result === 'win' ? `${ic('trophy', 'trophy')}<span class="big">1등!</span>`
    : L.result === 'live' ? `${ic('star', 'trophy')}<span class="big mint">생존!</span>` : `<span class="big plain">아깝다!</span>`;
  const head = L.result === 'out' ? `<b>${mine}번</b>은 ${c[mine]}명이<br>같이 골랐어요` : `<b>${mine}번</b>을 고른 사람은<br>나 혼자였어요!`;
  const tiny = L.size < R.minRoom ? `이번 방은 ${L.size}명뿐이라 참여 보상만 받아요.`
    : L.result === 'win' ? '혼자 고른 숫자 중 가장 작은 숫자예요.' : L.winner ? `이 방의 1등 숫자는 ${L.winner}번이었어요.` : '혼자 고른 숫자가 없어서 1등이 없어요.';
  const pos = (n: number) => ((n - 0.5) / MAXN * 100).toFixed(2) + '%';
  const bars = c.slice(1).map((k, i) => {
    const n = i + 1;
    let cls = k === 0 ? 'zero' : k === 1 ? 'uniq' : '';
    if (n === L.winner) cls = 'win';
    if (n === mine) cls = 'mine';
    return `<div class="${cls}" style="height:${k ? Math.max(5, Math.round(k / max * 100)) + '%' : '0'}" title="${n}번: ${k}명"></div>`;
  }).join('');
  const smallRoom = L.size < R.minRoom;
  const rows = [
    { label: '참여', amt: R.join, icon: 'sprout' },
    ...(smallRoom ? [] : L.result === 'win' ? [{ label: '1등', amt: R.win, icon: 'trophy' }] : L.result === 'live' ? [{ label: '생존 (나 혼자 고른 숫자)', amt: R.live, icon: 'star' }] : []),
    ...(L.streakBonus ? [{ label: '7일 연속 참여', amt: L.streakBonus, icon: 'fire' }] : []),
    ...(L.doubled ? [{ label: '1등 보상 한 번 더', amt: R.win, icon: 'gift' }] : []),
  ];
  const total = rows.reduce((a, r) => a + r.amt, 0);
  const uniq = c.slice(1).filter((k) => k === 1).length;
  const canDouble = L.result === 'win' && !smallRoom && !L.doubled && L.round >= S!.round - 12;

  return `
    <div class="bar">${logo()}<div class="bar-right">${topChips()}${helpBtn()}</div></div>
    <div class="hero ${L.result === 'out' ? 'out' : ''}">
      ${decorations(L.result === 'win')}
      <span class="tagpill">${ic('clock')}${roundLabel(L.round)} 판 · ${L.roomNo}번 방</span>
      <p class="head">${head}</p>
      <div class="verdict">${verdict}</div>
      <p class="tiny">${tiny}</p>
    </div>
    <div class="card">
      <div class="label center">${ic('chart')}방 전체 숫자별 선택 현황</div>
      <div class="chart">
        <span class="marker" style="left:${pos(mine)}">나 · ${c[mine]}명</span>
        <div class="hist" role="img" aria-label="1번부터 50번까지 선택 인원. 내 숫자 ${mine}번 ${c[mine]}명, 혼자 고른 숫자 ${uniq}개, 가장 많이 겹친 숫자 ${L.crowdN}번 ${L.crowdK}명.">${bars}</div>
        <div class="axis">${[1, 10, 20, 30, 40, 50].map((n) => `<span style="left:${pos(n)}">${n}</span>`).join('')}</div>
      </div>
      <div class="legend"><span><i style="background:var(--accent)"></i>내 숫자</span><span><i style="background:var(--gold)"></i>1등</span><span><i style="background:#1FBF86"></i>혼자 고른 숫자</span><span><i style="background:var(--bar-2)"></i>겹친 숫자</span></div>
    </div>
    <div class="tiles">
      <div class="tile"><span class="ibox">${ic('users')}</span><div><span class="k">참여 인원</span><span class="v">${L.size}<small>명</small></span></div></div>
      <div class="tile"><span class="ibox">${ic('trophy')}</span><div><span class="k">1등 숫자</span><span class="v">${L.winner ?? '없음'}<small>${L.winner ? '번' : ''}</small></span></div></div>
      <div class="tile"><span class="ibox">${ic('star')}</span><div><span class="k">혼자 고른 숫자</span><span class="v">${uniq}<small>개</small></span></div></div>
      <div class="tile"><span class="ibox">${ic('fire')}</span><div><span class="k">가장 많이 겹침</span><span class="v">${L.crowdN}<small>번 · ${L.crowdK}명</small></span></div></div>
    </div>
    <div class="card">
      <div class="label">${ic('coin')}이번 판에서 받은 코인</div>
      <div class="rewards">${rows.map((r) => `<div class="row"><span>${ic(r.icon)}${r.label}</span><span>+${r.amt}</span></div>`).join('')}
        <div class="row total"><span>합계</span><span>+${total}코인</span></div></div>
      ${smallRoom ? `<p class="note">이번 방은 ${L.size}명이라 1등·생존 보상 없이 참여 보상만 드려요. 방 인원이 ${R.minRoom}명 이상일 때 보상이 나가요.</p>` : ''}
      ${canDouble ? `<button class="btn gold sm" id="btnDouble">${ic('gift')}광고 보고 1등 보상 한 번 더 받기 <span class="tag">+${R.win}</span></button>` : ''}
    </div>
    <div class="cta"><button class="btn" id="goPick">${S!.cur ? '이번 판에 낸 숫자 보기' : '이번 판 숫자 고르기'} ${ic('chev')}</button></div>`;
}

// ───────── 화면: 숫자 고르기 ─────────
function renderPick(): string {
  const s = S!, t = s.cur;
  const hints = ['다들 1, 2는 피하겠지?', '7은 인기가 많던데…', '작은 숫자일수록 겹치기 쉬워', '아무도 안 고를 숫자, 어디 있지?'];
  if (s.last?.winner) hints.push(`지난 판 1등은 ${s.last.winner}번이었어!`);
  const hint = hints[s.round % hints.length];
  const top = `<div class="bar">${logo()}<div class="bar-right">${topChips()}${helpBtn()}<button class="chip link" id="goRecord">기록${ic('chev')}</button></div></div>`;
  const banner = s.profile.pendingRestore ? `<div class="banner"><p>${ic('heart')}<span>어제 한 판도 참여하지 않아서 <b>연속 ${s.profile.pendingRestore}일</b> 기록이 끊겼어요. 오늘 안에 되살릴 수 있어요.</span></p>
    <button class="btn sm" id="btnRestore">광고 보고 연속 기록 되살리기</button></div>` : '';
  const seeResult = s.last ? `<button class="linkbtn" id="goResult">지난 판 결과 다시 보기</button>` : '';

  if (t) {
    return top + banner + `
      <div class="card locked">
        <div class="label center">${ic('clock')}${roundLabel(s.round)} 판 · 제출 완료</div>
        <div class="ticket"><span class="disc"></span><span class="n">${t.number}</span>${chick('peek', true)}</div>
        <h2>이번 판은 ${t.number}번으로 정했어요</h2>
        <span class="countdown">${ic('clock')}${hh(s.round + 1)}에 결과 공개</span>
        <p class="sub">${ic('bell')} 마감 후 1~2분 안에 결과가 나와요.</p>
      </div>
      <div class="card boxcard">
        ${ic('gift')}
        <div class="txt"><b>이번 판 코인 상자</b><span class="sub">${t.boxAmount ? `${t.boxAmount}코인을 받았어요` : `${R.boxMin}~${R.boxMax}코인이 들어 있어요`}</span></div>
        ${t.boxAmount ? '' : `<button class="btn gold" id="btnBox">광고 보고 열기</button>`}
      </div>${seeResult}`;
  }
  const nums = Array.from({ length: MAXN }, (_, i) => i + 1)
    .map((n) => `<button class="num" data-n="${n}" aria-pressed="${selected === n}" aria-label="${n}번">${n}</button>`).join('');
  return top + banner + `
    <div class="ask">
      <span class="roundpill">${ic('clock')}${roundLabel(s.round)} 판 · ${hh(s.round + 1)} 마감</span>
      <h1>이번 판은 <em>어떤 숫자</em>를<br>고르시겠어요?</h1>
      <p class="sub">혼자 고른 숫자 중 가장 작은 숫자가 1등이에요. <button class="inline-link" id="goRules2">게임 방법</button></p>
    </div>
    <div class="stage">
      <span class="q q1">?</span><span class="q q2">?</span>
      <svg class="sp" style="right:calc(50% - 130px);top:96px;width:14px;height:14px" aria-hidden="true"><use href="#i-spark"/></svg>
      <svg class="sp" style="left:calc(50% - 140px);top:110px;width:10px;height:10px" aria-hidden="true"><use href="#i-spark"/></svg>
      ${chick('mascot', true)}
      <div class="bubble">${hint}</div>
    </div>
    <div class="grid" id="grid">${nums}</div>
    <div class="rule"><span>${ic('sprout')}참여 +${R.join}</span><span>${ic('star')}생존 +${R.live}</span><span>${ic('trophy')}1등 +${R.win}</span></div>
    ${seeResult}
    <div class="cta"><button class="btn" id="btnLock" ${selected ? '' : 'disabled'}>${selected ? `${selected}번 선택하기 ${ic('chev')}` : '숫자를 하나 골라 주세요'}</button></div>`;
}

// ───────── 화면: 게임 방법 ─────────
function renderRules(): string {
  const ex: [number, number, Result | 'none'][] = [[1, 3, 'out'], [2, 2, 'out'], [3, 1, 'win'], [4, 4, 'out'], [5, 1, 'live'], [6, 0, 'none']];
  const exHtml = ex.map(([n, k, st]) => `<div class="ex ${st}"><span class="ball">${n}</span><span class="cnt">${k}명</span>${st === 'none' ? '<span class="pill miss">아무도 없음</span>' : pill(st)}</div>`).join('');
  const first = !rulesSeen();
  return `
    <div class="bar"><button class="back" id="goBackRules">${ic('back')}게임 방법</button><div class="bar-right">${topChips()}</div></div>
    <div class="rules-hero">
      ${chick('mascot', true)}
      <div><p class="rh-title">남들이 안 고를<br><em>가장 작은 숫자</em>를 찾아라!</p>
      <p class="sub">2시간마다 한 판, 숫자 하나만 고르면 끝이에요.</p></div>
    </div>
    <div class="card">
      <div class="label">${ic('clock')}이렇게 진행돼요</div>
      <ol class="steps">
        <li><b>숫자 고르기</b><span>1부터 50까지 숫자 하나를 골라 제출해요. 제출한 숫자는 바꿀 수 없어요.</span></li>
        <li><b>2시간마다 마감</b><span>하루 12판, 0시·2시·4시 … 22시 정각에 마감해요. 마감 때 참여자를 50명 안팎씩 무작위로 한 방에 모아요.</span></li>
        <li><b>결과 확인</b><span>방 안에서 각 숫자를 몇 명이 골랐는지 공개되고, 결과에 따라 코인을 받아요. 방 인원이 ${R.minRoom}명 미만이면 참여 보상만 받아요.</span></li>
      </ol>
    </div>
    <div class="card">
      <div class="label">${ic('trophy')}1등, 생존, 탈락</div>
      <div class="verdicts">
        <div class="vd win">${ic('trophy')}<div><b>1등</b><span>나 혼자 고른 숫자이면서, 혼자 고른 숫자들 중 <strong>가장 작은</strong> 숫자. 방마다 1명뿐이에요.</span></div></div>
        <div class="vd live">${ic('star')}<div><b>생존</b><span>나 혼자 고른 숫자지만, 나보다 작은 숫자를 혼자 고른 사람이 있는 경우예요.</span></div></div>
        <div class="vd out">${ic('heart')}<div><b>탈락</b><span>다른 사람과 같은 숫자를 골랐어요. 2명이든 10명이든 겹치면 탈락이에요.</span></div></div>
      </div>
    </div>
    <div class="card">
      <div class="label">${ic('bulb')}예시로 볼까요?</div>
      <p class="sub">어느 방에서 1~6번을 이렇게 골랐다면</p>
      <div class="ex-grid">${exHtml}</div>
      <ul class="ex-notes">
        <li><b>1번, 2번, 4번</b>은 여러 명이 겹쳐서 탈락이에요.</li>
        <li>혼자 고른 숫자는 <b>3번</b>과 <b>5번</b>이에요.</li>
        <li>그중 더 작은 <b>3번이 1등</b>, <b>5번은 생존</b>이에요.</li>
        <li>혼자 고른 숫자가 하나도 없으면 그 방은 1등이 없어요.</li>
      </ul>
    </div>
    <div class="card">
      <div class="label">${ic('coin')}받을 수 있는 코인</div>
      <div class="rewards">
        <div class="row"><span>${ic('sprout')}참여</span><span>+${R.join}</span></div>
        <div class="row"><span>${ic('star')}생존</span><span>+${R.live}</span></div>
        <div class="row"><span>${ic('trophy')}1등</span><span>+${R.win}</span></div>
        <div class="row"><span>${ic('gift')}판마다 코인 상자 (광고 시청)</span><span>+${R.boxMin}~${R.boxMax}</span></div>
        <div class="row"><span>${ic('fire')}7일 연속 참여</span><span>+${R.streak7}</span></div>
      </div>
      <div class="convert-note">${ic('coin')}<span><b>${R.convert}코인이 모이면 토스포인트 ${R.convert}원</b>으로 바꿀 수 있어요.</span></div>
    </div>
    <div class="card">
      <div class="label">${ic('cal-mini')}연속 참여</div>
      <p class="sub">하루에 한 판이라도 참여하면 그날은 출석으로 쳐요. 하루를 통째로 빠지면 연속 기록이 처음부터 시작되지만, 다음 날 광고를 보면 되살릴 수 있어요.</p>
    </div>
    <div class="cta"><button class="btn" id="rulesDone">${first ? '첫 숫자 고르러 가기' : '확인했어요'} ${ic('chev')}</button></div>`;
}

// ───────── 화면: 내 기록 ─────────
function renderRecord(): string {
  const s = S!, p = s.profile;
  const avg = p.avg ?? 0;
  const style = !p.plays ? '첫 숫자를 기다리는 중이에요' : avg < 8 ? '작은 숫자로 정면 승부하는 타입' : avg < 16 ? '눈치 보며 중간을 노리는 타입' : '큰 숫자 뒤에 숨는 타입';
  const filled = p.streak === 0 ? 0 : (p.streak % 7 === 0 ? 7 : p.streak % 7);
  const week = Array.from({ length: 7 }, (_, i) => i === 6
    ? `<span class="goal ${filled === 7 ? 'on' : ''}">${ic('coin')}</span>`
    : `<span class="${i < filled ? 'on' : ''}">${i + 1}</span>`).join('');
  const ready = p.coins >= R.convert, pct = Math.min(100, p.coins % R.convert);
  const recent = s.history.slice(0, 7).reverse();
  const cols = recent.map((h) => `<div class="col"><span class="val">${h.number}</span><div class="b ${h.result}" style="height:${Math.max(8, Math.round(h.number / MAXN * 100))}%"></div></div>`).join('');
  const axis = recent.map((h) => { const k = kst(startOf(h.round)); return `<span>${k.m}/${k.d}<br>${k.h}시</span>`; }).join('');
  let insight = '';
  const crowd = s.history.slice(0, 7);
  if (crowd.length && crowd.some((h) => h.crowdK >= 2)) {
    const tally: Record<number, number> = {};
    crowd.filter((h) => h.crowdK >= 2).forEach((h) => (tally[h.crowdN] = (tally[h.crowdN] || 0) + 1));
    const topN = +Object.keys(tally).sort((a, b) => tally[+b] - tally[+a])[0];
    const same = crowd.filter((h) => h.crowdN === topN && h.crowdK >= 2);
    const avgK = (same.reduce((a, h) => a + h.crowdK, 0) / same.length).toFixed(1);
    insight = `<div class="card insight">${ic('bulb')}<p>최근 ${crowd.length}판 중 ${tally[topN]}판은 <b>${topN}번</b>이 가장 많이 겹쳤어요. 그때마다 평균 ${avgK}명이 골랐어요.</p></div>`;
  }
  const list = s.history.map((h) => `<div class="item"><span class="d">${shortLabel(h.round)}<b>${h.number}번</b></span>${pill(h.result)}<span class="e">+${h.reward}</span></div>`).join('');

  return `
    <div class="bar"><button class="back" id="goBack">${ic('back')}${ic('chart')}내 기록</button><div class="bar-right">${topChips()}</div></div>
    <div class="card profile">
      <div class="avatar">${chick('')}</div>
      <div class="who"><div class="name">${esc(p.nickname)}</div><div class="sub">${style}</div></div>
      <div class="streak-badge">연속 참여<br><b>${p.streak}일째${ic('fire')}</b></div>
    </div>
    <div class="card"><div class="stats">
      <div>${ic('trophy')}<div class="k">1등</div><div class="v">${p.wins}<small>회</small></div></div>
      <div>${ic('star')}<div class="k">생존</div><div class="v">${p.lives}<small>회</small></div></div>
      <div>${ic('chart')}<div class="k">평균 선택 숫자</div><div class="v">${p.avg ?? '–'}</div></div>
    </div></div>
    <div class="card">
      <div class="label">${ic('cal-mini')}연속 참여 보상</div>
      <div class="week">${week}</div>
      <div class="streak-msg"><span class="cal">${ic('cal')}<b>${filled}</b></span>
        <p>${filled === 7 ? `<strong>7일 연속 참여 완료!</strong>${R.streak7}코인을 받았어요.` : `<strong>${7 - filled}일만 더 오면 ${R.streak7}코인</strong>하루에 한 판만 해도 출석으로 쳐요.`}</p></div>
    </div>
    <div class="card">
      <div class="label">${ic('coin')}토스포인트로 바꾸기</div>
      <div class="row"><span style="font-weight:900;font-size:22px">${p.coins}코인</span><span class="sub">${R.convert}코인 = ${R.convert}원</span></div>
      <div class="progress"><div style="width:${ready ? 100 : pct}%"></div></div>
      <button class="btn gold sm" id="btnConvert" ${ready ? '' : 'disabled'}>${ready ? `토스포인트 ${Math.floor(p.coins / R.convert) * R.convert}원 받기` : `${R.convert - pct}코인 더 모으면 받을 수 있어요`}</button>
      ${p.converted ? `<p class="note">지금까지 받은 토스포인트 ${p.converted}원</p>` : ''}
    </div>
    ${recent.length ? `<div class="card">
      <div class="label">${ic('chart')}최근 ${recent.length}판 내가 고른 숫자</div>
      <div class="bars">${cols}</div><div class="bars-axis">${axis}</div>
      <div class="legend"><span><i style="background:var(--gold)"></i>1등</span><span><i style="background:#1FBF86"></i>생존</span><span><i style="background:#9C88FF"></i>탈락</span></div>
    </div>` : ''}
    ${insight}
    <div class="card"><div class="label">${ic('cal')}지난 기록</div><div class="list">${list || '<p class="sub">아직 기록이 없어요. 첫 숫자를 골라 보세요.</p>'}</div></div>`;
}

function renderLoading() { return `<div class="loading"><div>${chick('mascot', true)}<p>눈치 보는 중…</p></div></div>`; }
function renderError() {
  return `<div class="loading"><div class="card error-card">${chick('mascot', true)}<p>연결이 원활하지 않아요.</p><button class="btn sm" id="btnRetry">다시 시도</button></div></div>`;
}

// ───────── 화면 전환 ─────────
function rulesSeen() { try { return localStorage.getItem(RULES_SEEN_KEY) === '1'; } catch { return true; } }
function setRulesSeen() { try { localStorage.setItem(RULES_SEEN_KEY, '1'); } catch { /* 저장소 없음 */ } }

function go(v: View) { if (v === 'rules' && view !== 'rules') backTo = view; view = v; render(); window.scrollTo({ top: 0 }); }

function render() {
  if (view === 'result' && !S?.last) view = 'pick';
  const make: Record<View, () => string> = { loading: renderLoading, error: renderError, result: renderResult, pick: renderPick, record: renderRecord, rules: renderRules };
  $('screen').innerHTML = make[view]();
  bind();
}

function on(id: string, fn: () => void) { const el = document.getElementById(id); if (el) el.onclick = fn; }

async function act(fn: () => Promise<void>) {
  if (busy) return;
  busy = true;
  try { await fn(); } catch (e) { toast(api.friendlyError(e)); await refresh(); } finally { busy = false; }
}

function bind() {
  on('btnRetry', () => void boot());
  on('goPick', () => go('pick'));
  on('goResult', () => go('result'));
  on('goRecord', () => go('record'));
  on('goBack', () => go('pick'));
  on('goRules', () => go('rules'));
  on('goRules2', () => go('rules'));
  const leaveRules = () => { setRulesSeen(); go(backTo === 'rules' || backTo === 'loading' || backTo === 'error' ? 'pick' : backTo); };
  on('goBackRules', leaveRules);
  on('rulesDone', leaveRules);

  const grid = document.getElementById('grid');
  if (grid) grid.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.num'); if (!b) return;
    selected = Number(b.dataset.n);
    grid.querySelectorAll('.num').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const lock = $('btnLock') as HTMLButtonElement; lock.disabled = false; lock.innerHTML = `${selected}번 선택하기 ${ic('chev')}`;
  };
  on('btnLock', () => act(async () => {
    if (!selected) return;
    const n = selected;
    const res = await api.submitPick(n);
    selected = null;
    await refresh();
    toast(res.streakBonus ? `${n}번 제출! ${res.streak}일 연속 참여 보너스는 결과와 함께 들어와요.` : `${n}번 제출 완료. ${hh(S!.round + 1)}에 결과가 나와요.`);
  }));
  on('btnBox', () => act(async () => {
    if (!(await showRewardedAd(devAd))) { toast('광고를 끝까지 봐야 상자를 열 수 있어요.'); return; }
    const amt = await api.openBox(); await refresh(); toast(`상자에서 ${amt}코인이 나왔어요`);
  }));
  on('btnDouble', () => act(async () => {
    if (!(await showRewardedAd(devAd))) { toast('광고를 끝까지 봐야 보상을 받을 수 있어요.'); return; }
    await api.doubleWin(S!.last!.round); await refresh(); toast(`${R.win}코인을 더 받았어요`);
  }));
  on('btnRestore', () => act(async () => {
    if (!(await showRewardedAd(devAd))) { toast('광고를 끝까지 봐야 되살릴 수 있어요.'); return; }
    const n = await api.restoreStreak(); await refresh(); toast(`연속 ${n}일 기록을 되살렸어요`);
  }));
  on('btnConvert', () => act(async () => {
    const c = await api.beginConversion();
    const g = await grantTossPoints(c.amount);
    if (g.ok) await api.finishConversion(c.id, true, g.key);
    else await api.finishConversion(c.id, false, undefined, g.error);
    await refresh();
    toast(g.ok ? `토스포인트 ${c.amount}원을 받았어요` : '지급에 실패해서 코인을 돌려드렸어요. 잠시 후 다시 시도해 주세요.');
  }));
}

// ───────── 데이터 ─────────
async function refresh() {
  S = await api.getState();
  clockOffset = S.serverTime - Date.now() / 1000;
  scheduleRefresh();
  if (view === 'loading' || view === 'error') view = 'pick';
  render();
}

/** 결과가 새로 나왔으면 결과 화면으로 */
async function showNewResultIfAny() {
  if (S?.last && S.last.round > S.profile.lastSeenRound) {
    go('result');
    try { await api.markSeen(S.last.round); S.profile.lastSeenRound = S.last.round; } catch { /* 다음에 다시 */ }
  }
}

/** 이번 판 마감 + 90초 뒤에 자동으로 다시 불러오기 */
function scheduleRefresh() {
  window.clearTimeout(refreshTimer);
  if (!S) return;
  const endsAt = (S.round + 1) * 7200 - 32400;
  const wait = Math.max(5, endsAt + 90 - nowSec());
  refreshTimer = window.setTimeout(async () => {
    try { await refresh(); await showNewResultIfAny(); } catch { scheduleRefresh(); }
  }, wait * 1000);
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && S && view !== 'loading') {
    refresh().then(showNewResultIfAny).catch(() => {});
  }
});

async function boot() {
  view = 'loading'; render();
  try {
    const hash = await getUserHash();
    await api.signIn(hash);
    await refresh();
    preloadAd();
    if (!rulesSeen()) { backTo = 'pick'; view = 'rules'; render(); return; }
    await showNewResultIfAny();
  } catch (e) {
    console.error(e);
    view = 'error'; render();
  }
}

void boot();
