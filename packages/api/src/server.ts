/**
 * `@paperly/api/server`: the route wrapper for Next.js API routes. Server only.
 *
 * @example
 * ```ts
 * // app/api/me/route.ts
 * import { apiSuccess } from '@paperly/api';
 * import { route } from '@paperly/api/server';
 *
 * export const GET = route({ auth: 'account', handler: async ({ session }) => apiSuccess({ id: session.user.id }) });
 * ```
 *
 * @module
 */

export { type RouteAuth, type RouteContext, type RouteHandler, type RouteInput, type RouteOptions, route } from './route/route';
