-- Private portal access: one authenticated account may be explicitly linked to
-- multiple member profiles. A member can have multiple verified guardians.
create table public.sando_portal_accounts (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  email text not null default lower(auth.jwt()->>'email') check(char_length(email) between 5 and 254),
  requested boolean not null default true check(requested),
  created_at timestamptz not null default now()
);
create table public.sando_portal_links (
  user_id uuid not null references public.sando_portal_accounts(user_id) on delete cascade,
  member_id uuid not null references public.sando_members(id) on delete restrict,
  relationship text not null check(relationship in ('self','guardian')),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  primary key(user_id,member_id)
);
create index sando_portal_links_member_idx on public.sando_portal_links(member_id);
alter table public.sando_portal_accounts enable row level security;
alter table public.sando_portal_links enable row level security;
revoke all on public.sando_portal_accounts,public.sando_portal_links from public,anon,authenticated;
grant select on public.sando_portal_accounts,public.sando_portal_links to authenticated;
grant insert(requested) on public.sando_portal_accounts to authenticated;
grant insert(user_id,member_id,relationship) on public.sando_portal_links to authenticated;
grant update(enabled) on public.sando_portal_links to authenticated;
create policy "Portal account owner or admin reads request" on public.sando_portal_accounts for select to authenticated using (
  user_id=(select auth.uid()) or exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
);
create policy "Authenticated user requests own portal account" on public.sando_portal_accounts for insert to authenticated with check (
  user_id=(select auth.uid()) and email=lower((select auth.jwt())->>'email') and requested
);
create policy "Portal account owner or admin reads links" on public.sando_portal_links for select to authenticated using (
  (user_id=(select auth.uid()) and enabled) or exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
);
create policy "Only admins link member profiles" on public.sando_portal_links for insert to authenticated with check (
  enabled and exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
);
create policy "Only admins revoke or restore links" on public.sando_portal_links for update to authenticated using (
  exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
) with check (
  exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
);
-- Expose only essential member display fields, not private application/contact data.
alter table public.sando_members add column portal_first_name text, add column portal_last_name text, add column portal_group text;
update public.sando_members m set portal_first_name=r.athlete_first_name,portal_last_name=r.athlete_last_name,portal_group=r.age_group
from public.sando_requests r where r.id=m.request_id;
alter table public.sando_members alter column portal_first_name set not null, alter column portal_last_name set not null, alter column portal_group set not null;
alter table public.sando_members add constraint sando_portal_group_valid check(portal_group in ('4-12','13-17','18+'));
-- Initial belt display is recorded on the original application; copy only this
-- minimal display value for the portal, without opening the application table.
alter table public.sando_members add column portal_initial_grade text;
update public.sando_members m set portal_initial_grade=r.belt from public.sando_requests r where r.id=m.request_id;
create function public.sando_portal_member_display() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  select r.athlete_first_name,r.athlete_last_name,r.age_group,r.belt
  into new.portal_first_name,new.portal_last_name,new.portal_group,new.portal_initial_grade
  from public.sando_requests r where r.id=new.request_id and r.kind='membership' and r.status='approved';
  return new;
end;
$$;
revoke all on function public.sando_portal_member_display() from public,anon,authenticated;
create trigger sando_portal_member_display before insert on public.sando_members for each row execute function public.sando_portal_member_display();
create policy "Linked account reads its members" on public.sando_members for select to authenticated using (
  exists(select 1 from public.sando_portal_links l where l.member_id=sando_members.id and l.user_id=(select auth.uid()) and l.enabled)
);
create policy "Linked account reads its grade history" on public.sando_member_grades for select to authenticated using (
  exists(select 1 from public.sando_portal_links l where l.member_id=sando_member_grades.member_id and l.user_id=(select auth.uid()) and l.enabled)
);
