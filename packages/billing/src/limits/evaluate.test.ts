import { describe, expect, test } from 'bun:test';
import type { PlanLimits } from '../plans/plan';
import { evaluateQuota } from './evaluate';

const limits: PlanLimits = { maxBytesPerFile: 15 * 1024 * 1024, maxDocuments: 10, maxPagesPerDocument: 30, maxWorkspaces: 1, monthlyCredits: 300 };

describe('evaluateQuota', () => {
	test('allows requests within every limit', () => {
		expect(evaluateQuota(limits, { kind: 'create_workspace', workspaceCount: 0 }).ok).toBe(true);
		expect(evaluateQuota(limits, { creditsRemaining: 1, documentCount: 9, kind: 'upload_document', sizeBytes: limits.maxBytesPerFile }).ok).toBe(true);
		expect(evaluateQuota(limits, { creditsRemaining: 0.001, kind: 'process_document', pages: 30 }).ok).toBe(true);
		expect(evaluateQuota(limits, { creditsRemaining: 5, kind: 'ai_request' }).ok).toBe(true);
	});

	test('rejects each exceeded limit with quota_exceeded and the limit', () => {
		const cases = [
			[evaluateQuota(limits, { kind: 'create_workspace', workspaceCount: 1 }), 'workspaces'],
			[evaluateQuota(limits, { creditsRemaining: 10, documentCount: 0, kind: 'upload_document', sizeBytes: limits.maxBytesPerFile + 1 }), 'bytes_per_file'],
			[evaluateQuota(limits, { creditsRemaining: 10, documentCount: 10, kind: 'upload_document', sizeBytes: 1 }), 'documents'],
			[evaluateQuota(limits, { creditsRemaining: 10, kind: 'process_document', pages: 31 }), 'pages_per_document'],
			[evaluateQuota(limits, { creditsRemaining: 0, kind: 'ai_request' }), 'credits'],
			[evaluateQuota(limits, { creditsRemaining: 0, documentCount: 0, kind: 'upload_document', sizeBytes: 1 }), 'credits'],
		] as const; // `as const` keeps each limit as its literal type.
		for (const [result, limit] of cases) {
			expect(result.ok).toBe(false);
			expect(result.error?.code).toBe('quota_exceeded');
			expect(result.error?.limit).toBe(limit);
		}
	});

	test('uses the limits it is given, not a specific plan', () => {
		const pro: PlanLimits = { ...limits, maxDocuments: 500, maxWorkspaces: 20 };
		expect(evaluateQuota(pro, { kind: 'create_workspace', workspaceCount: 5 }).ok).toBe(true);
		expect(evaluateQuota(pro, { creditsRemaining: 1, documentCount: 100, kind: 'upload_document', sizeBytes: 1 }).ok).toBe(true);
	});
});
