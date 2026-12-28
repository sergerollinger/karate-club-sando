-- Additive; no trainer accounts or sessions seeded.
create table public.sando_trainers (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(length(trim(display_name)) between 2 and 100),
 enabled boolean not null default true
);
create table public.sando_training_sessions (
 id uuid primary key default gen_random_uuid(),
 session_date date not null check(isfinite(session_date)),
 start_time time not null, end_time time not null check(end_time>start_time),
 training_group text not null check(training_group in ('4-12','13-17','18+','mixed')),
 location text check(length(location)<=150),
 status text not null default 'planned' check(status in ('planned','completed','cancelled')),
 created_by uuid references auth.users(id) on delete set null default auth.uid(),
 unique(session_date,start_time,training_group)
);
create table public.sando_attendance (
 session_id uuid not null references public.sando_training_sessions(id),
 member_id uuid not null references public.sando_members(id),
 status text not null check(status in ('present','absent','excused')),
 recorded_at timestamptz not null default now(),
 recorded_by uuid references auth.users(id) on delete set null,
 primary key(session_id,member_id)
);
create index sando_attendance_member_idx on public.sando_attendance(member_id);
alter table public.sando_trainers enable row level security;
alter table public.sando_training_sessions enable row level security;
alter table public.sando_attendance enable row level security;
revoke all on public.sando_trainers,public.sando_training_sessions,public.sando_attendance from public,anon,authenticated;
grant select on public.sando_trainers,public.sando_training_sessions,public.sando_attendance to authenticated;
grant insert(user_id,display_name),update(enabled) on public.sando_trainers to authenticated;
grant insert(session_date,start_time,end_time,training_group,location),update(status) on public.sando_training_sessions to authenticated;
create policy trainer_read on public.sando_trainers for select to authenticated using(user_id=(select auth.uid()) or exists(select 1 from public.sando_admins where user_id=(select auth.uid())));
create policy trainer_grant on public.sando_trainers for insert to authenticated with check(exists(select 1 from public.sando_admins where user_id=(select auth.uid())));
create policy trainer_edit on public.sando_trainers for update to authenticated using(exists(select 1 from public.sando_admins where user_id=(select auth.uid()))) with check(exists(select 1 from public.sando_admins where user_id=(select auth.uid())));
create schema if not exists sando_internal;
revoke all on schema sando_internal from public,anon,authenticated;
grant usage on schema sando_internal to authenticated;
create function sando_internal.training_staff() returns boolean language sql stable security invoker set search_path='' as $$
 select auth.uid() is not null and (exists(select 1 from public.sando_admins where user_id=auth.uid()) or exists(select 1 from public.sando_trainers where user_id=auth.uid() and enabled));
$$;
revoke all on function sando_internal.training_staff() from public,anon,authenticated;
grant execute on function sando_internal.training_staff() to authenticated;
create policy session_read on public.sando_training_sessions for select to authenticated using((select sando_internal.training_staff()));
create policy session_create on public.sando_training_sessions for insert to authenticated with check((select sando_internal.training_staff()) and created_by=(select auth.uid()) and status='planned');
create policy session_update on public.sando_training_sessions for update to authenticated using((select sando_internal.training_staff())) with check((select sando_internal.training_staff()));
create policy attendance_read on public.sando_attendance for select to authenticated using((select sando_internal.training_staff()));
-- Restricted projection: no address, contact, birth date, fees or private application data.
create function sando_internal.training_roster(p_session uuid)
returns table(member_id uuid,member_number bigint,first_name text,last_name text,age_group text,attendance_status text)
language plpgsql stable security definer set search_path='' as $$
declare g text;
begin
 if auth.uid() is null or not (exists(select 1 from public.sando_admins where user_id=auth.uid()) or exists(select 1 from public.sando_trainers where user_id=auth.uid() and enabled)) then raise exception 'Access denied' using errcode='42501'; end if;
 select training_group into g from public.sando_training_sessions where id=p_session;
 if not found then raise exception 'Unknown session'; end if;
 return query select m.id,m.member_number,m.portal_first_name,m.portal_last_name,m.portal_group,a.status
 from public.sando_members m left join public.sando_attendance a on a.member_id=m.id and a.session_id=p_session
 where a.member_id is not null or (m.membership_status='active' and (m.portal_group=g or (g='mixed' and m.portal_group in ('13-17','18+'))))
 order by m.portal_last_name,m.portal_first_name,m.member_number;
end; $$;
revoke all on function sando_internal.training_roster(uuid) from public,anon,authenticated;
grant execute on function sando_internal.training_roster(uuid) to authenticated;
create function public.sando_training_roster(p_session uuid)
returns table(member_id uuid,member_number bigint,first_name text,last_name text,age_group text,attendance_status text)
language sql stable security invoker set search_path='' as $$ select * from sando_internal.training_roster(p_session); $$;
revoke all on function public.sando_training_roster(uuid) from public,anon,authenticated;
grant execute on function public.sando_training_roster(uuid) to authenticated;
create function sando_internal.record_attendance(p_session uuid,p_marks jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare s public.sando_training_sessions%rowtype; mark record; n integer:=0;
begin
 if auth.uid() is null or not (exists(select 1 from public.sando_admins where user_id=auth.uid()) or exists(select 1 from public.sando_trainers where user_id=auth.uid() and enabled)) then raise exception 'Access denied' using errcode='42501'; end if;
 select * into s from public.sando_training_sessions where id=p_session for update;
 if not found or s.status='cancelled' or s.session_date>(now() at time zone 'Europe/Luxembourg')::date then raise exception 'Session unavailable'; end if;
 if jsonb_typeof(p_marks) is distinct from 'array' or jsonb_array_length(p_marks)>500 then raise exception 'Invalid payload'; end if;
 for mark in select * from jsonb_to_recordset(p_marks) as x(member_id uuid,status text) loop
   if mark.status is null or mark.status not in ('present','absent','excused','unmarked') then raise exception 'Invalid status'; end if;
   if not exists(select 1 from public.sando_members m where m.id=mark.member_id and ((m.membership_status='active' and (m.portal_group=s.training_group or (s.training_group='mixed' and m.portal_group in ('13-17','18+')))) or exists(select 1 from public.sando_attendance a where a.session_id=p_session and a.member_id=m.id))) then raise exception 'Member outside roster'; end if;
   if mark.status='unmarked' then delete from public.sando_attendance where session_id=p_session and member_id=mark.member_id;
   else insert into public.sando_attendance(session_id,member_id,status,recorded_by) values(p_session,mark.member_id,mark.status,auth.uid())
   on conflict(session_id,member_id) do update set status=excluded.status,recorded_by=excluded.recorded_by,recorded_at=now();
   end if;
   n:=n+1;
 end loop;
 return n;
end; $$;
revoke all on function sando_internal.record_attendance(uuid,jsonb) from public,anon,authenticated;
grant execute on function sando_internal.record_attendance(uuid,jsonb) to authenticated;
create function public.sando_record_attendance(p_session uuid,p_marks jsonb) returns integer
language sql security invoker set search_path='' as $$ select sando_internal.record_attendance(p_session,p_marks); $$;
revoke all on function public.sando_record_attendance(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.sando_record_attendance(uuid,jsonb) to authenticated;
