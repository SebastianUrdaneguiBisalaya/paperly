/**
 * Plans, subscriptions and usage. Limits are plain columns, so adding a plan is
 * inserting a row. 1 credit = $0.001 of real AI cost.
 *
 * @module
 */

import { bigint, index, integer, numeric, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { aiModels, aiProvider, modelPrices } from './ai';
import { user } from './auth';
import { createdAt, id, updatedAt } from './columns';
import { workspaces } from './workspaces';

/** What an AI call was made for. */
export const usageFeature = pgEnum('usage_feature', ['vision', 'figure', 'embedding', 'chat', 'report']);

export const plans = pgTable('plans', {
	/** A stable slug, e.g. `free`. */
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	maxWorkspaces: integer('max_workspaces').notNull(),
	/** Documents per workspace. */
	maxDocuments: integer('max_documents').notNull(),
	maxPagesPerDocument: integer('max_pages_per_document').notNull(),
	maxBytesPerFile: bigint('max_bytes_per_file', { mode: 'number' }).notNull(),
	monthlyCredits: integer('monthly_credits').notNull(),
	createdAt: createdAt(),
	updatedAt: updatedAt(),
});

/** One row per user: the plan they are on and the current billing period. */
export const subscriptions = pgTable('subscriptions', {
	id: id(),
	userId: uuid('user_id')
		.notNull()
		.unique()
		.references(() => user.id, { onDelete: 'cascade' }),
	planId: text('plan_id')
		.notNull()
		.references(() => plans.id, { onDelete: 'restrict' }),
	currentPeriodStart: timestamp('current_period_start', { withTimezone: true }).notNull(),
	currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }).notNull(),
	createdAt: createdAt(),
	updatedAt: updatedAt(),
});

/**
 * One AI call. Kept when its workspace is deleted (`workspace_id` becomes
 * `null`), so deleting a workspace never gives credits back.
 */
export const usageEvents = pgTable(
	'usage_events',
	{
		id: id(),
		userId: uuid('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		workspaceId: uuid('workspace_id').references(() => workspaces.id, { onDelete: 'set null' }),
		feature: usageFeature('feature').notNull(),
		provider: aiProvider('provider').notNull(),
		model: text('model')
			.notNull()
			.references(() => aiModels.id, { onDelete: 'restrict' }),
		/** The price row the cost was computed with, so price changes can be shown to the user. */
		modelPriceId: uuid('model_price_id')
			.notNull()
			.references(() => modelPrices.id, { onDelete: 'restrict' }),
		inputTokens: integer('input_tokens').default(0).notNull(),
		cachedInputTokens: integer('cached_input_tokens').default(0).notNull(),
		outputTokens: integer('output_tokens').default(0).notNull(),
		/** Real cost in millionths of a US dollar. */
		costMicroUsd: bigint('cost_micro_usd', { mode: 'number' }).notNull(),
		/** `cost_micro_usd / 1000`; fractional so small calls are not rounded up. */
		credits: numeric('credits', { mode: 'number', precision: 14, scale: 3 }).notNull(),
		createdAt: createdAt(),
	},
	table => [index('usage_events_user_id_idx').on(table.userId, table.createdAt)]
);
