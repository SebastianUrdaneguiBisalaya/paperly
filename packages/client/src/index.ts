/**
 * `@paperly/client`: the client data of the app with TanStack Query. One
 * folder per domain with its query keys, queries and mutations; every fetcher
 * reads the `@paperly/api` envelope and validates it with Zod. Queries and
 * mutations fail with a typed {@link ClientError}.
 *
 * @example
 * ```tsx
 * import { useCreateWorkspace, workspacesQuery } from '@paperly/client';
 * import { useQuery } from '@tanstack/react-query';
 *
 * const { data: workspaces } = useQuery(workspacesQuery());
 * const create = useCreateWorkspace(); // refetches workspacesQuery on success
 * create.mutate('Research', { onError: error => console.error(error.code) });
 * ```
 *
 * @packageDocumentation
 */

export { accountKeys, type Me, meQuery, meSchema } from './account/me';
export { ClientError, type ClientErrorCode } from './api/errors';
export { type ClientResult, readEnvelope, requestApi } from './api/request';
export { getQueryClient, makeQueryClient } from './query-client/query-client';
export { canCreateWorkspace, useCreateWorkspace, type WorkspaceSummary, workspaceKeys, workspaceSchema, workspacesQuery } from './workspaces/workspaces';
