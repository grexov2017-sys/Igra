create table if not exists public.black_tide_match_commands (
    match_id uuid not null,
    user_id uuid not null,
    event_id uuid not null,
    client_seq bigint not null check (client_seq > 0),
    payload jsonb not null,
    response jsonb,
    created_at timestamptz not null default now(),
    primary key (match_id, user_id, event_id),
    unique (match_id, user_id, client_seq),
    foreign key (match_id, user_id)
        references public.black_tide_match_players(match_id, user_id)
        on delete cascade
);

create index if not exists bt_match_commands_created_idx
    on public.black_tide_match_commands(match_id, created_at desc);

alter table public.black_tide_match_commands enable row level security;
revoke all on public.black_tide_match_commands from anon, authenticated;
grant select on public.black_tide_match_commands to service_role;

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

    perform 1
      from public.black_tide_match_players
     where match_id = p_match_id and user_id = v_user_id
     for update;
    if not found then
        raise exception 'match_membership_required' using errcode = '42501';
    end if;

    select * into v_existing
      from public.black_tide_match_commands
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
    insert into public.black_tide_match_commands(match_id, user_id, event_id, client_seq, payload)
    values (p_match_id, v_user_id, p_event_id, p_client_seq, p_event);

    v_response := public.bt_host_event(p_match_id, v_payload);
    v_response := coalesce(v_response, '{}'::jsonb) ||
        jsonb_build_object('event_id', p_event_id, 'client_seq', p_client_seq, 'duplicate', false);

    update public.black_tide_match_commands
       set response = v_response
     where match_id = p_match_id and user_id = v_user_id and event_id = p_event_id;

    return v_response;
end;
$function$;

revoke all on function public.bt_match_command(uuid, uuid, bigint, jsonb) from public, anon;
grant execute on function public.bt_match_command(uuid, uuid, bigint, jsonb) to authenticated;
