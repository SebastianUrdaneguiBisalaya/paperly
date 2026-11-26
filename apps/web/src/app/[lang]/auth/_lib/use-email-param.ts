'use client';

import { parseAsString, useQueryState } from 'nuqs';

/** The email a previous step put in the `?email=` query parameter, or `''`. */
export function useEmailParam(): string {
	const [email] = useQueryState('email', parseAsString.withDefault(''));
	return email;
}
