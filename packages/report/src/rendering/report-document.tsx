/**
 * The PDF layout of a report, as `@react-pdf/renderer` components. Each
 * section block kind has its own component, selected by `type`.
 *
 * @module
 */

import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { ReportBlock, ReportCitation, ReportContent } from '../content/schemas';
import { citationKey, listSources } from '../content/sources';

const styles = StyleSheet.create({
	heading: { fontFamily: 'Helvetica-Bold', fontSize: 14, marginBottom: 8, marginTop: 16 },
	page: { fontFamily: 'Helvetica', fontSize: 11, lineHeight: 1.5, paddingBottom: 56, paddingHorizontal: 56, paddingTop: 56 },
	pageNumber: { bottom: 28, color: '#6b7280', fontSize: 9, left: 0, position: 'absolute', right: 0, textAlign: 'center' },
	paragraph: { marginBottom: 8, textAlign: 'justify' },
	reference: { color: '#6b7280', fontSize: 8 },
	source: { fontSize: 9, marginBottom: 4 },
	summary: { color: '#374151', fontFamily: 'Helvetica-Oblique', marginBottom: 8 },
	title: { fontFamily: 'Helvetica-Bold', fontSize: 22, marginBottom: 12 },
});

/** Props of {@link ReportDocument}. */
export interface ReportDocumentProps {
	readonly content: ReportContent;
}

/** The whole report: title, summary, sections and the numbered source list. */
export function ReportDocument({ content }: ReportDocumentProps) {
	const sources = listSources(content);
	const numbers = new Map(sources.map((source, index) => [citationKey(source), index + 1]));

	return (
		<Document creator='Paperly' producer='Paperly' title={content.title}>
			<Page size='A4' style={styles.page}>
				<Text style={styles.title}>{content.title}</Text>
				{content.summary ? <Text style={styles.summary}>{content.summary}</Text> : null}
				{content.sections.map((section, sectionIndex) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: sections are static and never reordered.
					<View key={sectionIndex}>
						<Text minPresenceAhead={40} style={styles.heading}>
							{section.heading}
						</Text>
						{section.blocks.map((block, blockIndex) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: blocks are static and never reordered.
							<ReportBlockView block={block} key={blockIndex} numbers={numbers} />
						))}
					</View>
				))}
				{sources.length > 0 ? <SourceList sources={sources} /> : null}
				<Text fixed render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} style={styles.pageNumber} />
			</Page>
		</Document>
	);
}

interface ReportBlockViewProps {
	readonly block: ReportBlock;
	readonly numbers: ReadonlyMap<string, number>;
}

/** One section block, by kind. */
function ReportBlockView({ block, numbers }: ReportBlockViewProps) {
	switch (block.type) {
		case 'paragraph': {
			const references = block.citations.flatMap(citation => {
				const number = numbers.get(citationKey(citation));
				return number === undefined ? [] : [number];
			});
			return (
				<Text style={styles.paragraph}>
					{block.text}
					{references.length > 0 ? <Text style={styles.reference}> [{references.join(', ')}]</Text> : null}
				</Text>
			);
		}
	}
}

interface SourceListProps {
	readonly sources: readonly ReportCitation[];
}

/** The numbered sources cited by the report. */
function SourceList({ sources }: SourceListProps) {
	return (
		<View>
			<Text minPresenceAhead={40} style={styles.heading}>
				Sources
			</Text>
			{sources.map((source, index) => (
				<Text key={citationKey(source)} style={styles.source}>
					[{index + 1}] {source.documentName}, page {source.page}
				</Text>
			))}
		</View>
	);
}
