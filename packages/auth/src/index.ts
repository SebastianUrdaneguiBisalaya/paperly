/**
 * `@paperly/auth`: Better Auth server for Paperly. Use `@paperly/auth/client` in the browser.
 *
 * @example
 * ```ts
 * // app/api/auth/[...all]/route.ts
 * import { auth } from '@paperly/auth';
 * import { toNextJsHandler } from 'better-auth/next-js';
 *
 * export const { GET, POST } = toNextJsHandler(auth);
 * ```
 *
 * @packageDocumentation
 */

export { type Auth, auth, type Session } from './auth';
