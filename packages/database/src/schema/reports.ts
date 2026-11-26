/**
 * Text reports generated from a workspace, edited by the user and the AI, and
 * exported to PDF.
 *
 * @module
 */

import type { Operation, ReportDocument } from '@paperly/report-blocks';
import { type AnyPgColumn, index, integer, jsonb, pgEnum, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';
import { createdAt, id, updatedAt } from './columns';
import { workspaces } from './workspaces';

/** `generating` until version 1 exists; `failed` when generation gave up. */
export const reportStatus = pgEnum('report_status', ['generating', 'ready', 'failed']);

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
		/** The version shown and edited; `null` until version 1 is generated. */
		currentVersionId: uuid('current_version_id').references((): AnyPgColumn => reportVersions.id, { onDelete: 'set null' }),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	table => [index('reports_workspace_id_idx').on(table.workspaceId, table.createdAt)]
);

/** What produced a version. */
export const reportVersionOrigin = pgEnum('report_version_origin', ['ai_generate', 'ai_revise', 'user_edit', 'restore']);

/**
 * Every version of a report, Git-like: each one is a commit on top of its
 * parent, with the full content snapshot and the operations that produced it.
 * History is never rewritten; restoring creates a new version.
 */
export const reportVersions = pgTable(
	'report_versions',
	{
		id: id(),
		reportId: uuid('report_id')
			.notNull()
			.references(() => reports.id, { onDelete: 'cascade' }),
		/** Incremental per report, from 1. */
		version: integer('version').notNull(),
		/** The version this one was committed on top of; `null` for version 1. */
		parentVersionId: uuid('parent_version_id').references((): AnyPgColumn => reportVersions.id, { onDelete: 'set null' }),
		/** The full report at this version. Validate it with `validateReport` from `@paperly/report-blocks` before writing. */
		content: jsonb('content').$type<ReportDocument>().notNull(),
		/** The operations that turn the parent's content into this one (from an empty report for version 1). */
		operations: jsonb('operations').$type<readonly Operation[]>().notNull(),
		origin: reportVersionOrigin('origin').notNull(),
		/** The instruction of an AI change; `null` for other origins. */
		message: text('message'),
		createdBy: uuid('created_by')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		/** S3 key of this version's PDF; `null` until it is exported. */
		storageKey: text('storage_key').unique(),
		createdAt: createdAt(),
	},
	table => [unique('report_versions_report_version_key').on(table.reportId, table.version)]
);
