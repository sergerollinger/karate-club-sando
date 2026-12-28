-- V1.5: manually issued EUR fee requests and append-only transfer records.
-- No price, bank account, invoice or payment is seeded.
create table public.sando_fee_plans (
 id uuid primary key default gen_random_uuid(),
 name text not null check(char_length(btrim(name)) between 1 and 100),
 fee_kind text not null check(fee_kind in ('membership','licence','other')),
 age_group text not null check(age_group in ('all','4-12','13-17','18+')),
 cycle text not null check(cycle in ('annual','semester','monthly','oneoff')),
 amount_cents integer not null check(amount_cents between 1 and 10000000),
 enabled boolean not null default true,
 created_at timestamptz not null default now()
);
create table public.sando_discount_rules (
 id uuid primary key default gen_random_uuid(),
 name text not null check(char_length(btrim(name)) between 1 and 100),
 minimum_members integer not null check(minimum_members between 2 and 50),
 percent_bps integer not null check(percent_bps between 1 and 10000),
 enabled boolean not null default true,
 created_at timestamptz not null default now()
);
create table public.sando_bank_config (
 id boolean primary key default true check(id),
 payee text check(payee is null or char_length(btrim(payee)) between 1 and 120),
 iban text check(iban is null or iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'),
 bic text check(bic is null or bic ~ '^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$'),
 check((payee is null and iban is null and bic is null) or (payee is not null and iban is not null))
);
insert into public.sando_bank_config(id) values(true);
create table public.sando_fee_charges (
 id uuid primary key default gen_random_uuid(),
 charge_number bigint generated always as identity unique,
 member_id uuid not null references public.sando_members(id) on delete restrict,
 plan_id uuid not null references public.sando_fee_plans(id) on delete restrict,
 discount_id uuid references public.sando_discount_rules(id) on delete restrict,
 family_account_id uuid references public.sando_portal_accounts(user_id) on delete restrict,
 period text not null check(char_length(btrim(period)) between 1 and 40),
 due_on date,
 fee_name text not null,
 fee_kind text not null check(fee_kind in ('membership','licence','other')),
 base_cents integer not null check(base_cents between 1 and 10000000),
 discount_name text,
 discount_bps integer not null default 0 check(discount_bps between 0 and 10000),
 discount_cents integer not null default 0 check(discount_cents>=0),
 total_cents integer not null check(total_cents>=0 and total_cents=base_cents-discount_cents),
 voided boolean not null default false,
 created_at timestamptz not null default now()
);
create unique index sando_fee_one_active_period_idx on public.sando_fee_charges(member_id,plan_id,lower(btrim(period))) where not voided;
create index sando_fee_charges_member_idx on public.sando_fee_charges(member_id);
create table public.sando_fee_payments (
 id uuid primary key default gen_random_uuid(),
 charge_id uuid not null references public.sando_fee_charges(id) on delete restrict,
 amount_cents integer not null check(amount_cents<>0 and abs(amount_cents)<=10000000),
 paid_on date not null,
 reversal_of uuid unique references public.sando_fee_payments(id) on delete restrict,
 created_at timestamptz not null default now()
);
create index sando_fee_payments_charge_idx on public.sando_fee_payments(charge_id);
alter table public.sando_fee_plans enable row level security;
alter table public.sando_discount_rules enable row level security;
alter table public.sando_bank_config enable row level security;
alter table public.sando_fee_charges enable row level security;
alter table public.sando_fee_payments enable row level security;
revoke all on public.sando_fee_plans,public.sando_discount_rules,public.sando_bank_config,public.sando_fee_charges,public.sando_fee_payments from public,anon,authenticated;
grant select on public.sando_fee_plans,public.sando_discount_rules,public.sando_bank_config,public.sando_fee_charges,public.sando_fee_payments to authenticated;
grant insert(name,fee_kind,age_group,cycle,amount_cents,enabled),update(name,fee_kind,age_group,cycle,amount_cents,enabled) on public.sando_fee_plans to authenticated;
grant insert(name,minimum_members,percent_bps,enabled),update(name,minimum_members,percent_bps,enabled) on public.sando_discount_rules to authenticated;
grant update(payee,iban,bic) on public.sando_bank_config to authenticated;
grant insert(member_id,plan_id,discount_id,family_account_id,period,due_on),update(voided) on public.sando_fee_charges to authenticated;
grant insert(charge_id,amount_cents,paid_on,reversal_of) on public.sando_fee_payments to authenticated;
create policy "Admins manage fee templates" on public.sando_fee_plans for all to authenticated using (exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))) with check (exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid())));
create policy "Admins manage discounts" on public.sando_discount_rules for all to authenticated using (exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))) with check (exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid())));
create policy "Admins or linked accounts read club bank details" on public.sando_bank_config for select to authenticated using (
 exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.sando_portal_links l where l.user_id=(select auth.uid()) and l.enabled)
);
create policy "Admins update bank details" on public.sando_bank_config for update to authenticated using (exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))) with check (exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid())));
create policy "Admins and authorized family read charges" on public.sando_fee_charges for select to authenticated using (
 exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.sando_portal_links l where l.user_id=(select auth.uid()) and l.member_id=sando_fee_charges.member_id and l.enabled)
);
create policy "Admins issue fee requests" on public.sando_fee_charges for insert to authenticated with check (
 not voided and exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
);
create policy "Admins cancel unpaid requests" on public.sando_fee_charges for update to authenticated using (exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid()))) with check (exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid())));
create policy "Admins and authorized family read receipts" on public.sando_fee_payments for select to authenticated using (
 exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.sando_fee_charges c where c.id=sando_fee_payments.charge_id)
);
create policy "Admins record transfers" on public.sando_fee_payments for insert to authenticated with check (exists(select 1 from public.sando_admins a where a.user_id=(select auth.uid())));
-- Freeze price and discount at issue time. An explicit verified family account,
-- not a shared email address, defines family eligibility.
create function public.sando_price_fee_charge() returns trigger language plpgsql security invoker set search_path='' as $$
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
  new.discount_bps=d.percent_bps;new.discount_name=d.name;
  new.discount_cents=round(p.amount_cents::numeric*d.percent_bps/10000)::integer;
 elsif new.family_account_id is not null then raise exception 'family account only for selected discount';
 end if;
 new.total_cents=new.base_cents-new.discount_cents;return new;
