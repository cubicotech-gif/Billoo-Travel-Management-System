-- =====================================================
-- App lists: simple named lists managed in Settings
-- =====================================================
-- Run once in the Supabase SQL editor (after 20260646_transport_complete_trips.sql),
-- THEN re-run dev-open-access.sql (covers the new table).
--
-- One table for the small pick-lists staff maintain themselves (Settings →
-- Visa & tickets), so changing them never needs SQL:
--   visa_type — the builder's visa type dropdown (Umrah, …)
--   air_route — the builder's "Common" air-ticket routing chips
-- A new kind of list only needs its name added to the CHECK below.
-- =====================================================

CREATE TABLE IF NOT EXISTS public.app_lists (
	id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
	kind TEXT NOT NULL CHECK (kind IN ('visa_type', 'air_route')),
	name TEXT NOT NULL CHECK (length(btrim(name)) > 0),
	sort_order INTEGER NOT NULL DEFAULT 0,
	active BOOLEAN NOT NULL DEFAULT TRUE,
	created_at TIMESTAMPTZ DEFAULT NOW(),
	updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_app_lists_kind_name
	ON public.app_lists (kind, lower(btrim(name)));

DROP TRIGGER IF EXISTS update_app_lists_updated_at ON public.app_lists;
CREATE TRIGGER update_app_lists_updated_at BEFORE UPDATE ON public.app_lists
	FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Seed: what the app had built in.
INSERT INTO public.app_lists (kind, name, sort_order) VALUES
	('visa_type', 'Umrah', 1),
	('air_route', 'KHI → JED → KHI', 1),
	('air_route', 'KHI → JED → MED → KHI', 2),
	('air_route', 'KHI → MED → JED → KHI', 3),
	('air_route', 'LHE → JED → LHE', 4),
	('air_route', 'LHE → JED → MED → LHE', 5),
	('air_route', 'ISB → JED → ISB', 6),
	('air_route', 'ISB → MED → JED → ISB', 7)
ON CONFLICT DO NOTHING;

NOTIFY pgrst, 'reload schema';
