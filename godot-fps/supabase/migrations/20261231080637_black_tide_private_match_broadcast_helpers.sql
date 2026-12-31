-- Keep SECURITY DEFINER relay helpers outside the exposed Data API schema.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.bt_player_event_relay(p_match_id uuid, p_event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'authentication_required';
  end if;
  v_result := public.bt_host_event(p_match_id, p_event);
  perform realtime.send(
    jsonb_build_object(
      'kind', 'server_result',
      'data', jsonb_build_object('event', p_event, 'result', v_result)
    ),
    'server_result',
    'bt_room_' || p_match_id::text,
    true
  );
  return v_result;
end;
$$;
revoke all on function private.bt_player_event_relay(uuid, jsonb) from public, anon;
grant execute on function private.bt_player_event_relay(uuid, jsonb) to authenticated;

create or replace function public.bt_player_event(p_match_id uuid, p_event jsonb)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.bt_player_event_relay(p_match_id, p_event);
$$;
revoke all on function public.bt_player_event(uuid, jsonb) from public, anon;
grant execute on function public.bt_player_event(uuid, jsonb) to authenticated;
revoke all on function public.bt_host_event(uuid, jsonb) from public, anon, authenticated;

create or replace function private.bt_damage_destructible_relay(
  p_match_id uuid,
  p_object_id text,
  p_object_kind text,
  p_position jsonb,
  p_damage numeric,
  p_source text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'authentication_required';
  end if;
  v_result := public.bt_damage_destructible_internal(
    p_match_id, p_object_id, p_object_kind, p_position, p_damage, p_source
  );
  perform realtime.send(
    jsonb_build_object(
      'kind', 'server_result',
      'data', jsonb_build_object(
        'event', jsonb_build_object(
          'kind', 'destructible',
          'player_id', auth.uid()::text,
          'object_id', p_object_id,
          'source', p_source
        ),
        'result', v_result
      )
    ),
    'server_result',
    'bt_room_' || p_match_id::text,
    true
  );
  return v_result;
end;
$$;
revoke all on function private.bt_damage_destructible_relay(uuid, text, text, jsonb, numeric, text) from public, anon;
grant execute on function private.bt_damage_destructible_relay(uuid, text, text, jsonb, numeric, text) to authenticated;

create or replace function public.bt_damage_destructible(
  p_match_id uuid,
  p_object_id text,
  p_object_kind text,
  p_position jsonb,
  p_damage numeric,
  p_source text
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.bt_damage_destructible_relay(
    p_match_id, p_object_id, p_object_kind, p_position, p_damage, p_source
  );
$$;
revoke all on function public.bt_damage_destructible(uuid, text, text, jsonb, numeric, text) from public, anon;
grant execute on function public.bt_damage_destructible(uuid, text, text, jsonb, numeric, text) to authenticated;
