import { describe, expect, test } from 'bun:test';
import { pendingStatus, STALE_REVISION_MS } from './pending-status';

const createdAt = new Date('2026-11-27T10:00:00Z');
const later = (ms: number) => new Date(createdAt.getTime() + ms);

describe('pendingStatus', () => {
	test('hides accepted and rejected revisions', () => {
		expect(pendingStatus('applied', createdAt, createdAt)).toBeNull();
		expect(pendingStatus('rejected', createdAt, createdAt)).toBeNull();
	});

	test('keeps ready, failed and recent generating revisions', () => {
		expect(pendingStatus('ready', createdAt, later(STALE_REVISION_MS * 2))).toBe('ready');
		expect(pendingStatus('failed', createdAt, createdAt)).toBe('failed');
		expect(pendingStatus('generating', createdAt, later(STALE_REVISION_MS))).toBe('generating');
	});

	test('reports a revision generating for too long as failed', () => {
		expect(pendingStatus('generating', createdAt, later(STALE_REVISION_MS + 1))).toBe('failed');
	});
});
