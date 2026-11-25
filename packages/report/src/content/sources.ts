/**
 * The numbered source list of a report, shared by every renderer.
 *
 * @module
 */

import type { ReportCitation, ReportContent } from './schemas';

/** Identifies a citation: the same document, page and blocks are the same source. */
export function citationKey(citation: ReportCitation): string {
	return `${citation.documentId}:${citation.page}:${citation.blockIds.join(',')}`;
}

/**
 * Every distinct citation of the report, in order of first appearance. A
 * citation's reference number is its 1-based position in this list.
 */
export function listSources(content: ReportContent): readonly ReportCitation[] {
	const sources = new Map<string, ReportCitation>();
	for (const section of content.sections) {
		for (const block of section.blocks) {
			for (const citation of block.citations) {
				const key = citationKey(citation);
				if (!sources.has(key)) sources.set(key, citation);
			}
		}
	}
	return [...sources.values()];
}
