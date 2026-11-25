/**
 * Figure blocks reference their asset by id until ingestion uploads it; this
 * swaps the id for the S3 key.
 *
 * @module
 */

import type { Block } from '@paperly/blocks';

/**
 * Replaces the `assetKey` of figure blocks with the key of the uploaded asset.
 * Figures whose asset was not uploaded keep their key.
 *
 * @param blocks - The unit's blocks.
 * @param keys - S3 key of each uploaded asset, by asset id.
 */
export function withAssetKeys(blocks: readonly Block[], keys: ReadonlyMap<string, string>): Block[] {
	return blocks.map(block => {
		if (block.type !== 'figure') return block;
		const key = keys.get(block.assetKey);
		return key ? { ...block, assetKey: key } : block;
	});
}
