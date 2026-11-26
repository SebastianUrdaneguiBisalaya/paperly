import { makeQueryClient } from '@paperly/client';
import { cache } from 'react';

/** The query client of the request, shared by every Server Component that prefetches into it. */
export const getServerQueryClient = cache(makeQueryClient);
