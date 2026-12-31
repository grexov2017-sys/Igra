-- Server-owned Realtime relay: clients cannot forge committed match state.
-- The public RPC wrappers keep auth.uid() checks in the existing authoritative routines,
-- then publish only their committed result from the database transaction.

create or replace function public.bt_player_event(p_match_id uuid, p_event jsonb)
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

revoke all on function public.bt_player_event(uuid, jsonb) from public, anon;
grant execute on function public.bt_player_event(uuid, jsonb) to authenticated;

alter function public.bt_damage_destructible(uuid, text, text, jsonb, numeric, text)
  rename to bt_damage_destructible_internal;

revoke all on function public.bt_damage_destructible_internal(uuid, text, text, jsonb, numeric, text)
  from public, anon, authenticated;

create or replace function public.bt_damage_destructible(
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

revoke all on function public.bt_damage_destructible(uuid, text, text, jsonb, numeric, text)
  from public, anon;
grant execute on function public.bt_damage_destructible(uuid, text, text, jsonb, numeric, text)
  to authenticated;

drop policy if exists bt_realtime_room_write on realtime.messages;
create policy bt_realtime_room_write
on realtime.messages
for insert
to authenticated
with check (
  extension = 'broadcast'
  and coalesce(event, '') <> 'server_result'
  and (
    exists (
      select 1
      from public.black_tide_match_players p
      where position(('bt_room_' || p.match_id::text) in realtime.topic()) > 0
        and p.user_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.black_tide_clan_members c
      where position(('bt_clan_' || c.clan_id::text) in realtime.topic()) > 0
        and c.user_id = (select auth.uid())
    )
  )
);
