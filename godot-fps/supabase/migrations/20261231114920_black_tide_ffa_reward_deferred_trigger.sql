-- Defer the FFA winner reward until the finish transaction has inserted
-- the participant leaderboard rows. The match finalizer updates status first.
DROP TRIGGER IF EXISTS bt_award_ffa_winner_after_finish ON public.black_tide_matches;
CREATE CONSTRAINT TRIGGER bt_award_ffa_winner_after_finish
AFTER UPDATE OF status ON public.black_tide_matches
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status='finished')
EXECUTE FUNCTION private.bt_award_ffa_winner();
