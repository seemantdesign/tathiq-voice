-- Wrong tries are counted per link, not per code, inside one database step, so neither
-- sending guesses all at once nor asking for a new code gets around the lock.
alter table public.resume_links
  add column failed_attempts integer not null default 0,
  add column total_failed_attempts integer not null default 0,
  add column locked_until timestamptz;

alter table public.device_codes
  drop column attempts,
  drop column locked_until;

create function public.check_device_code(p_link_id uuid, p_code_hash text)
returns text
language plpgsql
as $$
declare
  link public.resume_links%rowtype;
  latest public.device_codes%rowtype;
begin
  -- Holds the link's row, so parallel guesses take turns.
  select * into link from public.resume_links where id = p_link_id for update;
  if not found or link.replaced_at is not null or link.expires_at <= now() then
    return 'unusable';
  end if;
  -- After 15 wrong tries in all, the link stops working for good.
  if link.total_failed_attempts >= 15 then
    return 'disabled';
  end if;
  if link.locked_until is not null and link.locked_until > now() then
    return 'locked';
  end if;

  select * into latest from public.device_codes
  where link_id = p_link_id
  order by created_at desc
  limit 1;
  if not found or latest.expires_at <= now() then
    return 'expired';
  end if;

  if latest.code_hash = p_code_hash then
    update public.resume_links
    set failed_attempts = 0, locked_until = null
    where id = p_link_id;
    delete from public.device_codes where link_id = p_link_id;
    return 'right';
  end if;

  update public.resume_links
  set failed_attempts = failed_attempts + 1,
      total_failed_attempts = total_failed_attempts + 1
  where id = p_link_id
  returning * into link;

  if link.total_failed_attempts >= 15 then
    return 'disabled';
  end if;
  if link.failed_attempts >= 5 then
    update public.resume_links
    set failed_attempts = 0, locked_until = now() + interval '15 minutes'
    where id = p_link_id;
    return 'locked';
  end if;
  return 'wrong';
end;
$$;

revoke all on function public.check_device_code(uuid, text) from public, anon, authenticated;
grant execute on function public.check_device_code(uuid, text) to service_role;
