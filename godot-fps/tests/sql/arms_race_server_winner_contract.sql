do $$
declare
  v_source text;
  v_trigger_source text;
begin
  select p.prosrc into v_source
  from pg_proc p
  join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='private' and p.proname='bt_mode_winner';
  if v_source is null
     or position('arms_race_winner_user_id' in v_source)=0
     or position('arms_race_winning_stage' in v_source)=0
     or position('arms_race_player_stage_missing' in v_source)=0 then
    raise exception 'arms_race_winner_resolution_missing';
  end if;

  select p.prosrc into v_trigger_source
  from pg_proc p
  join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='private' and p.proname='bt_arms_race_kill_progression';
  if v_trigger_source is null
     or position('v_next_stage>=20' in v_trigger_source)=0
     or position('server_finalized' in v_trigger_source)=0 then
    raise exception 'arms_race_final_kill_trigger_contract_missing';
  end if;
end $$;

select 'arms_race_server_winner_contract: ok' as result;
