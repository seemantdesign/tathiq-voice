-- Every AI call, for diagnosing problems. Deleted with its session, so it follows the
-- same 30 days and the same Delete my data.
create table public.ai_calls (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.sessions (id) on delete cascade,
  provider text not null,
  model text not null,
  context jsonb not null,
  raw_reply text,
  input_tokens integer,
  output_tokens integer,
  duration_ms integer not null,
  error text,
  created_at timestamptz not null default now()
);

create index ai_calls_session_created_idx on public.ai_calls (session_id, created_at);

alter table public.ai_calls enable row level security;
revoke all on public.ai_calls from anon, authenticated;
grant select, insert, delete on public.ai_calls to service_role;

-- A salted hash, used only to limit how many sessions one network can start.
alter table public.sessions add column network_hash text;
create index sessions_network_created_idx on public.sessions (network_hash, created_at);
