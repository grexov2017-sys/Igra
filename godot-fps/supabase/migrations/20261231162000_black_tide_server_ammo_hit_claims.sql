alter table public.black_tide_match_players
    add column if not exists ammo_in_mag integer not null default 30 check (ammo_in_mag >= 0),
    add column if not exists reserve_ammo integer not null default 90 check (reserve_ammo >= 0),
    add column if not exists reload_until timestamptz;

create or replace function public.bt_match_command(
    p_match_id uuid,
    p_event_id uuid,
    p_client_seq bigint,
    p_event jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
    v_user_id uuid := auth.uid();
    v_previous_seq bigint;
    v_existing public.black_tide_match_commands%rowtype;
    v_response jsonb;
    v_payload jsonb;
    v_kind text;
    v_magazine integer;
    v_ammo integer;
    v_reserve integer;
    v_reload_until timestamptz;
begin
    if v_user_id is null then
        raise exception 'authentication_required' using errcode = '42501';
    end if;
    if p_match_id is null or p_event_id is null or p_client_seq is null
       or p_client_seq < 1 or jsonb_typeof(p_event) <> 'object' then
        raise exception 'invalid_match_command';
    end if;
    if p_event->>'player_id' is distinct from v_user_id::text then
        raise exception 'player_identity_mismatch';
    end if;

    perform 1 from public.black_tide_match_players
     where match_id = p_match_id and user_id = v_user_id for update;
    if not found then
        raise exception 'match_membership_required' using errcode = '42501';
    end if;

    select * into v_existing from public.black_tide_match_commands
     where match_id = p_match_id and user_id = v_user_id and event_id = p_event_id;
    if found then
        if v_existing.client_seq <> p_client_seq or v_existing.payload <> p_event then
            raise exception 'event_id_reused_with_different_payload';
        end if;
        return coalesce(v_existing.response, jsonb_build_object('ok', true, 'duplicate', true));
    end if;

    select coalesce(max(client_seq), 0) into v_previous_seq
      from public.black_tide_match_commands
     where match_id = p_match_id and user_id = v_user_id;
    if p_client_seq <> v_previous_seq + 1 then
        raise exception 'client_sequence_gap' using
            detail = jsonb_build_object('expected', v_previous_seq + 1, 'received', p_client_seq)::text;
    end if;

    v_payload := p_event - 'event_id' - 'client_seq';
    v_kind := coalesce(v_payload->>'kind','');
    insert into public.black_tide_match_commands(match_id,user_id,event_id,client_seq,payload)
    values (p_match_id,v_user_id,p_event_id,p_client_seq,p_event);

    if v_kind = 'reload' then
        select b.magazine,p.ammo_in_mag,p.reserve_ammo,p.reload_until
          into v_magazine,v_ammo,v_reserve,v_reload_until
          from public.black_tide_match_players p
          join public.black_tide_weapon_balance b on b.weapon_id=p.weapon_id and b.enabled
         where p.match_id=p_match_id and p.user_id=v_user_id;
        if v_reload_until is not null and v_reload_until > clock_timestamp() then
            raise exception 'reload_already_in_progress';
        end if;
        if v_ammo >= v_magazine or v_reserve <= 0 then
            raise exception 'reload_not_needed_or_empty_reserve';
        end if;
        update public.black_tide_match_players
           set ammo_in_mag=least(v_magazine,ammo_in_mag+reserve_ammo),
               reserve_ammo=greatest(0,reserve_ammo-greatest(0,v_magazine-ammo_in_mag)),
               reload_until=clock_timestamp()+interval '2 seconds'
         where match_id=p_match_id and user_id=v_user_id;
        v_response := jsonb_build_object('ok',true,'kind','reload','reload_ms',2000);
    elsif v_kind = 'shot' then
        select b.magazine,p.ammo_in_mag,p.reload_until
          into v_magazine,v_ammo,v_reload_until
          from public.black_tide_match_players p
          join public.black_tide_weapon_balance b on b.weapon_id=p.weapon_id and b.enabled
         where p.match_id=p_match_id and p.user_id=v_user_id;
        if v_reload_until is not null and v_reload_until > clock_timestamp() then
            raise exception 'weapon_reloading';
        end if;
        if v_ammo <= 0 then
            raise exception 'magazine_empty';
        end if;
        update public.black_tide_match_players set ammo_in_mag=ammo_in_mag-1
         where match_id=p_match_id and user_id=v_user_id;
        v_response := public.bt_host_event(p_match_id,v_payload);
    elsif v_kind = 'hit' then
        v_payload := jsonb_set(v_payload,'{hitbox}','"chest"'::jsonb,true);
        v_payload := jsonb_set(v_payload,'{attachments}','[]'::jsonb,true);
        v_response := public.bt_host_event(p_match_id,v_payload);
    else
        v_response := public.bt_host_event(p_match_id,v_payload);
    end if;

    v_response := coalesce(v_response,'{}'::jsonb) ||
        jsonb_build_object('event_id',p_event_id,'client_seq',p_client_seq,'duplicate',false);
    update public.black_tide_match_commands set response=v_response
     where match_id=p_match_id and user_id=v_user_id and event_id=p_event_id;
    return v_response;
end;
$function$;
