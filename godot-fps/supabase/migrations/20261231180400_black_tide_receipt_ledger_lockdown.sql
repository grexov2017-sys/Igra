ALTER TABLE public.black_tide_store_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.black_tide_store_receipts FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public.black_tide_store_receipts TO service_role;
DROP POLICY IF EXISTS bt_store_receipts_service_role_only ON public.black_tide_store_receipts;
CREATE POLICY bt_store_receipts_service_role_only ON public.black_tide_store_receipts
  FOR ALL TO service_role USING (true) WITH CHECK (true);
