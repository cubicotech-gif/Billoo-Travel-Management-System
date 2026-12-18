import { describe, expect, it } from 'vitest';
import { hasLegs, legDatesFromStays, sameLegs, stopCity, syncLegs } from './legs';

const stays = [
	{ city: 'Makkah', checkIn: '2027-01-10', checkOut: '2027-01-15' },
	{ city: 'Madinah', checkIn: '2027-01-15', checkOut: '2027-01-19' }
];

describe('transport legs', () => {
	it('only routes with 3+ stops have legs', () => {
		expect(hasLegs('Jeddah → Makkah')).toBe(false);
		expect(hasLegs('Makkah → Madinah → Makkah')).toBe(true);
	});

	it('finds the city of a stop', () => {
		expect(stopCity('Jeddah Airport')).toBe('jeddah');
		expect(stopCity('Makkah Hotel')).toBe('makkah');
		expect(stopCity('Madinah Airport')).toBe('madinah');
		expect(stopCity('Somewhere')).toBeNull();
	});

	it('dates a Jeddah-in / Madinah-out trip from the hotel stays', () => {
		expect(
			legDatesFromStays('Jeddah Airport → Makkah Hotel → Madinah Hotel → Madinah Airport', stays)
		).toEqual(['2027-01-10', '2027-01-15', '2027-01-19']);
	});

	it('dates a Madinah-in / Jeddah-out trip', () => {
		const rev = [
			{ city: 'Madinah', checkIn: '2027-02-01', checkOut: '2027-02-05' },
			{ city: 'Makkah', checkIn: '2027-02-05', checkOut: '2027-02-10' }
		];
		expect(
			legDatesFromStays('Madinah Airport → Madinah Hotel → Makkah Hotel → Jeddah Airport', rev)
		).toEqual(['2027-02-01', '2027-02-05', '2027-02-10']);
	});

	it('handles a return visit (Makkah → Madinah → Makkah) and missing stays', () => {
		const back = [...stays, { city: 'Makkah', checkIn: '2027-01-19', checkOut: '2027-01-22' }];
		expect(
			legDatesFromStays(
				'Jeddah Airport → Makkah Hotel → Madinah Hotel → Makkah Hotel → Jeddah Airport',
				back
			)
		).toEqual(['2027-01-10', '2027-01-15', '2027-01-19', '2027-01-22']);
		expect(legDatesFromStays('Makkah → Madinah → Makkah', [])).toEqual(['', '']);
	});

	it('keeps entered dates on unchanged legs and fills new ones', () => {
		const route = 'Jeddah Airport → Makkah Hotel → Madinah Hotel → Madinah Airport';
		const first = syncLegs(route, [], stays);
		expect(first.map((l) => [l.from, l.to])).toEqual([
			['Jeddah Airport', 'Makkah Hotel'],
			['Makkah Hotel', 'Madinah Hotel'],
			['Madinah Hotel', 'Madinah Airport']
		]);
		const edited = first.map((l, i) => (i === 1 ? { ...l, date: '2027-01-16', time: '09:00' } : l));
		const again = syncLegs(route, edited, stays);
		expect(again[1]).toEqual({
			from: 'Makkah Hotel',
			to: 'Madinah Hotel',
			date: '2027-01-16',
			time: '09:00'
		});
		expect(sameLegs(again, edited)).toBe(true);
		expect(syncLegs('Jeddah → Makkah', edited, stays)).toEqual([]);
	});
});
