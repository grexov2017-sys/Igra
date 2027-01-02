-- Server-authoritative clan blueprint requests, donations and battle-pass inventory grants.
CREATE TABLE IF NOT EXISTS private.black_tide_blueprint_inventory (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    blueprint_id text NOT NULL,
    quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (user_id, blueprint_id)
);
ALTER TABLE private.black_tide_blueprint_inventory ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.black_tide_blueprint_inventory FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.black_tide_clan_blueprint_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    clan_id uuid NOT NULL REFERENCES public.black_tide_clans(id) ON DELETE CASCADE,
    requester_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    blueprint_id text NOT NULL,
    quantity_requested integer NOT NULL CHECK (quantity_requested BETWEEN 1 AND 10),
    quantity_fulfilled integer NOT NULL DEFAULT 0 CHECK (quantity_fulfilled >= 0),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','fulfilled','cancelled')),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS black_tide_clan_blueprint_requests_open
    ON public.black_tide_clan_blueprint_requests (clan_id, created_at DESC)
    WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS public.black_tide_clan_blueprint_donations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id uuid NOT NULL REFERENCES public.black_tide_clan_blueprint_requests(id) ON DELETE CASCADE,
    clan_id uuid NOT NULL REFERENCES public.black_tide_clans(id) ON DELETE CASCADE,
    donor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    blueprint_id text NOT NULL,
    quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 10),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS black_tide_clan_blueprint_donations_clan
    ON public.black_tide_clan_blueprint_donations (clan_id, created_at DESC);

ALTER TABLE public.black_tide_clan_blueprint_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.black_tide_clan_blueprint_donations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS black_tide_clan_blueprint_requests_member_read ON public.black_tide_clan_blueprint_requests;
CREATE POLICY black_tide_clan_blueprint_requests_member_read
    ON public.black_tide_clan_blueprint_requests FOR SELECT TO authenticated
    USING (EXISTS (
        SELECT 1 FROM public.black_tide_clan_members m
         WHERE m.clan_id = black_tide_clan_blueprint_requests.clan_id
           AND m.user_id = auth.uid()
    ));
DROP POLICY IF EXISTS black_tide_clan_blueprint_donations_member_read ON public.black_tide_clan_blueprint_donations;
CREATE POLICY black_tide_clan_blueprint_donations_member_read
    ON public.black_tide_clan_blueprint_donations FOR SELECT TO authenticated
    USING (EXISTS (
        SELECT 1 FROM public.black_tide_clan_members m
         WHERE m.clan_id = black_tide_clan_blueprint_donations.clan_id
           AND m.user_id = auth.uid()
    ));
REVOKE ALL ON TABLE public.black_tide_clan_blueprint_requests,
    public.black_tide_clan_blueprint_donations FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.black_tide_clan_blueprint_requests,
    public.black_tide_clan_blueprint_donations TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.black_tide_clan_blueprint_requests,
    public.black_tide_clan_blueprint_donations FROM authenticated;

CREATE OR REPLACE FUNCTION private.bt_grant_season_blueprint_on_claim()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
    IF 35 = ANY(NEW.claimed_free)
       AND NOT (35 = ANY(OLD.claimed_free)) THEN
        INSERT INTO private.black_tide_blueprint_inventory(user_id, blueprint_id, quantity, updated_at)
        VALUES (NEW.user_id, 'bt_blueprint_season01', 1, clock_timestamp())
        ON CONFLICT (user_id, blueprint_id)
        DO UPDATE SET quantity = private.black_tide_blueprint_inventory.quantity + 1,
                      updated_at = EXCLUDED.updated_at;
    END IF;
    RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.bt_grant_season_blueprint_on_claim() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS bt_grant_season_blueprint_on_claim ON public.black_tide_battle_pass_progress;
CREATE TRIGGER bt_grant_season_blueprint_on_claim
AFTER UPDATE OF claimed_free ON public.black_tide_battle_pass_progress
FOR EACH ROW
WHEN (OLD.claimed_free IS DISTINCT FROM NEW.claimed_free)
EXECUTE FUNCTION private.bt_grant_season_blueprint_on_claim();

