-- ============================================================
-- 校园活动汇 EventHub · 数据库结构（Supabase / PostgreSQL）
-- 可重复执行：建表 -> 索引 -> 触发器 -> RLS -> RPC
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- 1. 用户档案 ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  nickname    text not null default '新同学',
  student_no  text,
  college     text,
  grade       text,
  role        text not null default 'student' check (role in ('student', 'organizer', 'admin')),
  interests   text[] not null default '{}',
  created_at  timestamptz not null default now()
);

-- ---------- 2. 活动分类 ----------
create table if not exists public.categories (
  id     serial primary key,
  name   text not null unique,
  emoji  text not null default '🎪',
  color  text not null default '#6366f1'
);

-- ---------- 3. 活动 ----------
create table if not exists public.events (
  id              uuid primary key default gen_random_uuid(),
  title           text not null,
  subtitle        text,
  description     text,
  category_id     int references public.categories (id) on delete set null,
  tags            text[] not null default '{}',
  venue           text not null,
  start_at        timestamptz not null,
  end_at          timestamptz not null,
  signup_deadline timestamptz not null,
  capacity        int not null default 100 check (capacity > 0),
  fee             numeric(8, 2) not null default 0 check (fee >= 0),
  cover_emoji     text not null default '🎉',
  cover_theme     text not null default 'indigo',
  organizer_id    uuid not null references public.profiles (id) on delete cascade,
  status          text not null default 'draft' check (status in ('draft', 'published', 'closed', 'cancelled')),
  need_volunteer  boolean not null default false,
  view_count      int not null default 0,
  created_at      timestamptz not null default now(),
  constraint event_time_order check (end_at > start_at)
);

-- ---------- 4. 报名 / 电子票 ----------
create table if not exists public.registrations (
  id             uuid primary key default gen_random_uuid(),
  event_id       uuid not null references public.events (id) on delete cascade,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  ticket_no      text not null unique,
  status         text not null default 'registered' check (status in ('registered', 'checked_in', 'cancelled')),
  remark         text,
  created_at     timestamptz not null default now(),
  cancelled_at   timestamptz,
  checked_in_at  timestamptz,
  checked_in_by  uuid references public.profiles (id),
  unique (event_id, user_id)
);

-- ---------- 5. 核销流水 ----------
create table if not exists public.checkin_logs (
  id              bigserial primary key,
  registration_id uuid not null references public.registrations (id) on delete cascade,
  event_id        uuid not null references public.events (id) on delete cascade,
  operator_id     uuid references public.profiles (id),
  method          text not null default 'manual',
  result          text not null default 'success',
  created_at      timestamptz not null default now()
);

-- ---------- 6. 志愿者岗位 ----------
create table if not exists public.volunteer_posts (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events (id) on delete cascade,
  title      text not null,
  duty       text,
  quota      int not null default 5 check (quota > 0),
  work_hours numeric(5, 1) not null default 4,
  created_at timestamptz not null default now()
);

