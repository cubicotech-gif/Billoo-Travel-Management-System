-- =====================================================
-- Quotations: how the price is shown to the client
-- =====================================================
-- Run once in the Supabase SQL editor (after 20260642_hajj_extra_services.sql).
--
-- Staff tick any combination of:
--   total    — one figure for the whole package
--   per_head — whole package ÷ heads (the previous, only behaviour)
--   by_type  — separate adult / child / infant prices
-- pp_split holds the by-type prices and which shared costs (hotels, transfers,
-- other) children / infants pay a share of:
--   { "child_shares": [...], "infant_shares": [...],
--     "adult": n|null, "child": n|null, "infant": n|null }
-- Existing quotations default to per_head, so nothing they show changes.
-- =====================================================

ALTER TABLE public.quotations
	ADD COLUMN IF NOT EXISTS price_modes TEXT[] NOT NULL DEFAULT '{per_head}',
	ADD COLUMN IF NOT EXISTS pp_split JSONB;

ALTER TABLE public.quotations DROP CONSTRAINT IF EXISTS quotations_price_modes_check;
ALTER TABLE public.quotations ADD CONSTRAINT quotations_price_modes_check
	CHECK (
		cardinality(price_modes) > 0
		AND price_modes <@ ARRAY['total', 'per_head', 'by_type']::TEXT[]
	);

NOTIFY pgrst, 'reload schema';
