create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 48),
  neighborhood text not null check (char_length(neighborhood) between 1 and 64),
  teach text not null check (char_length(teach) between 1 and 64),
  teach_description text not null default '' check (char_length(teach_description) <= 180),
  learn text not null check (char_length(learn) between 1 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.swap_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  summary text not null check (char_length(summary) between 1 and 140),
  message text not null check (char_length(message) between 1 and 500),
  suggested_at timestamptz not null,
  place text not null check (char_length(place) between 1 and 100),
  status text not null default 'pending'
    check (status in ('pending', 'upcoming', 'completed', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);

create table if not exists public.swap_feedback (
  id uuid primary key default gen_random_uuid(),
  swap_id uuid not null references public.swap_requests (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  rating text not null check (rating in ('up', 'neutral')),
  comment text not null default '' check (char_length(comment) <= 240),
  created_at timestamptz not null default now(),
  unique (swap_id, author_id)
);

create table if not exists public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_user_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz not null default now(),
  check (reporter_id <> reported_user_id)
);

alter table public.profiles enable row level security;
alter table public.swap_requests enable row level security;
alter table public.swap_feedback enable row level security;
alter table public.user_reports enable row level security;

drop policy if exists "Authenticated users can view profiles" on public.profiles;
create policy "Authenticated users can view profiles"
  on public.profiles for select to authenticated using (true);

drop policy if exists "Users can create their own profile" on public.profiles;
create policy "Users can create their own profile"
  on public.profiles for insert to authenticated with check (id = (select auth.uid()));

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "Swap participants can view requests" on public.swap_requests;
create policy "Swap participants can view requests"
  on public.swap_requests for select to authenticated
  using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));

drop policy if exists "Users can propose swaps" on public.swap_requests;
create policy "Users can propose swaps"
  on public.swap_requests for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and sender_id <> recipient_id
    and status = 'pending'
  );

drop policy if exists "Swap participants can view feedback" on public.swap_feedback;
create policy "Swap participants can view feedback"
  on public.swap_feedback for select to authenticated
  using (
    exists (
      select 1 from public.swap_requests request
      where request.id = swap_id
        and (request.sender_id = (select auth.uid()) or request.recipient_id = (select auth.uid()))
    )
  );

drop policy if exists "Participants can leave feedback after a swap" on public.swap_feedback;
create policy "Participants can leave feedback after a swap"
  on public.swap_feedback for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1 from public.swap_requests request
      where request.id = swap_id
        and request.status = 'completed'
        and (request.sender_id = (select auth.uid()) or request.recipient_id = (select auth.uid()))
    )
  );

drop policy if exists "Users can submit reports" on public.user_reports;
create policy "Users can submit reports"
  on public.user_reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and reporter_id <> reported_user_id);

grant select, insert, update on public.profiles to authenticated;
grant select, insert on public.swap_requests to authenticated;
grant select, insert on public.swap_feedback to authenticated;
grant insert on public.user_reports to authenticated;

create or replace function public.accept_swap_request(p_swap_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  update public.swap_requests
  set status = 'upcoming'
  where id = p_swap_id
    and recipient_id = (select auth.uid())
    and status = 'pending';
  if not found then raise exception 'Swap is not pending for this user'; end if;
end;
$$;

create or replace function public.decline_swap_request(p_swap_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  update public.swap_requests
  set status = 'declined'
  where id = p_swap_id
    and recipient_id = (select auth.uid())
    and status = 'pending';
  if not found then raise exception 'Swap is not pending for this user'; end if;
end;
$$;

create or replace function public.cancel_swap_request(p_swap_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  update public.swap_requests
  set status = 'cancelled'
  where id = p_swap_id
    and sender_id = (select auth.uid())
    and status = 'pending';
  if not found then raise exception 'Swap is not pending for this user'; end if;
end;
$$;

create or replace function public.complete_swap_request(p_swap_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  update public.swap_requests
  set status = 'completed'
  where id = p_swap_id
    and status = 'upcoming'
    and ((select auth.uid()) = sender_id or (select auth.uid()) = recipient_id);
  if not found then raise exception 'Swap is not upcoming for this user'; end if;
end;
$$;

create or replace function public.leave_swap_feedback(p_swap_id uuid, p_rating text, p_comment text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if p_rating not in ('up', 'neutral') then raise exception 'Invalid feedback rating'; end if;
  if char_length(coalesce(p_comment, '')) > 240 then raise exception 'Feedback comment is too long'; end if;
  insert into public.swap_feedback (swap_id, author_id, rating, comment)
  select request.id, (select auth.uid()), p_rating, coalesce(p_comment, '')
  from public.swap_requests request
  where request.id = p_swap_id
    and request.status = 'completed'
    and ((select auth.uid()) = request.sender_id or (select auth.uid()) = request.recipient_id)
  on conflict (swap_id, author_id) do update
  set rating = excluded.rating, comment = excluded.comment;
  if not found then raise exception 'Swap is not completed for this user'; end if;
end;
$$;

revoke all on function public.accept_swap_request(uuid) from public;
revoke all on function public.decline_swap_request(uuid) from public;
revoke all on function public.cancel_swap_request(uuid) from public;
revoke all on function public.complete_swap_request(uuid) from public;
revoke all on function public.leave_swap_feedback(uuid, text, text) from public;
grant execute on function public.accept_swap_request(uuid) to authenticated;
grant execute on function public.decline_swap_request(uuid) to authenticated;
grant execute on function public.cancel_swap_request(uuid) to authenticated;
grant execute on function public.complete_swap_request(uuid) to authenticated;
grant execute on function public.leave_swap_feedback(uuid, text, text) to authenticated;
