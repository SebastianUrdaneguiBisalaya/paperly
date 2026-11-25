import { describe, expect, test } from 'bun:test';
import { can, WORKSPACE_PERMISSIONS, type WorkspacePermission, type WorkspaceRole } from './permissions';

const ALL = WORKSPACE_PERMISSIONS;
const READS: readonly WorkspacePermission[] = ['workspace:read', 'documents:read', 'chat:read', 'reports:read'];

function granted(role: WorkspaceRole): WorkspacePermission[] {
	return ALL.filter(permission => can(role, permission));
}

describe('role permission matrix', () => {
	test('owner can do everything', () => {
		expect(granted('owner')).toEqual([...ALL]);
	});

	test('admin can do everything except deleting the workspace', () => {
		expect(granted('admin')).toEqual(ALL.filter(permission => permission !== 'workspace:delete'));
	});

	test('member can read, upload, chat and create reports, but not manage the workspace', () => {
		expect(granted('member')).toEqual(['workspace:read', 'documents:read', 'documents:write', 'chat:read', 'chat:write', 'reports:read', 'reports:write']);
		expect(can('member', 'workspace:update')).toBe(false);
		expect(can('member', 'members:manage')).toBe(false);
	});

	test('viewer can only read', () => {
		expect(granted('viewer')).toEqual([...READS]);
	});

	test('every role can read the workspace', () => {
		for (const role of ['owner', 'admin', 'member', 'viewer'] as const) expect(can(role, 'workspace:read')).toBe(true);
	});
});
