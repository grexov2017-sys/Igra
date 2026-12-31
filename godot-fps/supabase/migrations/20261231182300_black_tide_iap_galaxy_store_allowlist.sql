CREATE OR REPLACE FUNCTION private.bt_iap_apply_verified(p_user_id uuid,p_platform text,p_purchase_id text,p_product_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE
  v_gold integer;
  v_inserted integer;
  v_receipt_id uuid;
  v_existing public.black_tide_store_receipts%rowtype;
  v_wallet jsonb;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' THEN
    RAISE EXCEPTION 'server_role_required' USING errcode='42501';
  END IF;
  IF p_user_id IS NULL OR p_platform NOT IN ('RuStore','Google Play','AppGallery','Huawei AppGallery','Galaxy Store','Samsung Galaxy Store') OR length(coalesce(p_purchase_id,''))<8 OR p_product_id NOT IN ('gold_100','gold_550','gold_1200','gold_3000') THEN
    RAISE EXCEPTION 'invalid_verified_purchase';
  END IF;
  v_gold:=CASE p_product_id WHEN 'gold_100' THEN 100 WHEN 'gold_550' THEN 550 WHEN 'gold_1200' THEN 1200 WHEN 'gold_3000' THEN 3000 ELSE 0 END;
  INSERT INTO public.black_tide_store_receipts(user_id,platform,purchase_id,product_id,gold_amount)
  VALUES(p_user_id,p_platform,p_purchase_id,p_product_id,v_gold)
  ON CONFLICT(platform,purchase_id) DO NOTHING;
  GET DIAGNOSTICS v_inserted=ROW_COUNT;
  IF v_inserted=0 THEN
    SELECT * INTO v_existing FROM public.black_tide_store_receipts WHERE platform=p_platform AND purchase_id=p_purchase_id;
    IF v_existing.user_id<>p_user_id OR v_existing.product_id<>p_product_id OR v_existing.gold_amount<>v_gold THEN
      RAISE EXCEPTION 'purchase_receipt_already_claimed_or_mismatched';
    END IF;
    SELECT jsonb_build_object('ok',true,'duplicate',true,'credits',coalesce((progress->>'credits')::bigint,0),'gold',coalesce((progress->>'gold')::bigint,0))
      INTO v_wallet FROM public.black_tide_progress WHERE user_id=p_user_id;
    RETURN coalesce(v_wallet,'{}'::jsonb)||jsonb_build_object('receipt_id',v_existing.id);
  END IF;
  v_wallet:=private.bt_wallet_apply(gen_random_uuid(),p_user_id,'verified_iap',0,v_gold);
  UPDATE public.black_tide_store_receipts SET verified_at=clock_timestamp() WHERE platform=p_platform AND purchase_id=p_purchase_id RETURNING id INTO v_receipt_id;
  RETURN v_wallet||jsonb_build_object('receipt_id',v_receipt_id,'product_id',p_product_id,'gold_added',v_gold);
END;
$function$;
REVOKE ALL ON FUNCTION private.bt_iap_apply_verified(uuid,text,text,text) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.bt_iap_apply_verified(p_user_id uuid,p_platform text,p_purchase_id text,p_product_id text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $function$
  SELECT private.bt_iap_apply_verified(p_user_id,p_platform,p_purchase_id,p_product_id);
$function$;
REVOKE ALL ON FUNCTION public.bt_iap_apply_verified(uuid,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bt_iap_apply_verified(uuid,text,text,text) TO service_role;
