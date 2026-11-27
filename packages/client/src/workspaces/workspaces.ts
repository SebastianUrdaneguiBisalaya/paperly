/**
 * Queries and mutations of `/api/workspaces`.
 *
 * @module
 */

import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { requestApi, unwrap } from '../api/request';

/** A workspace of the session user, as `/api/workspaces` sends it. */
export const workspaceSchema = z
	.object({
		createdAt: z.coerce.date(),
		id: z.string(),
		name: z.string(),
		/** The session user's role in it. */
		role: z.enum(['owner', 'admin', 'member', 'viewer']),
	})
	.readonly();

/** A workspace of the session user. */
export type WorkspaceSummary = z.infer<typeof workspaceSchema>;

const workspacesSchema = z.array(workspaceSchema).readonly();

/** Query keys of the workspaces; invalidating `all` refetches every workspaces query. */
export const workspaceKeys = {
	all: ['workspaces'] as const,
	list: () => [...workspaceKeys.all, 'list'] as const,
};

/** The session user's workspaces (`GET /api/workspaces`). */
export function workspacesQuery() {
	return queryOptions({
		queryFn: async ({ signal }) => unwrap(await requestApi('/api/workspaces', workspacesSchema, { signal })),
		queryKey: workspaceKeys.list(),
	});
}

/** Creates a workspace (`POST /api/workspaces`) and refetches the workspaces before it settles. */
export function useCreateWorkspace() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (name: string) =>
			unwrap(await requestApi('/api/workspaces', workspaceSchema, { body: JSON.stringify({ name }), headers: { 'Content-Type': 'application/json' }, method: 'POST' })),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: workspaceKeys.all }),
	});
}

/** Renames a workspace (`PATCH /api/workspaces/[workspaceId]`) and refetches the workspaces before it settles. */
export function useRenameWorkspace() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async ({ name, workspaceId }: { readonly name: string; readonly workspaceId: string }) =>
			unwrap(
				await requestApi(`/api/workspaces/${encodeURIComponent(workspaceId)}`, workspaceSchema, {
					body: JSON.stringify({ name }),
					headers: { 'Content-Type': 'application/json' },
					method: 'PATCH',
				})
			),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: workspaceKeys.all }),
	});
}

const deletedWorkspaceSchema = z.object({ id: z.string() }).readonly();

/**
 * Deletes a workspace with its documents, chats and reports
 * (`DELETE /api/workspaces/[workspaceId]`) and refetches the workspaces before it settles.
 */
export function useDeleteWorkspace() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (workspaceId: string) => unwrap(await requestApi(`/api/workspaces/${encodeURIComponent(workspaceId)}`, deletedWorkspaceSchema, { method: 'DELETE' })),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: workspaceKeys.all }),
	});
}

/**
 * Whether the plan allows the user another workspace. The plan counts the
 * workspaces the user owns (`checkQuota`).
 *
 * @param workspaces - The user's workspaces.
 * @param maxWorkspaces - The plan's limit; `null` when unknown, which allows it (the server still checks).
 */
export function canCreateWorkspace(workspaces: readonly WorkspaceSummary[], maxWorkspaces: number | null): boolean {
	if (maxWorkspaces === null) return true;
	return workspaces.filter(workspace => workspace.role === 'owner').length < maxWorkspaces;
}
