-- Karate Club Sandō V1.2: minimal enquiry data and explicit administrator access.
create table public.sando_settings (
  id boolean primary key default true check(id),
  registration_open boolean not null default false
);
insert into public.sando_settings (id,registration_open) values (true,false);
create table public.sando_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.sando_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('trial','membership')),
  age_group text not null check (age_group in ('4-12','13-17','18+')),
  contact_name text not null check (char_length(btrim(contact_name)) between 2 and 100),
  email text check (email is null or (char_length(email) between 5 and 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')),
  phone text check (phone is null or (char_length(phone) between 6 and 40 and phone ~ '^[+0-9() .-]+$')),
  language text not null check (language in ('fr','lb','de','en')),
  adult_contact boolean not null check(adult_contact),
  contact_consent boolean not null check(contact_consent),
  status text not null default 'pending' check(status in ('pending','contacted','approved','declined')),
  check (email is not null or phone is not null)
);
create index sando_requests_status_created_idx on public.sando_requests(status,created_at desc);
alter table public.sando_settings enable row level security;
alter table public.sando_admins enable row level security;
alter table public.sando_requests enable row level security;
revoke all on public.sando_settings,public.sando_admins,public.sando_requests from public,anon,authenticated;
grant select on public.sando_settings to anon,authenticated;
grant select on public.sando_admins to authenticated;
grant insert (kind,age_group,contact_name,email,phone,language,adult_contact,contact_consent) on public.sando_requests to anon;
grant select on public.sando_requests to authenticated;
grant update (status) on public.sando_requests to authenticated;
create policy "Public can check availability" on public.sando_settings for select to anon,authenticated using (id);
create policy "Admin can check own permission" on public.sando_admins for select to authenticated using(user_id=(select auth.uid()));
create policy "Visitors submit open requests" on public.sando_requests for insert to anon with check (
  status='pending' and adult_contact and contact_consent and exists(select 1 from public.sando_settings s where s.id and s.registration_open)
);
create policy "Only approved admins can read requests" on public.sando_requests for select to authenticated using (
  exists (select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
);
create policy "Only approved admins can change request status" on public.sando_requests for update to authenticated using (
  exists (select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
) with check (
  exists (select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
);
