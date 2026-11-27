-- Rate limits live apart from sessions, so Delete my data can't reset them. A salted hash
-- of the network is the only identifying value here, and nothing about anyone's health.
create table public.rate_events (
  id bigint generated always as identity primary key,
  network_hash text not null,
  kind text not null,
  created_at timestamptz not null default now()
);

create index rate_events_lookup_idx
  on public.rate_events (network_hash, kind, created_at);

alter table public.rate_events enable row level security;
revoke all on public.rate_events from anon, authenticated;
grant select, insert, delete on public.rate_events to service_role;

select cron.schedule(
  'delete-old-rate-events',
  '15 * * * *',
  $$ delete from public.rate_events where created_at < now() - interval '1 day' $$
);

drop index public.sessions_network_created_idx;
alter table public.sessions drop column network_hash;
