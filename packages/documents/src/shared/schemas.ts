/**
 * Zod schemas shared by the document routes.
 *
 * @module
 */

import { z } from 'zod';

/** `[workspaceId]/documents/[documentId]` route segments. Malformed ids are answered with 404 by `requireWorkspaceAccess` and the package functions. */
export const documentParamsSchema = z.object({ documentId: z.string(), workspaceId: z.string() });
