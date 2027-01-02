CREATE OR REPLACE FUNCTION private.bt_clan_donate_blueprint(
    p_request_id uuid,
    p_quantity integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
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
REVOKE ALL ON FUNCTION private.bt_clan_donate_blueprint(uuid, integer) FROM PUBLIC, anon, authenticated;
