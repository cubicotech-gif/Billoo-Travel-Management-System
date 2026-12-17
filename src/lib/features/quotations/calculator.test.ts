import { describe, expect, it } from 'vitest';
import {
	calculateQuotation,
	normalizePriceModes,
	perPerson,
	perPersonByType,
	perPersonDivisor,
	personsInRooms,
	roomsFor,
	totalPersons,
	type QuotationInput
} from './calculator';
import { addDays, nightsBetween } from './dates';

const base: QuotationInput = {
	roe: 75,
	pax: { adults: 2, children: 0, infants: 0 },
	hotels: [
		{
			city: 'Makkah',
			name: 'Hilton',
			nights: 5,
			rooms: [{ label: 'Double', occupancy: 2, qty: 1, costSar: 200, sellSar: 250 }]
		},
		{
			city: 'Madinah',
			name: 'Anwar',
			nights: 4,
			rooms: [{ label: 'Double', occupancy: 2, qty: 1, costSar: 150, sellSar: 190 }]
		}
	],
	transfers: [
		{ vehicleType: '7-seater', route: 'Airport → Makkah', costSar: 300, sellSar: 380, vehicles: 1 }
	],
	visa: { visaType: 'Umrah', costSar: 180, sellSar: 220 },
	tickets: {
		airlineName: 'Saudia',
		adultCost: 150000,
		adultSell: 180000,
		childCost: 0,
		childSell: 0,
		infantCost: 0,
		infantSell: 0
	}
};

