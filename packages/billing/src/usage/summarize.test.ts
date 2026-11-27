import { describe, expect, test } from 'bun:test';
import { summarizeUsage } from './summarize';

const period = { end: new Date('2026-12-01T10:00:00Z'), start: new Date('2026-11-01T10:00:00Z') };
const zeros = { chat: 0, embedding: 0, figure: 0, report: 0, vision: 0 };

describe('summarizeUsage', () => {
	test('totals each feature, and the features add up to the used credits', () => {
		const summary = summarizeUsage(
			[
				{ credits: 0.1, date: '2026-11-01', feature: 'chat' },
				{ credits: 0.2, date: '2026-11-02', feature: 'chat' },
				{ credits: 1.5, date: '2026-11-02', feature: 'vision' },
			],
			period,
			new Date('2026-11-03T12:00:00Z')
		);
		expect(summary.byFeature).toEqual({ ...zeros, chat: 0.3, vision: 1.5 });
		expect(summary.used).toBe(1.8);
	});

	test('has every day of the period up to today, with zeros on days without usage', () => {
		const summary = summarizeUsage([{ credits: 2, date: '2026-11-02', feature: 'report' }], period, new Date('2026-11-03T12:00:00Z'));
		expect(summary.byDay).toEqual([
			{ credits: zeros, date: '2026-11-01', total: 0 },
			{ credits: { ...zeros, report: 2 }, date: '2026-11-02', total: 2 },
			{ credits: zeros, date: '2026-11-03', total: 0 },
		]);
	});

	test('stops at the end of the period', () => {
		const summary = summarizeUsage([], period, new Date('2027-01-15T00:00:00Z'));
		expect(summary.byDay.at(0)?.date).toBe('2026-11-01');
		expect(summary.byDay.at(-1)?.date).toBe('2026-12-01');
		expect(summary.byDay).toHaveLength(31);
	});

	test('is all zeros without usage', () => {
		const summary = summarizeUsage([], period, new Date('2026-11-01T12:00:00Z'));
		expect(summary).toEqual({ byDay: [{ credits: zeros, date: '2026-11-01', total: 0 }], byFeature: zeros, period, used: 0 });
	});
});
