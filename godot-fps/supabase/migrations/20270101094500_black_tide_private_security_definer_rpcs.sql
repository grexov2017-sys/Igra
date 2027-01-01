-- Keep authenticated RPC names stable while moving SECURITY DEFINER implementations
-- outside PostgREST's exposed public schema. Every implementation already validates auth.uid().
ALTER FUNCTION public.bt_battle_pass_claim_reward(integer,text) SET SCHEMA private;
ALTER FUNCTION public.bt_battle_pass_claim_task(text,text) SET SCHEMA private;
ALTER FUNCTION public.bt_battle_pass_snapshot() SET SCHEMA private;
ALTER FUNCTION public.bt_battle_pass_unlock_premium() SET SCHEMA private;
ALTER FUNCTION public.bt_create_clan(text,text,text) SET SCHEMA private;
ALTER FUNCTION public.bt_create_match(text,text,text) SET SCHEMA private;
ALTER FUNCTION public.bt_host_event(uuid,jsonb) SET SCHEMA private;
ALTER FUNCTION public.bt_join_clan(uuid) SET SCHEMA private;
ALTER FUNCTION public.bt_join_match(text) SET SCHEMA private;
ALTER FUNCTION public.bt_match_command(uuid,uuid,bigint,jsonb) SET SCHEMA private;
ALTER FUNCTION public.bt_match_reward_claim(uuid) SET SCHEMA private;
ALTER FUNCTION public.bt_match_snapshot(uuid) SET SCHEMA private;

GRANT USAGE ON SCHEMA private TO authenticated;
REVOKE ALL ON FUNCTION private.bt_battle_pass_claim_reward(integer,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.bt_battle_pass_claim_task(text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.bt_battle_pass_snapshot() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.bt_battle_pass_unlock_premium() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.bt_create_clan(text,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.bt_create_match(text,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.bt_host_event(uuid,jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.bt_join_clan(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.bt_join_match(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.bt_match_command(uuid,uuid,bigint,jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.bt_match_reward_claim(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.bt_match_snapshot(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.bt_battle_pass_claim_reward(integer,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.bt_battle_pass_claim_task(text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.bt_battle_pass_snapshot() TO authenticated;
GRANT EXECUTE ON FUNCTION private.bt_battle_pass_unlock_premium() TO authenticated;
GRANT EXECUTE ON FUNCTION private.bt_create_clan(text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.bt_create_match(text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.bt_host_event(uuid,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION private.bt_join_clan(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.bt_join_match(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.bt_match_command(uuid,uuid,bigint,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION private.bt_match_reward_claim(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.bt_match_snapshot(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.bt_battle_pass_claim_reward(p_level integer,p_track text)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $fn$ SELECT private.bt_battle_pass_claim_reward($1,$2); $fn$;
CREATE OR REPLACE FUNCTION public.bt_battle_pass_claim_task(p_challenge_id text,p_period_key text)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $fn$ SELECT private.bt_battle_pass_claim_task($1,$2); $fn$;
CREATE OR REPLACE FUNCTION public.bt_battle_pass_snapshot()
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $fn$ SELECT private.bt_battle_pass_snapshot(); $fn$;
CREATE OR REPLACE FUNCTION public.bt_battle_pass_unlock_premium()
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $fn$ SELECT private.bt_battle_pass_unlock_premium(); $fn$;
CREATE OR REPLACE FUNCTION public.bt_create_clan(p_name text,p_tag text,p_emblem text DEFAULT 'default')
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $fn$ SELECT private.bt_create_clan($1,$2,$3); $fn$;
CREATE OR REPLACE FUNCTION public.bt_create_match(p_room_code text,p_map_id text,p_mode text)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $fn$ SELECT private.bt_create_match($1,$2,$3); $fn$;
CREATE OR REPLACE FUNCTION public.bt_host_event(p_match_id uuid,p_event jsonb)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $fn$ SELECT private.bt_host_event($1,$2); $fn$;
CREATE OR REPLACE FUNCTION public.bt_join_clan(p_clan_id uuid)
RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $fn$ SELECT private.bt_join_clan($1); $fn$;
CREATE OR REPLACE FUNCTION public.bt_join_match(p_room_code text)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $fn$ SELECT private.bt_join_match($1); $fn$;
CREATE OR REPLACE FUNCTION public.bt_match_command(p_match_id uuid,p_event_id uuid,p_client_seq bigint,p_event jsonb)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $fn$ SELECT private.bt_match_command($1,$2,$3,$4); $fn$;
CREATE OR REPLACE FUNCTION public.bt_match_reward_claim(p_match_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $fn$ SELECT private.bt_match_reward_claim($1); $fn$;
CREATE OR REPLACE FUNCTION public.bt_match_snapshot(p_match_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $fn$ SELECT private.bt_match_snapshot($1); $fn$;

REVOKE ALL ON FUNCTION public.bt_battle_pass_claim_reward(integer,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bt_battle_pass_claim_task(text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bt_battle_pass_snapshot() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bt_battle_pass_unlock_premium() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bt_create_clan(text,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bt_create_match(text,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bt_host_event(uuid,jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bt_join_clan(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bt_join_match(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bt_match_command(uuid,uuid,bigint,jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bt_match_reward_claim(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bt_match_snapshot(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.bt_battle_pass_claim_reward(integer,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_battle_pass_claim_task(text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_battle_pass_snapshot() TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_battle_pass_unlock_premium() TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_create_clan(text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_create_match(text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_host_event(uuid,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_join_clan(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_join_match(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_match_command(uuid,uuid,bigint,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_match_reward_claim(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_match_snapshot(uuid) TO authenticated;