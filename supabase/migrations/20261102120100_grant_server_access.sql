-- Newer Supabase projects don't grant new tables to any role automatically, so the
-- server's secret key needs this explicitly. The public keys still get nothing.
grant select, insert, update, delete
  on public.sessions, public.people, public.findings, public.messages
  to service_role;
grant execute on function public.save_pending_answer(uuid, integer, jsonb)
  to service_role;
grant execute on function public.save_chat_state(uuid, integer, jsonb, jsonb, jsonb, jsonb)
  to service_role;
