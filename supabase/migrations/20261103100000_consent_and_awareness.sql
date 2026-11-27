-- Consent is recorded before anything is sent to an AI provider, and each added adult's
-- awareness is recorded when it's confirmed. A "Not yet" is never stored.
alter table public.sessions
  add column consent_at timestamptz,
  add column consent_version text;

alter table public.people add column aware_confirmed_at timestamptz;

drop function public.save_chat_state(uuid, integer, jsonb, jsonb, jsonb, jsonb);

-- Also deletes messages that are no longer in the conversation, so a skipped person or
-- an under-18 age leaves nothing behind.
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

  insert into public.people
    (session_id, id, position, relationship, name, age_years, gender, aware_confirmed_at)
  select p_session_id, id, position, relationship, name, age_years, gender,
    case when aware_confirmed then now() end
  from jsonb_to_recordset(p_people) as t(
    id text, position integer, relationship text, name text,
    age_years integer, gender text, aware_confirmed boolean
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
