import type { ObsRoomType } from '$lib/database.types';
import type { Quotation, QuotationLine } from './types';
import { syncLegs, type TransferLeg } from '$features/transport/legs';
import {
	DEFAULT_PRICE_MODES,
	SHARE_BUCKETS,
	normalizePriceModes,
	type PriceMode,
	type ShareBucket
} from './calculator';

// Form model for the quote builder, shared with the edit-mapping below so a
// saved quotation can be reopened. Kept in sync with QuoteBuilder.svelte.

export const OTHER = '__other__';
// Room types mirror the rate_observations enum (double/triple/quad/sharing/custom).
export const ROOM_TYPES = ['Double', 'Triple', 'Quad', 'Sharing', 'Custom'];
export const OCCUPANCY: Record<string, number> = { Double: 2, Triple: 3, Quad: 4, Sharing: 5 };

/** Map a room-type display label to the rate_observations enum value. */
export function roomTypeEnum(rt: string): ObsRoomType {
	switch (rt) {
		case 'Double':
			return 'double';
		case 'Triple':
			return 'triple';
		case 'Quad':
			return 'quad';
		case 'Sharing':
			return 'sharing';
		default:
			return 'custom';
	}
}
/** Reverse of roomTypeEnum: map an observation enum back to a display label. */
export function roomLabelFromEnum(rt: string | null): string {
	switch (rt) {
		case 'double':
			return 'Double';
		case 'triple':
			return 'Triple';
		case 'quad':
			return 'Quad';
		case 'sharing':
			return 'Sharing';
		default:
			return 'Custom';
	}
}

// Common air-ticket routings (incl. multi-city). Chips that fill the route field.
export const AIRLINE_ROUTES = [
	'KHI → JED → KHI',
	'KHI → JED → MED → KHI',
	'KHI → MED → JED → KHI',
	'LHE → JED → LHE',
	'LHE → JED → MED → LHE',
	'ISB → JED → ISB',
	'ISB → MED → JED → ISB'
];

let uidSeq = 0;
/** Local-only stable id for keying/reordering stay cards. */
export const uid = (): string => `s${Date.now().toString(36)}_${uidSeq++}`;

export interface RoomRow {
	rt: string;
	customLabel: string;
	occupancy: number;
	qty: number;
	cost: number;
	sell: number;
}
// A "stay" = city + hotel + dates + nights + rooms. The itinerary is a sequence
// of stays (split-stay and return visits are just more stays), dates auto-chain.
export type BreakfastMode = 'none' | 'included' | 'separate';
/** Currency a line is priced in. PKR is used as-is; SAR/USD convert. The final
 *  selling price is always PKR. */
export type LineCurrency = 'SAR' | 'USD' | 'PKR';

/** Per-service booking status carried on the form (booking stage). */
export interface BookedFields {
	booked: boolean;
	bookedAt: string; // ISO, '' = not booked
	bookingRef: string; // vendor confirmation no. / HCN (optional)
	contactPerson: string; // supplier contact person (e.g. transporter), optional
	contactNumber: string; // supplier contact number, optional
	proof: boolean; // a proof/voucher document was filed
	proofDocId: string; // id of the linked proof document ('' = none)
}
const blankBooked = (): BookedFields => ({
	booked: false,
	bookedAt: '',
	bookingRef: '',
	contactPerson: '',
	contactNumber: '',
	proof: false,
	proofDocId: ''
});
/** Read booked status off a line's meta when reopening a saved booking. */
function readBooked(meta: Record<string, unknown>): BookedFields {
	return {
		booked: meta.booked === true,
		bookedAt: meta.booked_at == null ? '' : String(meta.booked_at),
		bookingRef: meta.booking_ref == null ? '' : String(meta.booking_ref),
		contactPerson: meta.contact_person == null ? '' : String(meta.contact_person),
		contactNumber: meta.contact_number == null ? '' : String(meta.contact_number),
		proof: meta.proof === true,
		proofDocId: meta.proof_doc_id == null ? '' : String(meta.proof_doc_id)
	};
}

