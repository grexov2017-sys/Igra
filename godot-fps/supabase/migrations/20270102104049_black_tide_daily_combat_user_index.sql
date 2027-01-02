-- Cover the auth.users foreign key independently of the day-leading primary key.
CREATE INDEX IF NOT EXISTS bt_daily_combat_user_idx
    ON public.black_tide_daily_combat_leaderboard (user_id);