-- ---------- 7. 志愿者报名 ----------
create table if not exists public.volunteer_signups (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.volunteer_posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  status     text not null default 'applied' check (status in ('applied', 'approved', 'finished', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

-- ---------- 8. 活动评价 ----------
create table if not exists public.feedback (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  rating     int not null check (rating between 1 and 5),
  content    text,
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

-- ---------- 索引 ----------
create index if not exists idx_events_status_time on public.events (status, start_at);
create index if not exists idx_events_organizer on public.events (organizer_id);
create index if not exists idx_reg_event_status on public.registrations (event_id, status);
create index if not exists idx_reg_user on public.registrations (user_id);
create index if not exists idx_logs_event on public.checkin_logs (event_id, created_at desc);

-- ============================================================
-- 触发器：注册即建档
-- ============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nickname, student_no, college, grade, role, interests)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'nickname', ''), split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'student_no',
    new.raw_user_meta_data ->> 'college',
    new.raw_user_meta_data ->> 'grade',
    case
      when new.raw_user_meta_data ->> 'role' in ('student', 'organizer', 'admin')
      then new.raw_user_meta_data ->> 'role' else 'student'
    end,
    coalesce(
      (select array_agg(v) from jsonb_array_elements_text(coalesce(new.raw_user_meta_data -> 'interests', '[]'::jsonb)) as v),
      '{}'::text[]
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- 权限辅助函数
-- ============================================================
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'); $$;

create or replace function public.is_manager()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles where id = auth.uid() and role in ('organizer', 'admin')); $$;

-- ============================================================
-- 行级安全 RLS
-- ============================================================
alter table public.profiles          enable row level security;
alter table public.categories        enable row level security;
alter table public.events            enable row level security;
alter table public.registrations     enable row level security;
alter table public.checkin_logs      enable row level security;
alter table public.volunteer_posts   enable row level security;
alter table public.volunteer_signups enable row level security;
alter table public.feedback          enable row level security;

-- profiles：登录用户可读全部基础档案（用于展示主办方/评价人姓名），仅本人可改
drop policy if exists "profiles_read_all" on public.profiles;
create policy "profiles_read_all" on public.profiles for select using (true);

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles for insert with check (auth.uid() = id);

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- categories：所有人可读
drop policy if exists "categories_read_all" on public.categories;
create policy "categories_read_all" on public.categories for select using (true);

-- events：已发布的公开可读；主办方可见自己的草稿与管理全部；仅主办方/管理员可写
drop policy if exists "events_read" on public.events;
create policy "events_read" on public.events for select
  using (status = 'published' or organizer_id = auth.uid() or public.is_admin());

drop policy if exists "events_insert" on public.events;
create policy "events_insert" on public.events for insert
  with check (organizer_id = auth.uid() and public.is_manager());

drop policy if exists "events_update" on public.events;
create policy "events_update" on public.events for update
  using (organizer_id = auth.uid() or public.is_admin())
  with check (organizer_id = auth.uid() or public.is_admin());

drop policy if exists "events_delete" on public.events;
create policy "events_delete" on public.events for delete
  using (organizer_id = auth.uid() or public.is_admin());

-- registrations：本人可见自己的票；主办方可见自己活动的报名；写操作统一走 RPC
drop policy if exists "registrations_read" on public.registrations;
create policy "registrations_read" on public.registrations for select
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.events e
      where e.id = registrations.event_id
        and (e.organizer_id = auth.uid() or public.is_admin())
    )
  );

-- checkin_logs：主办方/管理员可读自己活动的流水
drop policy if exists "checkin_logs_read" on public.checkin_logs;
create policy "checkin_logs_read" on public.checkin_logs for select
  using (
    exists (
      select 1 from public.events e
      where e.id = checkin_logs.event_id
        and (e.organizer_id = auth.uid() or public.is_admin())
    )
  );

-- volunteer_posts：所有人可读；主办方维护
drop policy if exists "posts_read" on public.volunteer_posts;
create policy "posts_read" on public.volunteer_posts for select using (true);

drop policy if exists "posts_write" on public.volunteer_posts;
create policy "posts_write" on public.volunteer_posts for all
  using (exists (select 1 from public.events e where e.id = volunteer_posts.event_id and e.organizer_id = auth.uid()))
  with check (exists (select 1 from public.events e where e.id = volunteer_posts.event_id and e.organizer_id = auth.uid()));

-- volunteer_signups：本人或主办方可见；本人可报名/退出；主办方可录用
drop policy if exists "vs_read" on public.volunteer_signups;
create policy "vs_read" on public.volunteer_signups for select
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.volunteer_posts p
      join public.events e on e.id = p.event_id
      where p.id = volunteer_signups.post_id and (e.organizer_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "vs_insert_self" on public.volunteer_signups;
create policy "vs_insert_self" on public.volunteer_signups for insert with check (user_id = auth.uid());

drop policy if exists "vs_update" on public.volunteer_signups;
create policy "vs_update" on public.volunteer_signups for update
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.volunteer_posts p
      join public.events e on e.id = p.event_id
      where p.id = volunteer_signups.post_id and e.organizer_id = auth.uid()
    )
  );

