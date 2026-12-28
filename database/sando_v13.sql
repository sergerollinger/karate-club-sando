-- Permanent registry uses the immutable approved application as the athlete details.
-- A unique reference prevents a second member profile for the same application.
create table public.sando_members (
  id uuid primary key default gen_random_uuid(),
  member_number bigint generated always as identity unique,
  request_id uuid not null unique references public.sando_requests(id) on delete restrict,
  joined_at timestamptz not null default now(),
  membership_status text not null default 'active' check(membership_status in ('active','inactive','suspended')),
  licence_number text check(licence_number is null or char_length(btrim(licence_number)) between 1 and 80)
);
create table public.sando_member_grades (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.sando_members(id) on delete restrict,
  grade text not null check(char_length(btrim(grade)) between 1 and 50),
  recorded_at timestamptz not null default now()
);
create index sando_member_grades_member_date_idx on public.sando_member_grades(member_id,recorded_at desc);
alter table public.sando_members enable row level security;
alter table public.sando_member_grades enable row level security;
revoke all on public.sando_members,public.sando_member_grades from public,anon,authenticated;
grant select on public.sando_members,public.sando_member_grades to authenticated;
grant insert(request_id) on public.sando_members to authenticated;
grant update(membership_status,licence_number) on public.sando_members to authenticated;
grant insert(member_id,grade) on public.sando_member_grades to authenticated;
create policy "Admins read permanent members" on public.sando_members for select to authenticated using (
  exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
);
create policy "Admins convert approved membership requests" on public.sando_members for insert to authenticated with check (
  exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
  and membership_status='active'
  and exists(select 1 from public.sando_requests r where r.id=request_id and r.kind='membership' and r.status='approved')
);
create policy "Admins manage member status and licence" on public.sando_members for update to authenticated using (
  exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
) with check (
  exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
);
create policy "Admins read grade history" on public.sando_member_grades for select to authenticated using (
  exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
);
create policy "Admins record grades" on public.sando_member_grades for insert to authenticated with check (
  exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
  and exists(select 1 from public.sando_members m where m.id=member_id)
);
-- Block changes to the status of an application after conversion. The permanent
-- membership status is maintained separately. Approval of future applications
-- creates a profile in the same transaction, with no second submission needed.
create policy "Converted requests are immutable" on public.sando_requests as restrictive for update to authenticated using (
  not exists(select 1 from public.sando_members m where m.request_id=sando_requests.id)
) with check (
  not exists(select 1 from public.sando_members m where m.request_id=sando_requests.id)
);
create function public.sando_convert_approved_request() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.kind='membership' and new.status='approved' and old.status is distinct from new.status then
    insert into public.sando_members(request_id) values(new.id) on conflict(request_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.sando_convert_approved_request() from public,anon,authenticated;
create trigger sando_convert_approved_request after update of status on public.sando_requests for each row execute function public.sando_convert_approved_request();
-- Backfill the real, previously approved application(s), in chronological order.
insert into public.sando_members(request_id)
select id from public.sando_requests where kind='membership' and status='approved' order by created_at,id
on conflict(request_id) do nothing;