export interface HotelForm extends BookedFields {
	id: string;
	hotelId: string; // canonical hotels.id (from the searchable select)
	city: string;
	currency: LineCurrency; // SAR (Umrah) or USD (Umrah-Plus / other)
	sel: string; // '' | OTHER | a saved hotel name
	name: string;
	vendorId: string;
	mealPlan: string; // RO / BB / HB / FB
	checkIn: string;
	checkOut: string;
	nights: number;
	lockCheckIn: boolean; // user pinned this stay's check-in (don't auto-chain)
	parallel: boolean; // a 2nd hotel sharing the previous stay's dates/nights
	rooms: RoomRow[];
	breakfastMode: BreakfastMode;
	breakfastPersons: number; // 0 = auto (room occupancy)
	breakfastCost: number;
	breakfastSell: number;
}
/**
 * One transport line: a vehicle on a route. The route is a single leg or a
 * complete trip (one price for the whole trip). Both are plain names, matched
 * against the transport catalogue (Rates → Transfer) — a typed name that isn't
 * in the catalogue is added to it when the quote is saved. Driver name / number
 * ride on the booked fields (contactPerson / contactNumber).
 */
export interface TransferForm extends BookedFields {
	vehicle: string;
	route: string;
	/** Complete trip / multi-stop route: one date + time per drive (else empty). */
	legs: TransferLeg[];
	date: string; // pick-up date (for the confirmation voucher), '' = none
	pickupTime: string; // pick-up time (HH:MM), '' = none
	dropoffDate: string; // drop-off date, '' = none
	dropoffTime: string; // drop-off time (HH:MM), '' = none
	currency: LineCurrency;
	vendorId: string;
	cost: number;
	sell: number;
	vehicles: number;
}
export interface VisaForm extends BookedFields {
	type: string;
	otherLabel: string;
	currency: LineCurrency;
	vendorId: string;
	cost: number;
	sell: number;
	persons: number; // how many people this visa covers (0 = all passengers)
}
export interface OtherServiceForm extends BookedFields {
	label: string;
	currency: LineCurrency;
	vendorId: string;
	cost: number;
	sell: number;
	qty: number;
}
/**
 * One fare tier within a passenger type: `count` of them booked at `cost`/`sell`.
 * A type with a single tier prices the whole type at that fare (count ignored —
 * the calculator uses the pax total); two or more tiers split the type, and the
 * builder validates their counts sum to the pax total.
 */
export interface FareTierRow {
	count: number;
	cost: number;
	sell: number;
}
export interface AirlineForm extends BookedFields {
	sel: string;
	name: string;
	route: string;
	fareClass: string;
	pnr: string;
	adultFares: FareTierRow[];
	childFares: FareTierRow[];
	infantFares: FareTierRow[];
}
export interface BuilderForm {
	roeValue: number;
	usdValue: number; // 1 USD = ? PKR (for USD components)
	adults: number;
	children: number;
	infants: number;
	ppIncludeInfants: boolean;
	/** How the price is shown to the client — any combination. */
	priceModes: PriceMode[];
	/** By-type pricing: shared costs children / infants pay a share of. */
	childShares: ShareBucket[];
	infantShares: ShareBucket[];
	label: string;
	validUntil: string;
	inclusions: string;
	exclusions: string;
	hotels: HotelForm[];
	transfers: TransferForm[];
	visas: VisaForm[];
	otherServices: OtherServiceForm[];
	airline: AirlineForm;
	airlineInclude: boolean;
}

export const newRoom = (): RoomRow => ({
	rt: 'Double',
	customLabel: '',
	occupancy: 2,
	qty: 1,
	cost: 0,
	sell: 0
});
export const blankHotel = (city = ''): HotelForm => ({
	id: uid(),
	hotelId: '',
	city,
	currency: 'SAR',
	sel: '',
	name: '',
	vendorId: '',
	mealPlan: 'RO',
	checkIn: '',
	checkOut: '',
	nights: 0,
	lockCheckIn: false,
	parallel: false,
	rooms: [newRoom()],
	breakfastMode: 'none',
	breakfastPersons: 0,
	breakfastCost: 0,
	breakfastSell: 0,
	...blankBooked()
});
export const newTransfer = (): TransferForm => ({
	vehicle: '',
	route: '',
	legs: [],
	date: '',
	pickupTime: '',
	dropoffDate: '',
	dropoffTime: '',
	currency: 'SAR',
	vendorId: '',
	cost: 0,
	sell: 0,
	vehicles: 1,
	...blankBooked()
});
/** A transport card the user has actually filled in (an untouched blank card is ignored). */
export function isTransferUsed(
	t: Pick<TransferForm, 'vehicle' | 'route' | 'cost' | 'sell'>
): boolean {
	return !!(t.vehicle.trim() || t.route.trim() || Number(t.cost) || Number(t.sell));
}
export const blankVisa = (): VisaForm => ({
	type: 'Umrah',
	otherLabel: '',
	currency: 'SAR',
	vendorId: '',
	cost: 0,
	sell: 0,
	persons: 0,
	...blankBooked()
});
export const blankOtherService = (): OtherServiceForm => ({
	label: '',
	currency: 'PKR',
	vendorId: '',
	cost: 0,
	sell: 0,
	qty: 1,
	...blankBooked()
});
export const newFareTier = (cost = 0, sell = 0, count = 0): FareTierRow => ({ count, cost, sell });
export const blankAirline = (): AirlineForm => ({
	sel: '',
	name: '',
	route: '',
	fareClass: '',
	pnr: '',
	adultFares: [newFareTier()],
	childFares: [newFareTier()],
	infantFares: [newFareTier()],
	...blankBooked()
});

