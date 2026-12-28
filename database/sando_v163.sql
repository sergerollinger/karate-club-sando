-- A claim prevents simultaneous sends for the same trial.
alter table public.sando_requests add column trial_invite_claimed_at timestamptz;
alter table public.sando_requests add constraint sando_trial_claim_only
 check (trial_invite_claimed_at is null or kind='trial');
grant update (trial_invite_claimed_at) on public.sando_requests to authenticated;
