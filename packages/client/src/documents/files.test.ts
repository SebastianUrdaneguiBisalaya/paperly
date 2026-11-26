import { describe, expect, test } from 'bun:test';
import { checkFiles } from './files';

const limits = { documentCount: 8, maxBytesPerFile: 1000, maxDocuments: 10 };

function pdf(name: string, size = 100) {
	return { name, size, type: 'application/pdf' };
}

describe('checkFiles', () => {
	test('rejects other types and files over the size limit', () => {
		const result = checkFiles([pdf('a.pdf'), { name: 'b.png', size: 10, type: 'image/png' }, pdf('c.pdf', 1001)], limits);
		expect(result.accepted.map(file => file.name)).toEqual(['a.pdf']);
		expect(result.rejected.map(({ file, reason }) => [file.name, reason])).toEqual([
			['b.png', 'unsupported_type'],
			['c.pdf', 'too_large'],
		]);
	});

	test('gives the free slots to the first valid files', () => {
		const result = checkFiles([pdf('a.pdf'), { name: 'x.txt', size: 1, type: 'text/plain' }, pdf('b.pdf'), pdf('c.pdf')], limits);
		expect(result.accepted.map(file => file.name)).toEqual(['a.pdf', 'b.pdf']);
		expect(result.rejected.at(-1)).toEqual({ file: pdf('c.pdf'), reason: 'document_limit' });
	});

	test('accepts nothing when the workspace is full', () => {
		expect(checkFiles([pdf('a.pdf')], { ...limits, documentCount: 12 }).accepted).toEqual([]);
	});
});
