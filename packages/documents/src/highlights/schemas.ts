/**
 * Zod schemas of the highlight route.
 *
 * @module
 */

import { z } from 'zod';

/** Most blocks one citation highlight can ask for. */
export const MAX_HIGHLIGHT_BLOCKS = 100;

/** Query of a citation highlight: the cited block ids, comma-separated (`?blockIds=b1,b2`). */
export const highlightQuerySchema = z.object({
	blockIds: z
		.string()
		.transform(value => [...new Set(value.split(',').map(id => id.trim()))].filter(id => id.length > 0))
		.pipe(z.array(z.string()).min(1).max(MAX_HIGHLIGHT_BLOCKS)),
});
