ALTER TABLE public.black_tide_transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.black_tide_transactions FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public.black_tide_transactions TO service_role;
DROP POLICY IF EXISTS bt_transactions_service_role_only ON public.black_tide_transactions;
CREATE POLICY bt_transactions_service_role_only ON public.black_tide_transactions
  FOR ALL TO service_role USING (true) WITH CHECK (true);
