import { describe, expect, test } from 'bun:test';
import { canCreateWorkspace, type WorkspaceSummary } from './workspaces';

function workspace(id: string, role: WorkspaceSummary['role']): WorkspaceSummary {
	return { createdAt: new Date(0), id, name: id, role };
}

describe('canCreateWorkspace', () => {
	test('counts only the workspaces the user owns', () => {
		const workspaces = [workspace('a', 'owner'), workspace('b', 'member'), workspace('c', 'admin')];
		expect(canCreateWorkspace(workspaces, 2)).toBe(true);
		expect(canCreateWorkspace([...workspaces, workspace('d', 'owner')], 2)).toBe(false);
	});

	test('allows it when the limit is unknown', () => {
		expect(canCreateWorkspace([workspace('a', 'owner')], null)).toBe(true);
	});
});
