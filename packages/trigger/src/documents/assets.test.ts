import { describe, expect, test } from 'bun:test';
import type { Block } from '@paperly/blocks';
import { withAssetKeys } from './assets';

describe('withAssetKeys', () => {
	test('points figures to their uploaded asset and leaves other blocks untouched', () => {
		const blocks: Block[] = [
			{ content: [{ text: 'Intro' }], id: 'p1-b0', page: 1, type: 'paragraph' },
			{ assetKey: 'p1-i0', description: '', id: 'p1-b1', page: 1, type: 'figure' },
			{ assetKey: 'p1-i9', description: '', id: 'p1-b2', page: 1, type: 'figure' },
		];

		const result = withAssetKeys(blocks, new Map([['p1-i0', 'private/workspaces/w/documents/d/tmp/assets/p1-i0.png']]));

		expect(result[0]).toBe(blocks[0]);
		expect(result[1]).toMatchObject({ assetKey: 'private/workspaces/w/documents/d/tmp/assets/p1-i0.png', id: 'p1-b1' });
		expect(result[2]).toMatchObject({ assetKey: 'p1-i9' });
	});
});
