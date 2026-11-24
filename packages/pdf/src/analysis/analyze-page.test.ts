import { describe, expect, test } from 'bun:test';
import { coverage } from '../operators/painted-images';
import { countCharacters } from './analyze-page';

describe('countCharacters', () => {
	test('ignores whitespace and counts invalid characters', () => {
		expect(countCharacters(['Hola mundo'])).toEqual({ invalid: 0, total: 9 });
		expect(countCharacters([' ok', '�'])).toEqual({ invalid: 3, total: 5 });
		expect(countCharacters(['', '   '])).toEqual({ invalid: 0, total: 0 });
	});
});

describe('coverage', () => {
	const page = [0, 0, 600, 800];

	test('measures the page fraction covered by the transformed unit square', () => {
		expect(coverage([600, 0, 0, 800, 0, 0], page)).toBe(1);
		expect(coverage([300, 0, 0, 400, 0, 0], page)).toBe(0.25);
	});

	test('clips images that overflow the page', () => {
		expect(coverage([1200, 0, 0, 1600, -300, -400], page)).toBe(1);
		expect(coverage([600, 0, 0, 800, 300, 0], page)).toBe(0.5);
	});

	test('handles rotated and flipped images', () => {
		expect(coverage([0, 800, -600, 0, 600, 0], page)).toBe(1);
		expect(coverage([600, 0, 0, -800, 0, 800], page)).toBe(1);
	});
});
