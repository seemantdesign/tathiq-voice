-- Health data is only read and written by server code with the secret key. Row-level
-- security is on with no policies, so the public keys can reach nothing here.

create extension if not exists pg_cron;

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  -- Only a hash of the cookie's value is stored, so a database leak can't open a session.
  key_hash text not null unique,
  flow jsonb not null,
  -- Saved before Tathiq replies, so it survives a closed tab or a failed AI call.
  pending_answer jsonb,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);

create table public.people (
  session_id uuid not null references public.sessions (id) on delete cascade,
  id text not null,
  position integer not null,
  relationship text,
  name text,
  age_years integer not null,
  gender text not null,
  primary key (session_id, id)
);

create table public.findings (
  session_id uuid not null references public.sessions (id) on delete cascade,
  id text not null,
  position integer not null,
  person_id text not null,
  period_key text not null,
  condition text not null,
  when_text text not null,
  notes text not null,
  needs_detail boolean not null default false,
  hospitalised boolean,
  procedure text,
  medication text,
  status text,
  primary key (session_id, id),
  foreign key (session_id, person_id)
    references public.people (session_id, id) on delete cascade
);

-- The conversation, and the log used to diagnose problems. It follows the same 30 days.
create table public.messages (
  session_id uuid not null references public.sessions (id) on delete cascade,
  id text not null,
  position integer not null,
  body jsonb not null,
  created_at timestamptz not null default now(),
  primary key (session_id, id)
);

create index sessions_expires_at_idx on public.sessions (expires_at);

alter table public.sessions enable row level security;
alter table public.people enable row level security;
alter table public.findings enable row level security;
alter table public.messages enable row level security;

revoke all on public.sessions, public.people, public.findings, public.messages
  from anon, authenticated;

-- Saves the answer before any reply. A stale version means another tab got there first.
create function public.save_pending_answer(
  p_session_id uuid,
  p_version integer,
  p_answer jsonb
) returns integer
language sql
as $$
  update public.sessions
  set pending_answer = p_answer,
      version = version + 1,
      updated_at = now()
  where id = p_session_id and version = p_version
  returning version;
$$;

-- Saves a whole turn in one transaction, so a failure can't leave half of one behind.
create function public.save_chat_state(
  p_session_id uuid,
  p_version integer,
  p_flow jsonb,
  p_people jsonb,
  p_findings jsonb,
  p_messages jsonb
) returns integer
language plpgsql
as $$
declare
  new_version integer;
begin
  update public.sessions
  set flow = p_flow,
      pending_answer = null,
      version = version + 1,
      updated_at = now()
  where id = p_session_id and version = p_version
  returning version into new_version;

  if new_version is null then
    return null;
  end if;

  insert into public.people
    (session_id, id, position, relationship, name, age_years, gender)
  select p_session_id, id, position, relationship, name, age_years, gender
  from jsonb_to_recordset(p_people) as t(
    id text, position integer, relationship text, name text,
    age_years integer, gender text
  )
  on conflict (session_id, id) do nothing;

  delete from public.findings where session_id = p_session_id;
  insert into public.findings (
    session_id, id, position, person_id, period_key, condition, when_text, notes,
    needs_detail, hospitalised, procedure, medication, status
  )
  select p_session_id, id, position, person_id, period_key, condition, when_text,
    notes, needs_detail, hospitalised, procedure, medication, status
  from jsonb_to_recordset(p_findings) as t(
    id text, position integer, person_id text, period_key text, condition text,
    when_text text, notes text, needs_detail boolean, hospitalised boolean,
    procedure text, medication text, status text
  );

  insert into public.messages (session_id, id, position, body)
  select p_session_id, id, position, body
  from jsonb_to_recordset(p_messages) as t(id text, position integer, body jsonb)
  on conflict (session_id, id) do nothing;

  return new_version;
end;
$$;

revoke all on function public.save_pending_answer(uuid, integer, jsonb)
  from public, anon, authenticated;
revoke all on function public.save_chat_state(uuid, integer, jsonb, jsonb, jsonb, jsonb)
  from public, anon, authenticated;

-- Deleting a session deletes its people, findings and conversation with it.
select cron.schedule(
  'delete-expired-sessions',
  '0 * * * *',
  $$ delete from public.sessions where expires_at < now() $$
);
