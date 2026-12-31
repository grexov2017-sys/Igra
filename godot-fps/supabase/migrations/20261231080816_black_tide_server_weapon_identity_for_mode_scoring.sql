create or replace function private.bt_player_event_relay(p_match_id uuid, p_event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
  v_weapon_id text;
begin
  if auth.uid() is null then
    raise exception 'authentication_required';
  end if;

  v_result := public.bt_host_event(p_match_id, p_event);

  if coalesce(p_event->>'kind', '') = 'hit' then
    select weapon_id into v_weapon_id
    from public.black_tide_match_players
    where match_id = p_match_id and user_id = auth.uid();
    v_result := v_result || jsonb_build_object('weapon_id', coalesce(v_weapon_id, ''));
  end if;

  perform realtime.send(
    jsonb_build_object(
      'kind', 'server_result',
      'data', jsonb_build_object('event', p_event, 'result', v_result)
    ),
    'server_result',
    'realtime:public:bt_room_' || p_match_id::text,
    true
  );

  return v_result;
end;
$$;
