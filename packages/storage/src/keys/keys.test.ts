import { describe, expect, test } from 'bun:test';
import { keyPrefixSchema, keySchema } from '../schemas';
import {
	documentPrefix,
	documentSourceKey,
	documentThumbnailKey,
	documentTmpPrefix,
	documentUploadPrefix,
	figureAssetKey,
	pageRenderKey,
	reportPrefix,
	reportVersionKey,
	SELECTIONS_ROOT,
	selectionImagePrefix,
	selectionImageUploadPrefix,
	workspacePrefix,
	workspaceSelectionsPrefix,
} from './keys';

const ids = { documentId: 'doc_1', workspaceId: 'ws_1' };

describe('key builder', () => {
	test('builds the documented keys', () => {
		expect(documentSourceKey(ids).data).toBe('private/workspaces/ws_1/documents/doc_1/source.pdf');
		expect(documentThumbnailKey(ids).data).toBe('private/workspaces/ws_1/documents/doc_1/thumbnail.webp');
		expect(documentTmpPrefix(ids).data).toBe('private/workspaces/ws_1/documents/doc_1/tmp/');
		expect(pageRenderKey({ ...ids, page: 3 }).data).toBe('private/workspaces/ws_1/documents/doc_1/tmp/pages/3.png');
		expect(figureAssetKey({ ...ids, assetId: 'fig-7' }).data).toBe('private/workspaces/ws_1/documents/doc_1/tmp/assets/fig-7.png');
		expect(reportVersionKey({ reportId: 'rep_9', versionId: 'v_2', workspaceId: 'ws_1' }).data).toBe('private/workspaces/ws_1/reports/rep_9/versions/v_2.pdf');
		expect(reportPrefix({ reportId: 'rep_9', workspaceId: 'ws_1' }).data).toBe('private/workspaces/ws_1/reports/rep_9/');
	});

	test('puts every document key under the document and workspace prefixes', () => {
		const workspace = workspacePrefix({ workspaceId: 'ws_1' }).data ?? '';
		const document = documentPrefix(ids).data ?? '';
		expect(workspace).toBe('private/workspaces/ws_1/');
		expect(document).toBe('private/workspaces/ws_1/documents/doc_1/');
		expect(document.startsWith(workspace)).toBe(true);
		expect(documentSourceKey(ids).data?.startsWith(document)).toBe(true);
		expect(documentTmpPrefix(ids).data?.startsWith(document)).toBe(true);
		expect(`private/${documentUploadPrefix(ids).data ?? ''}/`).toBe(document);
		expect(`private/${selectionImageUploadPrefix(ids).data ?? ''}/`).toBe(selectionImagePrefix(ids).data ?? '');
		expect(selectionImagePrefix(ids).data).toBe('private/selections/ws_1/doc_1/');
		expect(selectionImagePrefix(ids).data?.startsWith(workspaceSelectionsPrefix(ids).data ?? '-')).toBe(true);
		expect(workspaceSelectionsPrefix(ids).data?.startsWith(SELECTIONS_ROOT)).toBe(true);
		expect(reportVersionKey({ reportId: 'rep_9', versionId: 'v_2', workspaceId: 'ws_1' }).data?.startsWith(workspace)).toBe(true);
		expect(documentPrefix({ documentId: 'doc_10', workspaceId: 'ws_1' }).data?.startsWith(document)).toBe(false);
	});

	test('is deterministic', () => {
		expect(pageRenderKey({ ...ids, page: 1 }).data).toBe(pageRenderKey({ ...ids, page: 1 }).data ?? '');
	});

	test('puts every temporary key under the document tmp prefix', () => {
		const prefix = documentTmpPrefix(ids).data ?? '';
		expect(prefix).not.toBe('');
		expect(pageRenderKey({ ...ids, page: 12 }).data?.startsWith(prefix)).toBe(true);
		expect(figureAssetKey({ ...ids, assetId: 'a1' }).data?.startsWith(prefix)).toBe(true);
		expect(documentSourceKey(ids).data?.startsWith(prefix)).toBe(false);
	});

	test('produces keys the storage service accepts', () => {
		expect(keySchema.safeParse(documentSourceKey(ids).data).success).toBe(true);
		expect(keySchema.safeParse(pageRenderKey({ ...ids, page: 2 }).data).success).toBe(true);
		expect(keyPrefixSchema.safeParse(documentTmpPrefix(ids).data).success).toBe(true);
	});

	test('rejects unsafe ids and invalid pages', () => {
		expect(documentSourceKey({ documentId: '../x', workspaceId: 'ws_1' }).error?.code).toBe('validation_error');
		expect(documentSourceKey({ documentId: 'a/b', workspaceId: 'ws_1' }).ok).toBe(false);
		expect(reportVersionKey({ reportId: 'rep_9', versionId: '', workspaceId: 'ws_1' }).ok).toBe(false);
		expect(pageRenderKey({ ...ids, page: 0 }).ok).toBe(false);
		expect(pageRenderKey({ ...ids, page: 1.5 }).ok).toBe(false);
	});
});

describe('keyPrefixSchema', () => {
	test('adds the trailing slash', () => {
		expect(keyPrefixSchema.parse('private/workspaces/ws_1')).toBe('private/workspaces/ws_1/');
	});

	test('refuses a whole visibility root or an unknown root', () => {
		expect(keyPrefixSchema.safeParse('private/').success).toBe(false);
		expect(keyPrefixSchema.safeParse('private').success).toBe(false);
		expect(keyPrefixSchema.safeParse('other/folder').success).toBe(false);
		expect(keyPrefixSchema.safeParse('').success).toBe(false);
	});
});
