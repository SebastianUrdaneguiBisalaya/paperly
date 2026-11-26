/**
 * The structured output asked from the revision model: one flat element per
 * operation, every field required, so providers with strict JSON schemas
 * accept it. `toOperation` maps each element to a block operation.
 *
 * @module
 */

import { z } from 'zod';

/** One operation as the model writes it. */
export const revisionElementSchema = z.object({
	/** For `insert` and `move`: the block to place it after; `""` for the start of the report. */
	afterId: z.string(),
	/** For `update`, `delete` and `move`: the target block id from the outline; `""` for `insert`. */
	blockId: z.string(),
	/** For `table` and `chart`: their props as JSON; `""` otherwise. */
	data: z.string(),
	/** For `heading`: 1 to 3. */
	level: z.int(),
	op: z.enum(['insert', 'update', 'delete', 'move']),
	/** For `paragraph`: the numbers of the sources it relies on. */
	sources: z.array(z.int()),
	/** For `heading` and `paragraph`: the plain text. */
	text: z.string(),
	/** For `insert` and `update`: the block type. */
	type: z.enum(['heading', 'paragraph', 'table', 'chart']),
});

/** One operation as the model writes it. */
export type RevisionElement = z.output<typeof revisionElementSchema>;