describe('quotation calculator', () => {
	it('derives rooms from occupancy and counts persons', () => {
		expect(roomsFor(5, 2)).toBe(3);
		expect(totalPersons({ adults: 2, children: 1, infants: 1 })).toBe(4);
	});

	it('sums the SAR land side (sell) across hotels and transfers, visa kept separate', () => {
		// Land only: Makkah 250*1*5 + Madinah 190*1*4 + transfer 380 = 1250+760+380 = 2390.
		// Visa (220*2) is its own total, NOT in the SAR subtotal.
		expect(calculateQuotation(base).sarSell).toBe(2390);
		// land cost: 200*5 + 150*4 + 300 = 1000+600+300 = 1900
		expect(calculateQuotation(base).sarCost).toBe(1900);
		// Visa surfaces separately (converted at the ROE).
		expect(calculateQuotation(base).visaSellPkr).toBe(220 * 2 * 75);
	});

	it('mixes room types within one hotel', () => {
		const r = calculateQuotation({
			...base,
			hotels: [
				{
					city: 'Makkah',
					name: 'Hilton',
					nights: 5,
					rooms: [
						{ label: 'Quad', occupancy: 4, qty: 1, costSar: 400, sellSar: 480 },
						{ label: 'Double', occupancy: 2, qty: 1, costSar: 200, sellSar: 250 }
					]
				}
			],
			transfers: [],
			visa: null,
			tickets: null
		});
		// (480 + 250) * 5 nights = 3650 sell
		expect(r.sarSell).toBe(3650);
		expect(r.lines).toHaveLength(2);
	});

	it('converts SAR via ROE and adds PKR tickets for the grand total', () => {
		const r = calculateQuotation(base);
		// sell: 2830*75 + 180000*2 = 212250 + 360000 = 572250
		expect(r.totalSellPkr).toBe(572250);
		expect(r.totalCostPkr).toBe(469500);
		expect(r.profitPkr).toBe(102750);
	});

	it('bills infant visa at the adult (per-person) rate', () => {
		const r = calculateQuotation({
			...base,
			pax: { adults: 1, children: 0, infants: 1 },
			hotels: [],
			transfers: [],
			tickets: null
		});
		// Visa covers all persons incl. the infant: 220 * 2 → PKR at the ROE.
		expect(r.visaSellPkr).toBe(220 * 2 * 75);
		expect(r.sarSell).toBe(0); // no land lines; visa isn't in the SAR subtotal
	});

	it('per-person divisor counts adults+children, infants optional', () => {
		const pax = { adults: 6, children: 1, infants: 2 };
		expect(perPersonDivisor(pax, false)).toBe(7);
		expect(perPersonDivisor(pax, true)).toBe(9);
		expect(perPerson(700000, 7)).toBe(100000);
	});

	it('nights/date helpers stay in sync', () => {
		expect(nightsBetween('2026-03-03', '2026-03-08')).toBe(5);
		expect(addDays('2026-03-03', 5)).toBe('2026-03-08');
	});

	it('charges breakfast per person per night by room occupancy', () => {
		const r = calculateQuotation({
			...base,
			pax: { adults: 4, children: 0, infants: 0 },
			hotels: [
				{
					city: 'Makkah',
					name: 'Hilton',
					nights: 5,
					rooms: [{ label: 'Quad', occupancy: 4, qty: 1, costSar: 400, sellSar: 480 }],
					breakfast: { costSar: 10, sellSar: 15, persons: 4 }
				}
			],
			transfers: [],
			visa: null,
			tickets: null
		});
		// rooms: 480 * 5 = 2400; breakfast: 15 * (4 persons * 5 nights) = 300 → 2700 sell.
		expect(r.sarSell).toBe(2700);
		expect(personsInRooms([{ label: 'Quad', occupancy: 4, qty: 1, costSar: 0, sellSar: 0 }])).toBe(
			4
		);
		const bk = r.lines.find((l) => l.meta?.kind === 'breakfast');
		expect(bk?.lineSell).toBe(300);
	});

	it('supports a manual breakfast persons override (e.g. 2 of 4)', () => {
		const r = calculateQuotation({
			...base,
			pax: { adults: 4, children: 0, infants: 0 },
			hotels: [
				{
					city: 'Makkah',
					name: 'Hilton',
					nights: 5,
					rooms: [{ label: 'Quad', occupancy: 4, qty: 1, costSar: 400, sellSar: 480 }],
					breakfast: { costSar: 10, sellSar: 15, persons: 2, personsAuto: false }
				}
			],
			transfers: [],
			visa: null,
			tickets: null
		});
		// breakfast: 15 * (2 persons * 5 nights) = 150.
		expect(r.lines.find((l) => l.meta?.kind === 'breakfast')?.lineSell).toBe(150);
	});

	it('breakfast included in the room rate adds no charge but is flagged', () => {
		const r = calculateQuotation({
			...base,
			hotels: [
				{
					city: 'Makkah',
					name: 'Hilton',
					nights: 5,
					rooms: [{ label: 'Double', occupancy: 2, qty: 1, costSar: 200, sellSar: 250 }],
					breakfast: { costSar: 0, sellSar: 0, persons: 2, included: true }
				}
			],
			transfers: [],
			visa: null,
			tickets: null
		});
		// 250 * 5 = 1250 only; breakfast line present at 0 with included flag.
		expect(r.sarSell).toBe(1250);
		const bk = r.lines.find((l) => l.meta?.kind === 'breakfast');
		expect(bk?.lineSell).toBe(0);
		expect(bk?.meta?.included).toBe(true);
	});

	it('per person is the whole package (visa included) divided across all passengers', () => {
		const r = calculateQuotation({ ...base, pax: { adults: 2, children: 1, infants: 0 } });
		// One all-in rate for everyone: total ÷ (adults + children).
		expect(
			perPerson(r.totalSellPkr, perPersonDivisor({ adults: 2, children: 1, infants: 0 }, false))
		).toBe(r.totalSellPkr / 3);
		// The total includes the visa, so the per-person figure does too.
		expect(r.visaSellPkr).toBeGreaterThan(0);
	});

	it('charges each visa line only for its own headcount and totals them', () => {
		const r = calculateQuotation({
			...base,
			pax: { adults: 4, children: 0, infants: 0 },
			visas: [
				{ visaType: 'Masar', costSar: 200, sellSar: 300, persons: 2 },
				{ visaType: 'Non-Masar', costSar: 150, sellSar: 220, persons: 2 }
			]
		});
		// 2×300 + 2×220 = 1040 SAR → ×75 PKR.
		expect(r.visaSellPkr).toBe((300 * 2 + 220 * 2) * 75);
		const visaLines = r.lines.filter((l) => l.line_type === 'visa');
		expect(visaLines.map((l) => l.quantity)).toEqual([2, 2]);
	});

	it('adds other services as their own PKR total, honouring the line currency', () => {
		const r = calculateQuotation({
			...base,
			pax: { adults: 2, children: 0, infants: 0 },
			otherServices: [
				{ label: 'Polio certificate', currency: 'PKR', costSar: 1000, sellSar: 1500, qty: 2 }
			]
		});
		expect(r.otherSellPkr).toBe(3000); // 1500 × 2, no conversion
		expect(r.lines.find((l) => l.line_type === 'other')?.label).toBe('Polio certificate');
	});

	it('converts USD lines via the USD rate and keeps the SAR subtotal separate', () => {
		const r = calculateQuotation({
			roe: 75,
			usd: 280,
			pax: { adults: 2, children: 0, infants: 0 },
			hotels: [
				// SAR stay: 250*1*5 = 1250 SAR
				{
					city: 'Makkah',
					name: 'Hilton',
					nights: 5,
					rooms: [{ label: 'Double', occupancy: 2, qty: 1, costSar: 200, sellSar: 250 }]
				},
				// USD stay (Umrah Plus, Baku): 100*1*3 = 300 USD
				{
					city: 'Baku',
					name: 'Fairmont',
					currency: 'USD',
					nights: 3,
					rooms: [{ label: 'Double', occupancy: 2, qty: 1, costSar: 80, sellSar: 100 }]
				}
			],
			transfers: [],
			visa: null,
			tickets: null
		});
		expect(r.sarSell).toBe(1250);
		expect(r.usdSell).toBe(300);
		// total sell PKR = 1250*75 + 300*280 = 93750 + 84000 = 177750
		expect(r.totalSellPkr).toBe(177750);
	});

	it('prices multiple visas (mixed currency) as their own total, not in the land subtotals', () => {
		const r = calculateQuotation({
			roe: 75,
			usd: 280,
			pax: { adults: 2, children: 0, infants: 0 },
			hotels: [],
			transfers: [],
			visas: [
				{ visaType: 'Umrah', costSar: 180, sellSar: 220 }, // SAR, per person
				{ visaType: 'Azerbaijan', currency: 'USD', costSar: 40, sellSar: 50 } // USD, per person
			],
			tickets: null
		});
		const visaLines = r.lines.filter((l) => l.line_type === 'visa');
		expect(visaLines).toHaveLength(2);
		// Visa stays OUT of the SAR/USD land subtotals — it's a separate PKR total.
		expect(r.sarSell).toBe(0);
		expect(r.usdSell).toBe(0);
		expect(r.visaSellPkr).toBe(220 * 2 * 75 + 50 * 2 * 280);
		// Grand total is unchanged by where visa is bucketed.
		expect(r.totalSellPkr).toBe(440 * 75 + 100 * 280);
	});

	it('staff breakdown reconciles: land + tickets + visa + other == total', () => {
		const r = calculateQuotation({
			roe: 78,
			usd: 280,
			pax: { adults: 6, children: 0, infants: 0 },
			hotels: [
				{
					city: 'Makkah',
					name: 'A',
					nights: 4,
					rooms: [{ label: 'Quad', occupancy: 4, qty: 1, costSar: 400, sellSar: 490 }]
				},
				{
					city: 'Baku',
					name: 'B',
					currency: 'USD',
					nights: 2,
					rooms: [{ label: 'Double', occupancy: 2, qty: 1, costSar: 80, sellSar: 100 }]
				}
			],
			transfers: [
				{
					vehicleType: '7-seater',
					route: 'A → B',
					currency: 'PKR',
					costSar: 5000,
					sellSar: 7000,
					vehicles: 1
				}
			],
			visas: [{ visaType: 'Umrah', costSar: 450, sellSar: 550 }],
			otherServices: [{ label: 'Polio', currency: 'PKR', costSar: 0, sellSar: 1500, qty: 6 }],
			tickets: {
				airlineName: 'X',
				adultCost: 120000,
				adultSell: 145000,
				childCost: 0,
				childSell: 0,
				infantCost: 0,
				infantSell: 0
			}
		});
		// Every line the staff breakdown lists, summed, must equal the grand total.
		const reconciled =
			r.sarSell * 78 +
			r.usdSell * 280 +
			r.pkrLandSell +
			r.ticketsSellPkr +
			r.visaSellPkr +
			r.otherSellPkr;
		expect(reconciled).toBeCloseTo(r.totalSellPkr, 2);
		// Visa is its own total, not folded into the SAR subtotal.
		expect(r.sarSell).toBe(490 * 4); // hotel only, no visa
		expect(r.visaSellPkr).toBe(550 * 6 * 78);
	});

	it('splits one passenger type into multiple fare tiers and sums them', () => {
		// 12 adults on the same flight: 1 @ 144000 + 11 @ 155000.
		const r = calculateQuotation({
			...base,
			pax: { adults: 12, children: 0, infants: 0 },
			hotels: [],
			transfers: [],
			visa: null,
			tickets: {
				airlineName: 'Saudia',
				adultCost: 0,
				adultSell: 0,
				childCost: 0,
				childSell: 0,
				infantCost: 0,
				infantSell: 0,
				adultTiers: [
					{ count: 1, cost: 140000, sell: 144000 },
					{ count: 11, cost: 150000, sell: 155000 }
				]
			}
		});
		// One ticket line per tier.
		const ticketLines = r.lines.filter((l) => l.line_type === 'ticket');
		expect(ticketLines).toHaveLength(2);
		expect(ticketLines.map((l) => l.quantity)).toEqual([1, 11]);
		// sell: 1×144000 + 11×155000 = 1,849,000
		expect(r.ticketsSellPkr).toBe(1 * 144000 + 11 * 155000);
		expect(r.ticketsCostPkr).toBe(1 * 140000 + 11 * 150000);
		expect(r.totalSellPkr).toBe(1 * 144000 + 11 * 155000);
	});

	it('falls back to the single fare × pax count when a type has no tiers', () => {
		// Empty/absent tier arrays must behave exactly like the legacy single fare.
		const withTiers = calculateQuotation({
			...base,
			pax: { adults: 4, children: 0, infants: 0 },
			hotels: [],
			transfers: [],
			visa: null,
			tickets: {
				airlineName: 'Saudia',
				adultCost: 150000,
				adultSell: 180000,
				childCost: 0,
				childSell: 0,
				infantCost: 0,
				infantSell: 0,
				adultTiers: []
			}
		});
		expect(withTiers.ticketsSellPkr).toBe(180000 * 4);
		expect(withTiers.lines.filter((l) => l.line_type === 'ticket')).toHaveLength(1);
	});

	it('handles an empty quotation as zero', () => {
		const r = calculateQuotation({
			roe: 75,
			pax: { adults: 1, children: 0, infants: 0 },
			hotels: [],
			transfers: [],
			visa: null,
			tickets: null
		});
		expect(r.totalSellPkr).toBe(0);
		expect(r.lines).toHaveLength(0);
	});
});

