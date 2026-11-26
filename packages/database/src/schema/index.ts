/**
 * Every Drizzle table of the application. Paperly's own tables live in one
 * file per feature and are picked up by `bun run db:generate` automatically.
 *
 * Better Auth tables live in `auth.ts`, which is generated: do not edit it by hand.
 *
 * @module
 */

export * from './ai';
export * from './auth';
export * from './billing';
export * from './chat';
export * from './documents';
export * from './profiles';
export * from './rag';
export * from './reports';
export * from './workspaces';
