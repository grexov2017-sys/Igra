-- Receipt verification is performed by verify-store-purchase using the
-- service-role client. Never allow a game client to choose another user_id
-- and invoke the SECURITY DEFINER wallet grant directly.
REVOKE ALL ON FUNCTION public.bt_iap_apply_verified(uuid,text,text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bt_iap_apply_verified(uuid,text,text,text)
  TO service_role;
