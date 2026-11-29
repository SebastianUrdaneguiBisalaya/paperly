/**
 * Mutation of `/api/tour`: marks the product tour as seen.
 *
 * @module
 */

import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { requestApi, unwrap } from '../api/request';

/** The session user's product tour, as `/api/tour` sends it. */
export const tourSchema = z.discriminatedUnion('seen', [z.object({ seen: z.literal(false) }).readonly(), z.object({ seen: z.literal(true), seenAt: z.coerce.date() }).readonly()]);

/** The session user's product tour. */
export type Tour = z.infer<typeof tourSchema>;

/** Marks the product tour as seen (`POST /api/tour`), once it is finished or skipped. */
export function useCompleteTour() {
	return useMutation({
		mutationFn: async () => unwrap(await requestApi('/api/tour', tourSchema, { method: 'POST' })),
	});
}
