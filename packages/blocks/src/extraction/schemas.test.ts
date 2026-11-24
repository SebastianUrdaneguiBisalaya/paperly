import { describe, expect, test } from 'bun:test';
import { extractedUnitSchema, extractionSourceSchema } from './schemas';

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
const paragraph = (page: number) => ({ id: `p${page}-b0`, page, type: 'paragraph', content: [{ text: 'Hi' }] });

describe('extractedUnitSchema', () => {
	test('accepts a unit with blocks and assets', () => {
		const result = extractedUnitSchema.safeParse({
			unit: 2,
			blocks: [paragraph(2), { id: 'p2-b1', page: 2, type: 'figure', assetKey: 'p2-i0', description: '' }],
			needsVision: null,
			assets: [{ id: 'p2-i0', png, width: 10, height: 10 }],
		});
		expect(result.success).toBe(true);
	});

	test('accepts a unit that needs vision and has no blocks', () => {
		expect(extractedUnitSchema.safeParse({ unit: 1, blocks: [], needsVision: png, assets: [] }).success).toBe(true);
	});

	test('rejects blocks from another unit', () => {
		expect(extractedUnitSchema.safeParse({ unit: 1, blocks: [paragraph(2)], needsVision: null, assets: [] }).success).toBe(false);
	});

	test('rejects a unit with both blocks and needsVision', () => {
		expect(extractedUnitSchema.safeParse({ unit: 1, blocks: [paragraph(1)], needsVision: png, assets: [] }).success).toBe(false);
	});

	test('rejects empty PNG bytes and non-positive units', () => {
		expect(extractedUnitSchema.safeParse({ unit: 1, blocks: [], needsVision: new Uint8Array(), assets: [] }).success).toBe(false);
		expect(extractedUnitSchema.safeParse({ unit: 0, blocks: [], needsVision: null, assets: [] }).success).toBe(false);
	});
});

describe('extractionSourceSchema', () => {
	test('accepts bytes or an http(s) URL', () => {
		expect(extractionSourceSchema.safeParse({ data: png }).success).toBe(true);
		expect(extractionSourceSchema.safeParse({ url: 'https://bucket.s3.amazonaws.com/doc.pdf' }).success).toBe(true);
	});

	test('rejects empty bytes and other protocols', () => {
		expect(extractionSourceSchema.safeParse({ data: new Uint8Array() }).success).toBe(false);
		expect(extractionSourceSchema.safeParse({ url: 'file:///etc/passwd' }).success).toBe(false);
	});
});