export function blankForm(): BuilderForm {
	return {
		roeValue: 0,
		usdValue: 0,
		adults: 1,
		children: 0,
		infants: 0,
		ppIncludeInfants: false,
		priceModes: [...DEFAULT_PRICE_MODES],
		childShares: [],
		infantShares: [],
		label: '',
		validUntil: '',
		inclusions: '',
		exclusions: '',
		hotels: [blankHotel('')],
		transfers: [newTransfer()],
		visas: [blankVisa()],
		otherServices: [],
		airline: blankAirline(),
		airlineInclude: false
	};
}

function s(meta: Record<string, unknown>, key: string): string {
	const v = meta[key];
	return v == null ? '' : String(v);
}
function n(meta: Record<string, unknown>, key: string): number {
	return Number(meta[key]) || 0;
}
function pick(value: string, list: string[]): { choice: string; custom: string } {
	return list.includes(value) && value !== 'Custom'
		? { choice: value, custom: '' }
		: { choice: 'Custom', custom: value };
}

/** Saved legs, or (older lines) legs rebuilt from the route with the single pick-up on leg 1. */
function readLegs(meta: Record<string, unknown>, route: string): TransferLeg[] {
	const saved = Array.isArray(meta.legs) ? (meta.legs as Record<string, unknown>[]) : null;
	if (saved?.length)
		return saved.map((l) => ({
			from: s(l, 'from'),
			to: s(l, 'to'),
			date: s(l, 'date'),
			time: s(l, 'time')
		}));
	return syncLegs(route, [], []).map((l, i) =>
		i === 0 ? { ...l, date: s(meta, 'date'), time: s(meta, 'pickup_time') } : l
	);
}

function shareList(v: readonly string[] | null | undefined): ShareBucket[] {
	return SHARE_BUCKETS.filter((b) => (v ?? []).includes(b));
}

