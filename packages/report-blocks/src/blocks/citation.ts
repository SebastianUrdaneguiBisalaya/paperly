/**
 * The `citation` inline element: where a statement of the report comes from,
 * the source blocks of one document page, so the viewer can highlight them.
 *
 * @module
 */

import { defineInline } from '@useblocknotes/core';
import { z } from 'zod';

/** Props of a `citation` inline element. */
export const citationPropsSchema = z
	.object({
		/** The cited blocks, to highlight on the original document. */
		blockIds: z.array(z.string().min(1)).min(1).readonly(),
		documentId: z.uuid(),
		/** The document's name when the citation was written. */
		documentName: z.string().min(1),
		/** The 1-based page the cited chunk starts on. */
		page: z.int().positive(),
	})
	.readonly();

/** Props of a `citation` inline element. */
export type CitationProps = z.output<typeof citationPropsSchema>;

/** A citation inside a paragraph or heading, written as `[Document, p. 3]` in text and Markdown. */
export const citationInline = defineInline({
	schema: citationPropsSchema,
	toText: node => `[${node.props.documentName}, p. ${node.props.page}]`,
	type: 'citation',
});
