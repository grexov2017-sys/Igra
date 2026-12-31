CREATE INDEX IF NOT EXISTS bt_grenade_states_owner_idx ON public.black_tide_grenade_states(owner_user_id);
DROP POLICY IF EXISTS bt_grenade_states_service_role_only ON public.black_tide_grenade_states;
CREATE POLICY bt_grenade_states_service_role_only ON public.black_tide_grenade_states
  FOR ALL TO service_role USING (true) WITH CHECK (true);
