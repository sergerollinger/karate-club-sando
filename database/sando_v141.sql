-- Administrators may correct the relationship without changing who has access.
grant update(relationship) on public.sando_portal_links to authenticated;
-- Delivery is explicitly gated until custom SMTP and redirect URLs are configured.
alter table public.sando_settings add column email_onboarding_open boolean not null default false;
create table public.sando_onboarding (
  member_id uuid primary key references public.sando_members(id) on delete restrict,
  status text not null default 'pending' check(status in ('pending','sending','invited','linked','failed','review')),
  relationship text check(relationship in ('self','guardian')),
  recipient_email text,
  invited_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  error_code text
);
alter table public.sando_onboarding enable row level security;
revoke all on public.sando_onboarding from public,anon,authenticated;
grant select on public.sando_onboarding to authenticated;
grant insert(member_id) on public.sando_onboarding to authenticated;
grant select,insert,update on public.sando_onboarding to service_role;
create policy "Admins read onboarding queue" on public.sando_onboarding for select to authenticated using (
  exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
);
create policy "Admins queue member onboarding" on public.sando_onboarding for insert to authenticated with check (
  status='pending' and exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
);
create function public.sando_queue_onboarding() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  insert into public.sando_onboarding(member_id) values(new.id) on conflict(member_id) do nothing;
  return new;
end;
$$;
revoke all on function public.sando_queue_onboarding() from public,anon,authenticated;
create trigger sando_queue_onboarding after insert on public.sando_members for each row execute function public.sando_queue_onboarding();
-- Deliberately do not backfill or send invitations to existing families.
