import { describe, expect, test } from 'bun:test';
import { pickIngestRun } from './processing';

const failed = { id: 'run_failed', taskIdentifier: 'ingest-document' };
const retried = { id: 'run_retry', taskIdentifier: 'ingest-document' };
const page = { id: 'run_page', taskIdentifier: 'process-page' };

describe('pickIngestRun', () => {
	test('follows the given run, not the failed one with the same tag', () => {
		expect(pickIngestRun([failed, page, retried], 'run_retry')).toBe(retried);
	});

	test('waits while the given run has not arrived yet', () => {
		expect(pickIngestRun([failed, page], 'run_retry')).toBeUndefined();
	});

	test('without a run id, follows the ingest-document run and ignores the others', () => {
		expect(pickIngestRun([page, failed], null)).toBe(failed);
		expect(pickIngestRun([page], null)).toBeUndefined();
	});
});
