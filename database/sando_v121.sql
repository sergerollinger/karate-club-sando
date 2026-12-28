-- Add full athlete registration fields, staying closed until the launch checklist is complete.
alter table public.sando_requests
  add column athlete_first_name text check (athlete_first_name is null or char_length(btrim(athlete_first_name)) between 1 and 80),
  add column athlete_last_name text check (athlete_last_name is null or char_length(btrim(athlete_last_name)) between 1 and 80),
  add column birth_date date,
  add column street text check (street is null or char_length(btrim(street)) between 1 and 160),
  add column postal_code text check (postal_code is null or char_length(btrim(postal_code)) between 1 and 20),
  add column city text check (city is null or char_length(btrim(city)) between 1 and 100),
  add column country text check (country is null or char_length(btrim(country)) between 1 and 80),
  add column experience text check (experience is null or experience in ('beginner','experienced')),
  add column belt text check (belt is null or char_length(btrim(belt)) between 1 and 50),
  add column previous_club text check (previous_club is null or char_length(btrim(previous_club)) between 1 and 120);
alter table public.sando_requests add constraint sando_request_details_match_kind check (
  (kind='trial' and num_nonnulls(athlete_first_name,athlete_last_name,birth_date,street,postal_code,city,country,experience,belt,previous_club)=0)
  or
  (kind='membership' and num_nonnulls(athlete_first_name,athlete_last_name,birth_date,street,postal_code,city,country,experience,email,phone)=10
    and isfinite(birth_date)
    and extract(year from age((created_at at time zone 'Europe/Luxembourg')::date,birth_date)) between 4 and 120
    and age_group = case
      when extract(year from age((created_at at time zone 'Europe/Luxembourg')::date,birth_date)) < 13 then '4-12'
      when extract(year from age((created_at at time zone 'Europe/Luxembourg')::date,birth_date)) < 18 then '13-17'
      else '18+' end
  )
);
grant insert (athlete_first_name,athlete_last_name,birth_date,street,postal_code,city,country,experience,belt,previous_club) on public.sando_requests to anon;
