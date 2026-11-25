/**
 * Workspaces and their members. A workspace accumulates documents, chats and
 * reports in one context; deleting it cascades to all of them.
 *
 * @module
 */

import { index, pgEnum, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';
import { createdAt, id, updatedAt } from './columns';

/** `deleting` while the workspace's S3 objects and rows are being removed. */
export const workspaceStatus = pgEnum('workspace_status', ['active', 'deleting']);

/** A member's role. Only `owner` is used today. */
export const workspaceRole = pgEnum('workspace_role', ['owner', 'admin', 'member', 'viewer']);

export const workspaces = pgTable(
	'workspaces',
	{
		id: id(),
		ownerId: text('owner_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		status: workspaceStatus('status').default('active').notNull(),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	table => [index('workspaces_owner_id_idx').on(table.ownerId)]
);

export const workspaceMembers = pgTable(
	'workspace_members',
	{
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		role: workspaceRole('role').notNull(),
		createdAt: createdAt(),
	},
	table => [primaryKey({ columns: [table.workspaceId, table.userId] }), index('workspace_members_user_id_idx').on(table.userId)]
);
