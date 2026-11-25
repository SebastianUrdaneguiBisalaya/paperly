/**
 * The report registry: every block and inline type a report may hold.
 *
 * @module
 */

import { type BlockRegistry, createRegistry, headingBlock, paragraphBlock } from '@useblocknotes/core';
import { chartBlock } from '../blocks/chart';
import { citationInline } from '../blocks/citation';
import { tableBlock } from '../blocks/table';

/** Block types of a report: `heading` (levels 1 to 3), `paragraph`, `table` and `chart`. */
export const REPORT_BLOCKS = [headingBlock, paragraphBlock, tableBlock, chartBlock];

/** Inline element types of a report: `citation`. */
export const REPORT_INLINES = [citationInline];

/**
 * The report registry, created once at module load. `createRegistry` only
 * throws for duplicated or reserved types, a programming error that fails at
 * import time instead of at runtime.
 */
export const reportRegistry: BlockRegistry = createRegistry({ blocks: REPORT_BLOCKS, inlines: REPORT_INLINES });
