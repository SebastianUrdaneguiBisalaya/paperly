/**
 * The typed wrapper every Next.js API route is built with: it authenticates,
 * rate limits, validates the input with Zod and always answers with the envelope.
 *
 * @module
 */

import { requireAccount, requireSession, type Session } from '@paperly/auth';
import { RateLimiter, type RateLimitName } from '@paperly/rate-limit';
import type { z } from 'zod';
import { fromAuthError, fromZodError, INTERNAL_MESSAGE } from '../envelope/convert';
import { type ApiFailure, type ApiResponse, apiFailure, statusOf } from '../envelope/envelope';

/**
 * How a route authenticates:
 *
 * - `session` (default): requires a signed-in user (`requireSession`).
 * - `account`: like `session`, and repairs unprovisioned accounts (`requireAccount`); for `GET /api/me`.
 * - `none`: public route; `session` is `null`.
 */
export type RouteAuth = 'session' | 'account' | 'none';

/** What a route handler receives, already authenticated and validated. */
export interface RouteInput<TBody, TQuery, TParams, TAuth extends RouteAuth> {
	/** The parsed JSON body; `undefined` when the route has no `body` schema. */
	readonly body: TBody;
	/** The parsed dynamic segments; `undefined` when the route has no `params` schema. */
	readonly params: TParams;
	/** The parsed search params; `undefined` when the route has no `query` schema. */
	readonly query: TQuery;
	/** The raw request, e.g. for its `signal`. */
	readonly request: Request;
	/** The session; the only source of the user id. `null` for public routes. */
	readonly session: TAuth extends 'none' ? null : Session;
}

/** Options of {@link route}. */
export interface RouteOptions<TBody extends z.ZodType, TQuery extends z.ZodType, TParams extends z.ZodType, TAuth extends RouteAuth, TData> {
	/** How the route authenticates. Defaults to `session`. */
	readonly auth?: TAuth;
	/** Schema of the JSON body. */
	readonly body?: TBody;
	/**
	 * The route logic. It returns the envelope, or a `Response` sent as is (for
	 * streamed answers); anything it throws becomes `internal_error`.
	 */
	readonly handler: (input: RouteInput<z.output<TBody>, z.output<TQuery>, z.output<TParams>, TAuth>) => Promise<ApiResponse<TData> | Response>;
	/** Schema of the dynamic segments, e.g. `z.object({ workspaceId: z.uuid() })`. */
	readonly params?: TParams;
	/** Schema of the search params (every value is a string; use `z.coerce` for numbers). */
	readonly query?: TQuery;
	/** The limit counted per signed-in user (`@paperly/rate-limit`). Defaults to `default`; public routes are not limited here. */
	readonly rateLimit?: RateLimitName;
}

/** The second argument Next.js passes to a route handler. */
export interface RouteContext {
	readonly params: Promise<Readonly<Record<string, string | string[]>>>;
}

/** A Next.js route handler (`export const GET = route(...)`). */
export type RouteHandler = (request: Request, context: RouteContext) => Promise<Response>;

/**
 * Builds a Next.js route handler. Steps, in order: authenticate (401), count
 * the request against its rate limit (429), parse params, query and body (422 with `issues`), run the handler, and send its
 * envelope with the status of its error code (a returned `Response`, e.g. a
 * stream, is sent as is). Unexpected exceptions are
 * logged and sent as `internal_error` (500) without details.
 *
 * @param options - Schemas, authentication mode and the handler.
 *
 * @example
 * ```ts
 * // app/api/workspaces/[workspaceId]/route.ts
 * export const PATCH = route({
 * 	params: z.object({ workspaceId: z.uuid() }),
 * 	body: z.object({ name: z.string().trim().min(1).max(100) }),
 * 	handler: async ({ body, params, session }) => {
 * 		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'workspace:update');
 * 		if (!access.ok) return fromAuthError(access.error);
 * 		return apiSuccess(await renameWorkspace(access.data.workspaceId, body.name));
 * 	},
 * });
 * ```
 */
