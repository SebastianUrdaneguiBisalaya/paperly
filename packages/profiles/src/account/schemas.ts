/**
 * Input of `DELETE /api/me`.
 *
 * @module
 */

import { DELETION_CODE_LENGTH } from '@paperly/auth';
import { z } from 'zod';

/** The code emailed to confirm deleting the account. */
export const deleteAccountBodySchema = z.object({ code: z.string().regex(new RegExp(`^\\d{${DELETION_CODE_LENGTH}}$`)) });

/** A validated `DELETE /api/me` body. */
export type DeleteAccountBody = z.infer<typeof deleteAccountBodySchema>;
