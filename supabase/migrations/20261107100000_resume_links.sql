-- A session can now be opened on more than one device, each with its own key. Only
-- hashes are stored, so a database leak can't open anything.
create table public.session_keys (
  key_hash text primary key,
  session_id uuid not null references public.sessions (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index session_keys_session_idx on public.session_keys (session_id);

insert into public.session_keys (key_hash, session_id, created_at)
select key_hash, id, created_at from public.sessions;

alter table public.sessions drop column key_hash;
alter table public.sessions add column reminder_sent_at timestamptz;

-- The emailed link. The email address is kept only to send the code and the day-25
-- reminder, and goes with the session.
create table public.resume_links (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  token_hash text not null unique,
  email text not null,
  expires_at timestamptz not null,
  replaced_at timestamptz,
  created_at timestamptz not null default now()
);
create index resume_links_session_idx on public.resume_links (session_id, created_at);

create table public.device_codes (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.resume_links (id) on delete cascade,
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);
create index device_codes_link_idx on public.device_codes (link_id, created_at);

-- When a link's session is gone, the link can still say why: "expired" after 30 days,
-- or "deleted" after Delete my data. Only the token's hash is kept, nothing personal.
create table public.link_tombstones (
  token_hash text primary key,
  reason text not null check (reason in ('expired', 'deleted')),
  created_at timestamptz not null default now()
);

create function public.remember_removed_link() returns trigger
language plpgsql
as $$
begin
  insert into public.link_tombstones (token_hash, reason)
  values (
    old.token_hash,
    case when old.expires_at <= now() then 'expired' else 'deleted' end
  )
  on conflict (token_hash) do nothing;
  return old;
end;
$$;

create trigger resume_links_tombstone
  before delete on public.resume_links
  for each row execute function public.remember_removed_link();

alter table public.session_keys enable row level security;
alter table public.resume_links enable row level security;
alter table public.device_codes enable row level security;
alter table public.link_tombstones enable row level security;

revoke all on public.session_keys, public.resume_links, public.device_codes,
  public.link_tombstones from anon, authenticated;
grant select, insert, update, delete on public.session_keys, public.resume_links,
  public.device_codes, public.link_tombstones to service_role;
revoke all on function public.remember_removed_link() from public, anon, authenticated;

select cron.schedule(
  'delete-old-link-tombstones',
  '45 * * * *',
  $$ delete from public.link_tombstones where created_at < now() - interval '90 days' $$
);
