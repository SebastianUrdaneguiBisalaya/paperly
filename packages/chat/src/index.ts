/**
 * `@paperly/chat`: conversations of a workspace and RAG answers that cite the
 * source chunks. `answerMessage` streams the answer (AI SDK UI message
 * protocol, for `useChat`) and stores it with its citations; history keeps
 * every message. Every function takes the `WorkspaceAccess` granted by
 * `requireWorkspaceAccess`.
 *
 * @example
 * ```ts
 * import { answerMessage } from '@paperly/chat';
 *
 * const answer = await answerMessage(access.data, conversationId, { content: 'What changed in Q3?' });
 * if (!answer.ok) return Response.json(fromChatError(answer.error));
 * return answer.data; // the streamed response
 * ```
 *
 * @packageDocumentation
 */

export { ANSWER_CLAIM_MS, answerMessage, answerPendingMessage, HISTORY_MESSAGES, MAX_ANSWER_STEPS, SOURCES_PER_ANSWER } from './answers/answer';
export { type ChatSource, citedSources, toSources } from './answers/citations';
export { type MessagePart, messagePartSchema, messagePartsSchema, partsText, type StepContent, type StoredMessage, stepsToParts, toModelMessages } from './answers/parts';
export { type FailedReportAction, LISTED_REPORTS, REPORT_TOOLS_RULES, reportTools, type StartedReportAction } from './answers/report-tools';
export {
	MAX_IMAGE_SELECTIONS,
	MAX_MESSAGE_CHARS,
	MAX_SELECTION_CHARS,
	MAX_SELECTION_IMAGE_BYTES,
	MAX_SELECTIONS,
	SELECTION_IMAGE_CONTENT_TYPE,
	type SelectionInput,
	type SendMessageBody,
	type SignSelectionImageBody,
	selectionInputSchema,
	selectionsInputSchema,
	sendMessageBodySchema,
	signSelectionImageBodySchema,
} from './answers/schemas';
export { signSelectionImage } from './answers/selection';
export { countLines, withSelections } from './answers/selection-text';
export {
	type ChatMessage,
	type ConversationHistory,
	type ConversationSummary,
	createConversation,
	deleteConversation,
	getConversation,
	listConversations,
	type MessageCitation,
	type MessageRole,
	renameConversation,
} from './conversations/conversations';
export {
	type ConversationMessagesQuery,
	type CreateConversationBody,
	conversationMessagesQuerySchema,
	conversationParamsSchema,
	createConversationBodySchema,
	FIRST_MESSAGE_TITLE_LENGTH,
	type ListConversationsQuery,
	listConversationsQuerySchema,
	MAX_CONVERSATION_QUERY_LENGTH,
	MAX_CONVERSATION_TITLE_LENGTH,
	type RenameConversationBody,
	renameConversationBodySchema,
	titleFromMessage,
} from './conversations/schemas';
export { ChatError, type ChatErrorCode, type ChatFailure, type ChatResult, type ChatSuccess } from './errors';
