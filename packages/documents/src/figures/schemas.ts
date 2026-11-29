/**
 * Zod schemas of the figures route.
 *
 * @module
 */

import { z } from 'zod';

/** Query of the figures of a page: `?page=4`. */
export const figuresQuerySchema = z.object({ page: z.coerce.number().int().min(1) });
