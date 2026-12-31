-- FFA winners are individual user UUIDs; team modes retain blue/red/draw.
ALTER TABLE public.black_tide_matches
  DROP CONSTRAINT IF EXISTS black_tide_matches_winner_check;
ALTER TABLE public.black_tide_matches
  ADD CONSTRAINT black_tide_matches_winner_check
  CHECK (
    winner IS NULL
    OR winner IN ('blue','red','draw')
    OR winner ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
  );