INSERT INTO private.black_tide_blueprint_inventory(user_id, blueprint_id, quantity)
SELECT user_id, 'bt_blueprint_season01', 1
  FROM public.black_tide_battle_pass_progress
 WHERE 35 = ANY(claimed_free)
ON CONFLICT (user_id, blueprint_id) DO NOTHING;

CREATE OR REPLACE FUNCTION private.bt_clan_blueprint_snapshot()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
    v_uid uuid := auth.uid();
    v_clan_id uuid;
    v_inventory jsonb := '[]'::jsonb;
    v_requests jsonb := '[]'::jsonb;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'authentication_required' USING errcode = '42501'; END IF;
    SELECT m.clan_id INTO v_clan_id FROM public.black_tide_clan_members m
     WHERE m.user_id = v_uid ORDER BY m.joined_at LIMIT 1;
    SELECT coalesce(jsonb_agg(jsonb_build_object('blueprint_id', i.blueprint_id, 'quantity', i.quantity)
        ORDER BY i.blueprint_id), '[]'::jsonb) INTO v_inventory
      FROM private.black_tide_blueprint_inventory i
     WHERE i.user_id = v_uid AND i.quantity > 0;
    IF v_clan_id IS NOT NULL THEN
        SELECT coalesce(jsonb_agg(jsonb_build_object(
            'id', r.id, 'requester_id', r.requester_id, 'blueprint_id', r.blueprint_id,
            'quantity_requested', r.quantity_requested, 'quantity_fulfilled', r.quantity_fulfilled,
            'status', r.status, 'created_at', r.created_at
        ) ORDER BY r.created_at DESC), '[]'::jsonb) INTO v_requests
          FROM public.black_tide_clan_blueprint_requests r
         WHERE r.clan_id = v_clan_id AND r.status = 'pending';
    END IF;
    RETURN jsonb_build_object('ok', true, 'clan_id', v_clan_id, 'inventory', v_inventory, 'requests', v_requests);
END;
$function$;

