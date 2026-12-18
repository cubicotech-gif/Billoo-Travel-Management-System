import { supabase } from '$lib/supabase';
import { formatAmount } from '$lib/money';
import { updateQuery } from '$features/queries/api';
import { logActivity } from '$features/queries/activity';
import type { PaxCounts, QuotationResult } from './calculator';
import type { Quotation, QuotationLine } from './types';
import type { Database, QuotePpSplit } from '$lib/database.types';
import { tolerantWrite, warnMissingColumn } from './tolerant';

type QuotationInsert = Database['public']['Tables']['quotations']['Insert'];
type QuotationUpdate = Partial<QuotationInsert>;

function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
	if (result.error) throw new Error(result.error.message);
	if (result.data === null) throw new Error('No data returned');
	return result.data;
}

export async function listQuotations(queryId: string): Promise<Quotation[]> {
	return unwrap(
		await supabase
			.from('quotations')
			.select('*')
			.eq('query_id', queryId)
			.order('version', { ascending: false })
	);
}

/** All quotations across queries — the board reduces these to the latest per query. */
export async function listAllQuotations(): Promise<Quotation[]> {
	return unwrap(
		await supabase.from('quotations').select('*').order('version', { ascending: false })
	);
}

/** Map of query_id → its highest-version quotation. */
export function latestQuotationByQuery(quotations: Quotation[]): Map<string, Quotation> {
	const map = new Map<string, Quotation>();
	for (const q of quotations) {
		const ex = map.get(q.query_id);
		if (!ex || q.version > ex.version) map.set(q.query_id, q);
	}
	return map;
}

export async function getQuotationLines(quotationId: string): Promise<QuotationLine[]> {
	return unwrap(
		await supabase
			.from('quotation_lines')
			.select('*')
			.eq('quotation_id', quotationId)
			.order('created_at', { ascending: true })
	);
}

export async function getQuotation(id: string): Promise<Quotation> {
	return unwrap(await supabase.from('quotations').select('*').eq('id', id).single());
}

async function nextVersion(queryId: string): Promise<number> {
	const { data, error } = await supabase
		.from('quotations')
		.select('version')
		.eq('query_id', queryId)
		.order('version', { ascending: false })
		.limit(1)
		.maybeSingle();
	if (error) throw new Error(error.message);
	return (data?.version ?? 0) + 1;
}

export interface SaveQuotationArgs {
	queryId: string;
	roe: number;
	usd?: number | null;
	pax: PaxCounts;
	result: QuotationResult;
	whatsappText: string;
	label?: string | null;
	perPersonPkr?: number;
	ppIncludeInfants?: boolean;
	/** How the price is shown to the client (total / per_head / by_type). */
	priceModes?: string[];
	ppSplit?: QuotePpSplit | null;
	validUntil?: string | null;
	inclusions?: string[];
	exclusions?: string[];
}

/** Persist a calculated quotation as a new version, with its line breakdown. */
export async function createQuotation(args: SaveQuotationArgs): Promise<Quotation> {
	const version = await nextVersion(args.queryId);
	const quotation = await tolerantWrite<QuotationInsert, Quotation>(
		{
			query_id: args.queryId,
			version,
			roe: args.roe,
			usd_rate: args.usd && args.usd > 0 ? args.usd : null,
			adults: args.pax.adults,
			children: args.pax.children,
			infants: args.pax.infants,
			sar_cost: args.result.sarCost,
			sar_sell: args.result.sarSell,
			tickets_cost_pkr: args.result.ticketsCostPkr,
			tickets_sell_pkr: args.result.ticketsSellPkr,
			total_cost_pkr: args.result.totalCostPkr,
			total_sell_pkr: args.result.totalSellPkr,
			profit_pkr: args.result.profitPkr,
			per_person_pkr: args.perPersonPkr ?? 0,
			pp_include_infants: args.ppIncludeInfants ?? false,
			price_modes: args.priceModes ?? ['per_head'],
			pp_split: args.ppSplit ?? null,
			label: args.label ?? null,
			valid_until: args.validUntil ?? null,
			inclusions: args.inclusions ?? [],
			exclusions: args.exclusions ?? [],
			whatsapp_text: args.whatsappText
		},
		(row) => supabase.from('quotations').insert(row).select().single(),
		warnMissingColumn('quotations')
	);

	if (args.result.lines.length > 0) {
		const rows = args.result.lines.map((l) => ({
			quotation_id: quotation.id,
			line_type: l.line_type,
			label: l.label,
			rate_card_id: l.rateCardId,
			vendor_id: l.vendorId,
			currency: l.currency,
			unit_cost: l.unitCost,
			unit_sell: l.unitSell,
			quantity: l.quantity,
			line_cost: l.lineCost,
			line_sell: l.lineSell,
			meta: l.meta
		}));
		const { error } = await supabase.from('quotation_lines').insert(rows);
		if (error) throw new Error(error.message);
	}

	logActivity({
		query_id: args.queryId,
		kind: 'quote',
		summary: `Quote v${version} created (${formatAmount(args.result.totalSellPkr)})`
	});

	return quotation;
}

