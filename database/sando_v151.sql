-- V1.5.1: fixed EUR discount per eligible member. Do not reinterpret existing percentage rules.
do $$ begin if exists(select 1 from public.sando_discount_rules) then raise exception 'Existing percentage rules require explicit conversion'; end if; end $$;
alter table public.sando_discount_rules drop constraint sando_discount_rules_percent_bps_check;
alter table public.sando_discount_rules rename column percent_bps to fixed_cents;
alter table public.sando_discount_rules add constraint sando_discount_rules_fixed_cents_check check(fixed_cents between 1 and 10000000);
create or replace function public.sando_price_fee_charge() returns trigger language plpgsql security invoker set search_path='' as $$
declare p public.sando_fee_plans%rowtype; d public.sando_discount_rules%rowtype; current_group text; family_count integer;
begin
 select * into p from public.sando_fee_plans where id=new.plan_id and enabled;
 if not found then raise exception 'inactive fee template'; end if;
 select case when extract(year from age((now() at time zone 'Europe/Luxembourg')::date,r.birth_date))<13 then '4-12'
 when extract(year from age((now() at time zone 'Europe/Luxembourg')::date,r.birth_date))<18 then '13-17' else '18+' end
 into current_group from public.sando_members m join public.sando_requests r on r.id=m.request_id where m.id=new.member_id and m.membership_status='active';
 if not found or (p.age_group<>'all' and p.age_group<>current_group) then raise exception 'member not eligible for fee'; end if;
 new.fee_name=p.name;new.fee_kind=p.fee_kind;new.base_cents=p.amount_cents;new.discount_bps=0;new.discount_cents=0;new.discount_name=null;
 if new.discount_id is not null then
  select * into d from public.sando_discount_rules where id=new.discount_id and enabled;
  if not found or p.fee_kind<>'membership' or new.family_account_id is null then raise exception 'invalid discount'; end if;
  if not exists(select 1 from public.sando_portal_links l where l.user_id=new.family_account_id and l.member_id=new.member_id and l.enabled) then raise exception 'member not linked to verified account'; end if;
  select count(*) into family_count from public.sando_portal_links l join public.sando_members m on m.id=l.member_id where l.user_id=new.family_account_id and l.enabled and m.membership_status='active';
  if family_count<d.minimum_members then raise exception 'family does not meet threshold'; end if;
  new.discount_name=d.name;
  new.discount_cents=least(p.amount_cents,d.fixed_cents);
 elsif new.family_account_id is not null then raise exception 'family account only for selected discount';
 end if;
 new.total_cents=new.base_cents-new.discount_cents;return new;
end; $$;