CREATE OR REPLACE FUNCTION private.bt_clan_request_blueprint(p_blueprint_id text, p_quantity integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
    v_uid uuid := auth.uid();
    v_clan_id uuid;
    v_request public.black_tide_clan_blueprint_requests%ROWTYPE;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'authentication_required' USING errcode = '42501'; END IF;
    IF p_blueprint_id IS DISTINCT FROM 'bt_blueprint_season01' OR p_quantity IS NULL OR p_quantity < 1 OR p_quantity > 10 THEN
        RAISE EXCEPTION 'invalid_blueprint_request';
    END IF;
    SELECT m.clan_id INTO v_clan_id FROM public.black_tide_clan_members m
     WHERE m.user_id = v_uid ORDER BY m.joined_at LIMIT 1;
    IF v_clan_id IS NULL THEN RAISE EXCEPTION 'clan_membership_required'; END IF;
    SELECT * INTO v_request FROM public.black_tide_clan_blueprint_requests r
     WHERE r.clan_id = v_clan_id AND r.blueprint_id = p_blueprint_id AND r.status = 'pending'
     ORDER BY r.created_at DESC LIMIT 1 FOR UPDATE;
    IF FOUND THEN
        UPDATE public.black_tide_clan_blueprint_requests
           SET quantity_requested = greatest(quantity_fulfilled + 1, p_quantity), updated_at = clock_timestamp()
         WHERE id = v_request.id RETURNING * INTO v_request;
    ELSE
        INSERT INTO public.black_tide_clan_blueprint_requests(clan_id, requester_id, blueprint_id, quantity_requested)
        VALUES (v_clan_id, v_uid, p_blueprint_id, p_quantity) RETURNING * INTO v_request;
    END IF;
    RETURN jsonb_build_object('ok', true, 'request_id', v_request.id,
        'quantity_requested', v_request.quantity_requested, 'quantity_fulfilled', v_request.quantity_fulfilled);
END;
$function$;

CREATE OR REPLACE FUNCTION private.bt_clan_donate_blueprint(p_request_id uuid, p_quantity integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
    v_uid uuid := auth.uid();
    v_clan_id uuid;
    v_request public.black_tide_clan_blueprint_requests%ROWTYPE;
    v_owned integer := 0;
    v_remaining integer := 0;
    v_fulfilled integer := 0;
    v_status text;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'authentication_required' USING errcode = '42501'; END IF;
    IF p_quantity IS NULL OR p_quantity < 1 OR p_quantity > 10 THEN RAISE EXCEPTION 'invalid_blueprint_quantity'; END IF;
    SELECT m.clan_id INTO v_clan_id FROM public.black_tide_clan_members m
     WHERE m.user_id = v_uid ORDER BY m.joined_at LIMIT 1;
    IF v_clan_id IS NULL THEN RAISE EXCEPTION 'clan_membership_required'; END IF;
    SELECT * INTO v_request FROM public.black_tide_clan_blueprint_requests r
     WHERE r.id = p_request_id AND r.clan_id = v_clan_id AND r.status = 'pending' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'blueprint_request_not_available'; END IF;
    IF v_request.requester_id = v_uid THEN RAISE EXCEPTION 'cannot_donate_to_own_blueprint_request'; END IF;
    v_remaining := v_request.quantity_requested - v_request.quantity_fulfilled;
    IF p_quantity > v_remaining THEN RAISE EXCEPTION 'blueprint_request_quantity_exceeded'; END IF;
    SELECT i.quantity INTO v_owned FROM private.black_tide_blueprint_inventory i
     WHERE i.user_id = v_uid AND i.blueprint_id = v_request.blueprint_id FOR UPDATE;
    IF coalesce(v_owned, 0) < p_quantity THEN RAISE EXCEPTION 'insufficient_blueprint_inventory'; END IF;
    UPDATE private.black_tide_blueprint_inventory SET quantity = quantity - p_quantity, updated_at = clock_timestamp()
     WHERE user_id = v_uid AND blueprint_id = v_request.blueprint_id;
    DELETE FROM private.black_tide_blueprint_inventory
     WHERE user_id = v_uid AND blueprint_id = v_request.blueprint_id AND quantity <= 0;
    v_fulfilled := v_request.quantity_fulfilled + p_quantity;
    v_status := CASE WHEN v_fulfilled >= v_request.quantity_requested THEN 'fulfilled' ELSE 'pending' END;
    UPDATE public.black_tide_clan_blueprint_requests SET quantity_fulfilled = v_fulfilled, status = v_status,
        updated_at = clock_timestamp() WHERE id = v_request.id;
    INSERT INTO public.black_tide_clan_blueprint_donations(request_id, clan_id, donor_id, blueprint_id, quantity)
    VALUES (v_request.id, v_clan_id, v_uid, v_request.blueprint_id, p_quantity);
    RETURN jsonb_build_object('ok', true, 'request_id', v_request.id, 'donated', p_quantity,
        'quantity_fulfilled', v_fulfilled, 'status', v_status);
END;
$function$;

REVOKE ALL ON FUNCTION private.bt_clan_blueprint_snapshot() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.bt_clan_request_blueprint(text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.bt_clan_donate_blueprint(uuid, integer) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.bt_clan_blueprint_snapshot()
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $function$ SELECT private.bt_clan_blueprint_snapshot(); $function$;
CREATE OR REPLACE FUNCTION public.bt_clan_request_blueprint(p_blueprint_id text, p_quantity integer)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $function$ SELECT private.bt_clan_request_blueprint($1, $2); $function$;
CREATE OR REPLACE FUNCTION public.bt_clan_donate_blueprint(p_request_id uuid, p_quantity integer)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $function$ SELECT private.bt_clan_donate_blueprint($1, $2); $function$;

REVOKE ALL ON FUNCTION public.bt_clan_blueprint_snapshot() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bt_clan_request_blueprint(text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bt_clan_donate_blueprint(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bt_clan_blueprint_snapshot() TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_clan_request_blueprint(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_clan_donate_blueprint(uuid, integer) TO authenticated;
