import { describe, expect, test } from 'bun:test';
import { selectedLines } from './selection';

describe('selectedLines', () => {
	test('counts the non-empty lines and trims them', () => {
		expect(selectedLines('  Revenue grew 12%\n\n in Q3 \n')).toEqual({ lines: 2, text: 'Revenue grew 12%\nin Q3' });
	});

	test('is null for a selection of whitespace only', () => {
		expect(selectedLines(' \n\t\n')).toBeNull();
	});
});
