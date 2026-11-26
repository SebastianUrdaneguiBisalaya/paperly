import { requireSession } from '@paperly/auth';
import { headers } from 'next/headers';
import { cache } from 'react';

/** The request's session, read once per render however many components ask for it. */
export const getSession = cache(async () => requireSession(await headers()));
