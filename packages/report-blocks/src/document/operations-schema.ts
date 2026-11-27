/**
 * Zod schemas of block operations, for operations that come from outside
 * (the editor, a model). They check the shape only; `applyReportOperations`
 * then checks them against the report and its registry.
 *
 * @module
 */

import type { Block, BlockNotesDocument, InlineNode, Operation } from '@useblocknotes/core';
import { z } from 'zod';

/** Most operations accepted in one batch. */
export const MAX_OPERATIONS = 500;

const propsSchema = z.record(z.string(), z.json());

const markSchema = z.union([z.object({ type: z.enum(['bold', 'italic', 'underline', 'strike', 'code']) }), z.object({ href: z.string(), type: z.literal('link') })]);

const inlineSchema: z.ZodType<InlineNode> = z.union([
	z.object({ marks: z.array(markSchema).optional(), text: z.string(), type: z.literal('text') }),
	z.object({ props: propsSchema, type: z.string().refine(type => type !== 'text') }),
]);

const blockSchema: z.ZodType<Block> = z.object({
	content: z.array(inlineSchema).optional(),
	id: z.string().min(1),
	props: propsSchema,
	type: z.string().min(1),
});

/** One block operation: `insert`, `update`, `delete`, `move` or `set_title`. */
export const operationSchema: z.ZodType<Operation> = z.discriminatedUnion('op', [
	z.object({ afterId: z.string().nullable(), block: blockSchema, op: z.literal('insert') }),
	z.object({ content: z.array(inlineSchema).optional(), id: z.string(), op: z.literal('update'), props: propsSchema.optional(), type: z.string().optional() }),
	z.object({ id: z.string(), op: z.literal('delete') }),
	z.object({ afterId: z.string().nullable(), id: z.string(), op: z.literal('move') }),
	z.object({ op: z.literal('set_title'), title: z.string() }),
]);

/** A batch of 1 to {@link MAX_OPERATIONS} operations, applied in order. */
export const operationsSchema = z.array(operationSchema).min(1).max(MAX_OPERATIONS).readonly();

/** The shape of a report document as the API sends it; `validateReport` checks it against the registry. */
export const reportDocumentSchema: z.ZodType<BlockNotesDocument> = z.object({ blocks: z.array(blockSchema).readonly(), title: z.string() }).readonly();
