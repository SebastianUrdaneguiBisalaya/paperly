/**
 * Workspaces of the session user: list, create, rename and delete. Every
 * function that takes a {@link WorkspaceAccess} expects it from
 * `requireWorkspaceAccess`, and filters by its `workspaceId`.
 *
 * @module
 */

import type { WorkspaceAccess, WorkspaceRole } from '@paperly/auth';
import { checkQuota } from '@paperly/billing';
import { db } from '@paperly/database';
import { workspaceMembers, workspaces } from '@paperly/database/schema';
import type { CleanupTask } from '@paperly/trigger/contracts';
import { idempotencyKeys, tasks } from '@trigger.dev/sdk';
import { and, asc, eq } from 'drizzle-orm';
import { attempt, failure, fromBilling, success, type WorkspaceResult } from '../errors';

/** A workspace as listed to one of its members. */
export interface Workspace {
	readonly createdAt: Date;
	readonly id: string;
	readonly name: string;
	/** The caller's role in it. */
	readonly role: WorkspaceRole;
}

const columns = { createdAt: workspaces.createdAt, id: workspaces.id, name: workspaces.name, role: workspaceMembers.role };

/**
 * The active workspaces the user is a member of, oldest first.
 *
 * @param userId - The session user's id; never from the client.
 */
export async function listWorkspaces(userId: string): Promise<WorkspaceResult<readonly Workspace[]>> {
	return await attempt('database_error', 'Could not list workspaces.', () =>
		db
			.select(columns)
			.from(workspaceMembers)
			.innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
			.where(and(eq(workspaceMembers.userId, userId), eq(workspaces.status, 'active')))
			.orderBy(asc(workspaces.createdAt))
	);
}

/**
 * Creates a workspace owned by the user, if the plan allows another one.
 *
 * @param userId - The session user's id; never from the client.
 * @param name - The validated name.
 * @returns The workspace, `quota_exceeded`, or a `billing_error` / `database_error`.
 */
export async function createWorkspace(userId: string, name: string): Promise<WorkspaceResult<Workspace>> {
	const quota = await checkQuota(userId, { kind: 'create_workspace' });
	if (!quota.ok) return fromBilling(quota.error);

	return await attempt('database_error', 'Could not create the workspace.', () =>
		db.transaction(async tx => {
			const [workspace] = await tx.insert(workspaces).values({ name, ownerId: userId }).returning({ createdAt: workspaces.createdAt, id: workspaces.id, name: workspaces.name });
			if (!workspace) throw new Error('The workspace insert returned no row.');
			await tx.insert(workspaceMembers).values({ role: 'owner', userId, workspaceId: workspace.id });
			const role: WorkspaceRole = 'owner';
			return { ...workspace, role };
		})
	);
}

/**
 * Renames a workspace.
 *
 * @param access - From `requireWorkspaceAccess(..., 'workspace:update')`.
 * @param name - The validated name.
 */
export async function renameWorkspace(access: WorkspaceAccess, name: string): Promise<WorkspaceResult<Workspace>> {
	const updated = await attempt('database_error', 'Could not rename the workspace.', () =>
		db
			.update(workspaces)
			.set({ name })
			.where(and(eq(workspaces.id, access.workspaceId), eq(workspaces.status, 'active')))
			.returning({ createdAt: workspaces.createdAt, id: workspaces.id, name: workspaces.name })
	);
	if (!updated.ok) return updated;
	const [workspace] = updated.data;
	if (!workspace) return failure('not_found', 'Workspace not found.');
	return success({ ...workspace, role: access.role });
}

/**
 * Deletes a workspace: marks it `deleting` (it disappears for every member),
 * triggers `cleanup` for its S3 objects, then deletes its rows (cascading to
 * documents, chats and reports). If `cleanup` cannot be triggered, the
 * workspace becomes `active` again and nothing is deleted.
 *
 * @param access - From `requireWorkspaceAccess(..., 'workspace:delete')`.
 */
export async function deleteWorkspace(access: WorkspaceAccess): Promise<WorkspaceResult<{ readonly id: string }>> {
	return await removeWorkspace(access.workspaceId);
}

/**
 * Deletes every workspace the user owns, in any status, like
 * {@link deleteWorkspace}; stops at the first failure. Used when the account
 * is deleted: the rows would cascade, but the S3 objects need `cleanup`.
 *
 * @param userId - The session user's id; never from the client.
 * @returns The ids of the deleted workspaces.
 */
export async function deleteOwnedWorkspaces(userId: string): Promise<WorkspaceResult<readonly string[]>> {
	const owned = await attempt('database_error', 'Could not list the owned workspaces.', () => db.select({ id: workspaces.id }).from(workspaces).where(eq(workspaces.ownerId, userId)));
	if (!owned.ok) return owned;
	const deleted: string[] = [];
	for (const { id } of owned.data) {
		const removed = await removeWorkspace(id);
		if (!removed.ok) return removed;
		deleted.push(id);
	}
	return success(deleted);
}

/** Marks the workspace `deleting`, triggers `cleanup` for its S3 objects, then deletes its rows. */
async function removeWorkspace(workspaceId: string): Promise<WorkspaceResult<{ readonly id: string }>> {
	const marked = await attempt('database_error', 'Could not mark the workspace for deletion.', () => db.update(workspaces).set({ status: 'deleting' }).where(eq(workspaces.id, workspaceId)));
	if (!marked.ok) return marked;

	const triggered = await attempt('task_error', 'Could not trigger the workspace cleanup.', async () =>
		tasks.trigger<CleanupTask>('cleanup', { workspaceId }, { idempotencyKey: await idempotencyKeys.create(`cleanup-workspace-${workspaceId}`, { scope: 'global' }) })
	);
	if (!triggered.ok) {
		await attempt('database_error', 'Could not restore the workspace status.', () => db.update(workspaces).set({ status: 'active' }).where(eq(workspaces.id, workspaceId)));
		return triggered;
	}

	const deleted = await attempt('database_error', 'Could not delete the workspace.', () => db.delete(workspaces).where(eq(workspaces.id, workspaceId)));
	if (!deleted.ok) return deleted;
	return success({ id: workspaceId });
}
