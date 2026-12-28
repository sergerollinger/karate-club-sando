-- V1.6.2: an administrator can record a manually sent invitation.
-- Existing trial/membership requests and registration flags stay unchanged.
alter table public.sando_requests add column trial_invited_at timestamptz;
alter table public.sando_requests add constraint sando_trial_invited_only
 check (trial_invited_at is null or kind='trial');
grant update (trial_invited_at) on public.sando_requests to authenticated;
-- Existing administrator-only SELECT and UPDATE RLS policies remain in force.
