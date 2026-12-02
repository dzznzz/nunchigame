-- 눈치게임 스키마 (전용 스키마 nunchi)
-- 다른 앱과 같은 Supabase 프로젝트를 써도 충돌하지 않도록, 모든 테이블과 함수를 nunchi 스키마에 둡니다.
-- Supabase 대시보드 → SQL Editor 에 통째로 붙여넣고 Run 하면 됩니다. 여러 번 실행해도 안전합니다.
-- 실행 후: Project Settings → Data API → Exposed schemas 에 nunchi 를 추가하세요.
--
-- 구조
--   · 2시간마다 한 판 (KST 0, 2, 4, … 22시 정각 마감)
--   · 판이 끝나면 pg_cron 이 참여자를 50명씩 무작위로 방에 배정하고 결과를 계산
--   · 클라이언트는 테이블에 직접 접근하지 않고, 아래 RPC 함수만 호출 (RLS 로 테이블 잠금)
--
-- 보상 (코인)
--   참여 1 · 생존 5 · 1등 10 · 1등 한 번 더(광고) 10 · 7일 연속 50
--   (방 인원 10명 미만이면 1등/생존 보상 없음)
--   코인 상자(판마다 1번, 광고): 1코인 60% / 2코인 30% / 3코인 10%
--   100코인 = 토스포인트 100원

create extension if not exists pg_cron;

create schema if not exists nunchi;
-- 로그인한 사용자는 이 스키마의 RPC 함수만 부를 수 있음 (테이블 직접 접근 불가)
revoke all on schema nunchi from public, anon;
grant usage on schema nunchi to authenticated;
-- 이 스키마에 새로 만드는 함수는 기본적으로 아무도 실행할 수 없게
alter default privileges in schema nunchi revoke execute on functions from public;

-- ───────────────────────── 테이블 ─────────────────────────

create table if not exists nunchi.profiles (
  id               uuid primary key default gen_random_uuid(),
  toss_hash        text not null unique,          -- 앱인토스 User.getAnonymousKey() 의 hash
  auth_uid         uuid unique,                   -- Supabase 익명 로그인 uid
  nickname         text not null,
  coins            int  not null default 0 check (coins >= 0),
  converted        int  not null default 0,       -- 토스포인트로 바꾼 누적 금액
  streak           int  not null default 0,       -- 연속 참여 일수
  last_played_day  date,                          -- 마지막으로 참여한 날 (KST)
  pending_restore  int  not null default 0,       -- 광고로 되살릴 수 있는 연속 기록
  restore_day      date,                          -- 되살리기 가능한 날
  plays            int  not null default 0,
  wins             int  not null default 0,
  lives            int  not null default 0,
  pick_sum         int  not null default 0,
  last_seen_round  bigint not null default 0,
  created_at       timestamptz not null default now()
);

create table if not exists nunchi.picks (
  round_id      bigint   not null,
  profile_id    uuid     not null references nunchi.profiles(id) on delete cascade,
  number        smallint not null check (number between 1 and 50),
  room_no       int,
  result        text check (result in ('win', 'live', 'out')),
  reward        int  not null default 0,            -- 정산 때 받은 코인 (참여+결과+연속 보너스)
  streak_bonus  int  not null default 0,
  box_amount    int,                                 -- 코인 상자 연 금액 (null = 안 엶)
  doubled       boolean not null default false,      -- 1등 보상 한 번 더 받았는지
  created_at    timestamptz not null default now(),
  primary key (round_id, profile_id)
);
create index if not exists picks_profile_round on nunchi.picks (profile_id, round_id desc);

create table if not exists nunchi.room_results (
  round_id  bigint   not null,
  room_no   int      not null,
  size      int      not null,
  counts    smallint[] not null,      -- counts[n] = n번을 고른 인원 (1..50)
  winner    smallint,                 -- 1등 숫자 (없으면 null)
  crowd_n   smallint,                 -- 가장 많이 겹친 숫자
  crowd_k   smallint,                 -- 그 인원
  primary key (round_id, room_no)
);

create table if not exists nunchi.settled_rounds (
  round_id    bigint primary key,
  players     int not null,
  rooms       int not null,
  settled_at  timestamptz not null default now()
);

