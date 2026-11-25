/**
 * Zod schemas of the workspace routes.
 *
 * @module
 */

import { z } from 'zod';

/** `[workspaceId]` route segment. Invalid ids reach `requireWorkspaceAccess`, which answers 404. */
export const workspaceParamsSchema = z.object({ workspaceId: z.string() });

/** Body of create and rename. */
export const workspaceBodySchema = z.object({ name: z.string().trim().min(1).max(100) });
