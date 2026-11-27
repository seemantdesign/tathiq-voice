-- The review screen: each person's "I've checked their history", a hospital stay that can
-- be "not sure", how long it was, a date they don't know, and lines added on the review
-- screen. The group-by choice and the declaration date live in sessions.flow.

alter table public.people add column checked_at timestamptz;

alter table public.findings
  add column hospital_stay text check (hospital_stay in ('yes', 'no', 'unsure')),
  add column stay_length text,
  add column when_unsure boolean not null default false,
  add column added_by text not null default 'ai' check (added_by in ('ai', 'person'));

update public.findings
set hospital_stay = case hospitalised when true then 'yes' when false then 'no' end;

alter table public.findings drop column hospitalised;

-- Status becomes one of four codes. Anything else already recorded moves to the notes,
-- so nothing anyone said is lost.
update public.findings
set notes = concat_ws(' · ', nullif(notes, ''), status),
    status = null
where status is not null
  and lower(status) not in ('recovered', 'ongoing', 'result awaited', 'not sure');

update public.findings
set status = case lower(status)
  when 'recovered' then 'recovered'
  when 'ongoing' then 'ongoing'
  when 'result awaited' then 'awaited'
  when 'not sure' then 'unsure'
end
where status is not null;

alter table public.findings
  add constraint findings_status_check
  check (status in ('recovered', 'ongoing', 'awaited', 'unsure'));

drop function public.save_chat_state(uuid, integer, jsonb, jsonb, jsonb, jsonb, text[], text);

-- People are now updated as well as added, because a name can be added on the review
-- screen and "checked" comes and goes. Awareness is only ever set once.
create function public.save_chat_state(
  p_session_id uuid,
  p_version integer,
  p_flow jsonb,
  p_people jsonb,
  p_findings jsonb,
  p_messages jsonb,
  p_removed_message_ids text[],
  p_consent_version text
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
      updated_at = now(),
      consent_at = case
        when p_consent_version is distinct from consent_version then now()
        else consent_at
      end,
      consent_version = p_consent_version
  where id = p_session_id and version = p_version
  returning version into new_version;

  if new_version is null then
    return null;
  end if;

  insert into public.people as existing (
    session_id, id, position, relationship, name, age_years, gender,
    aware_confirmed_at, checked_at
  )
  select p_session_id, id, position, relationship, name, age_years, gender,
    case when aware_confirmed then now() end,
    case when checked then now() end
  from jsonb_to_recordset(p_people) as t(
    id text, position integer, relationship text, name text,
    age_years integer, gender text, aware_confirmed boolean, checked boolean
  )
  on conflict (session_id, id) do update
  set name = excluded.name,
      checked_at = case
        when excluded.checked_at is null then null
        else coalesce(existing.checked_at, excluded.checked_at)
      end;

  delete from public.findings where session_id = p_session_id;
  insert into public.findings (
    session_id, id, position, person_id, period_key, condition, when_text, notes,
    needs_detail, hospital_stay, stay_length, procedure, medication, status,
    when_unsure, added_by
  )
  select p_session_id, id, position, person_id, period_key, condition, when_text,
    notes, needs_detail, hospital_stay, stay_length, procedure, medication, status,
    when_unsure, added_by
  from jsonb_to_recordset(p_findings) as t(
    id text, position integer, person_id text, period_key text, condition text,
    when_text text, notes text, needs_detail boolean, hospital_stay text,
    stay_length text, procedure text, medication text, status text,
    when_unsure boolean, added_by text
  );

  delete from public.messages
  where session_id = p_session_id and id = any(p_removed_message_ids);

  insert into public.messages (session_id, id, position, body)
  select p_session_id, id, position, body
  from jsonb_to_recordset(p_messages) as t(id text, position integer, body jsonb)
  on conflict (session_id, id) do nothing;

  return new_version;
end;
$$;

revoke all on function public.save_chat_state(uuid, integer, jsonb, jsonb, jsonb, jsonb, text[], text)
  from public, anon, authenticated;
grant execute on function public.save_chat_state(uuid, integer, jsonb, jsonb, jsonb, jsonb, text[], text)
  to service_role;
