CREATE OR REPLACE FUNCTION private.bt_guard_wallet_progress()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $function$
DECLARE
  v_role text:=coalesce(current_setting('request.jwt.claim.role',true),'');
BEGIN
  IF v_role='service_role' THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS NULL AND current_user IN ('postgres','supabase_admin') THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS NULL OR NEW.user_id<>auth.uid() THEN
    RAISE EXCEPTION 'wallet_profile_owner_required' USING errcode='42501';
  END IF;
  IF TG_OP='INSERT' THEN
    NEW.progress:=jsonb_set(jsonb_set(coalesce(NEW.progress,'{}'::jsonb),'{credits}','0'::jsonb,true),'{gold}','0'::jsonb,true);
  ELSE
    NEW.progress:=jsonb_set(
      jsonb_set(coalesce(NEW.progress,'{}'::jsonb),'{credits}',coalesce(OLD.progress->'credits','0'::jsonb),true),
      '{gold}',coalesce(OLD.progress->'gold','0'::jsonb),true
    );
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.bt_guard_wallet_progress() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS bt_guard_wallet_progress_trigger ON public.black_tide_progress;
CREATE TRIGGER bt_guard_wallet_progress_trigger
BEFORE INSERT OR UPDATE OF progress ON public.black_tide_progress
FOR EACH ROW EXECUTE FUNCTION private.bt_guard_wallet_progress();