create table if not exists nunchi.coin_ledger (
  id          bigserial primary key,
  profile_id  uuid not null references nunchi.profiles(id) on delete cascade,
  amount      int  not null,
  reason      text not null,          -- round / box / double / restore / convert / refund
  round_id    bigint,
  created_at  timestamptz not null default now()
);
create index if not exists coin_ledger_profile on nunchi.coin_ledger (profile_id, created_at desc);

create table if not exists nunchi.conversions (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references nunchi.profiles(id) on delete cascade,
  amount      int  not null,
  status      text not null default 'pending' check (status in ('pending', 'granted', 'failed')),
  toss_key    text,
  error       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 클라이언트는 테이블에 직접 접근할 수 없음 (RPC 함수로만)
alter table nunchi.profiles       enable row level security;
alter table nunchi.picks          enable row level security;
alter table nunchi.room_results   enable row level security;
alter table nunchi.settled_rounds enable row level security;
alter table nunchi.coin_ledger    enable row level security;
alter table nunchi.conversions    enable row level security;
revoke all on nunchi.profiles, nunchi.picks, nunchi.room_results, nunchi.settled_rounds,
              nunchi.coin_ledger, nunchi.conversions from anon, authenticated;

-- ───────────────────────── 시간 도우미 ─────────────────────────

-- 회차 번호: KST 기준 2시간 단위. 회차 r 은 (r*7200 - 32400) epoch 초에 시작
create or replace function nunchi.kst_round(ts timestamptz default now())
returns bigint language sql stable as $$
  select floor((extract(epoch from ts) + 32400) / 7200)::bigint
$$;

create or replace function nunchi.round_day(r bigint)
returns date language sql immutable as $$
  select (to_timestamp(r * 7200 - 32400) at time zone 'Asia/Seoul')::date
$$;

-- ───────────────────────── 내부 함수 ─────────────────────────

-- 내 프로필 (행 잠금) + 날짜가 바뀌어 연속 기록이 끊겼는지 반영
create or replace function nunchi._me_locked()
returns nunchi.profiles
language plpgsql security definer set search_path = nunchi as $$
declare
  p nunchi.profiles;
  today date := round_day(kst_round());
begin
  select * into p from profiles where auth_uid = auth.uid() for update;
  if not found then raise exception 'no_profile' using errcode = 'P0001'; end if;

  -- 어제 한 판도 안 했으면 연속 기록 끊김. 하루만 빠졌으면 오늘 광고로 되살릴 수 있음
  if p.streak > 0 and p.last_played_day < today - 1 then
    update profiles
       set pending_restore = case when p.last_played_day = today - 2 then p.streak else 0 end,
           restore_day = today,
           streak = 0
     where id = p.id
     returning * into p;
  end if;
  if p.pending_restore > 0 and p.restore_day is distinct from today then
    update profiles set pending_restore = 0 where id = p.id returning * into p;
  end if;
  return p;
end $$;

-- 한 판 정산: 방 배정 → 결과 계산 → 코인 지급
create or replace function nunchi.settle_round(p_round bigint)
returns void
language plpgsql security definer set search_path = nunchi as $$
declare
  n int;
  rooms int;
begin
  perform pg_advisory_xact_lock(778899, (p_round % 2147483647)::int);
  if exists (select 1 from settled_rounds where round_id = p_round) then return; end if;

  select count(*) into n from picks where round_id = p_round;
  rooms := greatest(1, round(n / 50.0)::int);

  -- 50명 안팎으로 고르게 무작위 배정
  with a as (
    select profile_id, ntile(rooms) over (order by random()) as rn
      from picks where round_id = p_round
  )
  update picks pk set room_no = a.rn
    from a where pk.round_id = p_round and pk.profile_id = a.profile_id;

  -- 결과: 겹치면 탈락, 혼자면 생존, 혼자 고른 숫자 중 가장 작으면 1등
  with c as (
    select room_no, number, count(*) as k from picks where round_id = p_round group by room_no, number
  ), w as (
    select room_no, min(number) filter (where k = 1) as winner from c group by room_no
  )
  update picks pk
     set result = case when c.k > 1 then 'out' when pk.number = w.winner then 'win' else 'live' end
    from c, w
   where pk.round_id = p_round
     and c.room_no = pk.room_no and c.number = pk.number
     and w.room_no = pk.room_no;

  -- 방 인원이 10명 미만이면 1등/생존 보상 없이 참여 보상만 (혼자 있는 방 = 무조건 1등 방지)
  update picks pk
     set reward = 1 + streak_bonus
                + case when sz.size >= 10 then case pk.result when 'win' then 10 when 'live' then 5 else 0 end else 0 end
    from (select room_no, count(*) as size from picks where round_id = p_round group by room_no) sz
   where pk.round_id = p_round and sz.room_no = pk.room_no;

  insert into room_results (round_id, room_no, size, counts, winner, crowd_n, crowd_k)
  select p_round, r.room_no, r.size,
         (select array_agg(coalesce(x.k, 0)::smallint order by g)
            from generate_series(1, 50) g
            left join (select number, count(*) k from picks
                        where round_id = p_round and room_no = r.room_no group by number) x on x.number = g),
         (select min(number) from (select number from picks
                                     where round_id = p_round and room_no = r.room_no
                                     group by number having count(*) = 1) u),
         t.number, t.k
    from (select room_no, count(*)::int as size from picks where round_id = p_round group by room_no) r
    cross join lateral (
      select number, count(*)::smallint as k from picks
       where round_id = p_round and room_no = r.room_no
       group by number order by count(*) desc, number limit 1
    ) t;

  update profiles pr
     set coins    = pr.coins + s.reward,
         plays    = pr.plays + 1,
         wins     = pr.wins  + (s.result = 'win')::int,
         lives    = pr.lives + (s.result = 'live')::int,
         pick_sum = pr.pick_sum + s.number
    from picks s
   where s.round_id = p_round and pr.id = s.profile_id;

  insert into coin_ledger (profile_id, amount, reason, round_id)
  select profile_id, reward, 'round', p_round from picks where round_id = p_round;

  insert into settled_rounds (round_id, players, rooms) values (p_round, n, case when n = 0 then 0 else rooms end);
end $$;

-- 끝난 판 중 아직 정산 안 된 판을 모두 정산 (마감 후 1분 여유)
create or replace function nunchi.settle_due_rounds()
returns int
language plpgsql security definer set search_path = nunchi as $$
declare
  r bigint;
  done int := 0;
begin
  for r in
    select distinct p.round_id from picks p
     where p.round_id < kst_round(now() - interval '1 minute')
       and not exists (select 1 from settled_rounds s where s.round_id = p.round_id)
     order by 1
  loop
    perform settle_round(r);
    done := done + 1;
  end loop;
  return done;
end $$;

-- 오래된 데이터 정리 (무료 플랜 500MB 안에서 버티기)
create or replace function nunchi.cleanup_old_data()
returns void
language sql security definer set search_path = nunchi as $$
  delete from picks          where round_id < kst_round(now() - interval '35 days');
  delete from room_results   where round_id < kst_round(now() - interval '35 days');
  delete from settled_rounds where round_id < kst_round(now() - interval '90 days');
  delete from coin_ledger    where created_at < now() - interval '90 days';
$$;

-- ───────────────────────── 클라이언트용 RPC ─────────────────────────

-- 로그인: 익명 세션(auth.uid)과 토스 사용자 hash 를 연결
create or replace function nunchi.link_account(p_hash text)
returns void
language plpgsql security definer set search_path = nunchi as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_hash is null or length(p_hash) < 8 or length(p_hash) > 256 then raise exception 'invalid_hash'; end if;

  update profiles set auth_uid = null where auth_uid = uid and toss_hash <> p_hash;
  insert into profiles (toss_hash, auth_uid, nickname)
  values (p_hash, uid, '병아리 ' || (1000 + floor(random() * 9000))::int)
  on conflict (toss_hash) do update set auth_uid = excluded.auth_uid;
end $$;

-- 화면에 필요한 상태를 한 번에
create or replace function nunchi.get_state()
returns jsonb
language plpgsql security definer set search_path = nunchi as $$
declare
  p nunchi.profiles;
  r bigint := kst_round();
begin
  p := _me_locked();
  return jsonb_build_object(
    'serverTime', extract(epoch from now()),
    'round', r,
    'profile', jsonb_build_object(
      'nickname', p.nickname, 'coins', p.coins, 'converted', p.converted,
      'streak', p.streak, 'pendingRestore', p.pending_restore,
      'plays', p.plays, 'wins', p.wins, 'lives', p.lives,
      'avg', case when p.plays > 0 then round(p.pick_sum::numeric / p.plays, 1) end,
      'lastSeenRound', p.last_seen_round),
    'cur', (select jsonb_build_object('number', number, 'boxAmount', box_amount)
              from picks where round_id = r and profile_id = p.id),
    'last', (select jsonb_build_object(
                'round', pk.round_id, 'number', pk.number, 'result', pk.result,
                'reward', pk.reward, 'streakBonus', pk.streak_bonus, 'doubled', pk.doubled,
                'roomNo', pk.room_no, 'size', rr.size, 'counts', rr.counts,
                'winner', rr.winner, 'crowdN', rr.crowd_n, 'crowdK', rr.crowd_k)
               from picks pk
               join room_results rr on rr.round_id = pk.round_id and rr.room_no = pk.room_no
              where pk.profile_id = p.id and pk.result is not null
              order by pk.round_id desc limit 1),
    'history', coalesce((
       select jsonb_agg(h order by rid desc) from (
         select pk.round_id as rid, jsonb_build_object(
                  'round', pk.round_id, 'number', pk.number, 'result', pk.result,
                  'reward', pk.reward + case when pk.doubled then 10 else 0 end,
                  'crowdN', rr.crowd_n, 'crowdK', rr.crowd_k) as h
           from picks pk
           join room_results rr on rr.round_id = pk.round_id and rr.room_no = pk.room_no
          where pk.profile_id = p.id and pk.result is not null
          order by pk.round_id desc limit 14) s), '[]'::jsonb)
  );
end $$;

-- 숫자 제출 (판마다 한 번, 변경 불가)
create or replace function nunchi.submit_pick(p_number int)
returns jsonb
language plpgsql security definer set search_path = nunchi as $$
declare
  p nunchi.profiles;
  r bigint := kst_round();
  d date := round_day(kst_round());
  bonus int := 0;
begin
  if p_number is null or p_number < 1 or p_number > 50 then raise exception 'invalid_number'; end if;
  p := _me_locked();
  if exists (select 1 from picks where round_id = r and profile_id = p.id) then
    raise exception 'already_submitted';
  end if;

  -- 오늘 첫 참여면 연속 기록 +1, 7일마다 보너스
  if p.last_played_day is distinct from d then
    update profiles set streak = streak + 1, last_played_day = d where id = p.id returning * into p;
    if p.streak % 7 = 0 then bonus := 50; end if;
  end if;

  insert into picks (round_id, profile_id, number, streak_bonus) values (r, p.id, p_number, bonus);
  return jsonb_build_object('round', r, 'streak', p.streak, 'streakBonus', bonus);
end $$;

-- 코인 상자 (광고 시청 후, 판마다 한 번)
create or replace function nunchi.open_box()
returns int
language plpgsql security definer set search_path = nunchi as $$
declare
  p nunchi.profiles;
  r bigint := kst_round();
  roll double precision := random();
  amt int;
begin
  p := _me_locked();
  amt := case when roll < 0.6 then 1 when roll < 0.9 then 2 else 3 end;
  update picks set box_amount = amt
   where round_id = r and profile_id = p.id and box_amount is null;
  if not found then raise exception 'box_unavailable'; end if;
  update profiles set coins = coins + amt where id = p.id;
  insert into coin_ledger (profile_id, amount, reason, round_id) values (p.id, amt, 'box', r);
  return amt;
end $$;

-- 1등 보상 한 번 더 (광고 시청 후, 최근 하루 안의 1등만)
create or replace function nunchi.double_win(p_round bigint)
returns void
language plpgsql security definer set search_path = nunchi as $$
declare p nunchi.profiles;
begin
  p := _me_locked();
  update picks pk set doubled = true
   where pk.round_id = p_round and pk.profile_id = p.id and pk.result = 'win' and not pk.doubled
     and pk.round_id >= kst_round() - 12
     and exists (select 1 from room_results rr where rr.round_id = pk.round_id and rr.room_no = pk.room_no and rr.size >= 10);
  if not found then raise exception 'double_unavailable'; end if;
  update profiles set coins = coins + 10 where id = p.id;
  insert into coin_ledger (profile_id, amount, reason, round_id) values (p.id, 10, 'double', p_round);
end $$;

-- 끊긴 연속 기록 되살리기 (광고 시청 후, 끊긴 다음 날 하루 동안)
create or replace function nunchi.restore_streak()
returns int
language plpgsql security definer set search_path = nunchi as $$
declare p nunchi.profiles;
begin
  p := _me_locked();
  if p.pending_restore <= 0 then raise exception 'restore_unavailable'; end if;
  update profiles set streak = streak + pending_restore, pending_restore = 0 where id = p.id returning * into p;
  return p.streak;
end $$;

-- 결과 화면을 봤다고 표시
create or replace function nunchi.mark_seen(p_round bigint)
returns void
language plpgsql security definer set search_path = nunchi as $$
begin
  update profiles set last_seen_round = greatest(last_seen_round, p_round) where auth_uid = auth.uid();
end $$;

-- 토스포인트 전환 1단계: 코인을 먼저 빼고 전환 요청을 만든다
create or replace function nunchi.begin_conversion()
returns jsonb
language plpgsql security definer set search_path = nunchi as $$
declare
  p nunchi.profiles;
  amt int;
  cid uuid;
begin
  p := _me_locked();
  if exists (select 1 from conversions where profile_id = p.id and status = 'pending'
              and created_at > now() - interval '10 minutes') then
    raise exception 'conversion_in_progress';
  end if;
  amt := (p.coins / 100) * 100;
  if amt <= 0 then raise exception 'not_enough_coins'; end if;
  update profiles set coins = coins - amt where id = p.id;
  insert into conversions (profile_id, amount) values (p.id, amt) returning id into cid;
  insert into coin_ledger (profile_id, amount, reason) values (p.id, -amt, 'convert');
  return jsonb_build_object('id', cid, 'amount', amt);
end $$;

-- 토스포인트 전환 2단계: 지급 결과 기록. 실패하면 코인을 돌려준다 (하루 3번까지)
create or replace function nunchi.finish_conversion(p_id uuid, p_ok boolean, p_key text default null, p_error text default null)
returns void
language plpgsql security definer set search_path = nunchi as $$
declare
  p nunchi.profiles;
  c nunchi.conversions;
begin
  p := _me_locked();
  select * into c from conversions where id = p_id and profile_id = p.id and status = 'pending' for update;
  if not found then raise exception 'conversion_not_found'; end if;

  if p_ok then
    update conversions set status = 'granted', toss_key = p_key, updated_at = now() where id = c.id;
    update profiles set converted = converted + c.amount where id = p.id;
  else
    update conversions set status = 'failed', error = left(p_error, 300), updated_at = now() where id = c.id;
    if (select count(*) from conversions where profile_id = p.id and status = 'failed'
          and updated_at > now() - interval '1 day') <= 3 then
      update profiles set coins = coins + c.amount where id = p.id;
      insert into coin_ledger (profile_id, amount, reason) values (p.id, c.amount, 'refund');
    end if;
  end if;
end $$;

-- ───────────────────────── 권한 ─────────────────────────

-- 이 스키마의 함수만 잠근다 (다른 앱의 public 함수는 건드리지 않음)
revoke execute on all functions in schema nunchi from public, anon, authenticated;
grant execute on function
  nunchi.link_account(text),
  nunchi.get_state(),
  nunchi.submit_pick(int),
  nunchi.open_box(),
  nunchi.double_win(bigint),
  nunchi.restore_streak(),
  nunchi.mark_seen(bigint),
  nunchi.begin_conversion(),
  nunchi.finish_conversion(uuid, boolean, text, text)
to authenticated;

-- ───────────────────────── 예약 작업 ─────────────────────────

select cron.unschedule(jobname) from cron.job where jobname in ('nunchi-settle', 'nunchi-cleanup');
select cron.schedule('nunchi-settle',  '* * * * *',  $$select nunchi.settle_due_rounds()$$);
select cron.schedule('nunchi-cleanup', '30 19 * * *', $$select nunchi.cleanup_old_data()$$);  -- 매일 KST 04:30