export function route<TData, TBody extends z.ZodType = z.ZodUndefined, TQuery extends z.ZodType = z.ZodUndefined, TParams extends z.ZodType = z.ZodUndefined, TAuth extends RouteAuth = 'session'>(
	options: RouteOptions<TBody, TQuery, TParams, TAuth, TData>
): RouteHandler {
	return async (request, context) => {
		const response = await run(options, request, context);
		if (response instanceof Response) return response;
		return Response.json(response, { status: statusOf(response) });
	};
}

async function run<TData, TBody extends z.ZodType, TQuery extends z.ZodType, TParams extends z.ZodType, TAuth extends RouteAuth>(
	options: RouteOptions<TBody, TQuery, TParams, TAuth, TData>,
	request: Request,
	context: RouteContext
): Promise<ApiResponse<TData> | Response> {
	try {
		const mode: RouteAuth = options.auth ?? 'session';
		let session: Session | null = null;
		if (mode !== 'none') {
			const result = mode === 'account' ? await requireAccount(request.headers) : await requireSession(request.headers);
			if (!result.ok) return fromAuthError(result.error);
			session = result.data;
			const limited = await checkRateLimit(options.rateLimit ?? 'default', session.user.id);
			if (limited) return limited;
		}

		let params = omitted<z.output<TParams>>();
		if (options.params) {
			const parsed = options.params.safeParse(await context.params);
			if (!parsed.success) return fromZodError(parsed.error, 'Invalid path parameters.');
			params = parsed.data;
		}

		let query = omitted<z.output<TQuery>>();
		if (options.query) {
			const parsed = options.query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
			if (!parsed.success) return fromZodError(parsed.error, 'Invalid query parameters.');
			query = parsed.data;
		}

		let body = omitted<z.output<TBody>>();
		if (options.body) {
			const parsed = await parseJsonBody(request, options.body);
			if (!parsed) return apiFailure('validation_error', 'The request body must be valid JSON.');
			if (!parsed.success) return fromZodError(parsed.error, 'Invalid request body.');
			body = parsed.data;
		}

		return await options.handler({
			body,
			params,
			query,
			request,
			// The `auth` mode decides whether a session exists; TypeScript cannot narrow the conditional type from it.
			session: session as RouteInput<z.output<TBody>, z.output<TQuery>, z.output<TParams>, TAuth>['session'],
		});
	} catch (thrown) {
		console.error(`[api] ${request.method} ${new URL(request.url).pathname} failed:`, thrown);
		return apiFailure('internal_error', INTERNAL_MESSAGE);
	}
}

let limiter: RateLimiter | null = null;

/**
 * Counts the request of `userId` against `name`. Returns the `rate_limited`
 * envelope when over the limit, and `null` otherwise. When Redis cannot be
 * reached the request goes through (logged), so an Upstash outage does not
 * take the API down.
 *
 * @throws {Error} When the Upstash environment variables are missing or invalid (sent as `internal_error`).
 */
async function checkRateLimit(name: RateLimitName, userId: string): Promise<ApiFailure | null> {
	if (!limiter) {
		const created = RateLimiter.fromEnv(process.env);
		if (!created.ok) throw created.error;
		limiter = created.data;
	}
	const checked = await limiter.check(name, userId);
	if (checked.ok) return null;
	if (checked.error.code === 'rate_limited') return apiFailure('rate_limited', `Too many requests. Try again in ${checked.error.retryAfterSeconds ?? 1} seconds.`);
	console.error(`[api] Rate limit "${name}" skipped:`, checked.error.code, checked.error.message);
	return null;
}

/**
 * The value of an input whose schema was omitted. Its schema type then falls
 * back to the `z.ZodUndefined` default, whose output is `undefined`, but
 * TypeScript cannot relate the missing option to the generic default.
 */
function omitted<T>(): T {
	return undefined as T;
}

/** Reads the JSON body and validates it; `null` when the body is not valid JSON. */
async function parseJsonBody<TBody extends z.ZodType>(request: Request, schema: TBody): Promise<z.ZodSafeParseResult<z.output<TBody>> | null> {
	try {
		return schema.safeParse(await request.json());
	} catch {
		return null;
	}
}