/**
 * Update an EXISTING quotation in place — replace its totals and line breakdown
 * without minting a new version. Used by the booking stage so finalising/marking
 * services doesn't spam the version history with v7, v8, v9… (the booking, not
 * the quote, is the source of truth there). Logs nothing — booking edits are
 * routine and the booking timeline already records the meaningful moves.
 */
export async function updateQuotationFull(id: string, args: SaveQuotationArgs): Promise<Quotation> {
	const quotation = await tolerantWrite<QuotationUpdate, Quotation>(
		{
			roe: args.roe,
			usd_rate: args.usd && args.usd > 0 ? args.usd : null,
			adults: args.pax.adults,
			children: args.pax.children,
			infants: args.pax.infants,
			sar_cost: args.result.sarCost,
			sar_sell: args.result.sarSell,
			tickets_cost_pkr: args.result.ticketsCostPkr,
			tickets_sell_pkr: args.result.ticketsSellPkr,
			total_cost_pkr: args.result.totalCostPkr,
			total_sell_pkr: args.result.totalSellPkr,
			profit_pkr: args.result.profitPkr,
			per_person_pkr: args.perPersonPkr ?? 0,
			pp_include_infants: args.ppIncludeInfants ?? false,
			price_modes: args.priceModes ?? ['per_head'],
			pp_split: args.ppSplit ?? null,
			label: args.label ?? null,
			valid_until: args.validUntil ?? null,
			inclusions: args.inclusions ?? [],
			exclusions: args.exclusions ?? [],
			whatsapp_text: args.whatsappText
		},
		(row) => supabase.from('quotations').update(row).eq('id', id).select().single(),
		warnMissingColumn('quotations')
	);

	await supabase.from('quotation_lines').delete().eq('quotation_id', id);
	if (args.result.lines.length > 0) {
		const rows = args.result.lines.map((l) => ({
			quotation_id: id,
			line_type: l.line_type,
			label: l.label,
			rate_card_id: l.rateCardId,
			vendor_id: l.vendorId,
			currency: l.currency,
			unit_cost: l.unitCost,
			unit_sell: l.unitSell,
			quantity: l.quantity,
			line_cost: l.lineCost,
			line_sell: l.lineSell,
			meta: l.meta
		}));
		const { error } = await supabase.from('quotation_lines').insert(rows);
		if (error) throw new Error(error.message);
	}

	return quotation;
}

export async function setQuotationStatus(
	id: string,
	status: Quotation['status']
): Promise<Quotation> {
	return unwrap<Quotation>(
		await supabase.from('quotations').update({ status }).eq('id', id).select().single()
	);
}

/** Copy a quotation's lines onto another quotation (vendor, meta, prices intact). */
async function copyQuotationLines(fromId: string, toId: string): Promise<void> {
	const lines = await getQuotationLines(fromId);
	if (lines.length === 0) return;
	const rows = lines.map((l) => ({
		quotation_id: toId,
		line_type: l.line_type,
		label: l.label,
		rate_card_id: l.rate_card_id,
		vendor_id: l.vendor_id,
		currency: l.currency,
		unit_cost: l.unit_cost,
		unit_sell: l.unit_sell,
		quantity: l.quantity,
		line_cost: l.line_cost,
		line_sell: l.line_sell,
		meta: l.meta
	}));
	const { error } = await supabase.from('quotation_lines').insert(rows);
	if (error) throw new Error(error.message);
}

