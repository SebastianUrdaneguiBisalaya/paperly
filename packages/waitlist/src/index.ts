/**
 * `@paperly/waitlist`: the waitlist of the hosted version. People are kept in
 * Waitlister (https://waitlister.me) and get a confirmation email through
 * Resend. The form schemas are also exported, client-safe, from
 * `@paperly/waitlist/schemas`.
 *
 * @example
 * ```ts
 * import { createJoinDependencies, joinWaitlist, joinWaitlistBodySchema } from '@paperly/waitlist';
 *
 * const dependencies = createJoinDependencies(); // WAITLISTER_API_KEY, WAITLISTER_WAITLIST_KEY, RESEND_API_KEY, MAILING_FROM
 * if (!dependencies.ok) return fromWaitlistError(dependencies.error);
 * const result = await joinWaitlist(joinWaitlistBodySchema.parse(body), clientIp, dependencies.data);
 * ```
 *
 * @packageDocumentation
 */

export { CONFIRMATION_EMAILS, type ConfirmationEmail } from './emails/confirmation';
export { WaitlistError, type WaitlistErrorCode, type WaitlistFailure, type WaitlistResult, type WaitlistSuccess } from './errors';
export { createJoinDependencies, type JoinDependencies, joinWaitlist, type RenderedEmail, renderConfirmation, type WaitlistEnvironment } from './join/join-waitlist';
export { type JoinWaitlistBody, joinWaitlistBodySchema, MAX_EMAIL_LENGTH, MAX_NAME_LENGTH, type WaitlistForm, waitlistFormSchema } from './join/schemas';
export { type Fetch, type Subscriber, signUp, type WaitlisterConfig } from './waitlister/client';
