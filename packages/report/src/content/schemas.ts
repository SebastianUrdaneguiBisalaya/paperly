/**
 * Zod schemas of the structured report stored in `reports.content`. The PDF
 * is rendered from it, so it is the report's source of truth. Section blocks
 * are a discriminated union on `type`: new kinds (e.g. charts) are added as
 * new members without touching existing reports.
 *
 * @module
 */

import { z } from 'zod';

/** Version of the content shape; bump it on a breaking change. */
export const REPORT_CONTENT_VERSION = 1;

/** Where a statement of the report comes from: source blocks of one document page. */
export const reportCitationSchema = z
	.object({
		/** The cited blocks, to highlight on the original document. */
		blockIds: z.array(z.string().min(1)).min(1).readonly(),
		documentId: z.uuid(),
		/** The document's name when the report was generated. */
		documentName: z.string().min(1),
		/** The 1-based page the cited chunk starts on. */
		page: z.int().positive(),
	})
	.readonly();

/** A paragraph of text with the sources that support it. */
export const reportParagraphSchema = z
	.object({
		citations: z.array(reportCitationSchema).readonly(),
		text: z.string().trim().min(1),
		type: z.literal('paragraph'),
	})
	.readonly();

/** Any block of a section. Add new block kinds here. */
export const reportBlockSchema = z.discriminatedUnion('type', [reportParagraphSchema]);

/** A titled section of the report. */
export const reportSectionSchema = z
	.object({
		blocks: z.array(reportBlockSchema).min(1).readonly(),
		heading: z.string().trim().min(1),
	})
	.readonly();

/** The whole report. */
export const reportContentSchema = z
	.object({
		sections: z.array(reportSectionSchema).min(1).readonly(),
		/** A short overview shown before the sections. */
		summary: z.string().trim().min(1).optional(),
		title: z.string().trim().min(1),
		version: z.literal(REPORT_CONTENT_VERSION),
	})
	.readonly();

/** Where a statement of the report comes from. */
export type ReportCitation = z.output<typeof reportCitationSchema>;

/** A paragraph of text with the sources that support it. */
export type ReportParagraph = z.output<typeof reportParagraphSchema>;

/** Any block of a section. */
export type ReportBlock = z.output<typeof reportBlockSchema>;

/** A titled section of the report. */
export type ReportSection = z.output<typeof reportSectionSchema>;

/** The whole report, as stored in `reports.content`. */
export type ReportContent = z.output<typeof reportContentSchema>;
