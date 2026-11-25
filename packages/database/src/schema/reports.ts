/**
 * Text reports generated from a workspace and exported to PDF.
 *
 * @module
 */

import { index, jsonb, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';
import { createdAt, id, updatedAt } from './columns';
import { workspaces } from './workspaces';

export const reportStatus = pgEnum('report_status', ['generating', 'rendering', 'ready', 'failed']);

export const reports = pgTable(
	'reports',
	{
		id: id(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		createdBy: uuid('created_by')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		title: text('title').notNull(),
		status: reportStatus('status').default('generating').notNull(),
		/** The report's structured content; `null` until generated. Its shape is defined by the report feature. */
		content: jsonb('content'),
		/** S3 key of the rendered PDF; `null` until rendered. */
		storageKey: text('storage_key').unique(),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	table => [index('reports_workspace_id_idx').on(table.workspaceId, table.createdAt)]
);
