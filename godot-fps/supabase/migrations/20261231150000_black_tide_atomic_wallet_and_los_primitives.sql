-- BLACK TIDE atomic wallet ledger and server-only balance mutation.
create table if not exists public.black_tide_transactions (
  tx_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (char_length(kind) between 2 and 64),
  delta_credits integer not null default 0,
  delta_gold integer not null default 0,
  created_at timestamptz not null default now(),
  constraint black_tide_transactions_nonzero check (delta_credits <> 0 or delta_gold <> 0)
);
create index if not exists black_tide_transactions_user_created_idx on public.black_tide_transactions(user_id,created_at desc);
alter table public.black_tide_transactions enable row level security;
revoke all on public.black_tide_transactions from public, anon, authenticated;
grant select on public.black_tide_transactions to authenticated;
drop policy if exists black_tide_transactions_read_own on public.black_tide_transactions;
create policy black_tide_transactions_read_own on public.black_tide_transactions for select to authenticated using ((select auth.uid())=user_id);

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create or replace function private.bt_wallet_apply(p_tx_id uuid,p_user_id uuid,p_kind text,p_delta_credits integer,p_delta_gold integer)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_progress jsonb; v_credits bigint; v_gold bigint; v_inserted integer;
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'server_role_required' using errcode='42501'; end if;
 if p_tx_id is null or p_user_id is null or p_kind is null or (coalesce(p_delta_credits,0)=0 and coalesce(p_delta_gold,0)=0) then raise exception 'invalid_wallet_transaction'; end if;
 if abs(coalesce(p_delta_credits,0)::bigint)>1000000 or abs(coalesce(p_delta_gold,0)::bigint)>1000000 then raise exception 'wallet_delta_out_of_range'; end if;
 insert into public.black_tide_transactions(tx_id,user_id,kind,delta_credits,delta_gold) values(p_tx_id,p_user_id,p_kind,coalesce(p_delta_credits,0),coalesce(p_delta_gold,0)) on conflict(tx_id) do nothing;
 get diagnostics v_inserted=row_count;
 if v_inserted=0 then
  if not exists(select 1 from public.black_tide_transactions t where t.tx_id=p_tx_id and t.user_id=p_user_id and t.kind=p_kind and t.delta_credits=coalesce(p_delta_credits,0) and t.delta_gold=coalesce(p_delta_gold,0)) then raise exception 'transaction_id_reused_with_different_payload'; end if;
  select coalesce((progress->>'credits')::bigint,0),coalesce((progress->>'gold')::bigint,0) into v_credits,v_gold from public.black_tide_progress where user_id=p_user_id;
  return jsonb_build_object('ok',true,'duplicate',true,'credits',coalesce(v_credits,0),'gold',coalesce(v_gold,0));
 end if;
 select progress into v_progress from public.black_tide_progress where user_id=p_user_id for update;
 if not found then raise exception 'wallet_profile_not_found'; end if;
 v_credits:=coalesce((v_progress->>'credits')::bigint,0)+coalesce(p_delta_credits,0);
 v_gold:=coalesce((v_progress->>'gold')::bigint,0)+coalesce(p_delta_gold,0);
 if v_credits<0 or v_gold<0 then raise exception 'insufficient_funds'; end if;
 if v_credits>2147483647 or v_gold>2147483647 then raise exception 'wallet_balance_overflow'; end if;
 update public.black_tide_progress set progress=jsonb_set(jsonb_set(coalesce(progress,'{}'::jsonb),'{credits}',to_jsonb(v_credits),true),'{gold}',to_jsonb(v_gold),true),updated_at=now() where user_id=p_user_id;
 return jsonb_build_object('ok',true,'duplicate',false,'credits',v_credits,'gold',v_gold);
end; $$;
revoke all on function private.bt_wallet_apply(uuid,uuid,text,integer,integer) from public,anon,authenticated;
grant usage on schema private to service_role;
grant execute on function private.bt_wallet_apply(uuid,uuid,text,integer,integer) to service_role;
create or replace function public.bt_wallet_apply(p_tx_id uuid,p_user_id uuid,p_kind text,p_delta_credits integer,p_delta_gold integer)
returns jsonb language sql security invoker set search_path='' as $$ select private.bt_wallet_apply(p_tx_id,p_user_id,p_kind,p_delta_credits,p_delta_gold); $$;
revoke all on function public.bt_wallet_apply(uuid,uuid,text,integer,integer) from public,anon,authenticated;
grant execute on function public.bt_wallet_apply(uuid,uuid,text,integer,integer) to service_role;

-- Segment/AABB slab test for trusted server-supplied map geometry.
create or replace function private.bt_segment_intersects_aabb(p_origin jsonb,p_target jsonb,p_min jsonb,p_max jsonb)
returns boolean language plpgsql immutable set search_path=''
as $$
declare o double precision[]; d double precision[]; mn double precision[]; mx double precision[]; t0 double precision:=0; t1 double precision:=1; a double precision; b double precision; lo double precision; hi double precision; i integer;
begin
 if jsonb_typeof(p_origin)<>'array' or jsonb_array_length(p_origin)<>3 or jsonb_typeof(p_target)<>'array' or jsonb_array_length(p_target)<>3 or jsonb_typeof(p_min)<>'array' or jsonb_array_length(p_min)<>3 or jsonb_typeof(p_max)<>'array' or jsonb_array_length(p_max)<>3 then raise exception 'invalid_los_vector'; end if;
 for i in 0..2 loop
  o[i+1]:=(p_origin->>i)::double precision; d[i+1]:=(p_target->>i)::double precision-o[i+1]; mn[i+1]:=(p_min->>i)::double precision; mx[i+1]:=(p_max->>i)::double precision;
  if mn[i+1]>mx[i+1] then raise exception 'invalid_aabb'; end if;
  if abs(d[i+1])<0.000001 then if o[i+1]<mn[i+1] or o[i+1]>mx[i+1] then return false; end if;
  else a:=(mn[i+1]-o[i+1])/d[i+1]; b:=(mx[i+1]-o[i+1])/d[i+1]; lo:=least(a,b); hi:=greatest(a,b); t0:=greatest(t0,lo); t1:=least(t1,hi); if t0>t1 then return false; end if; end if;
 end loop;
 return t1>=0 and t0<=1 and t1>0.0001 and t0<0.9999;
end; $$;
revoke all on function private.bt_segment_intersects_aabb(jsonb,jsonb,jsonb,jsonb) from public,anon,authenticated;
