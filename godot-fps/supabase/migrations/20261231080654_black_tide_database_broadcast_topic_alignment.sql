create or replace function private.bt_player_event_relay(p_match_id uuid, p_event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_result jsonb;
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  v_result := public.bt_host_event(p_match_id, p_event);
  perform realtime.send(
    jsonb_build_object('kind','server_result','data',jsonb_build_object('event',p_event,'result',v_result)),
    'server_result',
    'realtime:public:bt_room_' || p_match_id::text,
    true
  );
  return v_result;
end;
$$;

create or replace function private.bt_damage_destructible_relay(
  p_match_id uuid, p_object_id text, p_object_kind text, p_position jsonb, p_damage numeric, p_source text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_result jsonb;
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  v_result := public.bt_damage_destructible_internal(
    p_match_id, p_object_id, p_object_kind, p_position, p_damage, p_source
  );
  perform realtime.send(
    jsonb_build_object(
      'kind','server_result',
      'data',jsonb_build_object(
        'event',jsonb_build_object('kind','destructible','player_id',auth.uid()::text,'object_id',p_object_id,'source',p_source),
        'result',v_result
      )
    ),
    'server_result',
    'realtime:public:bt_room_' || p_match_id::text,
    true
  );
  return v_result;
end;
$$;
