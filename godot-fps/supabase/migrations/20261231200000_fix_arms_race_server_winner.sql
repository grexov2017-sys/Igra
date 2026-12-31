create or replace function private.bt_mode_winner(p_match_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  m public.black_tide_matches%rowtype;
  v_winner text;
  v_blue bigint;
  v_red bigint;
  v_top_kills integer;
begin
  select * into m from public.black_tide_matches where id=p_match_id;
  if not found then raise exception 'match_not_found'; end if;

  if m.mode in ('ffa','free_for_all') then
    select user_id::text,kills into v_winner,v_top_kills
    from public.black_tide_match_players
    where match_id=p_match_id
    order by kills desc,deaths asc,joined_at asc
    limit 1;
    if v_winner is null or coalesce(v_top_kills,0)<30 then
      raise exception 'match_not_complete:ffa_score_limit_not_reached';
    end if;
    return v_winner;
  elsif m.mode in ('domination','capture') then
    v_blue:=coalesce((m.state->>'blue_control_points')::bigint,m.blue_score);
    v_red:=coalesce((m.state->>'red_control_points')::bigint,m.red_score);
    if greatest(v_blue,v_red)<100 then
      raise exception 'match_not_complete:capture_score_limit_not_reached';
    end if;
  elsif m.mode='sniper_duel' then
    v_blue:=m.blue_score;
    v_red:=m.red_score;
    if greatest(v_blue,v_red)<25 then
      raise exception 'match_not_complete:sniper_score_limit_not_reached';
    end if;
  elsif m.mode in ('team_deathmatch','hardcore','tdm') then
    v_blue:=m.blue_score;
    v_red:=m.red_score;
    if greatest(v_blue,v_red)<50 then
      raise exception 'match_not_complete:team_score_limit_not_reached';
    end if;
  elsif m.mode in ('demolition','bomb','bomb_a','bomb_b','search_destroy') then
    v_blue:=coalesce((m.state->>'blue_rounds')::bigint,0);
    v_red:=coalesce((m.state->>'red_rounds')::bigint,0);
    if greatest(v_blue,v_red)<5 then
      raise exception 'match_not_complete:demolition_round_limit_not_reached';
    end if;
  elsif m.mode in ('arms_race','arms-race') then
    v_winner:=m.state->>'arms_race_winner_user_id';
    if v_winner is null or v_winner='' or coalesce((m.state->>'arms_race_winning_stage')::integer,0)<20
       or m.status<>'finished' or coalesce(m.state->>'server_finalized','false')<>'true' then
      raise exception 'match_not_complete:arms_race_final_kill_not_confirmed';
    end if;
    if not exists (
      select 1 from public.black_tide_match_players
      where match_id=p_match_id and user_id::text=v_winner
        and coalesce((status_effects->>'arms_race_stage')::integer,0)>=20
    ) then
      raise exception 'match_not_complete:arms_race_player_stage_missing';
    end if;
    return v_winner;
  else
    raise exception 'unsupported_match_mode_for_server_finalization';
  end if;

  if v_blue>v_red then return 'blue'; end if;
  if v_red>v_blue then return 'red'; end if;
  return 'draw';
end;
$function$;
