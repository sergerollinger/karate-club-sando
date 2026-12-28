-- Manual membership entry by existing authorized club administrators.
grant insert (kind,age_group,contact_name,email,phone,language,adult_contact,contact_consent,
  athlete_first_name,athlete_last_name,birth_date,street,postal_code,city,country,experience,belt,previous_club)
on public.sando_requests to authenticated;
create policy "Only approved admins can enter membership applications"
on public.sando_requests for insert to authenticated with check (
  kind='membership' and status='pending' and adult_contact and contact_consent
  and exists (select 1 from public.sando_admins a where a.user_id=(select auth.uid()))
);
