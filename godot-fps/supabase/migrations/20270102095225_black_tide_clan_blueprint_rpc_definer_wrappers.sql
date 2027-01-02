CREATE OR REPLACE FUNCTION public.bt_clan_blueprint_snapshot()
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$ SELECT private.bt_clan_blueprint_snapshot(); $function$;

CREATE OR REPLACE FUNCTION public.bt_clan_request_blueprint(p_blueprint_id text, p_quantity integer)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$ SELECT private.bt_clan_request_blueprint($1, $2); $function$;

CREATE OR REPLACE FUNCTION public.bt_clan_donate_blueprint(p_request_id uuid, p_quantity integer)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$ SELECT private.bt_clan_donate_blueprint($1, $2); $function$;

REVOKE ALL ON FUNCTION public.bt_clan_blueprint_snapshot() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bt_clan_request_blueprint(text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bt_clan_donate_blueprint(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bt_clan_blueprint_snapshot() TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_clan_request_blueprint(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_clan_donate_blueprint(uuid, integer) TO authenticated;
