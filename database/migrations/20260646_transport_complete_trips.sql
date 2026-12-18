-- =====================================================
-- Transport: what a "complete trip" is
-- =====================================================
-- Run once in the Supabase SQL editor (after 20260645_transport_seed_is_cost.sql).
--
-- A complete trip runs airport to airport through both cities' hotels, at one
-- price per vehicle:
--   Jeddah Airport → Makkah Hotel → Madinah Hotel → Madinah Airport
--   Madinah Airport → Madinah Hotel → Makkah Hotel → Jeddah Airport
--   Jeddah Airport → Makkah Hotel → Madinah Hotel → Jeddah Airport
-- Other routes with several stops (Makkah → Madinah → Makkah …) move to a new
-- "Multi-stop" category; their rates are kept. Safe to run more than once.
-- =====================================================

ALTER TABLE public.transport_routes DROP CONSTRAINT IF EXISTS transport_routes_category_check;
ALTER TABLE public.transport_routes ADD CONSTRAINT transport_routes_category_check
	CHECK (category IN ('Airport', 'City to city', 'Complete trip', 'Multi-stop', 'Ziyarat', 'Other'));

UPDATE public.transport_routes
SET category = 'Multi-stop', sort_order = sort_order + 20
WHERE category = 'Complete trip'
	AND lower(name) IN (
		'makkah → madinah → makkah',
		'makkah → madinah → jeddah',
		'madinah → makkah → jeddah',
		'makkah → jeddah → makkah'
	);

INSERT INTO public.transport_routes (name, category, sort_order) VALUES
	('Jeddah Airport → Makkah Hotel → Madinah Hotel → Madinah Airport', 'Complete trip', 20),
	('Madinah Airport → Madinah Hotel → Makkah Hotel → Jeddah Airport', 'Complete trip', 21),
	('Jeddah Airport → Makkah Hotel → Madinah Hotel → Jeddah Airport', 'Complete trip', 22)
ON CONFLICT DO NOTHING;

NOTIFY pgrst, 'reload schema';