/** Reverse-map a saved quotation (+ its lines) into the builder form. */
export function quotationToForm(q: Quotation, lines: QuotationLine[]): BuilderForm {
	const form = blankForm();
	form.roeValue = Number(q.roe);
	form.usdValue = q.usd_rate ? Number(q.usd_rate) : 0;
	form.adults = q.adults;
	form.children = q.children;
	form.infants = q.infants;
	form.ppIncludeInfants = q.pp_include_infants;
	form.priceModes = normalizePriceModes(q.price_modes);
	form.childShares = shareList(q.pp_split?.child_shares);
	form.infantShares = shareList(q.pp_split?.infant_shares);
	form.label = q.label ?? '';
	form.validUntil = q.valid_until ?? '';
	form.inclusions = (q.inclusions ?? []).join('\n');
	form.exclusions = (q.exclusions ?? []).join('\n');

	// Group hotel lines by their stay index (falls back to city for old data),
	// so split-stays and return visits to the same city stay separate.
	const staySlots = new Map<string, HotelForm>();
	const stayOrder: string[] = [];
	const transfers: TransferForm[] = [];
	const visas: VisaForm[] = [];
	const otherServices: OtherServiceForm[] = [];
	let airlineSet = false;
	const cur = (c: string | null | undefined): LineCurrency =>
		c === 'USD' ? 'USD' : c === 'PKR' ? 'PKR' : 'SAR';

	for (const l of lines) {
		const meta = l.meta ?? {};
		if (l.line_type === 'hotel') {
			const city = s(meta, 'city') || 'Hotel';
			const key = meta.stay != null ? `stay${meta.stay}` : `city:${city}`;
			let slot = staySlots.get(key);
			if (!slot) {
				slot = blankHotel(city);
				slot.rooms = [];
				slot.currency = cur(l.currency);
				slot.sel = OTHER;
				slot.hotelId = s(meta, 'hotel_id');
				slot.name = s(meta, 'hotel') || l.label;
				slot.vendorId = l.vendor_id ?? '';
				slot.mealPlan = s(meta, 'meal_plan') || 'RO';
				slot.nights = n(meta, 'nights');
				slot.checkIn = s(meta, 'check_in');
				slot.checkOut = s(meta, 'check_out');
				slot.parallel = meta.parallel === true;
				Object.assign(slot, readBooked(meta));
				staySlots.set(key, slot);
				stayOrder.push(key);
			}
			if (meta.kind === 'breakfast') {
				slot.breakfastMode = meta.included ? 'included' : 'separate';
				slot.breakfastCost = Number(l.unit_cost);
				slot.breakfastSell = Number(l.unit_sell);
				// Restore a manual persons override; leave 0 (auto) otherwise.
				slot.breakfastPersons = meta.persons_auto === false ? n(meta, 'persons') : 0;
				continue;
			}
			const rt = s(meta, 'room_type') || 'Double';
			const m = pick(rt, ROOM_TYPES);
			slot.rooms.push({
				rt: m.choice,
				customLabel: m.custom,
				occupancy: n(meta, 'occupancy') || 2,
				qty: n(meta, 'qty') || 1,
				cost: Number(l.unit_cost),
				sell: Number(l.unit_sell)
			});
		} else if (l.line_type === 'transfer') {
			const route = s(meta, 'route') || l.label;
			transfers.push({
				vehicle: s(meta, 'vehicle_type'),
				route,
				legs: readLegs(meta, route),
				date: s(meta, 'date'),
				pickupTime: s(meta, 'pickup_time'),
				dropoffDate: s(meta, 'dropoff_date'),
				dropoffTime: s(meta, 'dropoff_time'),
				currency: cur(l.currency),
				vendorId: l.vendor_id ?? '',
				cost: Number(l.unit_cost),
				sell: Number(l.unit_sell),
				vehicles: l.quantity,
				...readBooked(meta)
			});
		} else if (l.line_type === 'visa') {
			const vt = s(meta, 'visa_type') || 'Umrah';
			visas.push({
				type: vt === 'Umrah' ? 'Umrah' : 'Other',
				otherLabel: vt === 'Umrah' ? '' : vt,
				currency: cur(l.currency),
				vendorId: l.vendor_id ?? '',
				cost: Number(l.unit_cost),
				sell: Number(l.unit_sell),
				persons: n(meta, 'persons') || l.quantity || 0,
				...readBooked(meta)
			});
		} else if (l.line_type === 'other') {
			otherServices.push({
				label: l.label,
				currency: cur(l.currency),
				vendorId: l.vendor_id ?? '',
				cost: Number(l.unit_cost),
				sell: Number(l.unit_sell),
				qty: l.quantity || 1,
				...readBooked(meta)
			});
		} else if (l.line_type === 'ticket') {
			form.airlineInclude = true;
			if (!airlineSet) {
				form.airline.name = l.label.split(' (')[0] ?? '';
				form.airline.sel = l.rate_card_id ?? OTHER;
				form.airline.route = s(meta, 'route');
				form.airline.fareClass = s(meta, 'fare_class');
				form.airline.pnr = s(meta, 'pnr');
				Object.assign(form.airline, readBooked(meta));
				// Drop the default blank tiers; real ones (one per saved line) follow.
				form.airline.adultFares = [];
				form.airline.childFares = [];
				form.airline.infantFares = [];
				airlineSet = true;
			}
			const row = newFareTier(Number(l.unit_cost), Number(l.unit_sell), l.quantity || 0);
			const t = s(meta, 'pax_type');
			if (t === 'adult') form.airline.adultFares.push(row);
			else if (t === 'child') form.airline.childFares.push(row);
			else if (t === 'infant') form.airline.infantFares.push(row);
		}
	}

	// Any passenger type with no saved ticket line still needs one blank tier so
	// the builder can render it (and so a lone tier prices the whole type).
	if (form.airlineInclude) {
		const ensure = (a: FareTierRow[]) => (a.length ? a : [newFareTier()]);
		form.airline.adultFares = ensure(form.airline.adultFares);
		form.airline.childFares = ensure(form.airline.childFares);
		form.airline.infantFares = ensure(form.airline.infantFares);
	}

	if (staySlots.size) form.hotels = stayOrder.map((k) => staySlots.get(k)!);
	form.transfers = transfers.length ? transfers : [newTransfer()];
	form.visas = visas; // empty = no visa on this quote
	form.otherServices = otherServices;

	return form;
}
