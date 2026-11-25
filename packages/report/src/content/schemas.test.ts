import { describe, expect, test } from 'bun:test';
import { reportContentSchema } from './schemas';
import { listSources } from './sources';

const citation = { blockIds: ['p3-b0', 'p3-b1'], documentId: '0b9c7a4e-5d1f-4c2a-9e3b-1f2d3c4b5a69', documentName: 'Annual report.pdf', page: 3 };
const other = { ...citation, blockIds: ['p5-b2'], page: 5 };

function report(overrides: object = {}): object {
	return {
		sections: [{ blocks: [{ citations: [citation], text: 'Revenue grew 12%.', type: 'paragraph' }], heading: 'Results' }],
		summary: 'A short overview.',
		title: 'Annual results',
		version: 1,
		...overrides,
	};
}

describe('reportContentSchema', () => {
	test('accepts a valid report', () => {
		expect(reportContentSchema.safeParse(report()).success).toBe(true);
	});

	test('accepts a report without summary and a paragraph without citations', () => {
		const parsed = reportContentSchema.safeParse(report({ sections: [{ blocks: [{ citations: [], text: 'No sources.', type: 'paragraph' }], heading: 'Notes' }], summary: undefined }));
		expect(parsed.success).toBe(true);
	});

	test('rejects a report without sections', () => {
		expect(reportContentSchema.safeParse(report({ sections: [] })).success).toBe(false);
	});

	test('rejects an empty section, heading or paragraph', () => {
		expect(reportContentSchema.safeParse(report({ sections: [{ blocks: [], heading: 'Empty' }] })).success).toBe(false);
		expect(reportContentSchema.safeParse(report({ sections: [{ blocks: [{ citations: [], text: 'Text.', type: 'paragraph' }], heading: '  ' }] })).success).toBe(false);
		expect(reportContentSchema.safeParse(report({ sections: [{ blocks: [{ citations: [], text: ' ', type: 'paragraph' }], heading: 'Results' }] })).success).toBe(false);
	});

	test('rejects an unknown block type and an unknown version', () => {
		expect(reportContentSchema.safeParse(report({ sections: [{ blocks: [{ type: 'chart' }], heading: 'Results' }] })).success).toBe(false);
		expect(reportContentSchema.safeParse(report({ version: 2 })).success).toBe(false);
	});

	test('rejects an invalid citation', () => {
		const invalid = [
			{ ...citation, documentId: 'not-a-uuid' },
			{ ...citation, page: 0 },
			{ ...citation, blockIds: [] },
		];
		for (const bad of invalid) {
			expect(reportContentSchema.safeParse(report({ sections: [{ blocks: [{ citations: [bad], text: 'Text.', type: 'paragraph' }], heading: 'Results' }] })).success).toBe(false);
		}
	});
});

describe('listSources', () => {
	test('lists distinct citations in order of first appearance', () => {
		const parsed = reportContentSchema.parse(
			report({
				sections: [
					{ blocks: [{ citations: [other, citation], text: 'First.', type: 'paragraph' }], heading: 'One' },
					{ blocks: [{ citations: [citation], text: 'Second.', type: 'paragraph' }], heading: 'Two' },
				],
			})
		);
		expect(listSources(parsed)).toEqual([other, citation]);
	});
});
