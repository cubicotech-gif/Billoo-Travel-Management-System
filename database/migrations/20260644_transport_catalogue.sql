-- =====================================================
-- Transport catalogue: vehicles × routes rate grid
-- =====================================================
-- Run once in the Supabase SQL editor (after 20260643_quote_price_display.sql),
-- THEN re-run dev-open-access.sql (covers the new tables).
--
-- Replaces the flat "transfer" rate cards (vehicle stored in name, route in
-- city) with an organised catalogue:
--   transport_vehicles — Small Car, HiAce, Staria, Coaster, GMC …
--   transport_routes   — a single leg OR a complete trip (one price for the
--                        whole trip), grouped by category
--   transport_rates    — one current rate per vehicle × route cell
--                        (cost / sell / vendor, 3-day validity via rate_date)
-- The old transfer rate_cards are left untouched (no longer used by the app).
-- =====================================================

CREATE TABLE IF NOT EXISTS public.transport_vehicles (
	id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
	name TEXT NOT NULL CHECK (length(btrim(name)) > 0),
	seats INTEGER CHECK (seats IS NULL OR seats > 0),
	sort_order INTEGER NOT NULL DEFAULT 0,
	active BOOLEAN NOT NULL DEFAULT TRUE,
	created_at TIMESTAMPTZ DEFAULT NOW(),
	updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_transport_vehicles_name
	ON public.transport_vehicles (lower(btrim(name)));

CREATE TABLE IF NOT EXISTS public.transport_routes (
	id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
	name TEXT NOT NULL CHECK (length(btrim(name)) > 0),
	category TEXT NOT NULL DEFAULT 'Other'
		CHECK (category IN ('Airport', 'City to city', 'Complete trip', 'Ziyarat', 'Other')),
	sort_order INTEGER NOT NULL DEFAULT 0,
	active BOOLEAN NOT NULL DEFAULT TRUE,
	created_at TIMESTAMPTZ DEFAULT NOW(),
	updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_transport_routes_name
	ON public.transport_routes (lower(btrim(name)));

CREATE TABLE IF NOT EXISTS public.transport_rates (
	id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
	vehicle_id UUID NOT NULL REFERENCES public.transport_vehicles(id) ON DELETE CASCADE,
	route_id UUID NOT NULL REFERENCES public.transport_routes(id) ON DELETE CASCADE,
	vendor_id UUID REFERENCES public.vendors(id) ON DELETE SET NULL,
	currency TEXT NOT NULL DEFAULT 'SAR' CHECK (currency IN ('SAR', 'USD', 'PKR')),
	cost_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
	selling_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
	rate_date DATE NOT NULL DEFAULT CURRENT_DATE,
	note TEXT,
	created_at TIMESTAMPTZ DEFAULT NOW(),
	updated_at TIMESTAMPTZ DEFAULT NOW(),
	UNIQUE (vehicle_id, route_id)
);

DROP TRIGGER IF EXISTS update_transport_vehicles_updated_at ON public.transport_vehicles;
CREATE TRIGGER update_transport_vehicles_updated_at BEFORE UPDATE ON public.transport_vehicles
	FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
DROP TRIGGER IF EXISTS update_transport_routes_updated_at ON public.transport_routes;
CREATE TRIGGER update_transport_routes_updated_at BEFORE UPDATE ON public.transport_routes
	FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
DROP TRIGGER IF EXISTS update_transport_rates_updated_at ON public.transport_rates;
CREATE TRIGGER update_transport_rates_updated_at BEFORE UPDATE ON public.transport_rates
	FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ---------------------------------------------------------------------------
-- Seed: the agency's current rate list (SAR, per vehicle) — these are our COST
-- prices. Selling price starts at 0 = "not set": set it on the Rates page
-- (cell by cell, or "Fill missing prices" with a markup). Rates marked
-- "Check rate" were flagged as uncertain.
-- ---------------------------------------------------------------------------
INSERT INTO public.transport_vehicles (name, seats, sort_order) VALUES
	('Small Car', 4, 1),
	('Staria', NULL, 2),
	('GMC', NULL, 3),
	('HiAce', NULL, 4),
	('Coaster', NULL, 5)
ON CONFLICT DO NOTHING;

INSERT INTO public.transport_routes (name, category, sort_order) VALUES
	('Jeddah → Makkah', 'Airport', 1),
	('Makkah → Jeddah', 'Airport', 2),
	('Madinah Airport → Hotel', 'Airport', 3),
	('Madinah Hotel → Airport', 'Airport', 4),
	('Makkah → Madinah', 'City to city', 10),
	('Madinah → Makkah', 'City to city', 11),
	('Makkah → Madinah → Makkah', 'Complete trip', 20),
	('Makkah → Madinah → Jeddah', 'Complete trip', 21),
	('Madinah → Makkah → Jeddah', 'Complete trip', 22),
	('Makkah → Jeddah → Makkah', 'Complete trip', 23),
	('Makkah Ziyarat', 'Ziyarat', 30),
	('Madinah Ziyarat', 'Ziyarat', 31)
ON CONFLICT DO NOTHING;

INSERT INTO public.transport_rates (vehicle_id, route_id, cost_price, selling_price, note)
SELECT v.id, r.id, s.cost, s.sell, s.note
FROM (VALUES
	('Small Car', 'Makkah → Madinah', 300, 0, NULL),
	('Small Car', 'Makkah → Madinah → Makkah', 300, 0, NULL),
	('Small Car', 'Makkah → Jeddah → Makkah', 150, 0, NULL),
	('Small Car', 'Makkah Ziyarat', 150, 0, NULL),
	('Small Car', 'Madinah Ziyarat', 150, 0, NULL),
	('HiAce', 'Makkah → Jeddah', 300, 0, 'Check cost (listed as 250 / 300)'),
	('HiAce', 'Makkah → Madinah → Jeddah', 500, 0, NULL),
	('HiAce', 'Makkah Ziyarat', 250, 0, NULL),
	('HiAce', 'Madinah Airport → Hotel', 200, 0, NULL),
	('HiAce', 'Madinah Hotel → Airport', 250, 0, NULL),
	('Staria', 'Jeddah → Makkah', 250, 0, NULL),
	('Staria', 'Makkah → Madinah → Makkah', 400, 0, NULL),
	('Staria', 'Makkah Ziyarat', 200, 0, NULL),
	('Staria', 'Madinah Ziyarat', 200, 0, NULL),
	('Staria', 'Madinah Airport → Hotel', 100, 0, NULL),
	('Coaster', 'Makkah → Madinah', 750, 0, NULL),
	('Coaster', 'Madinah → Makkah', 750, 0, NULL),
	('Coaster', 'Makkah → Jeddah', 350, 0, NULL),
	('Coaster', 'Makkah Ziyarat', 350, 0, NULL),
	('Coaster', 'Madinah Ziyarat', 350, 0, NULL),
	('GMC', 'Makkah → Madinah', 700, 0, NULL),
	('GMC', 'Madinah → Makkah → Jeddah', 700, 0, NULL),
	('GMC', 'Madinah Airport → Hotel', 250, 0, NULL),
	('GMC', 'Madinah Hotel → Airport', 200, 0, NULL),
	('GMC', 'Makkah Ziyarat', 350, 0, 'Check rate'),
	('GMC', 'Madinah Ziyarat', 350, 0, 'Check rate')
) AS s(vehicle, route, cost, sell, note)
JOIN public.transport_vehicles v ON lower(v.name) = lower(s.vehicle)
JOIN public.transport_routes r ON lower(r.name) = lower(s.route)
ON CONFLICT (vehicle_id, route_id) DO NOTHING;

NOTIFY pgrst, 'reload schema';
