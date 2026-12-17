-- =====================================================
-- Transport seed: the listed rates are COST prices
-- =====================================================
-- Run once in the Supabase SQL editor (after 20260644_transport_catalogue.sql).
-- Only matters if 20260644 was run in its first version, which entered each
-- listed rate as both cost AND selling price. The list is our cost, so the
-- selling price of every seeded rate nobody has edited since goes back to
-- 0 = "not set" (the Rates grid shows "set price"). Rows staff have edited
-- (updated_at moved) are left alone. Safe to run more than once.
-- =====================================================

UPDATE public.transport_rates t
SET selling_price = 0
FROM public.transport_vehicles v, public.transport_routes r
WHERE t.vehicle_id = v.id
	AND t.route_id = r.id
	AND t.updated_at = t.created_at
	AND t.selling_price = t.cost_price
	AND (lower(v.name), lower(r.name)) IN (
		('small car', 'makkah → madinah'), ('small car', 'makkah → madinah → makkah'),
		('small car', 'makkah → jeddah → makkah'), ('small car', 'makkah ziyarat'),
		('small car', 'madinah ziyarat'),
		('hiace', 'makkah → madinah → jeddah'), ('hiace', 'makkah ziyarat'),
		('hiace', 'madinah airport → hotel'), ('hiace', 'madinah hotel → airport'),
		('staria', 'jeddah → makkah'), ('staria', 'makkah → madinah → makkah'),
		('staria', 'makkah ziyarat'), ('staria', 'madinah ziyarat'), ('staria', 'madinah airport → hotel'),
		('coaster', 'makkah → madinah'), ('coaster', 'madinah → makkah'), ('coaster', 'makkah → jeddah'),
		('coaster', 'makkah ziyarat'), ('coaster', 'madinah ziyarat'),
		('gmc', 'makkah → madinah'), ('gmc', 'madinah → makkah → jeddah'),
		('gmc', 'madinah airport → hotel'), ('gmc', 'madinah hotel → airport'),
		('gmc', 'makkah ziyarat'), ('gmc', 'madinah ziyarat')
	);

-- HiAce Makkah → Jeddah was listed as "250 / 300": take the higher figure as
-- cost (never under-quote) until it's confirmed.
UPDATE public.transport_rates t
SET cost_price = 300, selling_price = 0, note = 'Check cost (listed as 250 / 300)'
FROM public.transport_vehicles v, public.transport_routes r
WHERE t.vehicle_id = v.id
	AND t.route_id = r.id
	AND t.updated_at = t.created_at
	AND lower(v.name) = 'hiace'
	AND lower(r.name) = 'makkah → jeddah'
	AND t.cost_price = 250
	AND t.selling_price = 300;