drop policy if exists "vs_delete" on public.volunteer_signups;
create policy "vs_delete" on public.volunteer_signups for delete using (user_id = auth.uid());

-- feedback：所有人可读评价；本人可写/改
drop policy if exists "feedback_read" on public.feedback;
create policy "feedback_read" on public.feedback for select using (true);

drop policy if exists "feedback_insert" on public.feedback;
create policy "feedback_insert" on public.feedback for insert with check (user_id = auth.uid());

drop policy if exists "feedback_update" on public.feedback;
create policy "feedback_update" on public.feedback for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============================================================
-- RPC：报名（原子性防超卖）
-- ============================================================
create or replace function public.register_event(p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_event   public.events%rowtype;
  v_reg     public.registrations%rowtype;
  v_exists  boolean := false;
  v_taken   int;
  v_ticket  text;
begin
  if v_uid is null then
    raise exception '请先登录后再报名';
  end if;

  -- 对活动行加锁，串行化同一活动的并发报名
  select * into v_event from public.events where id = p_event_id for update;
  if not found then
    raise exception '活动不存在';
  end if;
  if v_event.status <> 'published' then
    raise exception '活动当前不接受报名';
  end if;
  if now() > v_event.signup_deadline then
    raise exception '报名已截止';
  end if;

  select * into v_reg from public.registrations
   where event_id = p_event_id and user_id = v_uid;
  v_exists := found;
  if v_exists and v_reg.status <> 'cancelled' then
    raise exception '你已报名该活动，请到票夹查看电子票';
  end if;

  select count(*) into v_taken from public.registrations
   where event_id = p_event_id and status in ('registered', 'checked_in');
  if v_taken >= v_event.capacity then
    raise exception '名额已满，下次早点来哦';
  end if;

  v_ticket := 'CEH' || to_char(now(), 'YYMMDD') || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  if v_exists then
    update public.registrations
       set status = 'registered', ticket_no = v_ticket, created_at = now(),
           cancelled_at = null, checked_in_at = null, checked_in_by = null
     where id = v_reg.id
     returning * into v_reg;
  else
    insert into public.registrations (event_id, user_id, ticket_no)
    values (p_event_id, v_uid, v_ticket)
    returning * into v_reg;
  end if;

  return jsonb_build_object(
    'ok', true,
    'registration_id', v_reg.id,
    'ticket_no', v_reg.ticket_no,
    'remaining', v_event.capacity - v_taken - 1
  );
end;
$$;

-- ============================================================
-- RPC：取消报名
-- ============================================================
create or replace function public.cancel_registration(p_registration_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_reg   public.registrations%rowtype;
  v_event public.events%rowtype;
begin
  if v_uid is null then
    raise exception '请先登录';
  end if;

  select * into v_reg from public.registrations
   where id = p_registration_id and user_id = v_uid for update;
  if not found then
    raise exception '报名记录不存在';
  end if;
  if v_reg.status = 'checked_in' then
    raise exception '该票已核销，无法取消';
  end if;
  if v_reg.status = 'cancelled' then
    return jsonb_build_object('ok', true);
  end if;

  select * into v_event from public.events where id = v_reg.event_id;
  if now() > v_event.signup_deadline then
    raise exception '报名已截止，如需取消请联系主办方';
  end if;

  update public.registrations
     set status = 'cancelled', cancelled_at = now()
   where id = v_reg.id;

  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================
-- RPC：现场核销（含重复核销拦截与流水记录）
-- ============================================================
create or replace function public.checkin_ticket(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_role  text;
  v_reg   public.registrations%rowtype;
  v_event public.events%rowtype;
  v_name  text;
begin
  if v_uid is null then
    raise exception '请先登录';
  end if;

  select role into v_role from public.profiles where id = v_uid;
  if coalesce(v_role, 'student') not in ('organizer', 'admin') then
    raise exception '当前账号没有核销权限';
  end if;

  select * into v_reg from public.registrations
   where ticket_no = upper(trim(p_code)) for update;
  if not found then
    return jsonb_build_object('ok', false, 'result', 'invalid', 'message', '未找到该票号，请确认输入是否正确');
  end if;
  if v_reg.status = 'cancelled' then
    return jsonb_build_object('ok', false, 'result', 'invalid', 'ticket_no', v_reg.ticket_no, 'message', '该票已取消报名，不能入场');
  end if;

  select * into v_event from public.events where id = v_reg.event_id;
  if v_role <> 'admin' and v_event.organizer_id <> v_uid then
    return jsonb_build_object('ok', false, 'result', 'denied', 'message', '你只能核销自己主办的活动');
  end if;

  select nickname into v_name from public.profiles where id = v_reg.user_id;

  if v_reg.status = 'checked_in' then
    insert into public.checkin_logs (registration_id, event_id, operator_id, method, result)
    values (v_reg.id, v_reg.event_id, v_uid, 'manual', 'duplicate');
    return jsonb_build_object(
      'ok', false, 'result', 'duplicate',
      'ticket_no', v_reg.ticket_no, 'nickname', v_name, 'event_title', v_event.title,
      'checked_in_at', v_reg.checked_in_at,
      'message', '该票已于此前核销，请勿重复入场'
    );
  end if;

  update public.registrations
     set status = 'checked_in', checked_in_at = now(), checked_in_by = v_uid
   where id = v_reg.id;

  insert into public.checkin_logs (registration_id, event_id, operator_id, method, result)
  values (v_reg.id, v_reg.event_id, v_uid, 'manual', 'success');

  return jsonb_build_object(
    'ok', true, 'result', 'success',
    'ticket_no', v_reg.ticket_no, 'nickname', v_name, 'event_title', v_event.title,
    'checked_in_at', now()
  );
end;
$$;

-- ============================================================
-- RPC：报名/核销统计（聚合数字，不含个人隐私字段）
-- ============================================================
create or replace function public.event_stats(p_event_ids uuid[] default null)
returns table (event_id uuid, signup_count int, checkin_count int, checkin_rate numeric)
language sql
stable security definer
set search_path = public
as $$
  select
    e.id,
    count(r.id) filter (where r.status in ('registered', 'checked_in'))::int,
    count(r.id) filter (where r.status = 'checked_in')::int,
    round(
      coalesce(
        100.0 * count(r.id) filter (where r.status = 'checked_in')
        / nullif(count(r.id) filter (where r.status in ('registered', 'checked_in')), 0),
        0
      ), 1
    )
  from public.events e
  left join public.registrations r on r.event_id = e.id
  where (p_event_ids is null or e.id = any (p_event_ids))
  group by e.id;
$$;

create or replace function public.volunteer_stats(p_event_id uuid)
returns table (post_id uuid, taken int)
language sql
stable security definer
set search_path = public
as $$
  select p.id, count(v.id) filter (where v.status in ('applied', 'approved', 'finished'))::int
  from public.volunteer_posts p
  left join public.volunteer_signups v on v.post_id = p.id
  where p.event_id = p_event_id
  group by p.id;
$$;

-- 执行权限：匿名可读公开数据，登录用户可调用业务 RPC
grant execute on function public.event_stats(uuid[]) to anon, authenticated;
grant execute on function public.volunteer_stats(uuid) to anon, authenticated;
grant execute on function public.register_event(uuid) to authenticated;
grant execute on function public.cancel_registration(uuid) to authenticated;
grant execute on function public.checkin_ticket(text) to authenticated;

-- ============================================================
-- 基础分类数据
-- ============================================================
insert into public.categories (name, emoji, color) values
  ('学术讲座', '📚', '#6366f1'),
  ('文艺演出', '🎭', '#ec4899'),
  ('体育竞技', '🏀', '#f59e0b'),
  ('科技竞赛', '💻', '#0ea5e9'),
  ('志愿服务', '🌱', '#10b981'),
  ('社团招新', '🎪', '#8b5cf6'),
  ('创业沙龙', '🚀', '#f43f5e')
on conflict (name) do nothing;