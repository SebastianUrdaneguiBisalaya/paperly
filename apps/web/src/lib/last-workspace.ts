/** Cookie with the id of the last opened workspace, where `/home` sends the user. */
export const LAST_WORKSPACE_COOKIE = 'paperly-workspace';

/** The cookie string that remembers `workspaceId` for a year (`document.cookie`). */
export function serializeLastWorkspaceCookie(workspaceId: string): string {
	return `${LAST_WORKSPACE_COOKIE}=${encodeURIComponent(workspaceId)}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax`;
}