end; $$;
revoke all on function public.sando_price_fee_charge() from public,anon,authenticated;
create trigger sando_price_fee_charge before insert on public.sando_fee_charges for each row execute function public.sando_price_fee_charge();
-- Lock the charge when recording a transfer or exact reversal to prevent
-- concurrent overpayments. No editing or removal of historical transfers.
create function public.sando_record_transfer() returns trigger language plpgsql security invoker set search_path='' as $$
declare c public.sando_fee_charges%rowtype; orig public.sando_fee_payments%rowtype; paid bigint;
begin
 select * into c from public.sando_fee_charges where id=new.charge_id for update;
 if not found or c.voided or new.paid_on>(now() at time zone 'Europe/Luxembourg')::date then raise exception 'invalid transfer';end if;
 if new.reversal_of is not null then
  select * into orig from public.sando_fee_payments where id=new.reversal_of and charge_id=new.charge_id and amount_cents>0 and reversal_of is null;
  if not found then raise exception 'invalid reversal';end if;
  new.amount_cents=-orig.amount_cents;
 elsif new.amount_cents<=0 then raise exception 'transfer must be positive';end if;
 select coalesce(sum(amount_cents),0) into paid from public.sando_fee_payments where charge_id=new.charge_id;
 if paid+new.amount_cents<0 or paid+new.amount_cents>c.total_cents then raise exception 'transfer exceeds outstanding amount';end if;
 return new;
end; $$;
revoke all on function public.sando_record_transfer() from public,anon,authenticated;
create trigger sando_record_transfer before insert on public.sando_fee_payments for each row execute function public.sando_record_transfer();
create function public.sando_void_fee_charge() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.voided and not new.voided then raise exception 'cancelled fee requests cannot be restored';end if;
 if new.voided and not old.voided and (select coalesce(sum(amount_cents),0) from public.sando_fee_payments where charge_id=old.id)<>0 then raise exception 'reverse payments before cancellation';end if;
 return new;
end; $$;
revoke all on function public.sando_void_fee_charge() from public,anon,authenticated;
create trigger sando_void_fee_charge before update of voided on public.sando_fee_charges for each row execute function public.sando_void_fee_charge();
