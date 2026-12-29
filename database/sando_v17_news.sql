begin;
create table public.sando_news (
 id uuid primary key default gen_random_uuid(),
 category text not null check(category in ('club','competition','training','event','announcement')),
 translations jsonb not null default '{}'::jsonb check(jsonb_typeof(translations)='object' and octet_length(translations::text)<=100000),
 cover_url text not null default '' check(length(cover_url)<=2000),
 status text not null default 'draft' check(status in ('draft','published','archived')),
 publish_at timestamptz not null default now(),
 created_at timestamptz not null default now()
);
alter table public.sando_news enable row level security;
revoke all on public.sando_news from anon, authenticated;
grant select on public.sando_news to anon,authenticated;
grant insert,update on public.sando_news to authenticated;
create policy news_public on public.sando_news for select to anon,authenticated using(status='published' and publish_at<=now());
create policy news_admin_read on public.sando_news for select to authenticated using(exists(select 1 from public.sando_admins where user_id=(select auth.uid())));
create policy news_admin_insert on public.sando_news for insert to authenticated with check(exists(select 1 from public.sando_admins where user_id=(select auth.uid())));
create policy news_admin_update on public.sando_news for update to authenticated using(exists(select 1 from public.sando_admins where user_id=(select auth.uid()))) with check(exists(select 1 from public.sando_admins where user_id=(select auth.uid())));
create index sando_news_publication_idx on public.sando_news(status,publish_at desc);
alter table public.sando_news add column gallery jsonb not null default '[]'::jsonb check(jsonb_typeof(gallery)='array' and jsonb_array_length(gallery)<=12 and octet_length(gallery::text)<=24000);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('sando-news','sando-news',true,5242880,array['image/jpeg','image/png','image/webp']);
create policy news_photo_upload on storage.objects for insert to authenticated with check(bucket_id='sando-news' and exists(select 1 from public.sando_admins where user_id=(select auth.uid())));
commit;