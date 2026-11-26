/**
 * Mapping the model's elements to `@paperly/report-blocks` operations.
 *
 * @module
 */

import { type AiOperation, type Block, createBlockId, type InlineNode } from '@paperly/report-blocks';
import { z } from 'zod';
import { failure, type ReportFailure, type ReportResult, success } from '../errors';
import type { ReportSource } from '../generation/generate-report';
import type { RevisionElement } from './output-schema';

const propsSchema = z.record(z.string(), z.json());

/**
 * Maps one model element to an operation. Inserted blocks get a new id;
 * source numbers become `citation` inline elements, and numbers that match
 * no source are dropped.
 *
 * @param element - The model's element.
 * @param sources - The numbered sources of the prompt; source `n` is `sources[n - 1]`.
 * @returns The operation, or `invalid_output` when a field it needs is missing or malformed.
 */
export function toOperation(element: RevisionElement, sources: readonly ReportSource[]): ReportResult<AiOperation> {
	switch (element.op) {
		case 'delete':
			return element.blockId ? success({ id: element.blockId, op: 'delete' }) : invalid('`delete` needs `blockId`.');
		case 'move':
			return element.blockId ? success({ afterId: element.afterId || null, id: element.blockId, op: 'move' }) : invalid('`move` needs `blockId`.');
		case 'insert': {
			const block = toBlock(element, sources);
			if (!block.ok) return block;
			return success({ afterId: element.afterId || null, block: { id: createBlockId(), ...block.data }, op: 'insert' });
		}
		case 'update': {
			if (!element.blockId) return invalid('`update` needs `blockId`.');
			const block = toBlock(element, sources);
			if (!block.ok) return block;
			return success({ id: element.blockId, op: 'update', ...block.data });
		}
	}
}

/** The type, props and content of the block an element describes. */
function toBlock(element: RevisionElement, sources: readonly ReportSource[]): ReportResult<Omit<Block, 'id'>> {
	const text = element.text.trim();
	switch (element.type) {
		case 'heading':
			if (!text) return invalid('A heading needs `text`.');
			return success({ content: [{ text, type: 'text' }], props: { level: Math.min(3, Math.max(1, element.level)) }, type: 'heading' });
		case 'paragraph': {
			if (!text) return invalid('A paragraph needs `text`.');
			const citations = [...new Set(element.sources)].flatMap<InlineNode>(number => {
				const source = sources[number - 1];
				return source ? [{ props: source.citation, type: 'citation' }] : [];
			});
			return success({ content: [{ text, type: 'text' }, ...citations], props: {}, type: 'paragraph' });
		}
		case 'table':
		case 'chart': {
			const props = parseProps(element.data);
			return props ? success({ props, type: element.type }) : invalid(`A ${element.type} needs its props as JSON in \`data\`.`);
		}
	}
}

function parseProps(data: string): z.output<typeof propsSchema> | null {
	try {
		const parsed = propsSchema.safeParse(JSON.parse(data));
		return parsed.success ? parsed.data : null;
	} catch {
		return null;
	}
}

function invalid(message: string): ReportFailure {
	return failure('invalid_output', message);
}
