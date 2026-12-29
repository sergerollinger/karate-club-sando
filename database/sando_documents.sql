-- Sando documents: versioned private content, admins read and only designated primary admin creates versions.
create table public.sando_document_editors (
 singleton boolean primary key default true check(singleton),
 user_id uuid not null unique references public.sando_admins(user_id) on delete cascade
);
alter table public.sando_document_editors enable row level security;
revoke all on public.sando_document_editors from public,anon,authenticated;
grant select on public.sando_document_editors to authenticated;
create policy "Editor can check own permission" on public.sando_document_editors for select to authenticated using (user_id=(select auth.uid()));
insert into public.sando_document_editors(user_id)
select user_id from public.sando_admins where (select count(*) from public.sando_admins)=1;
create table public.sando_document_versions (
 document_id uuid not null,
 version integer not null check(version>0),
 title text not null check(char_length(btrim(title)) between 1 and 200),
 category text not null check(category in ('Gouvernance','Administration','Sport','Autre')),
 status text not null default 'draft' check(status in ('draft','approved','archived')),
 body text not null check(char_length(btrim(body)) between 1 and 200000),
 created_at timestamptz not null default now(),
 created_by uuid default auth.uid() references auth.users(id) on delete set null,
 primary key(document_id,version)
);
alter table public.sando_document_versions enable row level security;
revoke all on public.sando_document_versions from public,anon,authenticated;
grant select on public.sando_document_versions to authenticated;
grant insert(document_id,version,title,category,status,body) on public.sando_document_versions to authenticated;
create policy "Administrators read document versions" on public.sando_document_versions for select to authenticated
using (exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid())));
create policy "Only primary administrator inserts versions" on public.sando_document_versions for insert to authenticated
with check (created_by=(select auth.uid()) and exists(select 1 from public.sando_document_editors e where e.user_id=(select auth.uid())) and exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid())));
