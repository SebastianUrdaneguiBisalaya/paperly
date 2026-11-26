/**
 * Typed fetchers of the API routes: they read the `@paperly/api` envelope and
 * validate its data with Zod.
 *
 * @module
 */

import { API_ERROR_CODES } from '@paperly/api';
import { z } from 'zod';
import { ClientError } from './errors';

/** The result of a request: the validated data or a {@link ClientError}. */
export type ClientResult<T> = { readonly data: T; readonly ok: true } | { readonly error: ClientError; readonly ok: false };

const failureSchema = z.object({
	error: z.object({ code: z.enum(API_ERROR_CODES), issues: z.array(z.string()).readonly(), message: z.string() }),
	ok: z.literal(false),
});

/**
 * Reads a response's envelope and validates its data with `schema`.
 *
 * @param schema - The schema of the success data.
 * @param response - The response of an API route.
 * @returns The data, the envelope's error, or `invalid_response`.
 */
export async function readEnvelope<T>(schema: z.ZodType<T>, response: Response): Promise<ClientResult<T>> {
	const envelope = z.discriminatedUnion('ok', [z.object({ data: schema, ok: z.literal(true) }), failureSchema]);
	try {
		const parsed = envelope.safeParse(await response.json());
		if (!parsed.success) return invalidResponse(response, { cause: parsed.error });
		if (parsed.data.ok) return { data: parsed.data.data, ok: true };
		const { code, issues, message } = parsed.data.error;
		return { error: new ClientError(code, message, issues), ok: false };
	} catch (cause) {
		// Only `response.json()` throws here: the body is not JSON.
		return invalidResponse(response, { cause });
	}
}

/**
 * Sends a request to an API route and reads its envelope.
 *
 * @param path - The route, e.g. `/api/workspaces`.
 * @param schema - The schema of the success data.
 * @param init - The request options.
 * @returns The data, the envelope's error, `network_error` or `invalid_response`.
 */
export async function requestApi<T>(path: string, schema: z.ZodType<T>, init?: RequestInit): Promise<ClientResult<T>> {
	let response: Response;
	try {
		response = await fetch(path, init);
	} catch (cause) {
		return { error: new ClientError('network_error', 'The request could not be sent.', [], { cause }), ok: false };
	}
	return readEnvelope(schema, response);
}

/**
 * The data of a result, or throws its error. Only for query and mutation
 * functions: TanStack Query needs a thrown error to mark them as failed.
 */
export function unwrap<T>(result: ClientResult<T>): T {
	if (!result.ok) throw result.error;
	return result.data;
}

function invalidResponse<T>(response: Response, options: ErrorOptions): ClientResult<T> {
	return { error: new ClientError('invalid_response', `Unexpected response from the API (${response.status}).`, [], options), ok: false };
}
