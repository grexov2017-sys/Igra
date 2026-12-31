do $test$
declare
  v_function regprocedure := 'public.bt_match_reward_claim(uuid)'::regprocedure;
  v_table_oid oid := 'public.black_tide_match_reward_claims'::regclass;
  v_definition text;
begin
  if not (select relrowsecurity from pg_class where oid=v_table_oid) then
    raise exception 'match reward claims table must have RLS enabled';
  end if;
  if has_table_privilege('authenticated',v_table_oid,'select,insert,update,delete') then
    raise exception 'authenticated clients must not access match reward claims directly';
  end if;
  if not has_function_privilege('authenticated',v_function,'execute') then
    raise exception 'authenticated players must be able to claim their own server reward';
  end if;
  if has_function_privilege('anon',v_function,'execute') or has_function_privilege('public',v_function,'execute') then
    raise exception 'anonymous/public execution must be revoked';
  end if;
  select pg_get_functiondef(v_function) into v_definition;
  if position('match_not_server_finalized' in v_definition)=0
     or position('match_membership_required' in v_definition)=0
     or position('private.bt_wallet_apply' in v_definition)=0 then
    raise exception 'match reward function is missing an authorization or wallet invariant';
  end if;
  if position('black_tide_match_reward_claims' in v_definition)=0 then
    raise exception 'match reward function is missing its idempotency ledger';
  end if;
end;
$test$;
select 'server_match_reward_contract: ok' as result;
