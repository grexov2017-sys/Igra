create table if not exists public.black_tide_match_reward_claims (
  match_id uuid not null references public.black_tide_matches(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  tx_id uuid not null unique,
  credits integer not null check (credits >= 0),
  claimed_at timestamptz not null default clock_timestamp(),
  primary key (match_id,user_id)
);
alter table public.black_tide_match_reward_claims enable row level security;
revoke all on public.black_tide_match_reward_claims from public, anon, authenticated;

create or replace function public.bt_match_reward_claim(p_match_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  v_uid uuid := auth.uid();
  v_match public.black_tide_matches%rowtype;
  v_player public.black_tide_match_players%rowtype;
  v_claim public.black_tide_match_reward_claims%rowtype;
  v_credits integer;
  v_balance_credits bigint;
  v_balance_gold bigint;
  v_tx_id uuid;
  v_wallet jsonb;
  v_won boolean;
begin
  if v_uid is null then raise exception 'authentication_required' using errcode = '42501'; end if;
  if p_match_id is null then raise exception 'invalid_match_id'; end if;
  select * into v_match from public.black_tide_matches where id = p_match_id for update;
  if not found or v_match.status <> 'finished'
     or coalesce(v_match.state->>'server_finalized','false') <> 'true' then
    raise exception 'match_not_server_finalized';
  end if;
  select * into v_player from public.black_tide_match_players
    where match_id = p_match_id and user_id = v_uid for update;
  if not found then raise exception 'match_membership_required' using errcode = '42501'; end if;
  select * into v_claim from public.black_tide_match_reward_claims
    where match_id = p_match_id and user_id = v_uid for update;
  if found then
    select coalesce((progress->>'credits')::bigint,0),coalesce((progress->>'gold')::bigint,0)
      into v_balance_credits,v_balance_gold from public.black_tide_progress where user_id = v_uid;
    return jsonb_build_object('ok',true,'duplicate',true,'match_id',p_match_id,
      'reward_credits',v_claim.credits,'credits',coalesce(v_balance_credits,0),'gold',coalesce(v_balance_gold,0));
  end if;
  v_won := case when v_match.mode in ('ffa','free_for_all','arms_race','arms-race') then v_match.winner = v_uid::text else v_match.winner = v_player.team end;
  v_credits := least(1500,150 + least(v_player.kills,30)*35 + case when v_won then 150 else 0 end);
  v_tx_id := md5('black-tide-match-reward:'||p_match_id::text||':'||v_uid::text)::uuid;
  insert into public.black_tide_progress(user_id) values (v_uid) on conflict (user_id) do nothing;
  insert into public.black_tide_match_reward_claims(match_id,user_id,tx_id,credits)
    values (p_match_id,v_uid,v_tx_id,v_credits);
  v_wallet := private.bt_wallet_apply(v_tx_id,v_uid,'match_reward',v_credits,0);
  return coalesce(v_wallet,'{}'::jsonb) || jsonb_build_object(
    'ok',true,'duplicate',false,'match_id',p_match_id,'reward_credits',v_credits,'won',v_won);
end;
$function$;
revoke all on function public.bt_match_reward_claim(uuid) from public, anon;
grant execute on function public.bt_match_reward_claim(uuid) to authenticated;