describe('price modes', () => {
	it('normalizes ticked modes into display order and never returns none', () => {
		expect(normalizePriceModes(['total', 'by_type'])).toEqual(['by_type', 'total']);
		expect(normalizePriceModes(['nonsense'])).toEqual(['per_head']);
		expect(normalizePriceModes(null)).toEqual(['per_head']);
		expect(normalizePriceModes([])).toEqual(['per_head']);
	});
});

describe('perPersonByType (advanced per-person)', () => {
	// 2 adults + 1 child, ROE 75. Hotels 2,000 + 1,200 SAR, transfer 350 SAR,
	// visa 500 SAR each, tickets 180k adult / 140k child.
	const family: QuotationInput = {
		roe: 75,
		pax: { adults: 2, children: 1, infants: 0 },
		hotels: [
			{
				city: 'Makkah',
				name: 'A',
				nights: 5,
				rooms: [{ label: 'Double', occupancy: 2, qty: 1, costSar: 0, sellSar: 400 }]
			},
			{
				city: 'Madinah',
				name: 'B',
				nights: 4,
				rooms: [{ label: 'Double', occupancy: 2, qty: 1, costSar: 0, sellSar: 300 }]
			}
		],
		transfers: [
			{ vehicleType: '7-seater', route: 'Airport → Makkah', costSar: 0, sellSar: 350, vehicles: 1 }
		],
		visa: { visaType: 'Umrah', costSar: 0, sellSar: 500 },
		tickets: {
			airlineName: 'Saudia',
			adultCost: 0,
			adultSell: 180000,
			childCost: 0,
			childSell: 140000,
			infantCost: 0,
			infantSell: 0
		}
	};
	const r = calculateQuotation(family);

	it('charges shared costs to adults only by default; children pay visa + own ticket', () => {
		expect(r.totalSellPkr).toBe(878750);
		const s = perPersonByType(r, family.pax, { roe: 75 }, { child: [], infant: [] });
		expect(s.buckets.hotels).toBe(240000);
		expect(s.buckets.transfers).toBe(26250);
		expect(s.buckets.visa).toBe(112500);
		expect(s.adult).toBe(133125 + 37500 + 180000); // 350,625
		expect(s.child).toBe(37500 + 140000); // 177,500
		expect(s.infant).toBeNull();
		expect(s.adult! * 2 + s.child!).toBe(r.totalSellPkr);
	});

	it('a child ticked to share hotels pays an equal hotel share', () => {
		const s = perPersonByType(r, family.pax, { roe: 75 }, { child: ['hotels'], infant: [] });
		// hotels 240,000 ÷ 3 = 80,000 each; transfers 26,250 ÷ 2 adults
		expect(s.child).toBe(80000 + 37500 + 140000);
		expect(s.adult).toBe(80000 + 13125 + 37500 + 180000);
		expect(s.adult! * 2 + s.child!).toBe(r.totalSellPkr);
	});

	it('infants pay visa (adult rate) and their own fare; other services split like hotels', () => {
		const input: QuotationInput = {
			...family,
			pax: { adults: 2, children: 0, infants: 1 },
			tickets: { ...family.tickets!, infantSell: 30000 },
			otherServices: [{ label: 'Insurance', costSar: 0, sellSar: 6000, qty: 1 }]
		};
		const res = calculateQuotation(input);
		const s = perPersonByType(res, input.pax, { roe: 75 }, { child: [], infant: ['other'] });
		expect(s.infant).toBe(37500 + 30000 + 2000);
		expect(s.adult! * 2 + s.infant!).toBe(res.totalSellPkr);
	});

	it('with no adults, shared costs fall back to everyone so nothing is lost', () => {
		const pax = { adults: 0, children: 2, infants: 0 };
		const res = calculateQuotation({ ...family, pax });
		const s = perPersonByType(res, pax, { roe: 75 }, { child: [], infant: [] });
		expect(s.adult).toBeNull();
		expect(s.child! * 2).toBe(res.totalSellPkr);
	});

	it('converts USD hotels at the USD rate and stays within a paisa per head', () => {
		const pax = { adults: 3, children: 0, infants: 0 };
		const input: QuotationInput = {
			...family,
			usd: 280,
			pax,
			hotels: [
				{
					...family.hotels[0]!,
					currency: 'USD',
					rooms: [{ label: 'Triple', occupancy: 3, qty: 1, costSar: 0, sellSar: 101 }]
				}
			]
		};
		const res = calculateQuotation(input);
		const s = perPersonByType(res, pax, { roe: 75, usd: 280 }, { child: [], infant: [] });
		expect(s.buckets.hotels).toBe(101 * 5 * 280);
		expect(Math.abs(s.adult! * 3 - res.totalSellPkr)).toBeLessThanOrEqual(0.03);
	});
});
