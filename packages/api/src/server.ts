/**
 * `@paperly/api/server`: the route wrapper for Next.js API routes and the
 * logic behind them, grouped by feature (account, workspaces, documents).
 * Server only.
 *
 * @example
 * ```ts
 * // app/api/me/route.ts
 * import { apiSuccess } from '@paperly/api';
 * import { route } from '@paperly/api/server';
 *
 * export const GET = route({ auth: 'account', handler: async ({ session }) => apiSuccess({ id: session.user.id }) });
 * ```
 *
 * @module
 */

export { getMe, type Me } from './account/me';
export {
	confirmDocumentUpload,
	createDocumentProgressToken,
	type DocumentProgressToken,
	type DocumentStatus,
	type DocumentSummary,
	type DocumentUpload,
	deleteDocument,
	documentRunTag,
	getDocumentUrl,
	listDocuments,
	signDocumentUpload,
} from './documents/documents';
export { getCitationHighlight } from './documents/highlight';
export { DOCUMENT_CONTENT_TYPES, documentParamsSchema, highlightQuerySchema, MAX_HIGHLIGHT_BLOCKS, type SignUploadBody, signUploadBodySchema } from './documents/schemas';
export { type CitationHighlight, type HighlightBox, toHighlight } from './documents/to-highlight';
export { type RouteAuth, type RouteContext, type RouteHandler, type RouteInput, type RouteOptions, route } from './route/route';
export { workspaceBodySchema, workspaceParamsSchema } from './workspaces/schemas';
export { createWorkspace, deleteWorkspace, listWorkspaces, renameWorkspace, type Workspace } from './workspaces/workspaces';