/**
 * Clone a quotation into a fresh version — used by the booking stage to "drift"
 * from a chosen tier: the booking gets its OWN working copy to edit, while the
 * original client quote stays frozen. Lines (incl. vendor/meta) are duplicated.
 */
export async function cloneQuotation(
	sourceId: string,
	status: Quotation['status'] = 'accepted'
): Promise<Quotation> {
	const src = await getQuotation(sourceId);
	const version = await nextVersion(src.query_id);
	const copy = await tolerantWrite<QuotationInsert, Quotation>(
		{
			query_id: src.query_id,
			version,
			roe: src.roe,
			usd_rate: src.usd_rate,
			adults: src.adults,
			children: src.children,
			infants: src.infants,
			sar_cost: src.sar_cost,
			sar_sell: src.sar_sell,
			tickets_cost_pkr: src.tickets_cost_pkr,
			tickets_sell_pkr: src.tickets_sell_pkr,
			total_cost_pkr: src.total_cost_pkr,
			total_sell_pkr: src.total_sell_pkr,
			profit_pkr: src.profit_pkr,
			per_person_pkr: src.per_person_pkr,
			pp_include_infants: src.pp_include_infants,
			price_modes: src.price_modes,
			pp_split: src.pp_split,
			label: src.label,
			valid_until: src.valid_until,
			inclusions: src.inclusions,
			exclusions: src.exclusions,
			whatsapp_text: src.whatsapp_text,
			status
		},
		(row) => supabase.from('quotations').insert(row).select().single(),
		warnMissingColumn('quotations')
	);
	await copyQuotationLines(sourceId, copy.id);
	return copy;
}

/** An empty accepted quotation — the working copy for a from-scratch booking. */
export async function createBlankBookingQuotation(queryId: string): Promise<Quotation> {
	const version = await nextVersion(queryId);
	const q = unwrap<{ adults: number; children: number; infants: number }>(
		await supabase.from('queries').select('adults, children, infants').eq('id', queryId).single()
	);
	return await tolerantWrite<QuotationInsert, Quotation>(
		{
			query_id: queryId,
			version,
			roe: 0,
			adults: q.adults,
			children: q.children,
			infants: q.infants,
			total_cost_pkr: 0,
			total_sell_pkr: 0,
			profit_pkr: 0,
			per_person_pkr: 0,
			whatsapp_text: '',
			status: 'accepted'
		},
		(row) => supabase.from('quotations').insert(row).select().single(),
		warnMissingColumn('quotations')
	);
}

/** Edit a saved quotation's message text and/or label. */
export async function updateQuotation(
	id: string,
	patch: { whatsapp_text?: string; label?: string | null }
): Promise<Quotation> {
	return tolerantWrite<QuotationUpdate, Quotation>(
		patch,
		(row) => supabase.from('quotations').update(row).eq('id', id).select().single(),
		warnMissingColumn('quotations')
	);
}

/**
 * Accept a quotation: mark it accepted and copy its PKR totals onto the query
 * so the booking auto-populates and dashboard figures reflect the deal.
 */
export async function acceptQuotation(quotation: Quotation): Promise<void> {
	await setQuotationStatus(quotation.id, 'accepted');
	// Accepting a tier moves the query into the Booking stage and copies its
	// totals onto the query (so the booking auto-populates).
	await updateQuery(quotation.query_id, {
		cost_price: quotation.total_cost_pkr,
		selling_price: quotation.total_sell_pkr,
		status: 'Booking',
		stage_changed_at: new Date().toISOString()
	});
}

/** Drafts hard-delete; sent/accepted ones archive (history integrity). */
export async function removeQuotation(quotation: Quotation): Promise<void> {
	if (quotation.status === 'draft') {
		const { error } = await supabase.from('quotations').delete().eq('id', quotation.id);
		if (error) throw new Error(error.message);
	} else {
		await setQuotationStatus(quotation.id, 'archived');
	}
}
