DROP INDEX IF EXISTS public.bt_grenade_states_owner_idx;
CREATE INDEX IF NOT EXISTS bt_grenade_states_active_tick_idx
ON public.black_tide_grenade_states(thrown_at,match_id)
WHERE status='flying';
