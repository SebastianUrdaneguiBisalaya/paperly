import { type ApiResponse, apiFailure, apiSuccess, fromWaitlistError, fromZodError, statusOf } from '@paperly/api';
import { createJoinDependencies, joinWaitlist, joinWaitlistBodySchema } from '@paperly/waitlist';
import type { NextRequest } from 'next/server';

/**
 * Adds the visitor to the waitlist of the hosted version and emails them the
 * first time. Waitlister limits sign-ups per minute and checks the visitor's
 * IP; the form's hidden honeypot field stops simple bots.
 */
export async function POST(request: NextRequest) {
	const json = await request.json().catch(() => null);
	const body = joinWaitlistBodySchema.safeParse(json);
	if (!body.success) return respond(json === null ? apiFailure('validation_error', 'The body must be JSON.') : fromZodError(body.error));

	const dependencies = createJoinDependencies();
	if (!dependencies.ok) return respond(fromWaitlistError(dependencies.error));

	const joined = await joinWaitlist(body.data, clientIpOf(request), dependencies.data);
	return respond(joined.ok ? apiSuccess(null) : fromWaitlistError(joined.error));
}

function respond(body: ApiResponse<null>): Response {
	return Response.json(body, { status: statusOf(body) });
}

/** The visitor's IP as set by the hosting proxy (Vercel sets both headers); `null` when unknown. */
function clientIpOf(request: NextRequest): string | null {
	const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
	return forwarded || request.headers.get('x-real-ip') || null;
}
