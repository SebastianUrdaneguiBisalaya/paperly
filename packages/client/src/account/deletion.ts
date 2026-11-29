/**
 * Deleting the session user's account: email a code, then delete with it.
 *
 * @module
 */

import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { requestApi, unwrap } from '../api/request';

/** Emails the code that confirms deleting the account (`POST /api/me/deletion-code`). */
export function useSendDeletionCode() {
	return useMutation({
		mutationFn: async () => unwrap(await requestApi('/api/me/deletion-code', z.object({ sent: z.literal(true) }), { method: 'POST' })),
	});
}

/**
 * Deletes the account and all its data with the emailed code (`DELETE /api/me`).
 * Fails with `validation_error` when the code is wrong or expired. The caller
 * signs out and leaves the app on success.
 */
export function useDeleteAccount() {
	return useMutation({
		mutationFn: async (code: string) =>
			unwrap(await requestApi('/api/me', z.object({ deleted: z.literal(true) }), { body: JSON.stringify({ code }), headers: { 'Content-Type': 'application/json' }, method: 'DELETE' })),
	});
}
